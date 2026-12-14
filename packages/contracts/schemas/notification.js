
import { z } from "zod";

// ======================================================
// Shared constants and primitive schemas
// ======================================================

export const notificationTemplateSchema = z.enum([
  "verify_email",
  "reset_password",
  "ticket_issued",
]);

export const recipientSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(254);

export const idempotencyKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]{1,128}$/)
  .describe(
    "Stable Core outbox event UUID across retries and restarts.",
  );

export const actionUrlSchema = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .describe(
    "HTTP(S) action URL. The service must validate " +
      "MAIL_ACTION_ORIGIN and reject userinfo.",
  );

export const bookingIdSchema = z.guid();

export const bookingCodeSchema = z
  .string()
  .min(32)
  .max(512)
  .nullable();

// ======================================================
// Canonical ticket QR token
// ======================================================

export const TICKET_ALPHABET =
  "ABCDEFGHJKMNPQRTUVWXY346789";

export const canonicalQrTokenSchema = z
  .string()
  .length(8)
  .regex(/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/)
  .describe(
    "Canonical 8-character ticket token. " +
      "Formatted, lowercase and whitespace-containing " +
      "tokens are not accepted.",
  );

export const notificationTicketSchema = z.strictObject({
  seatLabel: z.string().min(1).max(40),
  qrToken: canonicalQrTokenSchema,
});

// ======================================================
// Email action templates
// ======================================================

export const emailActionDataSchema = z.strictObject({
  actionUrl: actionUrlSchema,
});

export const verifyEmailNotificationSchema =
  z.strictObject({
    template: z.literal("verify_email"),
    recipient: recipientSchema,
    data: emailActionDataSchema,
  });

export const resetPasswordNotificationSchema =
  z.strictObject({
    template: z.literal("reset_password"),
    recipient: recipientSchema,
    data: emailActionDataSchema,
  });

// ======================================================
// Ticket issued template
// ======================================================

export const ticketIssuedDataSchema = z.strictObject({
  bookingId: bookingIdSchema,

  bookingCode: bookingCodeSchema,

  tickets: z
    .array(notificationTicketSchema)
    .min(1)
    .max(8),
});

export const ticketIssuedNotificationSchema =
  z.strictObject({
    template: z.literal("ticket_issued"),

    recipient: recipientSchema,

    data: ticketIssuedDataSchema,
  });

// ======================================================
// Notification request body
// ======================================================

// Keep two mutually exclusive branches in the API contract:
// email actions and ticket issuance.

export const emailActionNotificationSchema =
  z.strictObject({
    template: z.enum([
      "verify_email",
      "reset_password",
    ]),

    recipient: recipientSchema,

    data: emailActionDataSchema,
  });

export const notificationRequestSchema =
  z.discriminatedUnion("template", [
    emailActionNotificationSchema,
    ticketIssuedNotificationSchema,
  ]);

// ======================================================
// Response data schemas
// ======================================================

// HTTP 200: delivery has completed.

export const notificationSentSchema =
  z.strictObject({
    id: z.guid(),

    status: z.literal("sent"),

    providerMessageId: z
      .string()
      .min(1)
      .max(255)
      .nullable(),
  });

// HTTP 202: delivery is still being processed.

export const notificationProcessingSchema =
  z.strictObject({
    id: z.guid(),

    status: z.literal("processing"),
  });

// ======================================================
// Safe persisted metadata
// ======================================================

// Email actions must not persist actionUrl or raw tokens.

export const emailActionMetadataSchema =
  z.strictObject({});

// Ticket metadata must preserve seat order without storing
// bookingCode, qrToken or other credentials.

export const ticketMetadataSchema = z.strictObject({
  bookingId: bookingIdSchema,

  seatLabels: z
    .array(z.string().min(1).max(40))
    .min(1)
    .max(8),
});
