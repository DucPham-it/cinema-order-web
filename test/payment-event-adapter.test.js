import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import request from "supertest";
import { AppError, createApp } from "../packages/server/http.js";
import { serviceToken } from "../packages/server/service-auth.js";
import { webhookSignature } from "../packages/server/webhook-signature.js";
import { createCoreRoutes } from "../services/api/src/app.js";

test("Core validates the webhook before JSON parsing and returns Booking results", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const apiKey = randomBytes(32).toString("hex");
  const secret = randomBytes(32).toString("hex");
  const issuer = "cinema-services";
  const events = new Map();
  const routes = createCoreRoutes({
    db: {},
    config: { webOrigin: "https://cinema.example.test" },
    env: {
      JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
      CORE_CREDENTIAL_KEY: randomBytes(32).toString("base64"),
      TICKET_SECRET: randomBytes(32).toString("base64"),
      CORE_OUTBOX_KEY: randomBytes(32).toString("base64"),
      PAYMENT_TO_CORE_API_KEY: apiKey, PAYMENT_WEBHOOK_HMAC_SECRET: secret,
      PAYMENT_SERVICE_PUBLIC_KEY: publicKey.export({ type: "spki", format: "pem" }),
      SERVICE_TOKEN_ISSUER: issuer,
    },
    async handlePaymentEvent(event) {
      if (event.amountVnd === 2) throw Object.assign(new Error("DB deadline"), { code: "57014" });
      const previous = events.get(event.eventId);
      if (previous && previous.amountVnd !== event.amountVnd) throw new AppError(409, "EVENT_PAYLOAD_MISMATCH", "Sai định danh");
      events.set(event.eventId, event);
    },
  });
  const app = createApp({ ...routes, serviceName: "core", logLevel: "silent" });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const token = await serviceToken({
    privateKey, issuer, audience: "cinema-core", scope: "payment-events:write", seconds: Number(timestamp),
  });
  const event = {
    eventId: randomUUID(), paymentId: randomUUID(), attemptRef: randomUUID(), bookingRef: randomUUID(),
    amountVnd: 100_000, currency: "VND", type: "payment.succeeded", occurredAt: new Date().toISOString(),
  };
  const post = (content, signed = content) => request(app).post("/api/v1/internal/payment-events")
    .set("Authorization", "Bearer " + token).set("X-API-Key", apiKey)
    .set("X-Webhook-Timestamp", timestamp).set("X-Webhook-Signature", webhookSignature(secret, timestamp, Buffer.from(signed)))
    .set("Content-Type", "application/json").send(content);
  const bytes = JSON.stringify(event, null, 2);
  await post(bytes).expect(200);
  await post(bytes).expect(200);
  await post(bytes + " ", bytes).expect(401);
  await post(JSON.stringify({ ...event, amountVnd: 1 })).expect(409);
  await post(JSON.stringify({ ...event, amountVnd: 2 })).expect(500);
  await post("{").expect(400);
  assert.deepEqual([...events.values()], [event]);
  const swagger = await request(app).get("/openapi.json").expect(200);
  assert.ok(swagger.body.paths["/internal/payment-events"]);
});
