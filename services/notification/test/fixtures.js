import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { SignJWT } from "jose";
import request from "supertest";
import { createApp } from "../../../packages/server/http.js";
import { createNotificationRouter } from "../src/modules/jobs/routes.js";
import { createServiceGuard } from "../src/modules/jobs/service-guard.js";
import { createNotificationService } from "../src/modules/jobs/service.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const serviceKey = randomBytes(32).toString("hex");
const issuer = "cinema-services";
const audience = "cinema-notification";
const authorize = createServiceGuard({
  serviceKey, issuer, corePublicKey: publicKey.export({ type: "spki", format: "pem" }),
});

export const origin = "https://cinema.example.test";
export const recipient = "demo@example.test";
export const verify = {
  template: "verify_email", recipient, data: { actionUrl: origin + "/verify-email?token=test-verify" },
};
export const reset = {
  template: "reset_password", recipient, data: { actionUrl: origin + "/reset-password?token=test-reset" },
};
export const ticket = {
  template: "ticket_issued", recipient,
  data: {
    bookingId: randomUUID(), bookingCode: "B".repeat(43),
    tickets: [
      { seatLabel: "A2", qrToken: "K7M9Q3XA" },
      { seatLabel: "A1", qrToken: "ABCDEFGH" },
    ],
  },
};

async function sign(claims = {}, key = privateKey) {
  const iat = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: issuer, aud: audience, iat, exp: iat + 60, scope: "notifications:send", ...claims,
  }).setProtectedHeader({ alg: "EdDSA" }).sign(key);
}

export function notificationApi({ repository, sendMail, now, allowedRecipient }) {
  const service = createNotificationService({
    repository, sendMail, now,
    config: { MAIL_ACTION_ORIGIN: origin, MAIL_DEMO_RECIPIENT: allowedRecipient },
  });
  const app = createApp({
    serviceName: "notification-test",
    apiRouter: createNotificationRouter({ service, authorize }),
    probe: async () => {},
    logLevel: "silent",
  });

  return async (key, input, { apiKey = serviceKey, jwt, claims, signingKey } = {}) => {
    const call = request(app).post("/api/v1/internal/notifications");
    if (key != null) call.set("Idempotency-Key", key);
    if (apiKey != null) call.set("X-API-Key", apiKey);
    if (jwt !== null) call.set("Authorization", "Bearer " + (jwt ?? await sign(claims, signingKey)));
    return call.send(input);
  };
}
