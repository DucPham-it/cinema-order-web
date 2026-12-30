import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { Router } from "express";
import knex from "knex";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createWebhookSender } from "../../payment/src/modules/webhooks/service.js";
import { authorize, createAuthMiddleware, readAccessConfig } from "../src/modules/auth/middleware.js";
import { createBookingModule } from "../src/modules/booking/routes.js";
import { createCatalogRepository } from "../src/modules/catalog/repository.js";
import { createCatalogAdminRouter, createCatalogRouter } from "../src/modules/catalog/routes.js";
import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createOperationsRouter } from "../src/modules/operations/routes.js";
import { createPaymentEventRouter, paymentEventPath } from "../src/modules/payment-events/routes.js";
import { createReportingRouter } from "../src/modules/reporting/routes.js";
import { createShowtimesRepository } from "../src/modules/showtimes/repository.js";
import { createShowtimesRouter } from "../src/modules/showtimes/routes.js";
import { createShowtimesService } from "../src/modules/showtimes/service.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["localhost", "127.0.0.1"].includes(url.hostname)
      || !url.pathname.endsWith("_test")) throw new Error("Use a dedicated local PostgreSQL test database");
}

describe.skipIf(!databaseUrl)("Catalog, showtimes and operations on PostgreSQL and HTTP", () => {
  const env = {
    JWT_ACCESS_SECRET: randomBytes(32).toString("base64"),
    CORE_CREDENTIAL_KEY: randomBytes(32).toString("base64"),
    TICKET_SECRET: randomBytes(32).toString("base64"),
  };
  const crypto = createCredentialCrypto(env);
  const hash = "d".repeat(64);
  const suffix = randomUUID();
  const seeded = [];
  const actors = {};
  let db;
  let app;
  let server;
  let deliverPaymentEvent;
  let cinema;
  let other;
  let movie;
  let show;
  let outside;
  let first;
  let second;
  let payment;
  let date;
  let handlePaymentEvent;

  function table(name) {
    return db.withSchema("cinema_core").from(name);
  }

  async function insert(name, values, identity = "id") {
    const [row] = await table(name).insert(values).returning("*");
    seeded.push({ name, where: Object.fromEntries([identity].flat().map((key) => [key, row[key]])) });
    return row;
  }

  async function schedule(room, startsAt) {
    return insert("showtimes", {
      movie_id: movie.id, auditorium_id: room.id, format: "2D", status: "on_sale",
      starts_at: startsAt, ends_at: new Date(startsAt.getTime() + 90 * 60_000),
    });
  }

  async function issue(showtime, room, user, number, amount, status = "confirmed") {
    const confirmed = status === "confirmed";
    const hold = await insert("seat_holds", {
      showtime_id: showtime.id, customer_id: user.id, expires_at: showtime.starts_at, status: "converted",
      actor_key: "customer:" + user.id, create_key: randomUUID(), create_hash: hash,
    });
    const booking = await insert("bookings", {
      showtime_id: showtime.id, hold_id: hold.id, user_id: user.id, status,
      contact_name: "Khách Nguyễn", contact_email: user.email, contact_phone: "0900000000",
      total_vnd: amount, expires_at: showtime.starts_at, confirmed_at: confirmed ? new Date() : null,
    });
    const seat = await insert("seats", {
      auditorium_id: room.id, row_label: "A", seat_number: number, kind: "standard", x: number, y: 1,
    });
    await insert("showtime_seats", {
      showtime_id: showtime.id, seat_id: seat.id, auditorium_id: room.id, row_label: "A",
      seat_number: number, segment_no: 1, seat_kind: "standard", x: number, y: 1,
      status: confirmed ? "sold" : "available", booking_id: confirmed ? booking.id : null,
    }, ["showtime_id", "seat_id"]);
    await insert("booking_seats", {
      booking_id: booking.id, showtime_id: showtime.id, seat_id: seat.id, seat_label: "A" + number,
      seat_kind: "standard", price_vnd: amount ? 80000 : 0,
    }, ["booking_id", "seat_id"]);
    if (!confirmed) return { booking };
    const ticket = await insert("tickets", { booking_id: booking.id, seat_id: seat.id, ticket_public_code: crypto.issueTicketPublicCode() });
    return { booking, ticket, code: crypto.deriveTicketQrToken(ticket.ticket_public_code) };
  }

  beforeAll(async () => {
    db = knex({ client: "pg", connection: databaseUrl, pool: { min: 0, max: 8 } });
    cinema = await insert("cinemas", { name: "Catalog Operations " + suffix, address: "Test" });
    other = await insert("cinemas", { name: "Catalog Operations other " + suffix, address: "Test" });
    const room = await insert("auditoriums", { cinema_id: cinema.id, name: "A" });
    const roomB = await insert("auditoriums", { cinema_id: other.id, name: "B" });
    movie = await insert("movies", {
      title: "Catalog Operations", slug: suffix, synopsis: "", duration_minutes: 90,
      age_rating: "P", release_date: "2026-01-01", status: "now_showing",
    });
    const auth = createAuthMiddleware({ db, access: readAccessConfig(env) });
    for (const [name, role, cinemaId] of [
      ["staff", "staff", cinema.id], ["otherStaff", "staff", other.id],
      ["manager", "manager", cinema.id], ["admin", "admin", null], ["customer", "customer", null],
    ]) {
      const row = await insert("users", {
        role, cinema_id: cinemaId, email: name.toLowerCase() + suffix + "@example.test",
        full_name: name, password_hash: "integration-fixture", email_verified_at: new Date(),
      });
      actors[name] = { row, token: await auth.issueAccessToken(row) };
    }
    const { rows: [{ now, today }] } = await db.raw(
      "SELECT clock_timestamp() AS now, to_char(clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS today",
    );
    date = today;
    show = await schedule(room, now);
    outside = await schedule(roomB, new Date(now.getTime() + 90 * 60_000));
    first = await issue(show, room, actors.customer.row, 1, 100000);
    second = await issue(outside, roomB, actors.customer.row, 1, 0);
    const extraSeat = await insert("seats", {
      auditorium_id: roomB.id, row_label: "A", seat_number: 2, kind: "standard", x: 2, y: 1,
    });
    await insert("showtime_seats", {
      showtime_id: outside.id, seat_id: extraSeat.id, auditorium_id: roomB.id, row_label: "A",
      seat_number: 2, segment_no: 1, seat_kind: "standard", x: 2, y: 1,
    }, ["showtime_id", "seat_id"]);
    const combo = await insert("combos", { cinema_id: cinema.id, name: "Popcorn", price_vnd: 10000 });
    await insert("booking_combos", {
      booking_id: first.booking.id, combo_id: combo.id, name: combo.name, unit_price_vnd: 10000, quantity: 2,
    }, ["booking_id", "combo_id"]);
    payment = await insert("payment_attempts", {
      booking_id: first.booking.id, external_payment_id: randomUUID(),
      amount_vnd: 100000, status: "succeeded", confirmed_for_booking: true,
    });
    const event = {
      event_id: randomUUID(), payment_attempt_id: payment.id, payment_id: payment.external_payment_id,
      kind: "payment.succeeded", payload: {}, payload_hash: hash, amount_vnd: 100000, occurred_at: now,
    };
    await insert("processed_payment_events", event, "event_id");
    const apiRouter = Router();
    apiRouter.use(createOperationsRouter({ db, auth, credentials: crypto }));
    apiRouter.use(createReportingRouter({ db, auth }));
    const booking = createBookingModule({ db, auth, env });
    handlePaymentEvent = booking.handlePaymentEvent;
    apiRouter.use(booking.router);
    const catalog = createCatalogRepository(db);
    apiRouter.use(createCatalogRouter(catalog));
    apiRouter.use("/admin", auth.authenticate, authorize("admin"));
    apiRouter.use(createCatalogAdminRouter(catalog));
    const showtimes = createShowtimesRepository(db);
    apiRouter.use("/operations/showtimes", auth.authenticate);
    apiRouter.use(createShowtimesRouter(createShowtimesService(showtimes), showtimes));
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const webhookConfig = {
      apiKey: randomBytes(32).toString("hex"), secret: randomBytes(32).toString("hex"), issuer: "cinema-services",
    };
    const paymentEvents = createPaymentEventRouter({ ...webhookConfig, publicKey, handlePaymentEvent });
    app = createApp({ serviceName: "catalog-operations-test", logLevel: "silent", apiRouter, beforeApi: [paymentEvents] });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const sendWebhook = createWebhookSender({
      ...webhookConfig, privateKey, url: `http://127.0.0.1:${server.address().port}/api/v1${paymentEventPath}`,
    });
    deliverPaymentEvent = (event) => sendWebhook(Buffer.from(JSON.stringify(event)), event.eventId);
  });

  afterAll(async () => {
    if (!db) return;
    try {
      if (server) await new Promise((resolve) => server.close(resolve));
      const tickets = seeded.filter(({ name }) => name === "tickets").map(({ where }) => where.id);
      if (tickets.length) await table("ticket_check_ins").whereIn("ticket_id", tickets).delete();
      for (const { name, where } of seeded.reverse()) await table(name).where(where).delete();
    } finally {
      await db.destroy();
    }
  });

  function call(method, path, actor) {
    const req = request(app)[method]("/api/v1" + path);
    return actor ? req.set("Authorization", "Bearer " + actors[actor].token) : req;
  }

  test("on-sale inventory keeps its active price when an admin edits or deletes the rule", async () => {
    const rule = await insert("price_rules", { cinema_id: other.id, format: "2D", seat_kind: "standard", amount_vnd: 100 });
    const path = "/admin/price-rules/" + rule.id;
    const body = { cinemaId: other.id, format: "2D", seatKind: "standard", active: true, amountVnd: 0 };
    await call("put", path, "admin").send(body).expect(200);
    const detail = await call("get", path, "admin").expect(200);
    expect(detail.body.data).toMatchObject({ id: rule.id, amountVnd: 0 });
    const list = await call("get", "/admin/price-rules", "admin").query({ cinemaId: other.id }).expect(200);
    expect(list.body.data.items).toMatchObject([{ id: rule.id, cinemaId: other.id, amountVnd: 0 }]);
    for (const change of [{ active: false }, { cinemaId: cinema.id }, { format: "3D" }, { seatKind: "vip" }]) {
      await call("put", path, "admin").send({ ...body, ...change }).expect(409);
    }
    await call("delete", path, "admin").expect(409);
    expect(await table("price_rules").where({ id: rule.id }).first()).toMatchObject({ active: true, amount_vnd: "0" });
  });

  test("operations showtime list returns room names and preserves role cinema scope", async () => {
    const list = (actor, query = {}) => call("get", "/operations/showtimes", actor).query(query);
    const staff = (await list("staff").expect(200)).body.data;
    expect(staff.items).toHaveLength(1);
    expect(staff.items[0]).toMatchObject({ cinemaId: cinema.id, auditoriumName: "A" });
    await list("staff", { cinemaId: other.id }).expect(403);

    const manager = (await list("manager").expect(200)).body.data;
    expect(manager.items).toHaveLength(1);
    expect(manager.items[0]).toMatchObject({ cinemaId: cinema.id, auditoriumName: "A" });
    await list("manager", { cinemaId: other.id }).expect(403);

    const otherStaff = (await list("otherStaff").expect(200)).body.data;
    expect(otherStaff.items).toHaveLength(1);
    expect(otherStaff.items[0]).toMatchObject({ cinemaId: other.id, auditoriumName: "B" });

    const admin = (await list("admin").expect(200)).body.data;
    expect(admin.items.map(({ cinemaId, auditoriumName }) => [cinemaId, auditoriumName])).toEqual(expect.arrayContaining([
      [cinema.id, "A"], [other.id, "B"],
    ]));
    const adminFiltered = (await list("admin", { cinemaId: other.id }).expect(200)).body.data;
    expect(adminFiltered.items.map(({ cinemaId, auditoriumName }) => [cinemaId, auditoriumName])).toEqual([[other.id, "B"]]);
  });

  test("price routes reject non-number values that coerce to zero", async () => {
    const invalidValues = [null, "", false, "0"];
    const priceRule = {
      cinemaId: cinema.id, format: "2D", seatKind: "standard", active: true, amountVnd: 0,
    };
    const combo = { cinemaId: cinema.id, name: "Type boundary " + suffix, active: true, priceVnd: 0 };
    for (const value of invalidValues) {
      await call("post", "/admin/price-rules", "admin").send({ ...priceRule, amountVnd: value }).expect(422);
      await call("post", "/admin/combos", "admin").send({ ...combo, priceVnd: value }).expect(422);
    }
  });

  test("attendees are masked, paged and cinema-scoped", async () => {
    const path = `/operations/showtimes/${show.id}/attendees`;
    await call("get", path).expect(401);
    await call("get", path, "customer").expect(403);
    await call("get", path, "otherStaff").expect(404);
    const { body } = await call("get", path, "staff").expect(200);
    expect(body.data).toEqual({
      items: [{ ticketId: first.ticket.id, seatLabel: "A1", status: "valid", contactNameMasked: "Khách N***", checkedInAt: null }],
      pagination: { page: 1, pageSize: 20, total: 1 },
    });
    expect((await call("get", path + "?page=2", "admin").expect(200)).body.data.items).toEqual([]);
  });

  test("only combos without a booking reference can move to another cinema", async () => {
    const booked = await table("combos").where({ cinema_id: cinema.id, name: "Popcorn" }).first();
    const body = { cinemaId: other.id, name: booked.name, priceVnd: 10000, active: true };
    const update = (id, values) => call("put", "/admin/combos/" + id, "admin").send(values);
    const conflict = await update(booked.id, body).expect(409);
    expect(conflict.body.error.code).toBe("RESOURCE_REFERENCED");
    await update(booked.id, { ...body, cinemaId: cinema.id }).expect(200);
    const free = await insert("combos", { cinema_id: cinema.id, name: "Movable", price_vnd: 0 });
    const detail = await call("get", "/admin/combos/" + free.id, "admin").expect(200);
    expect(detail.body.data).toMatchObject({ priceVnd: 0 });
    const list = await call("get", "/admin/combos", "admin").query({ cinemaId: other.id }).expect(200);
    expect(list.body.data.items).toEqual([]);
    await update(free.id, { ...body, name: free.name }).expect(200);
    expect(await table("combos").where({ id: free.id }).first("cinema_id")).toEqual({ cinema_id: other.id });
  });
  test("duplicate combo name returns 409", async () => {
  const response = await call("post", "/admin/combos", "admin")
    .send({
      cinemaId: cinema.id,
      name: "Popcorn",
      priceVnd: 10000,
      active: true,
    })
    .expect(409);

  expect(response.body.error.code).toBe("RESOURCE_CONFLICT");
});

  test("cannot delete a referenced combo", async () => {
    const combo = await table("combos")
      .where({ cinema_id: cinema.id, name: "Popcorn" })
      .first();

    const response = await call(
      "delete",
      "/admin/combos/" + combo.id,
      "admin",
    ).expect(409);

    expect(response.body.error.code).toBe("RESOURCE_REFERENCED");

    const existing = await table("combos")
      .where({ id: combo.id })
      .first();

    expect(existing).toBeDefined();
  });
  test("auditorium moves reject missing or inactive destinations and duplicate names", async () => {
    const room = await insert("auditoriums", { cinema_id: cinema.id, name: "Transfer room" });
    const inactive = await insert("cinemas", { name: "Inactive " + suffix, address: "Test", status: "inactive" });
    const path = `/admin/auditoriums/${room.id}`;
    const update = { name: room.name, status: "active" };
    for (const [cinemaId, name, status, code] of [
      [randomUUID(), room.name, 404, "NOT_FOUND"],
      [inactive.id, room.name, 409, "RESOURCE_INACTIVE"],
      [other.id, "B", 409, "RESOURCE_CONFLICT"],
    ]) {
      const result = await call("put", path, "admin").send({ ...update, name, cinemaId }).expect(status);
      expect(result.body.error.code).toBe(code);
      const saved = await table("auditoriums").where({ id: room.id }).first();
      expect(saved).toMatchObject({ cinema_id: cinema.id, name: room.name, status: "active" });
    }
    const moved = await call("put", path, "admin").send({ ...update, cinemaId: other.id }).expect(200);
    expect(moved.body.data).toEqual({ id: room.id, cinemaId: other.id, ...update });
  });

  test("sales counts snapshot seats and splits revenue before paginating groups", async () => {
    const path = `/operations/reports/sales?fromDate=${date}&toDate=${date}&movieId=${movie.id}`;
    await call("get", path, "staff").expect(403);
    await call("get", path + "&cinemaId=" + other.id, "manager").expect(403);
    await call("get", path + "&groupBy=amount", "admin").expect(422);
    await call("get", "/operations/reports/sales?fromDate=0000-01-01&toDate=0000-01-02", "admin").expect(422);
    await call("get", "/operations/reports/sales?fromDate=2026-01-01&toDate=2027-01-02", "admin").expect(422);
    const { data } = (await call("get", path + "&groupBy=cinema&pageSize=1", "admin").expect(200)).body;
    expect(data.items).toHaveLength(1);
    const count = outside.starts_at.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }) === date ? 2 : 1;
    expect(data.pagination.total).toBe(count);
    expect(data.totals).toMatchObject({
      ticketRevenueVnd: 80000, comboRevenueVnd: 20000, netRevenueVnd: 100000,
      issuedTicketCount: count, ticketCount: count, capacity: count === 2 ? 3 : 1,
      occupancyRate: count === 2 ? 2 / 3 : 1,
    });
    const emptyPage = (await call("get", path + "&groupBy=cinema&page=50", "admin").expect(200)).body.data;
    expect(emptyPage.items).toEqual([]);
    expect(emptyPage.totals).toEqual(data.totals);
    const scoped = (await call("get", path, "manager").expect(200)).body.data;
    expect(scoped.totals).toMatchObject({ netRevenueVnd: 100000, activeTicketCount: 1, capacity: 1 });
  });

  test("Manager opens a screening, Customer books, Staff checks in and Manager completes the same screening", async () => {
    const room = await insert("auditoriums", { cinema_id: cinema.id, name: "Lifecycle " + suffix });
    const seat = await insert("seats", {
      auditorium_id: room.id, row_label: "A", seat_number: 1, kind: "standard", x: 1, y: 1,
    });
    const film = await insert("movies", {
      title: "Lifecycle", slug: "lifecycle-" + suffix, synopsis: "", duration_minutes: 90,
      age_rating: "P", release_date: "2026-01-01", status: "now_showing",
    });
    await insert("price_rules", { cinema_id: cinema.id, format: "IMAX", seat_kind: "standard", amount_vnd: 0 });
    const filmPath = "/admin/movies/" + film.id;
    const post = await insert("posts", { author_id: actors.customer.row.id, movie_id: film.id, content: "Test review" });
    const referencedPost = await call("delete", filmPath, "admin").expect(409);
    expect(referencedPost.body.error.code).toBe("RESOURCE_REFERENCED");
    await table("posts").where({ id: post.id }).delete();

    const { data: draft } = (await call("post", "/operations/showtimes", "manager").send({
      movieId: film.id, auditoriumId: room.id, format: "IMAX",
      startsAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    }).expect(201)).body;
    expect(draft).toMatchObject({ status: "draft", cinemaId: cinema.id, auditoriumName: room.name });
    const showtimeId = draft.id;
    const showtimePath = "/operations/showtimes/" + showtimeId;
    seeded.push({ name: "showtimes", where: { id: showtimeId } });
    for (const name of ["seat_holds", "bookings", "showtime_seats", "booking_seats"]) {
      seeded.push({ name, where: { showtime_id: showtimeId } });
    }

    const changeStatus = (status) => call("put", showtimePath + "/status", "manager").send({ status });
    const published = await changeStatus("on_sale").expect(200);
    expect(published.body.data).toMatchObject({ id: showtimeId, status: "on_sale" });
    const blocked = await call("delete", filmPath, "admin").expect(409);
    expect(blocked.body.error.code).toBe("RESOURCE_REFERENCED");

    const { data: hold } = (await call("post", `/showtimes/${showtimeId}/holds`, "customer")
      .set("Idempotency-Key", randomUUID()).send({ seatIds: [seat.id] }).expect(201)).body;
    const { data: booking } = (await call("post", "/bookings", "customer").send({
      holdId: hold.id, holdVersion: hold.version, combos: [],
      contact: { name: "Khách Demo", email: actors.customer.row.email, phone: "0900000000" },
    }).expect(201)).body;
    seeded.push({ name: "outbox_events", where: { dedup_key: "ticket_issued:" + booking.id } });
    const issued = await table("tickets").where({ booking_id: booking.id }).first("id");
    if (issued) seeded.push({ name: "tickets", where: { id: issued.id } });
    expect(booking).toMatchObject({ status: "confirmed", paymentRequired: false, totalVnd: 0 });
    expect(booking.tickets).toHaveLength(1);
    expect(booking.tickets[0]).toMatchObject({ id: issued?.id, status: "valid", qrToken: expect.any(String) });

    const before = await call("get", showtimePath + "/attendees", "staff").expect(200);
    expect(before.body.data.items).toMatchObject([{ contactNameMasked: "Khách D***", status: "valid" }]);
    await call("post", "/ticket-check-ins", "staff").send({ qrToken: booking.tickets[0].qrToken }).expect(201);
    const after = await call("get", showtimePath + "/attendees", "staff").expect(200);
    expect(after.body.data.items).toMatchObject([{ status: "checked_in" }]);

    await changeStatus("started").expect(409);
    // Move only this test screening's time window so the real database clock can drive both transitions.
    const screening = table("showtimes").where({ id: showtimeId });
    await screening.clone().update({
      starts_at: db.raw("now() - interval '1 minute'"), ends_at: db.raw("now() + interval '89 minutes'"),
    });
    expect((await changeStatus("started").expect(200)).body.data).toMatchObject({ id: showtimeId, status: "started" });
    await changeStatus("completed").expect(409);
    await screening.update({
      starts_at: db.raw("now() - interval '91 minutes'"), ends_at: db.raw("now() - interval '1 minute'"),
    });
    expect((await changeStatus("completed").expect(200)).body.data).toMatchObject({ id: showtimeId, status: "completed" });
  });

  test("JWT check-in scope, signatures, window, concurrency and rate limits", async () => {
    const path = "/ticket-check-ins";
    const submit = (actor, qrToken) => call("post", path, actor).send({ qrToken });
    expect((await submit("otherStaff", first.code).expect(404)).body.error)
      .toEqual((await submit("staff", first.code.slice(0, 7) + (first.code.endsWith("A") ? "B" : "A")).expect(404)).body.error);
    expect((await submit("admin", second.code).expect(409)).body.error.code).toBe("CHECK_IN_WINDOW_CLOSED");
    expect(await table("ticket_check_ins").where("ticket_id", second.ticket.id)).toHaveLength(0);
    const raw = ` ${first.code.slice(0, 4).toLowerCase()} - ${first.code.slice(4).toLowerCase()} `;
    const [firstCheck, secondCheck, cancellation] = await Promise.all([
      submit("staff", raw),
      submit("manager", first.code),
      call("post", `/bookings/${first.booking.id}/cancellations`, "customer"),
    ]);
    const responses = [firstCheck, secondCheck];
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(responses.find(({ status }) => status === 409).body.error.code).toBe("TICKET_ALREADY_USED");
    expect(cancellation.body.error.code).toBe("CANCELLATION_NOT_ALLOWED");
    expect((await table("bookings").where("id", first.booking.id).first()).status).toBe("confirmed");
    expect(await table("ticket_check_ins").where("ticket_id", first.ticket.id)).toHaveLength(1);
    for (let i = 0; i < 4; i++) await submit("staff", "!!!!!!!!").expect(422);
    await submit("staff", second.code).expect(429);
    expect(await table("ticket_check_ins").where("ticket_id", second.ticket.id)).toHaveLength(0);
    expect((await table("tickets").where("id", first.ticket.id).first()).status).toBe("checked_in");
  });

  test("signed payment amount and attempt mismatches leave the HTTP report unchanged", async () => {
    const path = `/operations/reports/sales?fromDate=${date}&toDate=${date}&movieId=${movie.id}`;
    const before = (await call("get", path, "manager").expect(200)).body.data;
    expect(before.totals).toMatchObject({ netRevenueVnd: 100000, issuedTicketCount: 1, occupancyRate: 1 });
    const event = {
      type: "payment.succeeded", bookingRef: first.booking.id, attemptRef: payment.id,
      paymentId: payment.external_payment_id, amountVnd: 100000, currency: "VND",
      occurredAt: new Date().toISOString(),
    };
    for (const mismatch of [{ amountVnd: 99999 }, { attemptRef: randomUUID() }]) {
      const eventId = randomUUID();
      expect(await deliverPaymentEvent({ ...event, ...mismatch, eventId })).toBe(409);
      expect(await table("processed_payment_events").where("event_id", eventId)).toHaveLength(0);
      expect((await call("get", path, "manager").expect(200)).body.data).toEqual(before);
    }
  });

  test("check-in refuses a ticket voided by a prior cancellation even during the check-in window", async () => {
    const room = await insert("auditoriums", { cinema_id: cinema.id, name: "Cancelled-ticket room" });
    const showtime = await schedule(room, new Date(Date.now() + 3 * 3600_000));
    const fixture = await issue(showtime, room, actors.customer.row, 1, 0);
    await call("post", `/bookings/${fixture.booking.id}/cancellations`, "customer").expect(200);
    expect((await table("tickets").where({ id: fixture.ticket.id }).first()).status).toBe("void");

    await table("showtimes").where({ id: showtime.id }).update({
      starts_at: db.raw("clock_timestamp() - interval '1 minute'"),
      ends_at: db.raw("clock_timestamp() + interval '89 minutes'"),
      status: "started",
    });
    const result = await call("post", "/ticket-check-ins", "manager").send({ qrToken: fixture.code }).expect(409);
    expect(result.body.error.code).toBe("TICKET_NOT_VALID");
    expect(await table("ticket_check_ins").where({ ticket_id: fixture.ticket.id })).toHaveLength(0);
  });

  test("full cancellation and late-payment refunds balance both snapshots, including callback replay", async () => {
    const room = await insert("auditoriums", { cinema_id: other.id, name: "Refund room" });
    const combo = await insert("combos", { cinema_id: other.id, name: "Refund combo", price_vnd: 10_000 });
    for (const [offset, bookingStatus, reason] of [
      [4, "confirmed", "booking_cancellation"],
      [6, "expired", "late_payment"],
    ]) {
      const showtime = await schedule(room, new Date(Date.now() + offset * 3600_000));
      const fixture = await issue(showtime, room, actors.customer.row, offset, 100000, bookingStatus);
      const { booking } = fixture;
      await insert("booking_combos", {
        booking_id: booking.id, combo_id: combo.id, name: combo.name, unit_price_vnd: 10000, quantity: 2,
      }, ["booking_id", "combo_id"]);
      const attempt = await insert("payment_attempts", {
        booking_id: booking.id, external_payment_id: randomUUID(), amount_vnd: 100000,
        status: bookingStatus === "confirmed" ? "succeeded" : "pending",
      });
      const paid = {
        eventId: randomUUID(), type: "payment.succeeded", bookingRef: booking.id, attemptRef: attempt.id,
        paymentId: attempt.external_payment_id, amountVnd: 100000, currency: "VND", occurredAt: new Date().toISOString(),
      };
      if (bookingStatus === "confirmed") {
        await insert("processed_payment_events", {
          event_id: paid.eventId, payment_attempt_id: attempt.id, payment_id: paid.paymentId,
          kind: paid.type, payload: paid, payload_hash: hash, amount_vnd: paid.amountVnd, occurred_at: paid.occurredAt,
        }, "event_id");
        await call("post", `/bookings/${booking.id}/cancellations`, "customer").expect(202);
      } else {
        await expect(handlePaymentEvent(paid)).resolves.toMatchObject({ outcome: "late_payment_refund_queued" });
        seeded.push({ name: "processed_payment_events", where: { event_id: paid.eventId } });
        await expect(handlePaymentEvent(paid)).resolves.toMatchObject({ duplicate: true });
        expect(await table("tickets").where("booking_id", booking.id)).toHaveLength(0);
      }
      const outbox = await table("outbox_events").where({ kind: "payment.refund", dedup_key: `refund:${reason}:${booking.id}` }).first();
      expect(outbox.payload.reason).toBe(reason);
      seeded.push({ name: "outbox_events", where: { id: outbox.id } });
      const day = showtime.starts_at.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
      const path = `/operations/reports/sales?fromDate=${day}&toDate=${day}&cinemaId=${other.id}&movieId=${movie.id}`;
      const before = (await call("get", path, "admin").expect(200)).body.data;
      expect(before.totals).toMatchObject({ ticketRevenueVnd: 80000, comboRevenueVnd: 20000, netRevenueVnd: 100000 });
      const refund = {
        ...paid, eventId: randomUUID(), type: "refund.succeeded", refundId: randomUUID(), refundRef: outbox.id, reason,
      };
      const mismatched = { ...refund, refundRef: randomUUID() };
      expect(await deliverPaymentEvent(mismatched)).toBe(409);
      expect(await table("processed_payment_events").where({ event_id: mismatched.eventId })).toHaveLength(0);
      expect((await call("get", path, "admin").expect(200)).body.data).toEqual(before);

      expect(await deliverPaymentEvent(refund)).toBe(200);
      seeded.push({ name: "processed_payment_events", where: { event_id: refund.eventId } });
      await expect(handlePaymentEvent(refund)).resolves.toMatchObject({ duplicate: true });
      const after = (await call("get", path, "admin").expect(200)).body.data.totals;
      expect(after).toMatchObject({ ticketRevenueVnd: 0, comboRevenueVnd: 0, netRevenueVnd: 0 });
      expect(after.activeTicketCount).toBe(before.totals.activeTicketCount);
    }
  });

  test("real showtime schedule exclusion, editable draft, zero-price snapshot and protected layout", async () => {
    const room = await insert("auditoriums", { cinema_id: cinema.id, name: "Schedule room" });
    const targetRoom = await insert("auditoriums", { cinema_id: cinema.id, name: "Schedule room B" });
    const seatBody = {
      auditoriumId: room.id, rowLabel: "A", seatNumber: 1, kind: "standard", x: 1, y: 1, isActive: true, segmentNo: 2,
    };
    const seat = (await call("post", "/admin/seats", "admin").send(seatBody).expect(201)).body.data;
    seeded.push({ name: "seats", where: { id: seat.id } });
    expect(seat.segmentNo).toBe(2);
    const rooms = await call("get", "/admin/auditoriums", "admin").query({ cinemaId: other.id }).expect(200);
    expect(rooms.body.data.items.length).toBeGreaterThan(0);
    expect(rooms.body.data.items.every((room) => room.cinemaId === other.id)).toBe(true);
    const layout = await call("get", "/admin/seats", "admin").query({ auditoriumId: room.id }).expect(200);
    expect(layout.body.data.items).toMatchObject([{ id: seat.id, auditoriumId: room.id, segmentNo: 2 }]);
    await insert("price_rules", { cinema_id: cinema.id, format: "3D", seat_kind: "standard", amount_vnd: 0 });
    const path = "/operations/showtimes";
    const input = { movieId: movie.id, auditoriumId: room.id, startsAt: new Date(Date.now() + 7200_000).toISOString(), format: "3D" };
    const submit = (body) => call("post", path, "manager").send(body);
    const draftResults = await Promise.all([submit(input), submit(input)]);
    expect(draftResults.map(({ status }) => status).sort()).toEqual([201, 409]);
    const draft = draftResults.find(({ status }) => status === 201).body.data;
    seeded.push({ name: "showtimes", where: { id: draft.id } });
    expect(draft).toMatchObject({ auditoriumId: room.id, auditoriumName: room.name });
    const end = Date.parse(draft.endsAt);
    await submit({ ...input, startsAt: new Date(end + 899_000).toISOString() }).expect(409);
    const adjacent = (await submit({ ...input, startsAt: new Date(end + 900_000).toISOString() }).expect(201)).body.data;
    seeded.push({ name: "showtimes", where: { id: adjacent.id } });
    const updated = await call("put", `${path}/${adjacent.id}`, "manager")
      .send({ ...input, auditoriumId: targetRoom.id, startsAt: adjacent.startsAt }).expect(200);
    expect(updated.body.data).toMatchObject({ auditoriumId: targetRoom.id, auditoriumName: targetRoom.name });
    const opened = await call("put", `${path}/${draft.id}/status`, "manager").send({ status: "on_sale" }).expect(200);
    seeded.push({ name: "showtime_seats", where: { showtime_id: draft.id, seat_id: seat.id } });
    expect(opened.body.data).toMatchObject({ auditoriumId: room.id, auditoriumName: room.name, status: "on_sale" });
    const { data } = (await call("get", `/showtimes/${draft.id}/seats`).expect(200)).body;
    expect(data.seats).toMatchObject([{
      id: seat.id, rowLabel: "A", seatNumber: 1, segmentNo: 2, priceVnd: 0, status: "available",
    }]);
    expect((await table("showtime_seats").where({ showtime_id: draft.id, seat_id: seat.id }).first()).segment_no).toBe(2);
    const edit = await call("put", "/admin/seats/" + seat.id, "admin").send({ ...seatBody, x: 2 }).expect(409);
    expect(edit.body.error.code).toBe("LAYOUT_LOCKED");
    const inactive = await call("put", "/admin/cinemas/" + cinema.id, "admin")
      .send({ name: cinema.name, address: cinema.address, status: "inactive" }).expect(409);
    expect(inactive.body.error.code).toBe("RESOURCE_REFERENCED");
    const statusPath = `${path}/${draft.id}/status`;
    await call("put", statusPath, "manager").send({ status: "completed" }).expect(409);
    await call("put", statusPath, "manager").send({ status: "started" }).expect(409);
    await table("showtimes").where({ id: draft.id }).update({
      starts_at: db.raw("clock_timestamp() - interval '1 minute'"),
      ends_at: db.raw("clock_timestamp() + interval '89 minutes'"),
    });
    const started = await call("put", statusPath, "manager").send({ status: "started" }).expect(200);
    expect(started.body.data).toMatchObject({ id: draft.id, cinemaId: cinema.id, status: "started" });
    await call("put", statusPath, "manager").send({ status: "completed" }).expect(409);
    await table("showtimes").where({ id: draft.id }).update({
      starts_at: db.raw("clock_timestamp() - interval '91 minutes'"),
      ends_at: db.raw("clock_timestamp() - interval '1 minute'"),
    });
    const completed = await call("put", statusPath, "manager").send({ status: "completed" }).expect(200);
    expect(completed.body.data).toMatchObject({ id: draft.id, cinemaId: cinema.id, status: "completed" });
    expect(await table("showtime_seats").where({ showtime_id: draft.id })).toHaveLength(1);
  });

  test("admin setup is bookable through the public Catalog with trailer and zero prices", async () => {
    async function create(path, name, body) {
      const response = await call("post", path, "admin").send(body).expect(201);
      const row = response.body.data;
      seeded.push({ name, where: { id: row.id } });
      return row;
    }
    const venue = await create("/admin/cinemas", "cinemas", { name: "Catalog " + suffix, address: "Test", status: "active" });
    const room = await create("/admin/auditoriums", "auditoriums", { cinemaId: venue.id, name: "Catalog", status: "active" });
    const seat = await create("/admin/seats", "seats", {
      auditoriumId: room.id, rowLabel: "A", seatNumber: 1, kind: "standard", x: 1, y: 1, isActive: true, segmentNo: 1,
    });
    const trailerUrl = "https://www.youtube.com/watch?v=DEMO_VIDEO1";
    const filmBody = {
      title: "Catalog", slug: "catalog-" + suffix, synopsis: "", posterUrl: null, durationMinutes: 90,
      ageRating: "P", releaseDate: "2026-01-01", genreIds: [], status: "now_showing", trailerUrl,
    };
    const film = await create("/admin/movies", "movies", filmBody);
    await create("/admin/price-rules", "price_rules", {
      cinemaId: venue.id, format: "2D", seatKind: "standard", active: true, amountVnd: 0,
    });
    const combo = await create("/admin/combos", "combos", {
      cinemaId: venue.id, name: "Catalog combo", priceVnd: 0, active: true,
    });
    const showtime = await create("/operations/showtimes", "showtimes", {
      movieId: film.id, auditoriumId: room.id, format: "2D", startsAt: new Date(Date.now() + 2 * 3600_000).toISOString(),
    });
    await call("put", `/operations/showtimes/${showtime.id}/status`, "admin").send({ status: "on_sale" }).expect(200);
    seeded.push({ name: "showtime_seats", where: { showtime_id: showtime.id, seat_id: seat.id } });

    const filmPath = "/movies/" + film.id;
    expect((await call("get", filmPath).expect(200)).body.data.trailerUrl).toBe(trailerUrl);
    await call("put", "/admin" + filmPath, "admin").send({ ...filmBody, trailerUrl: null }).expect(200);
    expect((await call("get", filmPath).expect(200)).body.data.trailerUrl).toBeNull();
    const shows = await call("get", "/showtimes").query({ movieId: film.id, cinemaId: venue.id }).expect(200);
    expect(shows.body.data.items).toMatchObject([{ id: showtime.id, auditoriumId: room.id, status: "on_sale" }]);
    const seats = await call("get", `/showtimes/${showtime.id}/seats`).expect(200);
    expect(seats.body.data.seats).toMatchObject([{ id: seat.id, priceVnd: 0 }]);
    const combos = await call("get", `/cinemas/${venue.id}/combos`).expect(200);
    expect(combos.body.data.items).toMatchObject([{ id: combo.id, priceVnd: 0 }]);
  });
});
