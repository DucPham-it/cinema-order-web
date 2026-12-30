import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import knex from "knex";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { serviceToken } from "../../../packages/server/service-auth.js";
import { webhookSignature } from "../../../packages/server/webhook-signature.js";
import { createCoreRoutes } from "../../api/src/app.js";
import { createPaymentClient } from "../../api/src/modules/booking/payment-client.js";
import { createPaymentRouter } from "../src/modules/payments/routes.js";
import { createPaymentService } from "../src/modules/payments/service.js";
import { paymentTable } from "../src/modules/payments/repository.js";
import { createRefundService } from "../src/modules/refunds/service.js";
import { createWebhookQueue, createWebhookSender } from "../src/modules/webhooks/service.js";

const coreUrl = process.env.CORE_PAYMENT_TEST_DATABASE_URL;
const paymentUrl = process.env.PAYMENT_WEBHOOK_TEST_DATABASE_URL;
const issuer = "cinema-services";
const cinemaPath = "/api/v1";
const callback = cinemaPath + "/internal/payment-events";

function dbForTest(value, database) {
  const url = new URL(value);
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/" + database || url.search || url.hash) {
    throw new Error("Payment integration requires the dedicated local database " + database);
  }
  return knex({ client: "pg", connection: url.href, pool: { min: 0, max: 4 } });
}

async function seedShowtime(db) {
  const [cinema, auditorium, movie, showtime, seat, freeShowtime] = Array.from({ length: 6 }, () => randomUUID());
  const later = hours => new Date(Date.now() + hours * 3_600_000);
  const table = name => db.withSchema("cinema_core").table(name);
  await table("cinemas").insert({ id: cinema, name: "Payment Integration Cinema", address: "Test" });
  await table("auditoriums").insert({ id: auditorium, cinema_id: cinema, name: "Payment Integration Room" });
  await table("movies").insert({
    id: movie, title: "Payment Integration Movie", slug: "payment-integration-" + movie, synopsis: "Test", duration_minutes: 90,
    age_rating: "P", release_date: "2026-01-01", status: "now_showing",
  });
  await table("showtimes").insert([
    { id: showtime, movie_id: movie, auditorium_id: auditorium, format: "2D", starts_at: later(24), ends_at: later(26), status: "on_sale" },
    { id: freeShowtime, movie_id: movie, auditorium_id: auditorium, format: "3D", starts_at: later(28), ends_at: later(30), status: "on_sale" },
  ]);
  await table("seats").insert({ id: seat, auditorium_id: auditorium, row_label: "A", seat_number: 1, kind: "standard", x: 1, y: 1 });
  await table("showtime_seats").insert([showtime, freeShowtime].map(id => ({
    showtime_id: id, seat_id: seat, auditorium_id: auditorium, row_label: "A", seat_number: 1,
    segment_no: 1, seat_kind: "standard", x: 1, y: 1,
  })));
  await table("price_rules").insert([
    { cinema_id: cinema, format: "2D", seat_kind: "standard", amount_vnd: 95_000 },
    { cinema_id: cinema, format: "3D", seat_kind: "standard", amount_vnd: 0 },
  ]);
  return { showtime, freeShowtime, seat };
}

