import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createNotificationClient } from "../src/modules/auth/notification-client.js";

const { privateKey } = generateKeyPairSync("ed25519");
const env = {
  NOTIFICATION_BASE_URL: "http://localhost:3002/api/v1/",
  CORE_TO_NOTIFICATION_API_KEY: "n".repeat(32),
  CORE_SERVICE_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
};

function sendWithResponse(response) {
  const sendNotification = createNotificationClient({ env, fetchImpl: async () => response });
  return sendNotification("00000000-0000-4000-8000-000000000001", {}, new AbortController().signal);
}

describe("notification client", () => {
  it.each(["IDEMPOTENCY_MISMATCH", "DELIVERY_RETRY_EXHAUSTED"])(
    "preserves the original HTTP 409 error code %s",
    async (code) => {
      const response = Response.json({ success: false, error: { code } }, { status: 409 });

      await expect(sendWithResponse(response)).resolves.toEqual({ status: "failed", code });
    },
  );

  it.each([
    ["an empty body", null],
    ["malformed JSON", "not JSON"],
    ["a missing error code", JSON.stringify({ success: false, error: {} })],
    ["an unknown error code", JSON.stringify({ success: false, error: { code: "UNKNOWN" } })],
  ])("falls back to NOTIFICATION_HTTP_409 with %s", async (_description, body) => {
    const response = new Response(body, { status: 409 });

    await expect(sendWithResponse(response)).resolves.toEqual({
      status: "failed",
      code: "NOTIFICATION_HTTP_409",
    });
  });
});
