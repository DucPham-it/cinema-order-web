import {
  createHash,
  createPublicKey,
  timingSafeEqual,
} from "node:crypto";

import { Router } from "express";
import { jwtVerify } from "jose";

import {
  notificationRequestSchema,
  idempotencyKeySchema,
} from "../../../../../packages/contracts/schemas/notification.js";

import {
  AppError,
  send,
} from "../../../../../packages/server/http.js";

import { renderMail } from "./mail.js";

import {
  notificationMetadata,
  sameNotification,
  deliveryDecision,
  deliveryFailurePatch,
} from "./delivery-policy.js";

// Used for authentication and provider keys, NOT request payloads.
const hash = (value) =>
  createHash("sha256").update(value).digest("hex");

const jobs = (db) =>
  db
    .withSchema("cinema_notification")
    .table("notification_jobs");

export function createServiceGuard({
  serviceKey,
  corePublicKey,
  issuer = "cinema-core",
}) {
  if (!serviceKey || serviceKey.length < 32) {
    throw new Error(
      "Set a random CORE_TO_NOTIFICATION_API_KEY " +
        "of at least 32 characters",
    );
  }

  if (!corePublicKey) {
    throw new Error("Set CORE_SERVICE_PUBLIC_KEY");
  }

  const publicKey = createPublicKey(
    corePublicKey.replaceAll("\\n", "\n"),
  );

  if (publicKey.asymmetricKeyType !== "ed25519") {
    throw new Error("Use an Ed25519 public key for Core");
  }

  const expected = Buffer.from(hash(serviceKey));

  return async (req, _res, next) => {
    const actual = Buffer.from(
      hash(req.get("X-API-Key") ?? ""),
    );

    const token =
      /^Bearer ([^ ]+)$/i.exec(
        req.get("Authorization") ?? "",
      )?.[1];

    if (!timingSafeEqual(actual, expected) || !token) {
      throw new AppError(
        401,
        "SERVICE_AUTH_REQUIRED",
        "Service authentication required",
      );
    }

    let payload;

    try {
      ({ payload } = await jwtVerify(token, publicKey, {
        algorithms: ["EdDSA"],
        issuer,
        audience: "cinema-notification",
        requiredClaims: ["iat", "exp"],
        maxTokenAge: "60s",
        clockTolerance: 5,
      }));

      if (
        payload.exp - payload.iat > 60 ||
        payload.exp <= payload.iat
      ) {
        throw new Error("Invalid token lifetime");
      }
    } catch {
      throw new AppError(
        401,
        "INVALID_SERVICE_TOKEN",
        "Invalid service token",
      );
    }

    if (
      typeof payload.scope !== "string" ||
      !payload.scope.split(" ").includes("notifications:send")
    ) {
      throw new AppError(
        403,
        "SERVICE_SCOPE_REQUIRED",
        "Notification scope required",
      );
    }

    next();
  };
}

// Call ONLY during startup, after the previous process has stopped.
export async function recoverNotificationJobs(db) {
  // Fail before listening if the required migration is missing.
  await jobs(db).select("last_error_code").limit(0);

  return jobs(db)
    .where({ status: "processing" })
    .update({ status: "pending" });
}

