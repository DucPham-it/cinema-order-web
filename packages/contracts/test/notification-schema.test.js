
import { test } from "vitest";
import assert from "node:assert/strict";

import * as schemas from
  "../schemas/notification.js";

// ======================================================
// Fixtures and test helpers
// ======================================================

const JOB_ID =
  "00000000-0000-4000-8000-000000000018";

const BOOKING_ID =
  "00000000-0000-4000-8000-000000000012";

const VALID_QR = "K7M9Q3XA";

const notificationExamples = {
  verify_email: {
    template: "verify_email",
    recipient: "linh@example.test",
    data: {
      actionUrl: "https://example.test/verify?token=demo",
    },
  },
  reset_password: {
    template: "reset_password",
    recipient: "linh@example.test",
    data: {
      actionUrl: "https://example.test/reset?token=demo",
    },
  },
  ticket_issued: {
    template: "ticket_issued",
    recipient: "linh@example.test",
    data: {
      bookingId: BOOKING_ID,
      bookingCode: "A".repeat(43),
      tickets: [{ seatLabel: "A1", qrToken: VALID_QR }],
    },
  },
};

const accepts = (schema, value) => {
  const result = schema.safeParse(value);

  assert.equal(
    result.success,
    true,
    result.success ? undefined : result.error.message,
  );
};

const rejects = (schema, value) => {
  assert.equal(
    schema.safeParse(value).success,
    false,
  );
};

function ticketRequest(overrides = {}) {
  const input = structuredClone(
    notificationExamples.ticket_issued,
  );

  return {
    ...input,

    data: {
      ...input.data,
      ...overrides,
    },
  };
}

// ======================================================
// 1. Template validation
// ======================================================

for (const template of [
  "verify_email",
  "reset_password",
  "ticket_issued",
]) {
  test(`Accepts ${template} notification`, () => {
    accepts(
      schemas.notificationRequestSchema,
      notificationExamples[template],
    );
  });
}

test("Rejects Staff activation templates", () => {
  for (const template of [
    "staff_activation",
    "activate_staff",
    "activation_email",
  ]) {
    rejects(
      schemas.notificationRequestSchema,
      {
        ...notificationExamples.verify_email,
        template,
      },
    );
  }
});

test("Rejects unknown templates", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.verify_email,
      template: "unknown",
    },
  );
});

test("Rejects template and data mismatch", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.ticket_issued,
      template: "verify_email",
    },
  );

  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.verify_email,
      template: "ticket_issued",
    },
  );
});

test("Rejects additional request properties", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.verify_email,
      requestHash: "unexpected-hash",
    },
  );
});

test("Rejects missing notification data", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      template: "verify_email",
      recipient: "demo@example.test",
    },
  );
});

// ======================================================
// 2. Recipient validation
// ======================================================

test("Normalizes recipient email", () => {
  const result =
    schemas.notificationRequestSchema.parse({
      ...notificationExamples.verify_email,
      recipient: " LINH@EXAMPLE.TEST ",
    });

  assert.equal(
    result.recipient,
    "linh@example.test",
  );
});

test("Rejects invalid recipient email", () => {
  for (const recipient of [
    "",
    "invalid-email",
    "linh@",
    "linh example.test",
    null,
  ]) {
    rejects(
      schemas.recipientSchema,
      recipient,
    );
  }
});

test("Enforces recipient maximum length", () => {
  rejects(
    schemas.recipientSchema,
    `${"a".repeat(250)}@example.test`,
  );
});

// ======================================================
// 3. Email action URL validation
// ======================================================

test("Accepts HTTPS action URL", () => {
  accepts(
    schemas.actionUrlSchema,
    "https://example.test/verify?token=demo",
  );
});

test("Accepts HTTP action URL for local development", () => {
  accepts(
    schemas.actionUrlSchema,
    "http://localhost:5173/verify?token=demo",
  );
});

test("Rejects invalid or unsupported action URLs", () => {
  for (const actionUrl of [
    "",
    "/verify?token=demo",
    "invalid-url",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "ftp://example.test/file",
  ]) {
    rejects(
      schemas.actionUrlSchema,
      actionUrl,
    );
  }
});

test("Enforces action URL maximum length", () => {
  const prefix = "https://example.test/?token=";

  const valid =
    prefix + "a".repeat(2048 - prefix.length);

  accepts(
    schemas.actionUrlSchema,
    valid,
  );

  rejects(
    schemas.actionUrlSchema,
    valid + "a",
  );
});

test("Rejects missing actionUrl", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.verify_email,
      data: {},
    },
  );
});

