import { randomBytes, randomUUID } from "node:crypto";
import knex from "knex";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createCoreRoutes } from "../src/app.js";
import { createAuthMiddleware, readAccessConfig } from "../src/modules/auth/middleware.js";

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
const contact = { name: "Linh Nguyen", email: "linh.nguyen@example.test", phone: "0901234567" };
const availableSeat = { status: "available", hold_id: null, hold_expires_at: null, booking_id: null };

describe.skipIf(!databaseUrl)("Booking Core on PostgreSQL", () => {
  let db;
  let fixtures;
  let showtime;
  let api;
  let customerTokens;
  let invalidToken;

  function table(name, connection = db) {
    return connection.withSchema("cinema_core").from(name);
  }

  async function insert(trx, name, values) {
    const [row] = await table(name, trx).insert(values).returning("*");
    return row;
  }

  beforeAll(async () => {
    for (const name of ["JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET"]) {
      vi.stubEnv(name, randomBytes(32).toString("base64"));
    }
    db = knex({ client: "pg", connection: databaseUrl, pool: { min: 0, max: 6 } });
    fixtures = await db.transaction(async (trx) => {
      const suffix = randomUUID();
      const cinema = await insert(trx, "cinemas", { name: `Booking Core ${suffix}`, address: "Test" });
      const auditorium = await insert(trx, "auditoriums", { cinema_id: cinema.id, name: "Room A" });
      const movie = await insert(trx, "movies", {
        title: "Booking Core", slug: suffix, synopsis: "", duration_minutes: 90,
        age_rating: "P", release_date: "2026-01-01", status: "now_showing",
      });
      const seats = [];
      for (const [number, kind, amount] of [[1, "standard", ticketPrice], [2, "vip", 0]]) {
        seats.push(await insert(trx, "seats", {
          auditorium_id: auditorium.id, row_label: "A", seat_number: number, kind, x: number, y: 1,
        }));
        await insert(trx, "price_rules", {
          cinema_id: cinema.id, format: "2D", seat_kind: kind, amount_vnd: amount,
        });
      }
      const customers = [];
      for (const name of ["Owner", "Other"]) {
        customers.push(await insert(trx, "users", {
          role: "customer", email: `${name.toLowerCase()}-${suffix}@example.test`,
          full_name: name, password_hash: "integration-fixture", email_verified_at: new Date(),
        }));
      }
      return { cinema, auditorium, movie, seats, customers };
    });
    const auth = createAuthMiddleware({ db });
    customerTokens = await Promise.all(fixtures.customers.map((user) => auth.issueAccessToken(user)));
    const wrongAccess = readAccessConfig({ ...process.env, JWT_ACCESS_SECRET: randomBytes(32).toString("base64") });
    invalidToken = await createAuthMiddleware({ db, access: wrongAccess }).issueAccessToken(fixtures.customers[0]);
  });

  beforeEach(async () => {
    showtime = await db.transaction(async (trx) => {
      const { auditorium, movie, seats } = fixtures;
      const show = await insert(trx, "showtimes", {
        movie_id: movie.id, auditorium_id: auditorium.id, format: "2D", status: "on_sale",
        starts_at: trx.raw("clock_timestamp() + interval '4 hours'"),
        ends_at: trx.raw("clock_timestamp() + interval '5 hours 30 minutes'"),
      });
      await table("showtime_seats", trx).insert(seats.map((seat) => ({
        showtime_id: show.id, seat_id: seat.id, auditorium_id: auditorium.id,
        row_label: seat.row_label, seat_number: seat.seat_number, segment_no: 1,
        seat_kind: seat.kind, x: seat.x, y: seat.y,
      })));
      return show;
    });
    api = request(createApp({
      serviceName: "booking-core-test", logLevel: "silent", webOrigin,
      ...createCoreRoutes({ db, config: { webOrigin } }),
    }));
  });

  afterEach(async () => {
    if (!showtime) return;
    const showtimeId = showtime.id;
    showtime = undefined;
    await db.transaction(async (trx) => {
      const where = { showtime_id: showtimeId };
      const bookingIds = await table("bookings", trx).where(where).pluck("id");
      await table("outbox_events", trx).where({ kind: "notification.send" })
        .whereIn("dedup_key", bookingIds.map((id) => `ticket_issued:${id}`)).delete();
      await table("tickets", trx).whereIn("booking_id", bookingIds).delete();
      await table("booking_seats", trx).where(where).delete();
      await table("showtime_seats", trx).where(where).delete();
      await table("bookings", trx).where(where).delete();
      await table("seat_holds", trx).where(where).delete();
      await table("showtimes", trx).where({ id: showtimeId }).delete();
    });
  });

  afterAll(async () => {
    try {
      if (fixtures) {
        const { auditorium, cinema, movie, customers } = fixtures;
        await db.transaction(async (trx) => {
          await table("users", trx).whereIn("id", customers.map(({ id }) => id)).delete();
          await table("seats", trx).where({ auditorium_id: auditorium.id }).delete();
          await table("price_rules", trx).where({ cinema_id: cinema.id }).delete();
          await table("auditoriums", trx).where({ id: auditorium.id }).delete();
          await table("movies", trx).where({ id: movie.id }).delete();
          await table("cinemas", trx).where({ id: cinema.id }).delete();
        });
      }
    } finally {
      vi.unstubAllEnvs();
      await db?.destroy();
    }
  });

  function createHold(seatId = fixtures.seats[0].id, { token } = {}) {
    const call = api.post(`/api/v1/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", randomUUID())
      .set("X-Guest-Session", randomUUID());
    if (token) call.set("Authorization", `Bearer ${token}`);
    return call.send({ seatIds: [seatId] });
  }

  function createBooking(hold, { token, holdToken = hold.holdToken } = {}) {
    const call = api.post("/api/v1/bookings");
    if (token) call.set("Authorization", `Bearer ${token}`);
    else call.set("X-Hold-Token", holdToken);
    return call.send({ holdId: hold.id, holdVersion: hold.version, contact });
  }

  async function bookAsGuest() {
    const { body: { data: hold } } = await createHold().expect(201);
    const { body: { data } } = await createBooking(hold).expect(201);
    return data;
  }

  function lookup(bookingCode) {
    return api.post("/api/v1/bookings/lookup").send({ bookingCode });
  }

  function seatState(seatId = fixtures.seats[0].id) {
    return table("showtime_seats").where({ showtime_id: showtime.id, seat_id: seatId }).first();
  }

  async function setHoldExpiry(holdId, interval) {
    return db.transaction(async (trx) => {
      const [{ expires_at: expiresAt }] = await table("seat_holds", trx).where({ id: holdId })
        .update({ expires_at: trx.raw("clock_timestamp() + ?::interval", [interval]) }).returning("expires_at");
      await table("showtime_seats", trx).where({ showtime_id: showtime.id, hold_id: holdId })
        .update({ hold_expires_at: expiresAt });
      return expiresAt;
    });
  }

  describe("seat holds", () => {
    test("creates a guest hold and reserves the seat (201)", async () => {
      const seatId = fixtures.seats[0].id;
      const { body: { data } } = await createHold(seatId).expect(201);
      expect(data).toMatchObject({
        showtimeId: showtime.id, seatIds: [seatId], version: 1, holdToken: expect.any(String),
      });
      expect(await table("seat_holds").where({ id: data.id }).first()).toMatchObject({
        showtime_id: showtime.id, status: "active", customer_id: null, expires_at: new Date(data.expiresAt),
      });
      expect(await seatState()).toMatchObject({
        status: "held", hold_id: data.id, hold_expires_at: new Date(data.expiresAt),
      });
    });

    test("allows only one of two guests competing for the same seat (201 and 409)", async () => {
      const responses = await Promise.all([createHold(), createHold()]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
      const winner = responses.find(({ status }) => status === 201).body.data;
      expect(responses.find(({ status }) => status === 409).body.error.code).toBe("SEAT_UNAVAILABLE");
      expect(await table("seat_holds").where({ showtime_id: showtime.id }).pluck("id")).toEqual([winner.id]);
      expect(await seatState()).toMatchObject({ status: "held", hold_id: winner.id });
    });

    test("changes seats without extending the hold TTL", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const expiresAt = await setHoldExpiry(hold.id, "2 minutes");
      const nextSeat = fixtures.seats[1].id;
      const { body: { data } } = await api.patch(`/api/v1/holds/${hold.id}`)
        .set("X-Hold-Token", hold.holdToken).send({ seatIds: [nextSeat], expectedVersion: hold.version }).expect(200);

      expect(data).toMatchObject({ seatIds: [nextSeat], version: 2, expiresAt: expiresAt.toISOString() });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ version: 2, expires_at: expiresAt });
      expect(await seatState()).toMatchObject(availableSeat);
      expect(await seatState(nextSeat)).toMatchObject({ status: "held", hold_id: hold.id, hold_expires_at: expiresAt });
    });

    test("releases a guest hold and returns the seat", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const { body: { data } } = await api.delete(`/api/v1/holds/${hold.id}`)
        .set("X-Hold-Token", hold.holdToken).expect(200);
      expect(data).toEqual({ id: hold.id, status: "released" });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "released" });
      expect(await seatState()).toMatchObject(availableSeat);
    });

    test("rejects checkout of an expired hold and allows the seat to be held again", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      await setHoldExpiry(hold.id, "-1 minute");

      const expired = await createBooking(hold).expect(409);
      expect(expired.body.error.code).toBe("HOLD_EXPIRED");
      expect(await table("bookings").where({ hold_id: hold.id })).toHaveLength(0);

      const { body: { data: replacement } } = await createHold().expect(201);
      expect(replacement.id).not.toBe(hold.id);
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "expired" });
      expect(await seatState()).toMatchObject({ status: "held", hold_id: replacement.id });
    });
  });

  describe("bookings", () => {
    test("creates a pending booking from a guest hold (201)", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const { body: { data } } = await createBooking(hold).expect(201);

      expect(data).toMatchObject({
        status: "pending_payment", paymentRequired: true, totalVnd: ticketPrice, bookingCode: expect.any(String),
      });
      expect(await table("bookings").where({ id: data.id }).first()).toMatchObject({
        hold_id: hold.id, showtime_id: showtime.id, status: "pending_payment",
      });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "converted" });
      expect(await seatState()).toMatchObject({ status: "held", booking_id: data.id });
    });

    test("replays concurrent checkout requests as a single booking", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const [first, second] = await Promise.all([
        createBooking(hold).expect(201),
        createBooking(hold).expect(201),
      ]);
      expect(second.body.data).toEqual(first.body.data);
      const bookingId = first.body.data.id;
      expect(await table("bookings").where({ showtime_id: showtime.id }).pluck("id")).toEqual([bookingId]);
      expect(await table("booking_seats").where({ booking_id: bookingId }).pluck("seat_id")).toEqual(hold.seatIds);
    });

    test("issues a valid ticket immediately for a zero-VND booking", async () => {
      const freeSeat = fixtures.seats[1].id;
      const { body: { data: hold } } = await createHold(freeSeat).expect(201);
      const { body: { data } } = await createBooking(hold).expect(201);

      expect(data).toMatchObject({ status: "confirmed", totalVnd: 0, paymentRequired: false });
      expect(data.tickets).toEqual([{
        id: expect.any(String), seatLabel: "A2", status: "valid", qrToken: expect.stringMatching(/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/),
      }]);
      expect(await table("bookings").where({ id: data.id }).first()).toMatchObject({ status: "confirmed" });
      expect(await table("tickets").where({ booking_id: data.id }).select("id", "seat_id", "status")).toEqual([
        { id: data.tickets[0].id, seat_id: freeSeat, status: "valid" },
      ]);
      expect(await table("payment_attempts").where({ booking_id: data.id })).toHaveLength(0);
      expect(await seatState(freeSeat)).toMatchObject({ status: "sold", booking_id: data.id });
    });

    test("queues one ticket_issued notification for a free booking, including checkout replay", async () => {
      const { body: { data: hold } } = await createHold(fixtures.seats[1].id).expect(201);
      const { body: { data: booking } } = await createBooking(hold).expect(201);
      expect(booking).toMatchObject({ status: "confirmed", totalVnd: 0 });
      const [ticket] = booking.tickets;

      const notifications = () => table("outbox_events")
        .where({ kind: "notification.send" }).whereRaw("payload->>'bookingId' = ?", [booking.id]);
      const queued = await notifications();
      expect(queued).toHaveLength(1);
      expect(queued[0]).toMatchObject({
        dedup_key: `ticket_issued:${booking.id}`, status: "pending", attempts: 0,
      });
      expect(queued[0].payload).toEqual({
        template: "ticket_issued", bookingId: booking.id, recipient: contact.email, isGuest: true,
        tickets: [{ ticketId: ticket.id, seatLabel: ticket.seatLabel }],
      });

      const replay = await createBooking(hold).expect(201);
      expect(replay.body.data).toEqual(booking);
      expect(await notifications()).toEqual(queued);
    });

    test("looks up the correct guest booking by bookingCode", async () => {
      const booking = await bookAsGuest();
      const { body: { data } } = await lookup(booking.bookingCode).expect(200);
      expect(data).toMatchObject({
        id: booking.id, showtimeId: showtime.id, status: booking.status, totalVnd: booking.totalVnd, seats: booking.seats,
      });
      expect((await lookup(randomUUID()).expect(404)).body.error.code).toBe("NOT_FOUND");
    });

    test("cancels an unpaid booking and makes the seat bookable again", async () => {
      const booking = await bookAsGuest();
      expect(booking.status).toBe("pending_payment");
      const { body: { data } } = await api.post(`/api/v1/bookings/${booking.id}/cancellations`)
        .set("X-Booking-Code", booking.bookingCode).expect(200);
      expect(data).toMatchObject({ status: "cancelled" });
      expect(await table("bookings").where({ id: booking.id }).first()).toMatchObject({ status: "cancelled" });
      expect(await seatState()).toMatchObject(availableSeat);
      await createHold().expect(201);
    });
  });

  describe("Core security", () => {
    test("rejects a JWT with an invalid signature (401)", async () => {
      const response = await createHold(fixtures.seats[0].id, { token: invalidToken }).expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
      expect(await seatState()).toMatchObject(availableSeat);
      expect(await table("seat_holds").where({ showtime_id: showtime.id })).toHaveLength(0);
    });

    test("returns 404 when another customer requests the owner's booking", async () => {
      const [owner, other] = customerTokens;
      const { body: { data: hold } } = await createHold(fixtures.seats[0].id, { token: owner }).expect(201);
      const { body: { data: booking } } = await createBooking(hold, { token: owner }).expect(201);
      const path = `/api/v1/bookings/${booking.id}`;

      const allowed = await api.get(path).set("Authorization", `Bearer ${owner}`).expect(200);
      expect(allowed.body.data.id).toBe(booking.id);
      const denied = await api.get(path).set("Authorization", `Bearer ${other}`).expect(404);
      expect(denied.body.error.code).toBe("NOT_FOUND");
    });

    test("returns 404 when a guest tries to check out with the wrong holdToken", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const denied = await createBooking(hold, { holdToken: randomUUID() }).expect(404);
      expect(denied.body.error.code).toBe("NOT_FOUND");
      expect(await table("bookings").where({ hold_id: hold.id })).toHaveLength(0);
      expect(await seatState()).toMatchObject({ status: "held", hold_id: hold.id, booking_id: null });
    });

    test("masks personal information in the guest lookup response", async () => {
      const booking = await bookAsGuest();
      const response = await lookup(booking.bookingCode).expect(200);
      expect(response.body.data.contact).toEqual({ name: "Linh N***", email: "l***@example.test", phone: "******4567" });
      for (const value of Object.values(contact)) expect(response.text).not.toContain(value);
    });

    test("rate-limits booking lookups on the Core Router (429)", async () => {
      const booking = await bookAsGuest();
      for (let count = 0; count < 10; count++) await lookup(booking.bookingCode).expect(200);

      const blocked = await lookup(booking.bookingCode).expect(429);
      expect(blocked.body.error.code).toBe("RATE_LIMITED");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    });
  });

  test("serves the live Booking OpenAPI contract and loads it in Swagger UI", async () => {
    const spec = await api.get("/openapi.json").expect(200).expect("Content-Type", /json/);
    expect(spec.body.servers).toContainEqual({ url: "/api/v1" });
    const operations = [
      ["/showtimes/{showtimeId}/holds", "post", "post_showtimes_showtimeId_holds", "201"],
      ["/holds/{holdId}", "patch", "patch_holds_holdId", "200"],
      ["/holds/{holdId}", "delete", "delete_holds_holdId", "200"],
      ["/bookings", "post", "post_bookings", "201"],
      ["/bookings/lookup", "post", "post_bookings_lookup", "200"],
      ["/bookings/{bookingId}", "get", "get_bookings_bookingId", "200"],
      ["/bookings/{bookingId}/cancellations", "post", "post_bookings_bookingId_cancellations", "200"],
    ];

    const docs = await api.get("/docs/").expect(200).expect("Content-Type", /html/);
    expect(docs.text).toContain('id="swagger-ui"');
    expect(docs.text).toContain('src="./swagger-ui-init.js"');
    const init = await api.get("/docs/swagger-ui-init.js").expect(200).expect("Content-Type", /javascript/);
    for (const [path, method, operationId, status] of operations) {
      const operation = spec.body.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      expect(operation.responses[status]).toBeDefined();
      expect(init.text).toContain(`"operationId": "${operationId}"`);
    }
  });
});
