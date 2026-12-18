import { generateKeyPairSync, randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createServiceGuard } from "../src/modules/jobs/service-guard.js";
import { notificationApi, origin, recipient, ticket, verify } from "./fixtures.js";

function fixture() {
  const repository = { transaction: vi.fn() };
  const sendMail = vi.fn();
  const post = notificationApi({ repository, sendMail, allowedRecipient: recipient });
  return async (key, body, auth, status, code) => {
    const result = await post(key, body, auth);
    expect(result.status).toBe(status);
    expect(result.body).toMatchObject({ success: false, error: { code } });
    expect(result.text).not.toContain("test-verify");
    expect(repository.transaction).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  };
}

describe("Notification HTTP validation before job creation", () => {
  it.each([
    ["missing API key", { apiKey: null }, 401, "SERVICE_AUTH_REQUIRED"],
    ["incorrect API key", { apiKey: "invalid" }, 401, "SERVICE_AUTH_REQUIRED"],
    ["missing JWT", { jwt: null }, 401, "SERVICE_AUTH_REQUIRED"],
    ["malformed JWT", { jwt: "not-a-jwt" }, 401, "INVALID_SERVICE_TOKEN"],
    ["wrong signature", { signingKey: generateKeyPairSync("ed25519").privateKey }, 401, "INVALID_SERVICE_TOKEN"],
    ["wrong issuer", { claims: { iss: "other" } }, 401, "INVALID_SERVICE_TOKEN"],
    ["cinema-core as the default issuer", { claims: { iss: "cinema-core" } }, 401, "INVALID_SERVICE_TOKEN"],
    ["wrong audience", { claims: { aud: "other" } }, 401, "INVALID_SERVICE_TOKEN"],
    ["expired", { claims: { iat: 100, exp: 160 } }, 401, "INVALID_SERVICE_TOKEN"],
    ["over 60 seconds", { claims: { exp: Math.floor(Date.now() / 1000) + 600 } }, 401, "INVALID_SERVICE_TOKEN"],
    ["no expiration", { claims: { exp: undefined } }, 401, "INVALID_SERVICE_TOKEN"],
    ["no scope", { claims: { scope: undefined } }, 403, "SERVICE_SCOPE_REQUIRED"],
    ["different scope", { claims: { scope: "notifications:send-all" } }, 403, "SERVICE_SCOPE_REQUIRED"],
  ])("rejects %s", async (_, auth, status, code) => {
    await fixture()(randomUUID(), verify, auth, status, code);
  });

  it.each([
    ["missing event key", null, verify],
    ["invalid event key", "bad key", verify],
    ["unknown template", randomUUID(), { ...verify, template: "staff_activation" }],
    ["bad recipient", randomUUID(), { ...verify, recipient: "invalid" }],
    ["unknown field", randomUUID(), { ...verify, password: "unexpected" }],
    ["wrong protocol", randomUUID(), { ...verify, data: { actionUrl: "ftp://cinema.example.test" } }],
    ["extra data", randomUUID(), { ...verify, data: { ...verify.data, token: "unknown" } }],
    ["empty tickets", randomUUID(), { ...ticket, data: { ...ticket.data, tickets: [] } }],
    ["formatted QR", randomUUID(), { ...ticket, data: { ...ticket.data,
      tickets: [{ seatLabel: "A1", qrToken: "K7M9-Q3XA" }] } }],
  ])("rejects %s", async (_, key, body) => {
    await fixture()(key, body, {}, 422, "VALIDATION_ERROR");
  });

  it("enforces the approved recipient and rejects userinfo and origin changes", async () => {
    const reject = fixture();
    await reject(randomUUID(), { ...verify, recipient: "other@example.test" }, {}, 403, "RECIPIENT_NOT_ALLOWED");
    for (const actionUrl of [origin + ".invalid/test", "https://name:pass@cinema.example.test/test"]) {
      await reject(randomUUID(), { ...verify, data: { actionUrl } }, {}, 422, "ACTION_ORIGIN_MISMATCH");
    }
  });

  it("rejects a weak API key and a non-Ed25519 public key at startup", () => {
    const corePublicKey = generateKeyPairSync("ec", { namedCurve: "P-256" })
      .publicKey.export({ format: "pem", type: "spki" });
    expect(() => createServiceGuard({ serviceKey: "short", corePublicKey })).toThrow();
    expect(() => createServiceGuard({ serviceKey: randomUUID(), corePublicKey })).toThrow(/Ed25519/);
  });
});
