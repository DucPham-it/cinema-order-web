import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import knex from "knex";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError, createApp } from "../../../packages/server/http.js";
import { serviceToken } from "../../../packages/server/service-auth.js";
import { webhookSignature } from "../../../packages/server/webhook-signature.js";
import { createPaymentEventRouter } from "../../api/src/modules/payment-events/routes.js";
import { createPaymentRouter } from "../src/modules/payments/routes.js";
import { createPaymentService } from "../src/modules/payments/service.js";
import { createRefundService } from "../src/modules/refunds/service.js";
import { createWebhookQueue, createWebhookSender } from "../src/modules/webhooks/service.js";
import { paymentTable } from "../src/modules/payments/repository.js";
import { retryDelaysMs } from "../src/modules/jobs/retry-policy.js";
import { seedCapturedPayments } from "../src/modules/payments/seed.js";
import { seedPaymentScenario } from "./fixtures/payment-seed.js";

const issuer = "cinema-services";
const apiKey = randomBytes(32).toString("hex");
const secret = randomBytes(32).toString("hex");
const keys = generateKeyPairSync("ed25519");
const project = path => "/api/v1" + path;
const payments = "/internal/payments";
const callback = "/internal/payment-events";
const testUrl = process.env.PAYMENT_TEST_DATABASE_URL;
const coreAccepted = () => Response.json({ success: true, statusCode: 200, data: { accepted: true } });
const logger = { warn() {}, error() {} };
const realNow = () => Math.floor(Date.now() / 1000);
const createInput = (clock = Date.now()) => ({
  attemptRef: randomUUID(), bookingRef: randomUUID(), amountVnd: 160_000,
  currency: "VND", expiresAt: new Date(clock + 100_000).toISOString(),
});

async function credentials(scope, audience = "cinema-payment", seconds = realNow()) {
  return {
    "X-API-Key": apiKey,
    Authorization: "Bearer " + await serviceToken({ privateKey: keys.privateKey, issuer, audience, scope, seconds }),
  };
}

describe("Core webhook adapter", () => {
  it("validates service audience, scope, timestamp, raw bytes and delegates event dedup", async () => {
    // Keep the signed timestamp and verifier on one clock across HTTP round trips.
    const time = realNow();
    const events = new Map();
    const app = createApp({
      serviceName: "core", logLevel: "silent", apiRouter: (_req, _res, next) => next(),
      beforeApi: [createPaymentEventRouter({
        apiKey, publicKey: keys.publicKey, secret, issuer, now: () => time * 1000,
        handlePaymentEvent(event) {
          const previous = events.get(event.eventId);
          if (previous && JSON.stringify(previous) !== JSON.stringify(event)) {
            throw new AppError(409, "IDENTITY_MISMATCH", "Sai định danh");
          }
          events.set(event.eventId, event);
        },
      })],
    });
    const { expiresAt, ...identity } = createInput();
    const event = {
      ...identity, eventId: randomUUID(), paymentId: randomUUID(), occurredAt: expiresAt, type: "payment.succeeded",
    };
    const body = JSON.stringify(event, null, 2);
    const post = async (sent = body, signed = sent, timestamp = time, audience = "cinema-core", scope = "payment-events:write") =>
      request(app).post(project(callback)).set(await credentials(scope, audience))
        .set("Content-Type", "application/json").set("X-Webhook-Timestamp", String(timestamp))
        .set("X-Webhook-Signature", webhookSignature(secret, String(timestamp), Buffer.from(signed)))
        .send(sent);
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(200);
    expect(events.size).toBe(1);
    expect((await post(JSON.stringify({ ...event, amountVnd: 1 }))).status).toBe(409);
    expect((await post(body + " ", body)).status).toBe(401);
    expect((await post(body, body, time - 300)).status).toBe(200);
    expect((await post(body, body, time + 300)).status).toBe(200);
    expect((await post(body, body, time - 301)).status).toBe(401);
    expect((await post(body, body, time + 301)).status).toBe(401);
    expect((await post(body, body, time, "cinema-payment")).status).toBe(401);
    expect((await post(body, body, time, "cinema-core", "payments:create")).status).toBe(403);
    expect((await post(JSON.stringify({ ...event, amountVnd: 0 }))).status).toBe(422);
    expect((await post("{")).status).toBe(400);
    expect(events.size).toBe(1);
  });
});

