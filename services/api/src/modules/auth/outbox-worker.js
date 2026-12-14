import { z } from "zod";
import { emailActionNotificationSchema, recipientSchema } from "../../../../../packages/contracts/schemas/notification.js";
import { createOutboxCrypto } from "../credentials/crypto.js";
import { withEmailAction } from "./email-action-queue.js";

const BACKOFF_MS = [5_000, 30_000, 120_000];
const MAX_ATTEMPTS = BACKOFF_MS.length + 1;
const REPLAY_WINDOW_MS = 23 * 60 * 60 * 1000;
const IDLE_DELAY_MS = 1_000;
const emailTokenIdSchema = z.guid();

function expiryCode(job, time) {
  const expiresAt = Date.parse(job.payload.expiresAt);
  if (!Number.isFinite(expiresAt)) return "AUTH_OUTBOX_INVALID_PAYLOAD";
  if (time >= expiresAt) return "AUTH_OUTBOX_EXPIRED";
  if (time >= new Date(job.created_at).getTime() + REPLAY_WINDOW_MS) return "AUTH_OUTBOX_REPLAY_EXPIRED";
  return null;
}

function terminalCode(job, time) {
  return expiryCode(job, time) ?? (job.attempts >= MAX_ATTEMPTS ? "AUTH_OUTBOX_RETRY_EXHAUSTED" : null);
}

export function createAuthOutboxWorker({ repository, sendNotification, env, now = Date.now, log = console }) {
  const { decryptOutboxAction } = createOutboxCrypto(env);
  const controller = new AbortController();
  let timer;
  let running;
  let started = false;

  async function finishFailed(job, code) {
    await repository.finish(job, { status: "failed", last_error_code: code });
    log.warn("Auth outbox job failed", { eventId: job.id, code });
  }

  async function prepare(job, time, trx) {
    const code = terminalCode(job, time);
    if (code) return { code };

    const { template, recipient, envelope, emailTokenId } = job.payload;
    let input;
    try {
      emailTokenIdSchema.parse(emailTokenId);
      input = emailActionNotificationSchema.parse({
        template,
        recipient,
        data: { actionUrl: decryptOutboxAction(job.id, template, envelope) },
      });
    } catch {
      return { code: "AUTH_OUTBOX_INVALID_PAYLOAD" };
    }

    // A database error here rolls back the claim before any Notification request.
    if (!(await repository.hasActiveEmailToken(emailTokenId, template, trx))) {
      return { code: "AUTH_OUTBOX_TOKEN_INACTIVE" };
    }

    return { input };
  }

  async function processNext() {
    const next = await repository.next(now());
    if (!next) return false;
    const recipient = recipientSchema.safeParse(next.recipient);
    return withEmailAction(recipient.success ? recipient.data : next.id, async () => {
      const claimed = await repository.claim(next.id, now(), prepare);
      if (!claimed) return false;
      const { job, code, input } = claimed;
      if (code) {
        log.warn("Auth outbox job failed", { eventId: job.id, code });
      } else {
        await deliver(job, input);
      }
      return true;
    });
  }

  async function deliver(job, input) {
    const expired = expiryCode(job, now());
    if (expired) {
      await finishFailed(job, expired);
      return;
    }

    let result;
    try {
      result = await sendNotification(job.id, input, controller.signal);
    } catch {
      result = { status: "retry", code: "NOTIFICATION_TRANSPORT_ERROR" };
    }

    if (result.status === "sent") {
      await repository.finish(job, { status: "sent", last_error_code: null });
      return;
    }
    if (result.status === "failed") {
      await finishFailed(job, result.code);
      return;
    }

    const polling = result.status === "processing";
    const delay = polling ? result.delay : BACKOFF_MS[job.attempts - 1];
    if (delay === undefined) {
      await finishFailed(job, result.code);
      return;
    }
    const time = now();
    const expiredAfterRequest = expiryCode(job, time);
    if (expiredAfterRequest && !polling) {
      await finishFailed(job, expiredAfterRequest);
      return;
    }

    // A 202 did not start a delivery. Undo the provisional attempt recorded at claim.
    await repository.finish(job, {
      status: "pending",
      attempts: polling ? job.attempts - 1 : job.attempts,
      next_attempt_at: new Date(Math.min(
        time + delay,
        Date.parse(job.payload.expiresAt),
        new Date(job.created_at).getTime() + REPLAY_WINDOW_MS,
      )),
      last_error_code: result.code ?? null,
    });
  }

  function tick() {
    running = processNext()
      .catch(() => {
        // A failed write can leave a claimed row in processing until startup recovery.
        log.error("Auth outbox iteration failed", { code: "AUTH_OUTBOX_WORKER_ERROR" });
      })
      .then((processed) => {
        if (!controller.signal.aborted) timer = setTimeout(tick, processed ? 0 : IDLE_DELAY_MS);
      });
  }

  return {
    start() {
      if (started || controller.signal.aborted) return;
      started = true;
      tick();
    },
    async stop() {
      clearTimeout(timer);
      controller.abort();
      await running;
    },
  };
}
