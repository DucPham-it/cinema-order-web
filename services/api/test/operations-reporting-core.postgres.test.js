import { randomBytes, randomUUID } from "node:crypto";
import knex from "knex";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createCoreRoutes } from "../src/app.js";
import { createAuthMiddleware } from "../src/modules/auth/middleware.js";
import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol)
      || !["localhost", "127.0.0.1"].includes(url.hostname)
      || !url.pathname.endsWith("_test")) {
    throw new Error("Use a dedicated local PostgreSQL test database");
  }
}

const webOrigin = "http://localhost:4180";
const ticketPrice = 80_000;
const fixtureHash = "a".repeat(64);
const checkInPath = "/ticket-check-ins";
const salesPath = "/operations/reports/sales";

describe.skipIf(!databaseUrl)("Operations and Reporting Core on PostgreSQL", () => {
  const seeded = [];
  const actors = {};
  let db;
  let api;
  let cinema;
  let movie;
  let local;
  let other;
  let reportDate;

  function table(name, connection = db) {
    return connection.withSchema("cinema_core").from(name);
  }

  async function insert(trx, name, values, keys = ["id"]) {
    const [row] = await table(name, trx).insert(values).returning("*");
    seeded.push({ name, where: Object.fromEntries(keys.map((key) => [key, row[key]])) });
    return row;
  }

  async function seedPaidTicket(trx, { cinemaId, customer, now, amount, credentials }) {
    const room = await insert(trx, "auditoriums", { cinema_id: cinemaId, name: "Room A" });
    const showtime = await insert(trx, "showtimes", {
      movie_id: movie.id, auditorium_id: room.id, format: "2D", status: "started",
      starts_at: now, ends_at: new Date(now.getTime() + 90 * 60_000),
    });
    const seat = await insert(trx, "seats", {
      auditorium_id: room.id, row_label: "A", seat_number: 1, kind: "standard", x: 1, y: 1,
    });
    const hold = await insert(trx, "seat_holds", {
      showtime_id: showtime.id, customer_id: customer.id, expires_at: now, status: "converted",
      actor_key: `customer:${customer.id}`, create_key: randomUUID(), create_hash: fixtureHash,
    });
    const booking = await insert(trx, "bookings", {
      showtime_id: showtime.id, hold_id: hold.id, user_id: customer.id, status: "confirmed",
      contact_name: "Linh Nguyen", contact_email: customer.email, contact_phone: "0901234567",
      total_vnd: amount, expires_at: now, confirmed_at: now,
    });
    await insert(trx, "showtime_seats", {
      showtime_id: showtime.id, seat_id: seat.id, auditorium_id: room.id,
      row_label: "A", seat_number: 1, segment_no: 1, seat_kind: "standard", x: 1, y: 1,
      status: "sold", booking_id: booking.id,
    }, ["showtime_id", "seat_id"]);
    await insert(trx, "booking_seats", {
      booking_id: booking.id, showtime_id: showtime.id, seat_id: seat.id,
      seat_label: "A1", seat_kind: "standard", price_vnd: amount,
    }, ["booking_id", "seat_id"]);
    const ticket = await insert(trx, "tickets", {
      booking_id: booking.id, seat_id: seat.id, ticket_public_code: credentials.issueTicketPublicCode(),
    });
    const payment = await insert(trx, "payment_attempts", {
      booking_id: booking.id, external_payment_id: randomUUID(),
      status: "succeeded", amount_vnd: amount, confirmed_for_booking: true,
    });
    await insert(trx, "processed_payment_events", {
      event_id: randomUUID(), payment_attempt_id: payment.id, payment_id: payment.external_payment_id,
      kind: "payment.succeeded", amount_vnd: amount, currency: "VND",
      payload: {}, payload_hash: fixtureHash, occurred_at: now,
    }, ["event_id"]);
    return { cinemaId, showtime, ticket, qrToken: credentials.deriveTicketQrToken(ticket.ticket_public_code) };
  }

  beforeAll(async () => {
    for (const key of ["JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET"]) {
      vi.stubEnv(key, randomBytes(32).toString("base64"));
    }
    db = knex({ client: "pg", connection: databaseUrl, pool: { min: 0, max: 6 } });
    const auth = createAuthMiddleware({ db });
    const credentials = createCredentialCrypto();
    const suffix = randomUUID();
    await db.transaction(async (trx) => {
      cinema = await insert(trx, "cinemas", { name: `Operations Core ${suffix}`, address: "Test" });
      const otherCinema = await insert(trx, "cinemas", { name: `Other Operations Core ${suffix}`, address: "Test" });
      movie = await insert(trx, "movies", {
        title: "Operations Core", slug: suffix, synopsis: "", duration_minutes: 90,
        age_rating: "P", release_date: "2026-01-01", status: "now_showing",
      });
      for (const role of ["staff", "manager", "customer"]) {
        const user = await insert(trx, "users", {
          role, cinema_id: role === "customer" ? null : cinema.id,
          email: `${role}-${suffix}@example.test`, full_name: role,
          password_hash: "integration-fixture", email_verified_at: new Date(),
        });
        actors[role] = { user, token: await auth.issueAccessToken(user) };
      }
      const { rows: [{ now, today }] } = await trx.raw(
        "SELECT now() AS now, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS today",
      );
      reportDate = today;
      const customer = actors.customer.user;
      local = await seedPaidTicket(trx, { cinemaId: cinema.id, customer, now, amount: ticketPrice, credentials });
      other = await seedPaidTicket(trx, { cinemaId: otherCinema.id, customer, now, amount: 120_000, credentials });
    });
  });

  beforeEach(() => {
    api = request(createApp({
      serviceName: "operations-reporting-core-test", logLevel: "silent", webOrigin,
      ...createCoreRoutes({ db, config: { webOrigin } }),
    }));
  });

  afterEach(async () => {
    await db.transaction(async (trx) => {
      await table("ticket_check_ins", trx).where({ ticket_id: local.ticket.id }).delete();
      await table("tickets", trx).where({ id: local.ticket.id }).update({ status: "valid" });
    });
  });

  afterAll(async () => {
    try {
      if (db) {
        await db.transaction(async (trx) => {
          const ticketIds = seeded.filter(({ name }) => name === "tickets").map(({ where }) => where.id);
          await table("ticket_check_ins", trx).whereIn("ticket_id", ticketIds).delete();
          for (const { name, where } of seeded.reverse()) await table(name, trx).where(where).delete();
        });
      }
    } finally {
      vi.unstubAllEnvs();
      await db?.destroy();
    }
  });

  function call(method, path, role) {
    const req = api[method](`/api/v1${path}`);
    return role ? req.set("Authorization", `Bearer ${actors[role].token}`) : req;
  }

  function attendees(role, showtime = local.showtime) {
    return call("get", `/operations/showtimes/${showtime.id}/attendees`, role);
  }

  function checkIn(role, qrToken = local.qrToken) {
    return call("post", checkInPath, role).send({ qrToken });
  }

  function sales(role, filters = {}) {
    return call("get", salesPath, role).query({
      fromDate: reportDate, toDate: reportDate, movieId: movie.id, groupBy: "cinema",
      ...filters,
    });
  }

  function checkInRows(ticketId = local.ticket.id) {
    return table("ticket_check_ins").where({ ticket_id: ticketId });
  }

  test("staff can view attendees at their cinema (200)", async () => {
    const { body: { data } } = await attendees("staff").expect(200);
    expect(data).toEqual({
      items: [{
        ticketId: local.ticket.id, seatLabel: "A1", status: "valid",
        contactNameMasked: "Linh N***", checkedInAt: null,
      }],
      pagination: { page: 1, pageSize: 20, total: 1 },
    });
  });

  test("staff cannot view attendees at another cinema (404)", async () => {
    const response = await attendees("staff", other.showtime).expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("staff can check in a valid ticket (201)", async () => {
    const { body: { data } } = await checkIn("staff").expect(201);
    expect(data).toMatchObject({ ticketId: local.ticket.id, seatLabel: "A1", checkedInAt: expect.any(String) });
    expect(await checkInRows()).toMatchObject([{
      staff_id: actors.staff.user.id, checked_in_at: new Date(data.checkedInAt),
    }]);
    expect(await table("tickets").where({ id: local.ticket.id }).first()).toMatchObject({ status: "checked_in" });
  });

  test("staff cannot check in a valid ticket from another cinema (404)", async () => {
    const response = await checkIn("staff", other.qrToken).expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(await checkInRows(other.ticket.id)).toHaveLength(0);
    expect(await table("tickets").where({ id: other.ticket.id }).first()).toMatchObject({ status: "valid" });
  });

  test("checking in an already used ticket returns 409 without recording it twice", async () => {
    await checkIn("staff").expect(201);
    const duplicate = await checkIn("staff").expect(409);
    expect(duplicate.body.error.code).toBe("TICKET_ALREADY_USED");
    expect(await checkInRows()).toHaveLength(1);
  });

  test("manager sees sales revenue for their own cinema (200)", async () => {
    const { body: { data } } = await sales("manager").expect(200);
    expect(data.groupBy).toBe("cinema");
    expect(data.items).toMatchObject([{ cinemaId: cinema.id, ticketRevenueVnd: ticketPrice }]);
    expect(data.totals).toMatchObject({
      netRevenueVnd: ticketPrice, ticketRevenueVnd: ticketPrice, comboRevenueVnd: 0,
      issuedTicketCount: 1, activeTicketCount: 1, capacity: 1,
    });
    expect(data.pagination.total).toBe(1);
  });

  test("manager cannot explicitly request sales for another cinema (403)", async () => {
    const response = await sales("manager", { cinemaId: other.cinemaId }).expect(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  test("staff cannot view sales reports (403)", async () => {
    const response = await sales("staff").expect(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  describe.each([
    ["attendees", attendees],
    ["ticket check-in", checkIn],
    ["sales report", sales],
  ])("%s authorization", (_name, submit) => {
    test("rejects a customer (403)", async () => {
      const response = await submit("customer").expect(403);
      expect(response.body.error.code).toBe("FORBIDDEN");
    });

    test("requires a JWT (401)", async () => {
      const response = await submit().expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });
  });

  test("the Core check-in IP limiter blocks the 61st request (429)", async () => {
    for (let count = 0; count < 60; count++) await checkIn().expect(401);

    const response = await checkIn("staff").expect(429);
    expect(response.body.error.code).toBe("RATE_LIMITED");
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    expect(await checkInRows()).toHaveLength(0);
  });

  test("runtime Swagger documents all three operations (200)", async () => {
    const spec = await api.get("/openapi.json").expect(200).expect("Content-Type", /json/);
    const docs = await api.get("/docs/").expect(200).expect("Content-Type", /html/);
    expect(docs.text).toContain('src="./swagger-ui-init.js"');
    const init = await api.get("/docs/swagger-ui-init.js").expect(200).expect("Content-Type", /javascript/);
    const operations = [
      ["/operations/showtimes/{showtimeId}/attendees", "get", "get_operations_showtimes_showtimeId_attendees", "200"],
      [checkInPath, "post", "post_ticket_check_ins", "201"],
      [salesPath, "get", "get_operations_reports_sales", "200"],
    ];
    for (const [path, method, operationId, status] of operations) {
      const operation = spec.body.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      expect(operation.responses[status]).toBeDefined();
      expect(init.text).toContain(`"operationId": "${operationId}"`);
    }
  });
});