describe.skipIf(!testUrl)("Payment with isolated PostgreSQL", () => {
  let db;
  let ownsSchema = false;
  let time = Date.now();
  const now = () => time;
  let app;
  let refunds;

  beforeAll(async () => {
    const url = new URL(testUrl);
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/cinema_payment_test" ||
        !["postgresql:", "postgres:"].includes(url.protocol) || url.search || url.hash) {
      throw new Error("PAYMENT_TEST_DATABASE_URL must point to the dedicated loopback cinema_payment_test database");
    }
    db = knex({ client: "pg", connection: url.href, pool: { min: 0, max: 4 } });
    await db.raw(await readFile(new URL("./fixtures/payment-schema.sql", import.meta.url), "utf8"));
    ownsSchema = true;
    const mock = createPaymentService({ db, now });
    refunds = createRefundService({ db, now, shouldFail: refund => refund.reason === "late_payment", log: logger });
    app = createApp({
      serviceName: "payment", logLevel: "silent",
      apiRouter: createPaymentRouter({
        payments: mock, refunds, apiKey, publicKey: keys.publicKey, issuer, simulationEnabled: true,
      }),
    });
  });
  afterAll(async () => {
    if (ownsSchema) await db.raw("DROP SCHEMA cinema_payment CASCADE");
    await db?.destroy();
  });

  const post = async (path, scope, data) => request(app).post(project(path)).set(await credentials(scope)).send(data);
  const create = input => post(payments, "payments:create", input);
  const simulate = (id, outcome) => post(payments + "/" + id + "/simulations", "payments:simulate", { outcome });
  const refund = (id, input) => post(payments + "/" + id + "/refunds", "payments:refund", input);
  const rows = name => paymentTable(db, name);

  it("seeds matching identities and keeps the seed repeatable", async () => {
    await db.transaction(async trx => {
      await seedPaymentScenario(trx);
      await seedPaymentScenario(trx);
    });
    expect(await rows("payments").where({ status: "refunded" })).toHaveLength(1);
    expect(await rows("webhook_deliveries").where({ status: "sent" })).toHaveLength(2);
  });

  it("guards requests and handles concurrent creation, replay, expiration and changed identities", async () => {
    const input = createInput(time);
    expect((await request(app).post(project(payments)).send(input)).status).toBe(401);
    expect((await request(app).post(project(payments)).set(await credentials("payments:create", "cinema-core")).send(input)).status).toBe(401);
    expect((await request(app).post(project(payments)).set(await credentials("payments:create", "cinema-payment", realNow() - 61)).send(input)).status).toBe(401);
    expect((await post(payments, "payments:simulate", input)).status).toBe(403);
    expect((await create({ ...input, amountVnd: 0 })).status).toBe(422);
    const results = await Promise.all([create(input), create(input), create(input)]);
    expect(results.map(result => result.status)).toEqual([201, 201, 201]);
    expect(new Set(results.map(result => result.body.data.id)).size).toBe(1);
    expect((await create({ ...input, amountVnd: 1 })).body.error.code).toBe("IDEMPOTENCY_MISMATCH");
    expect((await create({ ...input, attemptRef: randomUUID() })).body.error.code).toBe("ATTEMPT_ALREADY_EXISTS");
    time += 100_001;
    expect((await create(input)).status).toBe(201);
    expect((await create({ ...createInput(time), expiresAt: input.expiresAt })).body.error.code).toBe("PAYMENT_EXPIRED");
    expect((await simulate(results[0].body.data.id, "succeeded")).body.error.code).toBe("PAYMENT_EXPIRED");
  });

  it("emits immutable events and records success, 409 and recovered exhaustion", async () => {
    const first = (await create(createInput(time))).body.data;
    const second = (await create(createInput(time))).body.data;
    expect((await simulate(first.id, "succeeded")).status).toBe(202);
    expect((await simulate(first.id, "succeeded")).status).toBe(202);
    expect((await simulate(first.id, "failed")).status).toBe(409);
    expect((await simulate(second.id, "failed")).status).toBe(202);
    expect(await rows("webhook_deliveries").whereIn("payment_id", [first.id, second.id])).toHaveLength(2);

    const calls = [];
    let timedOut = false;
    let responseStatus = 503;
    const queue = createWebhookQueue({
      db, now, log: logger,
      deliver: createWebhookSender({
        url: "http://localhost/api/v1" + callback, apiKey, privateKey: keys.privateKey, issuer, secret, now,
        async fetchImpl(_url, options) {
          const body = JSON.parse(options.body);
          calls.push({ bytes: options.body.toString(), headers: options.headers, body });
          if (body.paymentId === second.id) return new Response(null, { status: 409 });
          if (!timedOut) {
            timedOut = true;
            throw new DOMException("Timed out", "TimeoutError");
          }
          return responseStatus === 200 ? coreAccepted() : new Response(null, { status: responseStatus });
        },
      }),
    });
    await queue.runNext();
    await queue.runNext();
    expect((await rows("webhook_deliveries").where({ payment_id: second.id }).first()).status).toBe("failed");
    expect((await rows("webhook_deliveries").where({ payment_id: first.id }).first()).last_error_code).toBe("WEBHOOK_TIMEOUT");
    time += retryDelaysMs[0];
    await queue.runNext();
    time += retryDelaysMs[1];
    responseStatus = 200;
    await queue.runNext();
    const sent = await rows("webhook_deliveries").where({ payment_id: first.id }).first();
    expect(sent).toMatchObject({ status: "sent", attempts: 3, last_error_code: null });
    const retries = calls.filter(call => call.body.paymentId === first.id);
    expect(new Set(retries.map(call => call.bytes)).size).toBe(1);
    expect(new Set(retries.map(call => call.headers["X-Webhook-Timestamp"])).size).toBe(3);
    expect(retries[0].body.eventId).toBe(sent.event_id);
    for (const call of retries) {
      const stamp = call.headers["X-Webhook-Timestamp"];
      expect(call.headers["X-Webhook-Signature"]).toBe(webhookSignature(secret, stamp, Buffer.from(call.bytes)));
    }

    const abandoned = (await create(createInput(time))).body.data;
    await simulate(abandoned.id, "succeeded");
    await rows("webhook_deliveries").where({ payment_id: abandoned.id }).update({ status: "processing", attempts: 4 });
    await queue.recover();
    await queue.runNext();
    expect(await rows("webhook_deliveries").where({ payment_id: abandoned.id }).first())
      .toMatchObject({ status: "failed", attempts: 4, last_error_code: "ATTEMPTS_EXHAUSTED" });
    expect(calls.filter(call => call.body.paymentId === abandoned.id)).toHaveLength(0);
  });

  it("retries a rate-limited webhook with the same event ID and bytes", async () => {
    const paid = (await create(createInput(time))).body.data;
    expect((await simulate(paid.id, "succeeded")).status).toBe(202);
    const calls = [];
    const queue = createWebhookQueue({
      db, now, log: logger,
      deliver: createWebhookSender({
        url: "http://localhost/api/v1" + callback, apiKey, privateKey: keys.privateKey, issuer, secret, now,
        async fetchImpl(_url, { body }) {
          calls.push(body);
          return calls.length === 1 ? new Response(null, { status: 429 }) : coreAccepted();
        },
      }),
    });
    const readDelivery = () => rows("webhook_deliveries").where({ payment_id: paid.id }).first();

    expect(await queue.runNext()).toBe(true);
    const pending = await readDelivery();
    expect(pending).toMatchObject({ status: "pending", attempts: 1, last_error_code: "HTTP_429" });
    expect(pending.next_attempt_at.getTime()).toBe(time + retryDelaysMs[0]);
    expect(await queue.runNext()).toBe(false);

    time += retryDelaysMs[0];
    expect(await queue.runNext()).toBe(true);
    expect(await readDelivery()).toMatchObject({
      event_id: pending.event_id, status: "sent", attempts: 2, last_error_code: null,
    });
    expect(calls).toHaveLength(2);
    expect(calls[1].equals(calls[0])).toBe(true);
    expect(JSON.parse(calls[1]).eventId).toBe(pending.event_id);
  });

  it.each([429, 503])("stops sending when Core returns %i on all four delivery attempts", async status => {
    const paid = (await create(createInput(time))).body.data;
    expect((await simulate(paid.id, "succeeded")).status).toBe(202);
    const calls = [];
    const queue = createWebhookQueue({
      db, now, log: logger,
      async deliver(bytes) {
        calls.push(bytes.toString());
        return status;
      },
    });

    for (const delay of retryDelaysMs) {
      expect(await queue.runNext()).toBe(true);
      expect(await queue.runNext()).toBe(false);
      time += delay;
    }

    expect(await queue.runNext()).toBe(true);
    const delivery = await rows("webhook_deliveries").where({ payment_id: paid.id }).first();
    expect(delivery).toMatchObject({ status: "failed", attempts: 4, last_error_code: "HTTP_" + status });
    expect(calls).toHaveLength(4);
    expect(new Set(calls).size).toBe(1);
    expect(JSON.parse(calls[0])).toMatchObject({
      eventId: delivery.event_id, bookingRef: paid.bookingRef, paymentId: paid.id, amountVnd: paid.amountVnd,
    });

    await queue.recover();
    time += retryDelaysMs.at(-1);
    expect(await queue.runNext()).toBe(false);
    expect(calls).toHaveLength(4);
    expect(await rows("payments").where({ id: paid.id })).toHaveLength(1);
  });

  it("requires a valid Core acknowledgement before marking delivery sent", async () => {
    const payment = (await create(createInput(time))).body.data;
    await simulate(payment.id, "succeeded");
    const responses = [
      new Response("<html>Unavailable</html>"),
      Response.json({ success: true, statusCode: 200, data: { accepted: false } }),
      Response.json({ success: false, statusCode: 200, data: { accepted: true } }),
      coreAccepted(),
    ];
    const requestIds = [];
    const queue = createWebhookQueue({
      db, now, log: logger,
      deliver: createWebhookSender({
        url: "http://localhost" + project(callback), apiKey, privateKey: keys.privateKey, issuer, secret, now,
        async fetchImpl(_url, { headers }) {
          requestIds.push(headers["X-Request-Id"]);
          return responses.shift();
        },
      }),
    });
    const readDelivery = () => rows("webhook_deliveries").where({ payment_id: payment.id }).first();
    const original = await readDelivery();
    for (const delay of retryDelaysMs) {
      expect(await queue.runNext()).toBe(true);
      expect(await readDelivery()).toMatchObject({
        status: "pending", last_error_code: "WEBHOOK_INVALID_ACK", delivered_at: null,
      });
      time += delay;
    }
    expect(await queue.runNext()).toBe(true);
    expect(await readDelivery()).toMatchObject({ status: "sent", attempts: 4, last_error_code: null });
    expect(requestIds).toEqual(Array(4).fill(original.event_id));
  });

  it.each(["eventId", "paymentId"])("never signs a stored event with a mismatched %s", async field => {
    const payment = (await create(createInput(time))).body.data;
    await simulate(payment.id, "failed");
    const delivery = () => rows("webhook_deliveries").where({ payment_id: payment.id });
    const { body } = await delivery().first();
    await delivery().update({ body: { ...body, [field]: randomUUID() } });
    let sends = 0;
    const queue = createWebhookQueue({ db, now, log: logger, deliver: async () => { sends++; return 200; } });
    expect(await queue.runNext()).toBe(true);
    expect(sends).toBe(0);
    expect(await delivery().first()).toMatchObject({
      status: "failed", attempts: 1, last_error_code: "INVALID_STORED_EVENT",
    });
  });

  it("keeps refund identity across four attempts, restarts and replay", async () => {
    const paid = (await create(createInput(time))).body.data;
    await simulate(paid.id, "succeeded");
    const input = { refundRef: randomUUID(), reason: "late_payment", amountVnd: paid.amountVnd };
    const [accepted, replay] = await Promise.all([refund(paid.id, input), refund(paid.id, input)]);
    expect(accepted.status).toBe(202);
    expect(replay.body.data).toEqual(accepted.body.data);
    expect((await refund(paid.id, { ...input, amountVnd: 1 })).body.error.code).toBe("IDEMPOTENCY_MISMATCH");
    expect((await refund(paid.id, { ...input, refundRef: randomUUID() })).body.error.code).toBe("REFUND_ALREADY_EXISTS");

    for (const delay of [...retryDelaysMs, 0]) {
      const restarted = createRefundService({ db, now, shouldFail: () => true, log: logger });
      expect(await restarted.runNext()).toBe(true);
      time += delay;
    }
    const failed = await rows("refunds").where({ payment_id: paid.id }).first();
    expect(failed).toMatchObject({ id: accepted.body.data.refundId, refund_ref: input.refundRef, status: "failed", attempts: 4 });
    expect((await rows("payments").where({ id: paid.id }).first()).status).toBe("succeeded");
    expect((await refund(paid.id, input)).body.data.status).toBe("failed");
    expect(await refunds.runNext()).toBe(false);
    const delivery = (await rows("webhook_deliveries").where({ payment_id: paid.id }))
      .find(job => job.body.type === "refund.failed");
    expect(delivery.body).toMatchObject({
      ...input, eventId: delivery.event_id, refundId: failed.id, paymentId: paid.id, attemptRef: paid.attemptRef,
    });
    const refundDeliveries = [];
    const webhook = createWebhookQueue({
      db, now, log: logger,
      async deliver(bytes) {
        if (JSON.parse(bytes).eventId !== delivery.event_id) return 200;
        refundDeliveries.push(bytes.toString());
        return refundDeliveries.length === 1 ? 503 : 200;
      },
    });
    while (await webhook.runNext()) { /* drain jobs due now */ }
    time += retryDelaysMs[0];
    while (await webhook.runNext()) { /* drain recovered retry */ }
    expect(refundDeliveries).toEqual([refundDeliveries[0], refundDeliveries[0]]);
    expect(await rows("webhook_deliveries").where({ event_id: delivery.event_id }).first())
      .toMatchObject({ status: "sent", attempts: 2 });
    expect(await rows("refunds").where({ refund_ref: input.refundRef })).toHaveLength(1);

    const successful = (await create(createInput(time))).body.data;
    await simulate(successful.id, "succeeded");
    const valid = { ...input, refundRef: randomUUID(), reason: "booking_cancellation" };
    expect((await refund(successful.id, { ...valid, amountVnd: 1 })).status).toBe(409);
    expect((await refund(successful.id, valid)).status).toBe(202);
    expect(await refunds.runNext()).toBe(true);
    expect((await rows("payments").where({ id: successful.id }).first()).status).toBe("refunded");
    expect((await rows("webhook_deliveries").where({ payment_id: successful.id })).map(job => job.body.type))
      .toEqual(expect.arrayContaining(["payment.succeeded", "refund.succeeded"]));
  });

  it("seeds captured payments with Core expiry and preserves the refunded state on rerun", async () => {
    const bookingId = randomUUID();
    const paymentId = randomUUID();
    const attemptId = randomUUID();
    const expiresAt = new Date(time + 300_000);
    const fixture = {
      bookings: [{ id: bookingId, expires_at: expiresAt }],
      paymentAttempts: [{
        id: attemptId, booking_id: bookingId, external_payment_id: paymentId,
        status: "succeeded", amount_vnd: 95000, created_at: new Date(time),
      }],
    };
    await db.transaction(trx => seedCapturedPayments(trx, fixture));
    expect(await rows("payments").where({ id: paymentId }).first()).toMatchObject({
      booking_ref: bookingId, attempt_ref: attemptId, expires_at: expiresAt, status: "succeeded",
    });
    await rows("payments").where({ id: paymentId }).update({ status: "refunded" });
    await db.transaction(trx => seedCapturedPayments(trx, fixture));
    expect(await rows("payments").where({ id: paymentId }).first()).toMatchObject({ status: "refunded" });
    expect(await rows("payments").where({ booking_ref: bookingId })).toHaveLength(1);
  });
});
