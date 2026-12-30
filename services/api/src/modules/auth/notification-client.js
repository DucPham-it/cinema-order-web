import { createPrivateKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { SignJWT } from "jose";
import { currentRequestId } from "../../../../../packages/server/request-context.js";
import {
  notificationProcessingSchema,
  notificationSentSchema,
} from "../../../../../packages/contracts/schemas/notification.js";

const REQUEST_TIMEOUT_MS = 15_000;

export function createNotificationClient({ env = process.env, fetchImpl = fetch } = {}) {
  const base = new URL(env.NOTIFICATION_BASE_URL);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if ((base.protocol !== "https:" && !(base.protocol === "http:" && loopback)) ||
      base.username || base.password || base.search || base.hash) {
    throw new Error("Invalid NOTIFICATION_BASE_URL");
  }
  const endpoint = `${base.href.replace(/\/$/, "")}/internal/notifications`;
  const serviceKey = env.CORE_TO_NOTIFICATION_API_KEY;
  if (!serviceKey || serviceKey.length < 32 || serviceKey.trim() !== serviceKey) {
    throw new Error("Invalid CORE_TO_NOTIFICATION_API_KEY");
  }
  const keyPem = env.CORE_SERVICE_PRIVATE_KEY ||
    (env.CORE_SERVICE_PRIVATE_KEY_FILE && readFileSync(env.CORE_SERVICE_PRIVATE_KEY_FILE, "utf8"));
  if (!keyPem) throw new Error("Set CORE_SERVICE_PRIVATE_KEY or CORE_SERVICE_PRIVATE_KEY_FILE");
  const privateKey = createPrivateKey(keyPem.replaceAll("\\n", "\n"));
  if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("Use an Ed25519 Core private key");

  return async function sendNotification(id, input, signal) {
    const token = await new SignJWT({ scope: "notifications:send" })
      .setProtectedHeader({ alg: "EdDSA" })
      .setIssuer(env.SERVICE_TOKEN_ISSUER || "cinema-services")
      .setAudience("cinema-notification")
      .setIssuedAt()
      .setExpirationTime("60s")
      .sign(privateKey);

    const response = await fetchImpl(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-API-Key": serviceKey,
        "Idempotency-Key": id,
        "X-Request-Id": currentRequestId() ?? id,
      },
      body: JSON.stringify(input),
    });

    if (response.status === 200 || response.status === 202) {
      const body = await response.json();
      const schema = response.status === 200 ? notificationSentSchema : notificationProcessingSchema;
      if (body?.success !== true || !schema.safeParse(body.data).success) {
        return { status: "retry", code: "NOTIFICATION_INVALID_RESPONSE" };
      }
      if (response.status === 200) return { status: "sent" };
      const retryAfter = response.headers.get("Retry-After") ?? "";
      return {
        status: "processing",
        delay: /^\d{1,8}$/.test(retryAfter) ? Math.max(1, Number(retryAfter)) * 1000 : 5_000,
      };
    }

    if (response.status === 409) {
      const body = await response.json().catch(() => null);
      const code = body?.error?.code;
      return {
        status: "failed",
        code: code === "IDEMPOTENCY_MISMATCH" || code === "DELIVERY_RETRY_EXHAUSTED"
          ? code
          : "NOTIFICATION_HTTP_409",
      };
    }

    await response.body?.cancel().catch(() => {});
    if (response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status)) {
      return { status: "failed", code: `NOTIFICATION_HTTP_${response.status}` };
    }
    return { status: "retry", code: `NOTIFICATION_HTTP_${response.status}` };
  };
}
