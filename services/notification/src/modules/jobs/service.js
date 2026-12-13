import { createHash } from "node:crypto";
import {
  idempotencyKeySchema,
  notificationRequestSchema,
} from "../../../../../packages/contracts/schemas/notification.js";
import { AppError } from "../../../../../packages/server/http.js";
import {
  notificationMetadata,
  sameNotification,
  deliveryDecision,
  deliveryFailurePatch,
} from "./delivery-policy.js";
import { renderMail } from "./mail.js";

function sent(id, providerMessageId) {
  return { status: 200, data: { id, status: "sent", providerMessageId: providerMessageId ?? null } };
}

export function createNotificationService({ repository, config, sendMail, now = Date.now, render = renderMail }) {
  const allowedRecipient = config.MAIL_DEMO_RECIPIENT?.trim().toLowerCase();

  function validateDelivery(input) {
    if (allowedRecipient && input.recipient !== allowedRecipient) {
      throw new AppError(403, "RECIPIENT_NOT_ALLOWED", "Recipient is not allowed");
    }
    if ("actionUrl" in input.data) {
      const url = new URL(input.data.actionUrl);
      if (url.origin !== config.MAIL_ACTION_ORIGIN || url.username || url.password) {
        throw new AppError(422, "ACTION_ORIGIN_MISMATCH", "Invalid email action origin");
      }
    }
  }

  function claim(key, input) {
    return repository.transaction(async (trx) => {
      const row = await repository.insertAndLock(trx, {
        key,
        template: input.template,
        recipient: input.recipient,
        metadata: notificationMetadata(input),
        time: new Date(now()),
      });
      if (!sameNotification(row, input)) {
        throw new AppError(409, "IDEMPOTENCY_MISMATCH", "Notification metadata mismatch");
      }

      const decision = deliveryDecision(row, now());
      if (decision === "send") return { decision, row: await repository.claim(trx, row) };
      if (decision === "exhausted" && row.status !== "failed") {
        // Commit the terminal state before returning HTTP 409.
        await repository.markExhausted(trx, row);
      }
      return { decision, row };
    });
  }

  return {
    async deliver(rawKey, body, log) {
      const key = idempotencyKeySchema.parse(rawKey);
      const input = notificationRequestSchema.parse(body);
      validateDelivery(input);
      const { decision, row } = await claim(key, input);

      if (decision === "sent") return sent(row.id, row.provider_message_id);
      if (decision === "exhausted") {
        log?.warn({ code: "DELIVERY_RETRY_EXHAUSTED" }, "Notification delivery stopped");
        throw new AppError(409, "DELIVERY_RETRY_EXHAUSTED", "Delivery retries are exhausted");
      }
      if (decision !== "send") {
        const retryAfter = decision === "waiting"
          ? Math.max(1, Math.ceil((new Date(row.next_attempt_at).getTime() - now()) / 1000))
          : undefined;
        return { status: 202, data: { id: row.id, status: "processing" }, retryAfter };
      }

      // Render and deliver outside the claim transaction. Only the stable event key is hashed.
      const providerKey = createHash("sha256").update(key).digest("hex");
      let providerMessageId;
      try {
        providerMessageId = await sendMail(await render(input), providerKey);
      } catch {
        await repository.finish(row, deliveryFailurePatch(row, now()));
        log?.warn({ code: "MAIL_DELIVERY_FAILED" }, "Notification provider failed");
        throw new AppError(503, "MAIL_DELIVERY_FAILED", "Email delivery failed");
      }

      // A DB failure after provider acceptance must leave the job for startup recovery.
      await repository.finish(row, {
        status: "sent",
        sent_at: new Date(now()),
        provider_message_id: providerMessageId ?? null,
        last_error_code: null,
      });
      return sent(row.id, providerMessageId);
    },
  };
}
