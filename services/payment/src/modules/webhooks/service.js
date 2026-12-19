import { randomUUID } from "node:crypto";
import { paymentEvent } from "../../../../../packages/contracts/schemas/payment.js";
import { serviceToken } from "../../../../../packages/server/service-auth.js";
import { webhookSignature } from "../../../../../packages/server/webhook-signature.js";
import { paymentTable } from "../payments/repository.js";
import { maxDeliveryAttempts, retryDelaysMs } from "../jobs/retry-policy.js";

export function createWebhookSender({ url, apiKey, privateKey, issuer, secret, timeoutMs = 3000, now = Date.now, fetchImpl = fetch }) {
  return async (body, requestId = randomUUID()) => {
    const seconds = Math.floor(now() / 1000);
    const timestamp = String(seconds);
    const token = await serviceToken({ privateKey, issuer, audience: "cinema-core", scope: "payment-events:write", seconds });
    // Redirects must never forward credentials or count as a successful callback.
    const response = await fetchImpl(url, {
      method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "Content-Type": "application/json", Authorization: "Bearer " + token, "X-API-Key": apiKey,
        "X-Request-Id": requestId, "X-Webhook-Timestamp": timestamp, "X-Webhook-Signature": webhookSignature(secret, timestamp, body),
      },
    });
    if (response.body) await response.body.cancel();
    return response.status;
  };
}

export function createWebhookQueue({ db, deliver, now = Date.now, log = console }) {
  const rows = client => paymentTable(client, "webhook_deliveries");
  return {
    recover() {
      return rows(db).where({ status: "processing" }).update({ status: "pending" });
    },

    async runNext() {
      const job = await db.transaction(async trx => {
        const row = await rows(trx).where({ status: "pending" }).where("next_attempt_at", "<=", new Date(now()))
          .orderBy("next_attempt_at").orderBy("id").forUpdate().first();
        if (!row) return null;
        if (row.attempts >= maxDeliveryAttempts) {
          await rows(trx).where({ id: row.id }).update({ status: "failed", last_error_code: "ATTEMPTS_EXHAUSTED" });
          return { ...row, exhausted: true };
        }
        const [claimed] = await rows(trx).where({ id: row.id }).update({
          status: "processing", attempts: row.attempts + 1,
        }).returning("*");
        return claimed;
      });
      if (!job) return false;
      if (job.exhausted) {
        log.warn({ requestId: job.event_id, eventId: job.event_id, attempts: job.attempts }, "Webhook attempts exhausted during recovery");
        return true;
      }

      let status;
      let code;
      try {
        // Zod reconstructs field order after PostgreSQL JSONB storage on every attempt.
        const body = Buffer.from(JSON.stringify(paymentEvent.parse(job.body)));
        status = await deliver(body, job.event_id);
        code = "HTTP_" + status;
      } catch (error) {
        code = error.name === "ZodError" ? "INVALID_STORED_EVENT" :
          error.name === "TimeoutError" ? "WEBHOOK_TIMEOUT" : "WEBHOOK_UNAVAILABLE";
      }

      const sent = status === 200;
      const retryable = status === 429 || status >= 500 || ["WEBHOOK_TIMEOUT", "WEBHOOK_UNAVAILABLE"].includes(code);
      const retry = retryable && job.attempts < maxDeliveryAttempts;
      await rows(db).where({ id: job.id, status: "processing" }).update({
        status: sent ? "sent" : retry ? "pending" : "failed",
        delivered_at: sent ? new Date(now()) : null,
        last_error_code: sent ? null : code,
        ...(retry && { next_attempt_at: new Date(now() + retryDelaysMs[job.attempts - 1]) }),
      });
      if (!sent) log.warn({ requestId: job.event_id, eventId: job.event_id, attempts: job.attempts, code }, "Webhook delivery failed");
      return true;
    },
  };
}
