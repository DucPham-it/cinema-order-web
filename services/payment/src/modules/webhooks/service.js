import { randomUUID } from "node:crypto";
import { paymentEvent, paymentEventDto } from "../../../../../packages/contracts/schemas/payment.js";
import { serviceToken } from "../../../../../packages/server/service-auth.js";
import { webhookSignature } from "../../../../../packages/server/webhook-signature.js";
import { paymentTable } from "../payments/repository.js";
import { maxDeliveryAttempts, retryDelaysMs } from "../jobs/retry-policy.js";
import { defaultWebhookTimeoutMs } from "./config.js";

class InvalidAcknowledgement extends Error {}

async function verifyCoreAcknowledgement(response) {
  let envelope;
  try {
    envelope = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new InvalidAcknowledgement();
    throw error;
  }
  if (envelope?.success !== true || envelope.statusCode !== response.status ||
      !paymentEventDto.safeParse(envelope.data).success) {
    throw new InvalidAcknowledgement();
  }
}

export function createWebhookSender({ url, apiKey, privateKey, issuer, secret, timeoutMs = defaultWebhookTimeoutMs, now = Date.now, fetchImpl = fetch }) {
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
    if (response.status === 200) {
      await verifyCoreAcknowledgement(response);
    } else {
      // A closed response stream must not turn a terminal HTTP error into a retry.
      await response.body?.cancel().catch(() => {});
    }
    return response.status;
  };
}

async function deliverStoredEvent(job, deliver) {
  const parsed = paymentEvent.safeParse(job.body);
  if (!parsed.success || parsed.data.eventId !== job.event_id || parsed.data.paymentId !== job.payment_id) {
    return { sent: false, retryable: false, code: "INVALID_STORED_EVENT" };
  }
  try {
    // Schema order keeps the signed bytes stable across JSONB round trips.
    const status = await deliver(Buffer.from(JSON.stringify(parsed.data)), job.event_id);
    return { sent: status === 200, retryable: status === 429 || status >= 500, code: "HTTP_" + status };
  } catch (error) {
    let code = "WEBHOOK_UNAVAILABLE";
    if (error instanceof InvalidAcknowledgement) code = "WEBHOOK_INVALID_ACK";
    else if (error?.name === "TimeoutError") code = "WEBHOOK_TIMEOUT";
    return { sent: false, retryable: true, code };
  }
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

      const { sent, retryable, code } = await deliverStoredEvent(job, deliver);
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