test("Rejects extra email action properties", () => {
  rejects(
    schemas.notificationRequestSchema,
    {
      ...notificationExamples.verify_email,

      data: {
        actionUrl:
          "https://example.test/verify",
        password: "demo-password",
      },
    },
  );
});

// ======================================================
// 4. Canonical ticket QR validation
// ======================================================

test("Ticket alphabet contains 27 unique characters", () => {
  assert.equal(
    schemas.TICKET_ALPHABET.length,
    27,
  );

  assert.equal(
    new Set(schemas.TICKET_ALPHABET).size,
    27,
  );
});

test("Accepts canonical 8-character QR token", () => {
  accepts(
    schemas.canonicalQrTokenSchema,
    VALID_QR,
  );
});

test("Accepts every character in the ticket alphabet", () => {
  for (const character of schemas.TICKET_ALPHABET) {
    accepts(
      schemas.canonicalQrTokenSchema,
      character.repeat(8),
    );
  }
});

for (const qrToken of [
  "K7M9-Q3XA",
  "k7m9q3xa",
  "K7M9 Q3XA",
  " K7M9Q3XA",
  "K7M9Q3XA ",
  "K7M9Q3X",
  "K7M9Q3XAA",
  "",
]) {
  test(`Rejects non-canonical QR: ${JSON.stringify(qrToken)}`, () => {
    rejects(
      schemas.canonicalQrTokenSchema,
      qrToken,
    );
  });
}

test("Rejects characters outside the ticket alphabet", () => {
  for (const character of "ILO S Z0125".replaceAll(" ", "")) {
    rejects(
      schemas.canonicalQrTokenSchema,
      character.repeat(8),
    );
  }
});

test("Notification does not normalize incoming QR tokens", () => {
  rejects(
    schemas.notificationRequestSchema,

    ticketRequest({
      tickets: [
        {
          seatLabel: "A1",
          qrToken: "k7m9-q3xa",
        },
      ],
    }),
  );
});

// ======================================================
// 5. Booking and ticket payload validation
// ======================================================

test("Accepts a valid booking UUID", () => {
  accepts(
    schemas.bookingIdSchema,
    BOOKING_ID,
  );
});

test("Rejects an invalid booking UUID", () => {
  rejects(
    schemas.notificationRequestSchema,

    ticketRequest({
      bookingId: "booking-123",
    }),
  );
});

test("Accepts a nullable booking code", () => {
  accepts(
    schemas.notificationRequestSchema,

    ticketRequest({
      bookingCode: null,
    }),
  );
});

test("Requires bookingCode even when nullable", () => {
  const input = ticketRequest();

  delete input.data.bookingCode;

  rejects(
    schemas.notificationRequestSchema,
    input,
  );
});

test("Accepts booking code boundary lengths", () => {
  for (const length of [32, 43, 512]) {
    accepts(
      schemas.bookingCodeSchema,
      "A".repeat(length),
    );
  }
});

test("Rejects invalid booking code lengths", () => {
  for (const length of [0, 31, 513]) {
    rejects(
      schemas.bookingCodeSchema,
      "A".repeat(length),
    );
  }
});

test("Accepts one to eight tickets", () => {
  for (const count of [1, 8]) {
    const tickets = Array.from(
      { length: count },

      (_, index) => ({
        seatLabel: `A${index + 1}`,
        qrToken: VALID_QR,
      }),
    );

    accepts(
      schemas.notificationRequestSchema,

      ticketRequest({ tickets }),
    );
  }
});

test("Rejects empty ticket list", () => {
  rejects(
    schemas.notificationRequestSchema,

    ticketRequest({
      tickets: [],
    }),
  );
});

test("Rejects more than eight tickets", () => {
  const tickets = Array.from(
    { length: 9 },

    (_, index) => ({
      seatLabel: `A${index + 1}`,
      qrToken: VALID_QR,
    }),
  );

  rejects(
    schemas.notificationRequestSchema,

    ticketRequest({ tickets }),
  );
});

test("Enforces seat label length", () => {
  for (const seatLabel of [
    "A",
    "A".repeat(40),
  ]) {
    accepts(
      schemas.notificationTicketSchema,

      {
        seatLabel,
        qrToken: VALID_QR,
      },
    );
  }

  for (const seatLabel of [
    "",
    "A".repeat(41),
  ]) {
    rejects(
      schemas.notificationTicketSchema,

      {
        seatLabel,
        qrToken: VALID_QR,
      },
    );
  }
});