describe.skipIf(!coreUrl || !paymentUrl)("Core Booking and Payment over HTTP with separate PostgreSQL databases", () => {
  const coreKeys = generateKeyPairSync("ed25519");
  const paymentKeys = generateKeyPairSync("ed25519");
  const apiKey = randomBytes(32).toString("hex");
  const webhookKey = randomBytes(32).toString("hex");
  const secret = randomBytes(32).toString("hex");
  const env = {
    SERVICE_TOKEN_ISSUER: issuer, JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
    CORE_CREDENTIAL_KEY: randomBytes(32).toString("base64"), TICKET_SECRET: randomBytes(32).toString("base64"),
    CORE_OUTBOX_KEY: randomBytes(32).toString("base64"),
    CORE_TO_PAYMENT_API_KEY: apiKey, CORE_SERVICE_PRIVATE_KEY: coreKeys.privateKey.export({ type: "pkcs8", format: "pem" }),
    PAYMENT_TO_CORE_API_KEY: webhookKey, PAYMENT_WEBHOOK_HMAC_SECRET: secret,
    PAYMENT_SERVICE_PUBLIC_KEY: paymentKeys.publicKey.export({ type: "spki", format: "pem" }),
    PAYMENT_SIMULATION_ENABLED: "true",
  };
  const servers = [];
  let coreDb, paymentDb, coreOrigin, queue, bookingOutbox, refunds, fixture, paymentClient;
  let ownsCoreSchema = false;
  let ownsPaymentSchema = false;
  let dropCreateResponse = false;
  const gatewayRequests = [];
  const deliveries = [];
  const coreTable = name => coreDb.withSchema("cinema_core").table(name);
  const paymentRows = name => paymentTable(paymentDb, name);

  async function serve(app) {
    const server = app.listen(0, "127.0.0.1");
    servers.push(server);
    await once(server, "listening");
    return "http://127.0.0.1:" + server.address().port;
  }

  beforeAll(async () => {
    coreDb = dbForTest(coreUrl, "cinema_w3_core_test");
    paymentDb = dbForTest(paymentUrl, "cinema_w3_payment_test");
    const starter = await readFile(new URL("../../../database/001_init_schema.sql", import.meta.url), "utf8");
    // Each fixture can only create a fresh schema; cleanup owns only a schema created by this test.
    const coreStarter = starter.split("-- CORE END")[0]
      .replace("CREATE SCHEMA IF NOT EXISTS cinema_core;", "CREATE SCHEMA cinema_core;")
      // This smoke test does not provision extensions or test auditorium overlap.
      .replace(/^CREATE EXTENSION .*;$/gm, "")
      .replace(/,\s+EXCLUDE USING gist \([\s\S]*?WHERE \(status <> 'cancelled'\)/, "");
    const coreConnection = await coreDb.client.acquireConnection();
    try {
      await coreConnection.query(coreStarter);
    } finally {
      await coreDb.client.releaseConnection(coreConnection);
    }
    ownsCoreSchema = true;
    await coreDb.raw(await readFile(new URL("./fixtures/core-booking-test-schema.sql", import.meta.url), "utf8"));
    await coreDb.raw(await readFile(new URL("../../../database/010_payment_create_recovery.sql", import.meta.url), "utf8"));
    await paymentDb.raw(await readFile(new URL("./fixtures/payment-schema.sql", import.meta.url), "utf8"));
    ownsPaymentSchema = true;
    fixture = await seedShowtime(coreDb);

    refunds = createRefundService({ db: paymentDb });
    const paymentOrigin = await serve(createApp({
      serviceName: "payment", logLevel: "silent",
      apiRouter: createPaymentRouter({
        issuer, apiKey, publicKey: coreKeys.publicKey, simulationEnabled: true,
        payments: createPaymentService({ db: paymentDb }), refunds,
      }),
    }));
    paymentClient = createPaymentClient({
      env: { ...env, PAYMENT_BASE_URL: paymentOrigin + cinemaPath },
      async fetchImpl(url, options) {
        const response = await fetch(url, options);
        gatewayRequests.push({ url, requestId: options.headers["X-Request-Id"], received: response.headers.get("X-Request-Id") });
        if (dropCreateResponse && url.endsWith("/internal/payments")) {
          await response.body?.cancel();
          throw new TypeError("Lost response after Payment committed");
        }
        return response;
      },
    });
    const routes = createCoreRoutes({ db: coreDb, config: { webOrigin: "https://cinema.example.test" }, env, paymentClient });
    bookingOutbox = routes.bookingModule.outboxWorker;
    coreOrigin = await serve(createApp({ ...routes, serviceName: "core", logLevel: "silent" }));
    queue = createWebhookQueue({
      db: paymentDb, log: { warn() {} },
      deliver: createWebhookSender({
        url: coreOrigin + callback, issuer, apiKey: webhookKey, secret, privateKey: paymentKeys.privateKey,
        async fetchImpl(url, options) {
          const response = await fetch(url, options);
          deliveries.push({ status: response.status, requestId: options.headers["X-Request-Id"], received: response.headers.get("X-Request-Id") });
          return response;
        },
      }),
    });
  }, 20_000);

  afterAll(async () => {
    await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
    try {
      if (ownsCoreSchema) await coreDb.raw("DROP SCHEMA cinema_core CASCADE");
      if (ownsPaymentSchema) await paymentDb.raw("DROP SCHEMA cinema_payment CASCADE");
    } finally {
      await Promise.all([coreDb?.destroy(), paymentDb?.destroy()]);
    }
  });

  async function core(path, { body, headers = {}, status = 200 } = {}) {
    const response = await fetch(coreOrigin + cinemaPath + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await response.json();
    expect(response.status, JSON.stringify(json)).toBe(status);
    return json.data;
  }

  async function guestBooking(showtime, seat = fixture.seat) {
    const hold = await core("/showtimes/" + showtime + "/holds", {
      status: 201, body: { seatIds: [seat] },
      headers: { "Idempotency-Key": randomUUID(), "X-Guest-Session": randomUUID() },
    });
    return core("/bookings", {
      status: 201, headers: { "X-Hold-Token": hold.holdToken },
      body: { holdId: hold.id, holdVersion: hold.version, combos: [],
        contact: { name: "Guest W3", email: "guest-w3@example.test", phone: "0900000000" } },
    });
  }

  async function signedEvent(event, { aud = "cinema-core", key = webhookKey, hmacSecret = secret, offset = 0 } = {}) {
    const seconds = Math.floor(Date.now() / 1000);
    const timestamp = String(seconds + offset);
    const bytes = Buffer.from(JSON.stringify(event));
    const token = await serviceToken({ privateKey: paymentKeys.privateKey, issuer, audience: aud, scope: "payment-events:write", seconds });
    const response = await fetch(coreOrigin + callback, {
      method: "POST", body: bytes,
      headers: {
        "Content-Type": "application/json", Authorization: "Bearer " + token, "X-API-Key": key,
        "X-Webhook-Timestamp": timestamp, "X-Webhook-Signature": webhookSignature(hmacSecret, timestamp, bytes),
      },
    });
    await response.body?.cancel();
    return response.status;
  }

  it("real Payment confirms a paid Guest booking, preserves identity on replay and delivers a refund", async () => {
    const booking = await guestBooking(fixture.showtime);
    expect(booking).toMatchObject({ status: "pending_payment", paymentRequired: true, totalVnd: 95_000 });
    const path = "/bookings/" + booking.id;
    const requestId = randomUUID();
    const headers = { "X-Booking-Code": booking.bookingCode, "X-Request-Id": requestId };

    const attempt = await core(path + "/payments", { body: {}, headers, status: 201 });
    const paid = await paymentRows("payments").where({ booking_ref: booking.id }).first();
    expect(paid).toMatchObject({ attempt_ref: attempt.paymentId });
    expect(gatewayRequests.at(-1)).toMatchObject({ requestId, received: requestId });
    await core(path + "/payments/" + attempt.paymentId + "/simulations", {
      body: { outcome: "succeeded" }, headers, status: 202,
    });

    const delivery = await paymentRows("webhook_deliveries").where({ payment_id: paid.id }).first();
    for (const options of [{ aud: "cinema-payment" }, { key: "invalid" }, { hmacSecret: "invalid" }, { offset: -301 }]) {
      expect(await signedEvent(delivery.body, options)).toBe(401);
    }
    for (const mismatch of [{ amountVnd: 1 }, { attemptRef: randomUUID() }]) {
      const eventId = randomUUID();
      const body = { ...delivery.body, ...mismatch, eventId };
      // Give the fixture priority over the genuine event without modifying its payload.
      await paymentRows("webhook_deliveries").insert({
        event_id: eventId, payment_id: paid.id, body,
        status: "pending", next_attempt_at: new Date(0),
      });
      expect(await queue.runNext()).toBe(true);
      expect(deliveries.at(-1)).toEqual({ status: 409, requestId: eventId, received: eventId });
      expect(await paymentRows("webhook_deliveries").where({ event_id: eventId }).first())
        .toMatchObject({ status: "failed", attempts: 1, last_error_code: "HTTP_409" });
    }
    expect(await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } }))
      .toMatchObject({ status: "pending_payment" });
    expect(await queue.runNext()).toBe(true);
    expect(deliveries.at(-1)).toEqual({ status: 200, requestId: delivery.event_id, received: delivery.event_id });
    expect(await paymentRows("webhook_deliveries").where({ id: delivery.id }).first()).toMatchObject({ status: "sent", attempts: 1 });
    const confirmed = await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } });
    expect(confirmed.status).toBe("confirmed");
    expect(confirmed.tickets[0].qrToken).toMatch(/^[A-Z0-9]{8}$/);
    expect(await signedEvent(delivery.body)).toBe(200);
    expect(await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } })).toEqual(confirmed);

    await core(path + "/cancellations", { body: {}, headers, status: 202 });
    // The N1 Notification server is outside this fixture. Mark the existing ticket message handled
    // so the Core Booking worker can claim the actual pending refund job without a provider.
    await coreTable("outbox_events").where({ kind: "notification.send" }).update({ status: "sent" });
    expect(await bookingOutbox.runOnce()).toMatchObject({ outcome: "sent" });
    expect(await refunds.runNext()).toBe(true);
    expect(await queue.runNext()).toBe(true);
    expect(await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } })).toMatchObject({ status: "cancelled" });
    expect(await paymentRows("payments").where({ id: paid.id }).first()).toMatchObject({ status: "refunded" });
  });

  it("delivers payment failure without confirming the guest booking or issuing a ticket", async () => {
    const booking = await guestBooking(fixture.showtime);
    const path = "/bookings/" + booking.id;
    const headers = { "X-Booking-Code": booking.bookingCode };
    const attempt = await core(path + "/payments", { body: {}, headers, status: 201 });
    await core(path + "/payments/" + attempt.paymentId + "/simulations", {
      body: { outcome: "failed" }, headers, status: 202,
    });

    expect(await queue.runNext()).toBe(true);
    expect(deliveries.at(-1).status).toBe(200);
    expect(await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } }))
      .toMatchObject({ status: "payment_failed", tickets: [] });
  });

  it("routes a late payment to a full refund after the guest cancels the pending booking", async () => {
    const booking = await guestBooking(fixture.showtime);
    const path = "/bookings/" + booking.id;
    const headers = { "X-Booking-Code": booking.bookingCode };
    await core(path + "/payments", { body: {}, headers, status: 201 });
    const paid = await paymentRows("payments").where({ booking_ref: booking.id }).first();
    await core(path + "/cancellations", { body: {}, headers, status: 200 });
    expect(await paymentClient.simulatePayment({ paymentId: paid.id, outcome: "succeeded" }))
      .toMatchObject({ status: 202 });

    expect(await queue.runNext()).toBe(true);
    expect(deliveries.at(-1).status).toBe(200);
    expect(await bookingOutbox.runOnce()).toMatchObject({ outcome: "sent" });
    expect(await refunds.runNext()).toBe(true);
    expect(await queue.runNext()).toBe(true);
    expect(await paymentRows("refunds").where({ payment_id: paid.id }).first())
      .toMatchObject({ status: "succeeded", reason: "late_payment", amount_vnd: "95000" });
    expect(await core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } }))
      .toMatchObject({ status: "cancelled", tickets: [] });
  });

  it("retries a lost HTTP acknowledgement after Core commits without duplicating tickets or mail", async () => {
    const booking = await guestBooking(fixture.showtime);
    const path = "/bookings/" + booking.id + "/payments";
    const headers = { "X-Booking-Code": booking.bookingCode };
    const attempt = await core(path, { body: {}, headers, status: 201 });
    await core(path + "/" + attempt.paymentId + "/simulations", {
      body: { outcome: "succeeded" }, headers, status: 202,
    });
    const payment = await paymentRows("payments").where({ booking_ref: booking.id }).first();
    const readJob = () => paymentRows("webhook_deliveries").where({ payment_id: payment.id }).first();
    const { event_id: requestId } = await readJob();
    const acknowledgements = [];
    // Lose only the first response. Both signed requests reach the real Core handler.
    const proxy = await serve(createServer((req, res) => {
      const upstream = request(coreOrigin + callback, { method: req.method, headers: req.headers }, reply => {
        acknowledgements.push({ status: reply.statusCode, requestId: reply.headers["x-request-id"] });
        if (acknowledgements.length === 1) {
          reply.resume();
          res.destroy();
          return;
        }
        res.writeHead(reply.statusCode, reply.headers);
        reply.pipe(res);
      });
      upstream.on("error", () => res.destroy());
      req.pipe(upstream);
    }));
    let time = Date.now();
    const warnings = [];
    const worker = createWebhookQueue({
      db: paymentDb, now: () => time, log: { warn: fields => warnings.push(fields) },
      deliver: createWebhookSender({
        url: proxy + callback, issuer, apiKey: webhookKey, secret, privateKey: paymentKeys.privateKey,
      }),
    });
    expect(await worker.runNext()).toBe(true);
    expect(await readJob()).toMatchObject({
      status: "pending", attempts: 1, last_error_code: "WEBHOOK_UNAVAILABLE", next_attempt_at: new Date(time + 5000),
    });
    expect(warnings).toEqual([{ requestId, eventId: requestId, attempts: 1, code: "WEBHOOK_UNAVAILABLE" }]);
    const lookup = () => core("/bookings/lookup", { body: { bookingCode: booking.bookingCode } });
    const confirmed = await lookup();
    expect(confirmed.status).toBe("confirmed");
    expect(confirmed.tickets).toHaveLength(1);
    const mail = () => coreTable("outbox_events").where({
      kind: "notification.send", dedup_key: "ticket_issued:" + booking.id,
    }).select("id");
    const original = await mail();
    expect(original).toHaveLength(1);
    time += 4999;
    expect(await worker.runNext()).toBe(false);
    time++;
    expect(await worker.runNext()).toBe(true);
    expect(acknowledgements).toEqual([{ status: 200, requestId }, { status: 200, requestId }]);
    expect(await readJob()).toMatchObject({ status: "sent", attempts: 2, last_error_code: null });
    expect(await lookup()).toEqual(confirmed);
    expect(await mail()).toEqual(original);
  });

  it("confirms a free booking and returns a ticket without a Payment transaction", async () => {
    const booking = await guestBooking(fixture.freeShowtime);
    expect(booking).toMatchObject({ status: "confirmed", paymentRequired: false, totalVnd: 0 });
    expect(booking.tickets[0].qrToken).toMatch(/^[A-Z0-9]{8}$/);
    expect(await paymentRows("payments").where({ booking_ref: booking.id })).toEqual([]);
  });

  it("recovers a Payment already committed before Core received its first response", async () => {
    const recoveryFixture = await seedShowtime(coreDb);
    const booking = await guestBooking(recoveryFixture.showtime, recoveryFixture.seat);
    const path = "/bookings/" + booking.id + "/payments";
    const headers = { "X-Booking-Code": booking.bookingCode };
    const outbox = () => coreTable("outbox_events").where({
      kind: "payment.create", dedup_key: "payment_create:" + booking.id,
    });
    const payments = () => paymentRows("payments").where({ booking_ref: booking.id });
    let attempt;
    let persisted;
    dropCreateResponse = true;
    try {
      attempt = await core(path, { body: {}, headers, status: 202 });
      persisted = await payments().first();
      expect(persisted.attempt_ref).toBe(attempt.paymentId);
      for (let count = 1; count <= 4; count += 1) {
        await outbox().update({ next_attempt_at: new Date(0) });
        expect(await bookingOutbox.runOnce()).toMatchObject({
          outcome: count < 4 ? "retry_scheduled" : "failed", code: "PAYMENT_UNAVAILABLE",
        });
      }
    } finally {
      dropCreateResponse = false;
    }

    const recovered = await core(path, { body: {}, headers, status: 201 });
    expect(recovered.paymentId).toBe(attempt.paymentId);
    expect(await payments().select("id", "attempt_ref")).toEqual([
      { id: persisted.id, attempt_ref: attempt.paymentId },
    ]);
    expect(await coreTable("payment_attempts").where({ booking_id: booking.id })).toMatchObject([
      { id: attempt.paymentId, external_payment_id: persisted.id, status: "pending" },
    ]);
    expect(await outbox().first()).toMatchObject({ status: "sent", attempts: 4, manual_retries: 1 });
  });
});
