import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

import {
  bookingCreatedSchema,
  bookingDetailSchema,
  bookingTicketRoutes,
  canonicalQrTokenSchema,
  createBookingBodySchema,
  createHoldBodySchema,
  createHoldHeadersSchema,
  guestBookingDetailSchema,
  holdSchema,
  lookupBookingBodySchema,
  operationsBookingDetailSchema,
  operationsBookingsQuerySchema,
  ticketIssuedOutboxPayloadSchema,
  ticketSchema,
  updateHoldBodySchema,
  showtimeIdParamSchema
} from "../../../packages/contracts/schemas/booking-tickets.js";

const UUID_1 = "00000000-0000-4000-8000-000000000001";
const UUID_2 = "00000000-0000-4000-8000-000000000002";
const UUID_3 = "00000000-0000-4000-8000-000000000003";
const UUID_4 = "00000000-0000-4000-8000-000000000004";
const UUID_5 = "00000000-0000-4000-8000-000000000005";
const UUID_6 = "00000000-0000-4000-8000-000000000006";
const UUID_7 = "00000000-0000-4000-8000-000000000007";
const UUID_8 = "00000000-0000-4000-8000-000000000008";
const UUID_9 = "00000000-0000-4000-8000-000000000009";

const SAMPLE_TOKEN = "A".repeat(43);

describe("W2-N3-AC02: Hold schemas & headers", () => {
  it("validates Idempotency-Key and optional X-Guest-Session headers", () => {
    expect(
      createHoldHeadersSchema.safeParse({
        "idempotency-key": "hold-demo_1:2.3",
        "x-guest-session": UUID_1,
      }).success,
    ).toBe(true);

    expect(
      createHoldHeadersSchema.safeParse({
        "idempotency-key": "hold-customer-1",
      }).success,
    ).toBe(true);

    expect(
      createHoldHeadersSchema.safeParse({
        "idempotency-key": "invalid key with spaces",
      }).success,
    ).toBe(false);

    expect(
      createHoldHeadersSchema.safeParse({
        "idempotency-key": "valid-key",
        "x-guest-session": "not-a-uuid",
      }).success,
    ).toBe(false);
  });

  it("enforces 1..8 unique seatIds on create and PATCH hold", () => {
    const eightSeats = [
      UUID_1, UUID_2, UUID_3, UUID_4,
      UUID_5, UUID_6, UUID_7, UUID_8,
    ];

    expect(createHoldBodySchema.safeParse({ seatIds: eightSeats }).success).toBe(true);
    expect(createHoldBodySchema.safeParse({ seatIds: [] }).success).toBe(false);
    expect(
      createHoldBodySchema.safeParse({ seatIds: [...eightSeats, UUID_9] }).success,
    ).toBe(false);
    expect(
      createHoldBodySchema.safeParse({ seatIds: [UUID_1, UUID_1] }).success,
    ).toBe(false);

    expect(
      updateHoldBodySchema.safeParse({
        seatIds: [UUID_2],
        expectedVersion: 1,
      }).success,
    ).toBe(true);

    expect(
      updateHoldBodySchema.safeParse({
        seatIds: [UUID_2],
        expectedVersion: 0,
      }).success,
    ).toBe(false);
  });

  it("validates Hold DTO with nullable holdToken (Guest vs Customer)", () => {
    const base = {
      id: UUID_1,
      showtimeId: UUID_2,
      seatIds: [UUID_3],
      version: 1,
      expiresAt: "2026-12-20T10:05:00Z",
    };

    expect(holdSchema.safeParse({ ...base, holdToken: SAMPLE_TOKEN }).success).toBe(true);
    expect(holdSchema.safeParse({ ...base, holdToken: null }).success).toBe(true);
    expect(holdSchema.safeParse({ ...base, holdToken: "short" }).success).toBe(false);
  });
});