test("Rejects additional ticket properties", () => {
  rejects(
    schemas.notificationTicketSchema,

    {
      seatLabel: "A1",
      qrToken: VALID_QR,
      ticketSecret: "unexpected-secret",
    },
  );
});

test("Rejects additional ticket payload properties", () => {
  rejects(
    schemas.notificationRequestSchema,

    ticketRequest({
      actionUrl: "https://example.test",
    }),
  );
});

// ======================================================
// 6. Idempotency-Key validation
// ======================================================

test("Accepts a Core outbox event UUID", () => {
  accepts(
    schemas.idempotencyKeySchema,
    JOB_ID,
  );
});

test("Preserves the HTTP contract key pattern", () => {
  for (const key of [
    "a",
    "demo:mail_123.test-key",
    "a".repeat(128),
  ]) {
    accepts(
      schemas.idempotencyKeySchema,
      key,
    );
  }
});

test("Rejects invalid Idempotency-Key", () => {
  for (const key of [
    undefined,
    null,
    "",
    " ",
    "invalid key",
    "invalid/key",
    "a".repeat(129),
  ]) {
    rejects(
      schemas.idempotencyKeySchema,
      key,
    );
  }
});

// ======================================================
// 7. Safe persisted metadata
// ======================================================

test("Email action metadata must be empty", () => {
  accepts(
    schemas.emailActionMetadataSchema,
    {},
  );

  for (const metadata of [
    { requestHash: "demo-hash" },
    { actionUrl: "https://example.test" },
    { token: "demo-token" },
    { password: "demo-password" },
  ]) {
    rejects(
      schemas.emailActionMetadataSchema,
      metadata,
    );
  }
});

test("Accepts non-credential ticket metadata", () => {
  accepts(
    schemas.ticketMetadataSchema,

    {
      bookingId: BOOKING_ID,
      seatLabels: ["A1", "A2"],
    },
  );
});

test("Preserves ticket seat order", () => {
  const result =
    schemas.ticketMetadataSchema.parse({
      bookingId: BOOKING_ID,
      seatLabels: ["A2", "A1"],
    });

  assert.deepEqual(
    result.seatLabels,
    ["A2", "A1"],
  );
});

test("Rejects credentials in persisted ticket metadata", () => {
  for (const extra of [
    { bookingCode: "A".repeat(43) },
    { qrToken: VALID_QR },
    { requestHash: "demo-hash" },
    { actionUrl: "https://example.test" },
  ]) {
    rejects(
      schemas.ticketMetadataSchema,

      {
        bookingId: BOOKING_ID,
        seatLabels: ["A1"],
        ...extra,
      },
    );
  }
});

// ======================================================
// 8. Response DTO validation
// ======================================================

test("Accepts sent response", () => {
  accepts(
    schemas.notificationSentSchema,

    {
      id: JOB_ID,
      status: "sent",
      providerMessageId: "demo-provider-id",
    },
  );
});

test("Accepts null provider message ID", () => {
  accepts(
    schemas.notificationSentSchema,

    {
      id: JOB_ID,
      status: "sent",
      providerMessageId: null,
    },
  );
});

test("Requires providerMessageId in sent response", () => {
  rejects(
    schemas.notificationSentSchema,

    {
      id: JOB_ID,
      status: "sent",
    },
  );
});

test("Rejects invalid provider message ID length", () => {
  for (const providerMessageId of [
    "",
    "a".repeat(256),
  ]) {
    rejects(
      schemas.notificationSentSchema,

      {
        id: JOB_ID,
        status: "sent",
        providerMessageId,
      },
    );
  }
});

test("Accepts processing response", () => {
  accepts(
    schemas.notificationProcessingSchema,

    {
      id: JOB_ID,
      status: "processing",
    },
  );
});

test("Rejects processing status in HTTP 200 response", () => {
  rejects(
    schemas.notificationSentSchema,

    {
      id: JOB_ID,
      status: "processing",
      providerMessageId: null,
    },
  );
});

test("Rejects sent status in HTTP 202 response", () => {
  rejects(
    schemas.notificationProcessingSchema,

    {
      id: JOB_ID,
      status: "sent",
    },
  );
});

test("Rejects sensitive data in response", () => {
  for (const extra of [
    { actionUrl: "https://example.test" },
    { qrToken: VALID_QR },
    { bookingCode: "A".repeat(43) },
    { serviceKey: "demo-key" },
  ]) {
    rejects(
      schemas.notificationSentSchema,

      {
        id: JOB_ID,
        status: "sent",
        providerMessageId: null,
        ...extra,
      },
    );
  }
});
