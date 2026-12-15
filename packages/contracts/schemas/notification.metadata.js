
import * as schemas from "./notification.js";

import {
  successResponse,
  errorResponses,
} from "./responses.js";

// ======================================================
// Shared constants
// ======================================================

const JOB_ID =
  "00000000-0000-4000-8000-000000000018";

const BOOKING_ID =
  "00000000-0000-4000-8000-000000000012";

const RECIPIENT = "linh@example.test";

const NOTIFICATION_ERRORS = [
  400,
  401,
  403,
  404,
  409,
  413,
  422,
  429,
  500,
  503,
];

// ======================================================
// Request examples
// ======================================================

export const notificationExamples = {
  verify_email: {
    template: "verify_email",

    recipient: RECIPIENT,

    data: {
      actionUrl:
        "https://example.test/verify_email" +
        "?token=demo_abcdefghijklmnopqrstuvwxyz0123456789",
    },
  },

  reset_password: {
    template: "reset_password",

    recipient: RECIPIENT,

    data: {
      actionUrl:
        "https://example.test/reset_password" +
        "?token=demo_abcdefghijklmnopqrstuvwxyz0123456789",
    },
  },

  ticket_issued: {
    template: "ticket_issued",

    recipient: RECIPIENT,

    data: {
      bookingId: BOOKING_ID,

      bookingCode:
        "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ",

      tickets: [
        {
          seatLabel: "A1",
          qrToken: "K7M9Q3XA",
        },
      ],
    },
  },
};

// ======================================================
// Header metadata
// ======================================================

const IDEMPOTENCY_KEY_PARAMETER = {
  name: "Idempotency-Key",

  in: "header",

  required: true,

  schema: {
    type: "string",
    pattern: "^[A-Za-z0-9._:-]{1,128}$",
  },

  description:
    "Stable Core outbox event UUID across retries " +
    "and restarts. A new email event uses a new ID.",

  example: JOB_ID,
};

// ======================================================
// Error response overrides
// ======================================================

const NOTIFICATION_ERROR_OVERRIDES = {
  409: {
    code: "IDEMPOTENCY_MISMATCH",

    description:
      "IDEMPOTENCY_MISMATCH when the same key is used " +
      "with different non-credential metadata. " +
      "DELIVERY_RETRY_EXHAUSTED when retry attempts " +
      "or the provider replay window are exhausted.",
  },

  503: {
    code: "MAIL_DELIVERY_FAILED",

    message:
      "Gửi email thất bại; retry cùng key/payload",

    description:
      "Email provider delivery failed. Retry with " +
      "the same Idempotency-Key and immutable payload.",
  },
};

// ======================================================
// Notification operation description
// ======================================================

const NOTIFICATION_POLICY = [
  "Supports verify_email, reset_password and ticket_issued.",

  "Ticket QR tokens must contain exactly eight canonical " +
    "characters. Email text displays the token in 4-4 format.",

  "Core uses the outbox event UUID as Idempotency-Key " +
    "and preserves the complete payload across retries.",

  "Authenticate the caller and validate the request " +
    "before performing deduplication.",

  "Deduplicate using a unique idempotency key " +
    "and a short database transaction with row locking.",

  "Compare template, normalized recipient, bookingId " +
    "and ordered seatLabels for ticket notifications.",

  "Different metadata returns 409 IDEMPOTENCY_MISMATCH.",

  "Matching metadata returns 200 for sent jobs " +
    "or 202 for processing jobs.",

  "Retry using the same provider key. " +
    "Provider delivery failures return 503.",

  "Do not hash the complete request payload or persist " +
    "raw QR tokens, booking codes or action URLs.",

  "Changes limited to credentials are not detected " +
    "by Notification. Core is responsible for immutable payloads.",

  "Allow one initial delivery attempt and three retries " +
    "with backoff intervals of 5, 30 and 120 seconds.",

  "Recover processing jobs to pending before listening, " +
    "preserving attempt counts and identity.",

  "Run one active process without leases, fencing " +
    "or advisory locks.",

  "The provider replay window is 23 hours. " +
    "SMTP does not guarantee exactly-once delivery.",

  "Notification must not receive Core credential secrets " +
    "or generate ticket signatures.",
].join(" ");

// ======================================================
// Notification module
// N5 registry interface — PR #16
// ======================================================

export const notificationModule = {
  service: "notification",

  routes: [
    {
      method: "post",

      path: "/internal/notifications",

      operation: {
        operationId:
          "post_internal_notifications",

        summary:
          "Submit a templated email notification",

        tags: ["internal"],

        "x-permissions":
          "Core service · notifications:send",

        // Both credentials are required.
        security: [
          {
            serviceKey: [],
            bearerAuth: [],
          },
        ],

        parameters: [
          IDEMPOTENCY_KEY_PARAMETER,
        ],

        description: NOTIFICATION_POLICY,

        "x-error-codes": {
          409: [
            "IDEMPOTENCY_MISMATCH",
            "DELIVERY_RETRY_EXHAUSTED",
          ],
        },

        "x-service-auth":
          "Core gửi X-API-Key và Authorization: Bearer <service_jwt>. " +
          "Notification so sánh API key theo thời gian cố định và xác minh chữ ký " +
          "JWT Ed25519 (EdDSA) bằng khóa công khai của Core. JWT phải có iss khớp " +
          "SERVICE_TOKEN_ISSUER dùng chung (mặc định cinema-services), aud " +
          "cinema-notification, scope notifications:send và thời hạn tối đa 60 " +
          "giây tính từ iat đến exp.",
      },

      body: schemas.notificationRequestSchema,

      bodyExample:
        notificationExamples.ticket_issued,

      responses: {
        200: {
          ...successResponse(
            200,
            schemas.notificationSentSchema,
            {
              id: JOB_ID,
              status: "sent",
              providerMessageId:
                "demo-provider-message-id",
            },
          ),

          description:
            "Delivery completed. A matching replay " +
            "returns the stored result.",
        },

        202: {
          ...successResponse(
            202,
            schemas.notificationProcessingSchema,
            {
              id: JOB_ID,
              status: "processing",
            },
          ),

          description:
            "The matching request is still being processed. " +
            "Reuse the same key and payload to retry.",
        },

        ...errorResponses(
          NOTIFICATION_ERRORS,
          NOTIFICATION_ERROR_OVERRIDES,
        ),
      },
    },
  ],
};