describe("W2-N3-AC02: Booking, Pricing & Contact schemas", () => {
  const validContact = {
    name: "Nguyễn Linh",
    email: "linh@example.test",
    phone: "+84900000000",
  };

  it("validates createBookingBodySchema including contact and unique combos", () => {
    const parsed = createBookingBodySchema.parse({
      holdId: UUID_1,
      holdVersion: 2,
      contact: validContact,
    });
    expect(parsed.combos).toEqual([]);

    expect(
      createBookingBodySchema.safeParse({
        holdId: UUID_1,
        holdVersion: 1,
        combos: [
          { comboId: UUID_2, quantity: 1 },
          { comboId: UUID_2, quantity: 2 },
        ],
        contact: validContact,
      }).success,
    ).toBe(false);

    expect(
      createBookingBodySchema.safeParse({
        holdId: UUID_1,
        holdVersion: 1,
        contact: { ...validContact, phone: "abc-123" },
      }).success,
    ).toBe(false);
  });

  it("enforces paymentRequired boolean and 0 VND support on bookingCreatedSchema", () => {
    const freeBooking = {
      id: UUID_1,
      bookingCode: null,
      status: "confirmed",
      paymentRequired: false,
      totalVnd: 0,
      ticketSubtotalVnd: 0,
      comboSubtotalVnd: 0,
      expiresAt: "2026-12-20T10:05:00Z",
      seats: [
        { seatId: UUID_2, seatLabel: "A1", seatKind: "standard", priceVnd: 0 },
      ],
      combos: [],
      tickets: [
        { id: UUID_3, seatLabel: "A1", status: "valid", qrToken: "K7M9Q3XA" },
      ],
    };

    expect(bookingCreatedSchema.safeParse(freeBooking).success).toBe(true);
    expect(
      bookingCreatedSchema.safeParse({ ...freeBooking, paymentRequired: "false" }).success,
    ).toBe(false);
  });

  it("validates Guest lookup body and Operations query filters", () => {
    expect(
      lookupBookingBodySchema.safeParse({ bookingCode: SAMPLE_TOKEN }).success,
    ).toBe(true);
    expect(
      lookupBookingBodySchema.safeParse({ bookingCode: "too-short" }).success,
    ).toBe(false);

    const opsQuery = operationsBookingsQuerySchema.parse({
      cinemaId: UUID_1,
      status: "payment_failed",
    });
    expect(opsQuery).toEqual({
      page: 1,
      pageSize: 20,
      cinemaId: UUID_1,
      status: "payment_failed",
    });
  });
});

describe("W2-N3-AC02: Ticket canonical QR & privacy boundaries", () => {
  it("accepts only canonical 8-char alphabet-27 qrToken or null (rejects raw check-in formats)", () => {
    expect(canonicalQrTokenSchema.safeParse("K7M9Q3XA").success).toBe(true);
    // Lowercase, dash, whitespace, and ambiguous chars (0, 1, O, I, L, 2, 5, S, Z) must fail canonical schema
    expect(canonicalQrTokenSchema.safeParse("k7m9q3xa").success).toBe(false);
    expect(canonicalQrTokenSchema.safeParse("K7M9-Q3XA").success).toBe(false);
    expect(canonicalQrTokenSchema.safeParse(" K7M9Q3XA ").success).toBe(false);
    expect(canonicalQrTokenSchema.safeParse("ABCD0000").success).toBe(false);

    expect(
      ticketSchema.safeParse({
        id: UUID_1,
        seatLabel: "A1",
        status: "checked_in",
        qrToken: null,
      }).success,
    ).toBe(true);
  });

  it("prevents OperationsBookingDetail from exposing qrToken while Guest/Customer details allow it", () => {
    const showtime = {
      id: UUID_2,
      movieId: UUID_3,
      cinemaId: UUID_4,
      auditoriumId: UUID_5,
      startsAt: "2026-12-20T12:30:00Z",
      endsAt: "2026-12-20T14:10:00Z",
      format: "2D",
      status: "on_sale",
    };

    const baseDetail = {
      id: UUID_1,
      showtimeId: UUID_2,
      status: "confirmed",
      totalVnd: 95000,
      createdAt: "2026-12-20T10:00:00Z",
      expiresAt: "2026-12-20T10:05:00Z",
      showtime,
      seats: [{ seatId: UUID_6, seatLabel: "A1", seatKind: "standard", priceVnd: 95000 }],
      combos: [],
      ticketSubtotalVnd: 95000,
      comboSubtotalVnd: 0,
      confirmedAt: "2026-12-20T10:02:00Z",
      cancelledAt: null,
    };

    expect(
      bookingDetailSchema.safeParse({
        ...baseDetail,
        contact: { name: "Nguyễn Linh", email: "linh@example.test", phone: "0900000000" },
        tickets: [{ id: UUID_7, seatLabel: "A1", status: "valid", qrToken: "K7M9Q3XA" }],
      }).success,
    ).toBe(true);

    expect(
      guestBookingDetailSchema.safeParse({
        ...baseDetail,
        contact: { name: "Nguyễn L***", email: "l***@example.test", phone: "******0000" },
        tickets: [{ id: UUID_7, seatLabel: "A1", status: "valid", qrToken: "K7M9Q3XA" }],
      }).success,
    ).toBe(true);

    expect(
      operationsBookingDetailSchema.safeParse({
        ...baseDetail,
        contact: { name: "Nguyễn L***", email: "l***@example.test", phone: "******0000" },
        tickets: [{ id: UUID_7, seatLabel: "A1", status: "valid" }],
      }).success,
    ).toBe(true);

    // Must reject qrToken on operations detail
    expect(
      operationsBookingDetailSchema.safeParse({
        ...baseDetail,
        contact: { name: "Nguyễn L***", email: "l***@example.test", phone: "******0000" },
        tickets: [{ id: UUID_7, seatLabel: "A1", status: "valid", qrToken: "K7M9Q3XA" }],
      }).success,
    ).toBe(false);
  });

  it("rejects raw qrToken or bookingCode inside immutable ticket_issued outbox payload", () => {
    const validPayload = {
      template: "ticket_issued",
      recipient: "linh@example.test",
      bookingId: UUID_1,
      isGuest: true,
      tickets: [{ ticketId: UUID_2, seatLabel: "A1" }],
    };

    expect(ticketIssuedOutboxPayloadSchema.safeParse(validPayload).success).toBe(true);
    expect(
      ticketIssuedOutboxPayloadSchema.safeParse({
        ...validPayload,
        bookingCode: SAMPLE_TOKEN,
      }).success,
    ).toBe(false);
    expect(
      ticketIssuedOutboxPayloadSchema.safeParse({
        ...validPayload,
        tickets: [{ ticketId: UUID_2, seatLabel: "A1", qrToken: "K7M9Q3XA" }],
      }).success,
    ).toBe(false);
  });
});

