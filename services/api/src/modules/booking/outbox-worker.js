import {
  OUTBOX_BACKOFF_SECONDS,
  OUTBOX_MAX_ATTEMPTS,
} from "./rules.js";

import {
  canRetryPaymentCreate,
  finishPaymentCreate,
  isPayableBooking,
  sendPaymentCreate,
} from "./payment-create.js";

export const BOOKING_OUTBOX_KINDS = Object.freeze([
  "payment.create",
  "payment.refund",
  "notification.send",
]);

/**
 * Sequential Core Booking outbox worker following Database Contract §3.1 (DB-06):
 * - Payment creation uses a bounded claim and checks its identity when committing the result.
 * - Other jobs retain startup recovery and preserve attempts, schedule, and identity.
 * - Short transaction claims 1 job (`status = 'processing'`, `attempts = attempts + 1`), commits before HTTP I/O.
 * - Max 1 initial + 3 retries = 4 total attempts (backoff 5s / 30s / 120s).
 * - Notification `202 processing` is NOT marked `sent` and polling does NOT count as a new provider send attempt.
 */
export function createBookingOutboxWorker({
  repository,
  ticketsService,
  paymentClient = null,
  notificationClient = null,
  kinds = BOOKING_OUTBOX_KINDS,
  now = () => new Date(),
  pollDelaySeconds = 5,
}) {
  if (!repository) {
    throw new TypeError("Booking repository is required");
  }

  const controller = new AbortController();
  const sendNotificationFn =
    typeof notificationClient === "function"
      ? notificationClient
      : notificationClient?.sendNotification ?? null;

  function nextBackoffDate(attemptNumber) {
    const idx = Math.min(
      Math.max(0, attemptNumber - 1),
      OUTBOX_BACKOFF_SECONDS.length - 1,
    );
    return new Date(now().getTime() + OUTBOX_BACKOFF_SECONDS[idx] * 1000);
  }

  async function recoverOnStartup() {
    return repository.recoverProcessingOutbox(kinds);
  }

  async function dispatchJob(job) {
    if (job.kind === "notification.send") {
      if (!ticketsService || !sendNotificationFn) {
        throw Object.assign(new Error("Notification client not configured"), {
          code: "NOTIFICATION_UNAVAILABLE",
        });
      }
      // Only handle Booking's `ticket_issued` notifications; Auth outbox is owned by N1.
      if (job.payload?.template !== "ticket_issued") {
        throw Object.assign(new Error("Unsupported notification template"), {
          code: "UNSUPPORTED_TEMPLATE",
          terminal: true,
        });
      }

      const { idempotencyKey, ...input } =
        await ticketsService.buildTicketIssuedNotificationRequest(job);
      const result = await sendNotificationFn(
        idempotencyKey,
        input,
        controller.signal,
      );

      if (result?.status === "sent") {
        await repository.markOutboxSent(job.id);
        return { outcome: "sent", jobId: job.id };
      }

      if (result?.status === "processing") {
        // Notification is still processing: do not mark sent, poll again with same outbox ID,
        // and revert attempt increment so polling does not consume provider retry quota.
        const delayMs =
          Number.isFinite(result.delay) && result.delay > 0
            ? result.delay
            : pollDelaySeconds * 1000;
        await repository.rescheduleOutbox(job.id, {
          attempts: Math.max(0, job.attempts - 1),
          nextAttemptAt: new Date(now().getTime() + delayMs),
          lastErrorCode: "PROCESSING",
        });
        return { outcome: "polling", jobId: job.id };
      }

      if (result?.status === "failed") {
        const code =
          typeof result.code === "string" && result.code.length > 0
            ? result.code
            : "NOTIFICATION_FAILED";
        await repository.markOutboxFailed(job.id, code);
        return { outcome: "failed", jobId: job.id, code };
      }

      if (result?.status === "retry") {
        const code =
          typeof result.code === "string" && result.code.length > 0
            ? result.code
            : "NOTIFICATION_RETRY";
        throw Object.assign(new Error(`Notification retry: ${code}`), {
          code,
        });
      }

      throw Object.assign(new Error("Invalid notification client response"), {
        code: "NOTIFICATION_INVALID_RESPONSE",
      });
    }

    if (job.kind === "payment.create") {
      const { showtimeId, bookingRef, attemptRef } = job.payload;
      const existing = await repository.withLockedShowtime(showtimeId, async ({ trx, dbNow }) => {
        if (Date.parse(job.claimUntil) <= dbNow.getTime()) return { expiredClaim: true };
        await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
        const booking = await repository.lockBookingById(trx, bookingRef);
        if (!isPayableBooking(booking, dbNow)) return { code: "BOOKING_NOT_PAYABLE" };
        const attempt = await repository.lockPaymentAttemptById(trx, attemptRef);
        if (!attempt || attempt.bookingId !== bookingRef) return { code: "PAYMENT_CONFLICT" };
        return attempt.externalPaymentId ? { paymentId: attempt.externalPaymentId } : null;
      });
      if (existing?.expiredClaim) return { outcome: "claim_expired", jobId: job.id };

      const result = existing ?? await sendPaymentCreate(paymentClient, job.payload, {
        signal: controller.signal,
        operation: "payment.create.worker",
        retryCount: job.attempts - 1,
      });
      const settled = await finishPaymentCreate(repository, job, result, {
        retryInWorker: job.attempts < OUTBOX_MAX_ATTEMPTS && canRetryPaymentCreate(result.code),
        nextAttemptAt: nextBackoffDate(job.attempts),
      });
      if (settled.paymentId) return { outcome: "sent", jobId: job.id };
      if (!settled.code) return { outcome: "claim_expired", jobId: job.id };
      return {
        outcome: settled.retry ? "retry_scheduled" : "failed",
        jobId: job.id,
        code: settled.code,
      };
    }

    if (job.kind === "payment.refund") {
      if (!paymentClient) {
        throw Object.assign(new Error("Payment client not configured"), {
          code: "PAYMENT_UNAVAILABLE",
        });
      }
      // outbox_events.id is the stable refundRef across retries (Database Contract §3)
      const response = await paymentClient.createRefund(
        {
          refundRef: job.id,
          paymentId: job.payload.paymentId,
          bookingRef: job.payload.bookingId,
          amountVnd: job.payload.amountVnd,
          reason: job.payload.reason,
        },
        { signal: controller.signal },
      );

      if (response.status >= 200 && response.status < 300) {
        await repository.markOutboxSent(job.id);
        return { outcome: "sent", jobId: job.id };
      }

      if (response.status === 409) {
        await repository.markOutboxFailed(job.id, "REFUND_CONFLICT");
        return { outcome: "failed", jobId: job.id, code: "REFUND_CONFLICT" };
      }

      throw Object.assign(new Error(`Refund HTTP ${response.status}`), {
        code: `HTTP_${response.status}`,
      });
    }

    await repository.markOutboxFailed(job.id, "UNKNOWN_OUTBOX_KIND");
    return { outcome: "failed", jobId: job.id, code: "UNKNOWN_OUTBOX_KIND" };
  }

  async function runOnce() {
    const job = await repository.claimNextDueOutbox(kinds);
    if (!job) return null;

    // If attempts already exceeded max (e.g., crashed on final attempt and recovered on startup),
    // fail without calling external provider again.
    if (job.attempts > OUTBOX_MAX_ATTEMPTS) {
      const code = job.lastErrorCode ?? "MAX_ATTEMPTS_EXCEEDED";
      if (job.kind === "payment.create") {
        await finishPaymentCreate(repository, job, { code });
      } else {
        await repository.markOutboxFailed(job.id, code);
      }
      return { outcome: "failed", jobId: job.id, code: "MAX_ATTEMPTS_EXCEEDED" };
    }

    try {
      return await dispatchJob(job);
    } catch (error) {
      // A database failure must leave the fenced payment claim available for expiry recovery.
      if (job.kind === "payment.create") throw error;
      const errorCode = error.code || "DELIVERY_ERROR";
      if (error.terminal || job.attempts >= OUTBOX_MAX_ATTEMPTS) {
        await repository.markOutboxFailed(job.id, errorCode);
        return { outcome: "failed", jobId: job.id, code: errorCode };
      }

      await repository.rescheduleOutbox(job.id, {
        nextAttemptAt: nextBackoffDate(job.attempts),
        lastErrorCode: errorCode,
      });
      return { outcome: "retry_scheduled", jobId: job.id, code: errorCode };
    }
  }

  return Object.freeze({
    recoverOnStartup,
    runOnce,
    abort: () => controller.abort(),
  });
}