export function createNotificationRouter({
  db,
  authorize,
  sendMail,
  config,
  now = Date.now,
  render = renderMail,
}) {
  const router = Router();

  router.post(
    "/internal/notifications",
    authorize,
    async (req, res) => {
      const idempotencyKey = idempotencyKeySchema.parse(
        req.get("Idempotency-Key"),
      );

      const input = notificationRequestSchema.parse(req.body);

      const allowedRecipient =
        config.MAIL_DEMO_RECIPIENT?.trim().toLowerCase();

      if (
        allowedRecipient &&
        input.recipient !== allowedRecipient
      ) {
        throw new AppError(
          403,
          "RECIPIENT_NOT_ALLOWED",
          "Recipient is not allowed",
        );
      }

      if ("actionUrl" in input.data) {
        const action = new URL(input.data.actionUrl);

        if (
          action.origin !== config.MAIL_ACTION_ORIGIN ||
          action.username ||
          action.password
        ) {
          throw new AppError(
            422,
            "ACTION_ORIGIN_MISMATCH",
            "Invalid email action origin",
          );
        }
      }

      const claim = await db.transaction(async (trx) => {
        const time = new Date(now());

        await jobs(trx)
          .insert({
            idempotency_key: idempotencyKey,
            template: input.template,
            recipient: input.recipient,

            // Never persist actionUrl, bookingCode or qrToken.
            data: notificationMetadata(input),

            status: "pending",
            attempts: 0,
            created_at: time,
            next_attempt_at: time,
          })
          .onConflict("idempotency_key")
          .ignore();

        const row = await jobs(trx)
          .where({ idempotency_key: idempotencyKey })
          .forUpdate()
          .first();

        if (!row) {
          throw new Error("Notification job is missing");
        }

        if (!sameNotification(row, input)) {
          // Legacy requestHash rows also fail closed here.
          // Do not silently overwrite or resend them.
          throw new AppError(
            409,
            "IDEMPOTENCY_MISMATCH",
            "Notification metadata mismatch",
          );
        }

        const decision = deliveryDecision(row, now());

        if (decision === "exhausted") {
          if (row.status !== "failed") {
            await jobs(trx)
              .where({ id: row.id })
              .update({
                status: "failed",
                last_error_code:
                  row.last_error_code ??
                  "DELIVERY_RETRY_EXHAUSTED",
              });
          }

          // Commit the failed status before returning HTTP 409.
          return { decision, row };
        }

        if (decision !== "send") {
          return { decision, row };
        }

        const [claimed] = await jobs(trx)
          .where({ id: row.id })
          .update({
            status: "processing",
            attempts: row.attempts + 1,
          })
          .returning("*");

        return {
          decision,
          row: claimed,
        };
      });

      const { decision, row } = claim;

      if (decision === "exhausted") {
        req.log?.warn(
          { code: "DELIVERY_RETRY_EXHAUSTED" },
          "Notification delivery stopped",
        );

        throw new AppError(
          409,
          "DELIVERY_RETRY_EXHAUSTED",
          "Delivery retries are exhausted",
        );
      }

      if (decision === "sent") {
        return send(res, 200, {
          id: row.id,
          status: "sent",
          providerMessageId: row.provider_message_id ?? null,
        });
      }

      if (decision !== "send") {
        if (decision === "waiting") {
          const seconds = Math.max(
            1,
            Math.ceil(
              (
                new Date(row.next_attempt_at).getTime() -
                now()
              ) / 1000,
            ),
          );

          res.set("Retry-After", String(seconds));
        }

        // A duplicate/poll does not increase attempts.
        return send(res, 202, {
          id: row.id,
          status: "processing",
        });
      }

      // The transaction has ended.
      // Do not hold a DB connection while calling the provider.
      let providerMessageId;

      try {
        providerMessageId = await sendMail(
          await render(input),
          hash(idempotencyKey),
        );
      } catch {
        const updated = await jobs(db)
          .where({
            id: row.id,
            status: "processing",
            attempts: row.attempts,
          })
          .update(deliveryFailurePatch(row, now()));

        if (updated !== 1) {
          throw new Error(
            "Notification failure could not be recorded",
          );
        }

        req.log?.warn(
          { code: "MAIL_DELIVERY_FAILED" },
          "Notification provider failed",
        );

        throw new AppError(
          503,
          "MAIL_DELIVERY_FAILED",
          "Email delivery failed; retry with the same key and payload",
        );
      }

      const updated = await jobs(db)
        .where({
          id: row.id,
          status: "processing",
          attempts: row.attempts,
        })
        .update({
          status: "sent",
          sent_at: new Date(now()),
          provider_message_id: providerMessageId ?? null,
          last_error_code: null,
        });

      if (updated !== 1) {
        throw new Error(
          "Notification success could not be recorded",
        );
      }

      return send(res, 200, {
        id: row.id,
        status: "sent",
        providerMessageId: providerMessageId ?? null,
      });
    },
  );

  return router;
}