describe("W2-N3-AC02: Route metadata parity with contracts/openapi.core.json", () => {
  const openapi = JSON.parse(
    readFileSync(
      new URL("../../../contracts/openapi.core.json", import.meta.url),
      "utf8",
    ),
  );

  it("matches every Booking/Ticket route path, method, operationId, and 409 x-error-codes", () => {
    expect(bookingTicketRoutes).toHaveLength(13);

    for (const route of bookingTicketRoutes) {
      const specPath = openapi.paths[route.path];
      expect(specPath, `Missing path ${route.path} in OpenAPI`).toBeDefined();

      const specOp = specPath[route.method];
      expect(specOp, `Missing ${route.method.toUpperCase()} ${route.path}`).toBeDefined();
      expect(route.operationId).toBe(specOp.operationId);

      if (specOp["x-error-codes"]?.["409"]) {
        expect(route.errorCodes?.["409"]).toEqual(specOp["x-error-codes"]["409"]);
      }
    }
  });

  it("declares structured X-Hold-Token and X-Booking-Code headers for Guest/Customer routes", () => {
    const holdTokenRoutes = bookingTicketRoutes.filter((r) =>
      r.permissions.includes("X-Hold-Token"),
    );
    expect(holdTokenRoutes).toHaveLength(3);
    for (const route of holdTokenRoutes) {
      expect(route.request.headers?.shape?.["X-Hold-Token"]).toBeDefined();
      expect(route.request.headers.safeParse({}).success).toBe(true);
      expect(
        route.request.headers.safeParse({ "X-Hold-Token": SAMPLE_TOKEN }).success,
      ).toBe(true);
    }

    const bookingCodeRoutes = bookingTicketRoutes.filter((r) =>
      r.permissions.includes("X-Booking-Code"),
    );
    expect(bookingCodeRoutes).toHaveLength(3);
    for (const route of bookingCodeRoutes) {
      expect(route.request.headers?.shape?.["X-Booking-Code"]).toBeDefined();
      expect(route.request.headers.safeParse({}).success).toBe(true);
      expect(
        route.request.headers.safeParse({ "X-Booking-Code": SAMPLE_TOKEN }).success,
      ).toBe(true);
    }
  });
  it("accepts PostgreSQL seed UUIDs in Booking requests", () => {
  const seededId = "2601583a-cb88-a39c-1845-19545537540f";

  expect(
    showtimeIdParamSchema.safeParse({
      showtimeId: seededId,
    }).success,
  ).toBe(true);

  expect(
    createHoldBodySchema.safeParse({
      seatIds: [seededId],
    }).success,
  ).toBe(true);

  expect(
    showtimeIdParamSchema.safeParse({
      showtimeId: "invalid-id",
    }).success,
  ).toBe(false);
});
});
