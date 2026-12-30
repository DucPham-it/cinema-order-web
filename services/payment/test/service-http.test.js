import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { serviceToken } from "../../../packages/server/service-auth.js";
import { createNotificationApp } from "../../notification/src/app.js";
import { createServiceGuard } from "../../notification/src/modules/jobs/service-guard.js";
import { createPaymentApp } from "../src/app.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const issuer = "cinema-services";
const apiKey = randomBytes(32).toString("hex");
const paymentBody = {
  attemptRef: randomUUID(), bookingRef: randomUUID(), amountVnd: 100_000, currency: "VND",
  expiresAt: new Date(Date.now() + 120_000).toISOString(),
};
const paymentId = randomUUID();
const refundPath = `/api/v1/internal/payments/${paymentId}/refunds`;
const refundBody = { refundRef: randomUUID(), amountVnd: 100_000, reason: "booking_cancellation" };

function payment(http, handler) {
  return createPaymentApp({
    ...http,
    inbound: { apiKey, publicKey, issuer },
    payments: { create: handler },
    refunds: { request: handler },
  });
}

function notification(http, handler) {
  const authorize = createServiceGuard({
    serviceKey: apiKey,
    corePublicKey: publicKey.export({ type: "spki", format: "pem" }),
    issuer,
  });
  return createNotificationApp({ ...http, apiKey, authorize, service: { deliver: handler } });
}

async function authorization(audience, scope) {
  const token = await serviceToken({ privateKey, issuer, audience, scope, seconds: Math.floor(Date.now() / 1000) });
  return { "X-API-Key": apiKey, Authorization: "Bearer " + token };
}

afterEach(() => vi.restoreAllMocks());

describe.each([
  ["Payment", payment, "cinema-payment", "payments:create", "/api/v1/internal/payments", paymentBody, 201],
  ["Notification", notification, "cinema-notification", "notifications:send", "/api/v1/internal/notifications", {}, 200],
])("%s HTTP layer", (_name, buildApp, audience, scope, path, body, status) => {
  it("isolates global budgets, preserves authentication and health, and recovers after the window", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const handler = vi.fn(() => ({ status, data: { accepted: true } }));
    const app = request(buildApp({
      probe: async () => {}, logLevel: "silent", trustProxyHops: 0,
      rateLimits: { general: 1, core: 2, route: 5 },
    }, handler));
    const auth = await authorization(audience, scope);
    const post = headers => app.post(path).set(headers).send(body);
    await post({ "X-Forwarded-For": "192.0.2.1" }).expect(401);
    const limited = await post({ "X-Forwarded-For": "192.0.2.2" }).expect(429);
    expect(limited.body).toMatchObject({
      success: false, statusCode: 429, error: { code: "RATE_LIMITED" },
      requestId: limited.headers["x-request-id"],
    });
    expect(limited.headers["retry-after"]).toBe("1");
    expect(limited.headers.ratelimit).toMatch(/"api"/);
    await post(auth).expect(status);
    await post(auth).expect(status);
    await post(auth).expect(429);
    await app.get("/health").expect(200);
    expect(handler).toHaveBeenCalledTimes(2);
    clock.mockReturnValue(Date.now() + 1001);
    await post(auth).expect(status);
  });

  it("limits the route after JWT verification", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const handler = vi.fn(() => ({ status, data: { accepted: true } }));
    const app = request(buildApp({
      probe: async () => {}, logLevel: "silent", rateLimits: { route: 1 },
    }, handler));
    await app.post(path).set("X-API-Key", apiKey).send(body).expect(401);
    const auth = await authorization(audience, scope);
    await app.post(path).set(auth).send(body).expect(status);
    const limited = await app.post(path).set(auth).send(body).expect(429);
    expect(limited.headers.ratelimit).toMatch(/"(payment-create|notification-send)"/);
    if (audience === "cinema-payment") {
      await app.post(refundPath).set(await authorization(audience, "payments:refund")).send(refundBody).expect(202);
    }
    expect(handler).toHaveBeenCalledTimes(audience === "cinema-payment" ? 2 : 1);
  });
});

it("serves the generated Notification spec and disables Swagger submissions", async () => {
  const handler = vi.fn();
  const app = request(notification({ probe: async () => {}, logLevel: "silent" }, handler));
  const generated = JSON.parse(readFileSync(new URL("../../../contracts/openapi.notification.json", import.meta.url)));
  const { body } = await app.get("/openapi.json").expect(200);
  expect(body).toEqual({ ...generated, servers: [{ url: "/api/v1" }] });
  expect(body.paths["/internal/notifications"].post.security).toEqual([{ serviceKey: [], bearerAuth: [] }]);
  const docs = await app.get("/docs/").expect(200);
  expect(docs.text).toContain('id="swagger-ui"');
  const init = await app.get("/docs/swagger-ui-init.js").expect(200);
  expect(init.text).toMatch(/"supportedSubmitMethods":\s*\[\]/);
  await app.post("/api/v1/internal/notifications").send({}).expect(401);
  expect(handler).not.toHaveBeenCalled();
});
