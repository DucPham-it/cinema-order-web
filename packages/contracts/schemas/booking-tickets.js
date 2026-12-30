import { z } from "zod";

export const MAX_SAFE_VND = 9_007_199_254_740_991;
export const MAX_INT32 = 2_147_483_647;

export const TICKET_ALPHABET_REGEX = /^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$/;
export const CANONICAL_QR_TOKEN_REGEX = /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/;
export const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9._:-]{1,128}$/;
export const CONTACT_PHONE_REGEX = /^\+?[0-9]{8,15}$/;

export const uuidSchema = z.guid().toLowerCase();
export const isoDateTimeSchema = z.string().datetime({ offset: true });
export const vndAmountSchema = z.number().int().min(0).max(MAX_SAFE_VND);
export const int32PositiveSchema = z.number().int().min(1).max(MAX_INT32);

export const idempotencyKeyHeaderSchema = z
  .string()
  .regex(IDEMPOTENCY_KEY_REGEX);

export const guestSessionHeaderSchema = uuidSchema;

export const credentialTokenSchema = z.string().min(32).max(512);

export const ticketPublicCodeSchema = z
  .string()
  .length(5)
  .regex(TICKET_ALPHABET_REGEX);

// Canonical 8-character ticket QR token for API responses and Notification payloads.
// Distinct from N2's raw 8-64 character check-in input schema.
export const canonicalQrTokenSchema = z
  .string()
  .length(8)
  .regex(CANONICAL_QR_TOKEN_REGEX);

export const seatKindSchema = z.enum(["standard", "vip", "couple"]);
export const showtimeFormatSchema = z.enum(["2D", "3D", "IMAX"]);
export const showtimeStatusSchema = z.enum([
  "draft",
  "on_sale",
  "started",
  "completed",
  "cancelled",
]);

export const bookingStatusSchema = z.enum([
  "pending_payment",
  "confirmed",
  "expired",
  "payment_failed",
  "cancellation_pending",
  "cancelled",
]);

export const ticketStatusSchema = z.enum(["valid", "checked_in", "void"]);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const bookingHistoryQuerySchema = paginationQuerySchema.extend({
  status: bookingStatusSchema.optional(),
});

export const paginationMetaSchema = z
  .object({
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1).max(100),
    total: z.number().int().min(0),
  })
  .strict();

const uniqueSeatIdsSchema = z
  .array(uuidSchema)
  .min(1)
  .max(8)
  .refine((items) => new Set(items).size === items.length, {
    message: "seatIds must contain unique UUIDs",
  });

export const showtimeSummarySchema = z
  .object({
    id: uuidSchema,
    movieId: uuidSchema,
    cinemaId: uuidSchema,
    auditoriumId: uuidSchema,
    startsAt: isoDateTimeSchema,
    endsAt: isoDateTimeSchema,
    format: showtimeFormatSchema,
    status: showtimeStatusSchema,
    movieTitle: z.string().min(1).max(500).optional(),
    cinemaName: z.string().min(1).max(500).optional(),
    auditoriumName: z.string().min(1).max(500).optional(),
  })
  .strict();

export const contactSchema = z
  .object({
    name: z.string().min(1).max(100),
    email: z.string().email().max(254),
    phone: z.string().regex(CONTACT_PHONE_REGEX),
  })
  .strict();

export const maskedContactSchema = z
  .object({
    name: z.string().min(1).max(100),
    email: z.string().min(1).max(254),
    phone: z.string().min(1).max(30),
  })
  .strict();

export const bookedSeatSchema = z
  .object({
    seatId: uuidSchema,
    seatLabel: z.string().min(1).max(40),
    seatKind: seatKindSchema,
    priceVnd: vndAmountSchema,
  })
  .strict();

export const bookedComboSchema = z
  .object({
    comboId: uuidSchema,
    name: z.string().min(1).max(200),
    unitPriceVnd: vndAmountSchema,
    quantity: int32PositiveSchema,
  })
  .strict();

export const ticketSchema = z
  .object({
    id: uuidSchema,
    seatLabel: z.string().min(1).max(40),
    status: ticketStatusSchema,
    qrToken: canonicalQrTokenSchema.nullable(),
  })
  .strict();

export const operationsTicketSchema = z
  .object({
    id: uuidSchema,
    seatLabel: z.string().min(1).max(40),
    status: ticketStatusSchema,
  })
  .strict();

export const holdSchema = z
  .object({
    id: uuidSchema,
    showtimeId: uuidSchema,
    seatIds: uniqueSeatIdsSchema,
    version: int32PositiveSchema,
    expiresAt: isoDateTimeSchema,
    holdToken: credentialTokenSchema.nullable(),
  })
  .strict();

export const holdUpdatedSchema = z
  .object({
    id: uuidSchema,
    showtimeId: uuidSchema,
    seatIds: uniqueSeatIdsSchema,
    version: int32PositiveSchema,
    expiresAt: isoDateTimeSchema,
  })
  .strict();

export const holdReleasedSchema = z
  .object({
    id: uuidSchema,
    status: z.enum(["released", "expired"]),
  })
  .strict();

export const bookingCreatedSchema = z
  .object({
    id: uuidSchema,
    bookingCode: credentialTokenSchema.nullable(),
    status: z.enum(["pending_payment", "confirmed"]),
    paymentRequired: z.boolean(),
    showtime: showtimeSummarySchema.optional(),
    totalVnd: vndAmountSchema,
    ticketSubtotalVnd: vndAmountSchema,
    comboSubtotalVnd: vndAmountSchema,
    expiresAt: isoDateTimeSchema,
    seats: z.array(bookedSeatSchema).min(1).max(8),
    combos: z.array(bookedComboSchema).min(0),
    tickets: z.array(ticketSchema).min(0).max(8),
  })
  .strict();

export const bookingSummarySchema = z
  .object({
    id: uuidSchema,
    showtimeId: uuidSchema,
    status: bookingStatusSchema,
    totalVnd: vndAmountSchema,
    createdAt: isoDateTimeSchema,
    expiresAt: isoDateTimeSchema,
    movieTitle: z.string().min(1).max(500).optional(),
    cinemaName: z.string().min(1).max(500).optional(),
    startsAt: isoDateTimeSchema.optional(),
    seatLabels: z.array(bookedSeatSchema.shape.seatLabel).max(8).optional(),
  })
  .strict();

const bookingDetailBaseShape = {
  id: uuidSchema,
  showtimeId: uuidSchema,
  status: bookingStatusSchema,
  totalVnd: vndAmountSchema,
  createdAt: isoDateTimeSchema,
  expiresAt: isoDateTimeSchema,
  showtime: showtimeSummarySchema,
  seats: z.array(bookedSeatSchema).min(1).max(8),
  combos: z.array(bookedComboSchema).min(0),
  ticketSubtotalVnd: vndAmountSchema,
  comboSubtotalVnd: vndAmountSchema,
  confirmedAt: isoDateTimeSchema.nullable(),
  cancelledAt: isoDateTimeSchema.nullable(),
};

export const bookingDetailSchema = z
  .object({
    ...bookingDetailBaseShape,
    contact: contactSchema,
    tickets: z.array(ticketSchema).min(0).max(8),
  })
  .strict();

export const guestBookingDetailSchema = z
  .object({
    ...bookingDetailBaseShape,
    contact: maskedContactSchema,
    tickets: z.array(ticketSchema).min(0).max(8),
  })
  .strict();

export const operationsBookingDetailSchema = z
  .object({
    ...bookingDetailBaseShape,
    contact: maskedContactSchema,
    tickets: z.array(operationsTicketSchema).min(0).max(8),
  })
  .strict();

// --- Request Schemas ---

export const showtimeIdParamSchema = z.object({ showtimeId: uuidSchema }).strict();
export const holdIdParamSchema = z.object({ holdId: uuidSchema }).strict();
export const bookingIdParamSchema = z.object({ bookingId: uuidSchema }).strict();
export const bookingPaymentParamsSchema = z
  .object({
    bookingId: uuidSchema,
    paymentId: uuidSchema,
  })
  .strict();

export const createHoldHeadersSchema = z.object({
  "idempotency-key": idempotencyKeyHeaderSchema,
  "x-guest-session": guestSessionHeaderSchema.optional(),
});

export const holdOwnerHeadersSchema = z.object({
  "X-Hold-Token": credentialTokenSchema.optional(),
});

export const bookingOwnerHeadersSchema = z.object({
  "X-Booking-Code": credentialTokenSchema.optional(),
});

export const createHoldBodySchema = z
  .object({
    seatIds: uniqueSeatIdsSchema,
  })
  .strict();

export const updateHoldBodySchema = z
  .object({
    seatIds: uniqueSeatIdsSchema,
    expectedVersion: int32PositiveSchema,
  })
  .strict();

const bookingComboItemSchema = z
  .object({
    comboId: uuidSchema,
    quantity: int32PositiveSchema,
  })
  .strict();

export const createBookingBodySchema = z
  .object({
    holdId: uuidSchema,
    holdVersion: int32PositiveSchema,
    combos: z
      .array(bookingComboItemSchema)
      .default([])
      .refine(
        (items) => new Set(items.map((item) => item.comboId)).size === items.length,
        { message: "combos must contain unique comboIds" },
      ),
    contact: contactSchema,
  })
  .strict();

export const lookupBookingBodySchema = z
  .object({
    bookingCode: credentialTokenSchema,
  })
  .strict();

export const simulatePaymentBodySchema = z
  .object({
    outcome: z.enum(["succeeded", "failed"]),
  })
  .strict();

export const adminCancelBookingBodySchema = z
  .object({
    reason: z.string().min(1).max(500),
  })
  .strict();

export const operationsBookingsQuerySchema = paginationQuerySchema.extend({
  cinemaId: uuidSchema.optional(),
  showtimeId: uuidSchema.optional(),
  status: bookingStatusSchema.optional(),
});

// --- Action Response Schemas ---

export const paymentInitiatedSchema = z
  .object({
    paymentId: uuidSchema,
    status: z.literal("pending"),
    checkoutPath: z.string().min(1).max(512),
  })
  .strict();

export const paymentProcessingSchema = z
  .object({
    paymentId: uuidSchema,
    status: z.literal("processing"),
  })
  .strict();

export const bookingCancelledSchema = z
  .object({
    id: uuidSchema,
    status: z.literal("cancelled"),
  })
  .strict();

export const bookingCancellationPendingSchema = z
  .object({
    id: uuidSchema,
    status: z.literal("cancellation_pending"),
  })
  .strict();

export const bookingListResponseSchema = z
  .object({
    items: z.array(bookingSummarySchema),
    pagination: paginationMetaSchema,
  })
  .strict();

// --- Core Outbox Immutable Payload Schema (ticket_issued) ---
// Must never persist raw qrToken or raw bookingCode.
export const ticketIssuedOutboxPayloadSchema = z
  .object({
    template: z.literal("ticket_issued"),
    recipient: z.string().email().max(254),
    bookingId: uuidSchema,
    isGuest: z.boolean(),
    tickets: z
      .array(
        z
          .object({
            ticketId: uuidSchema,
            seatLabel: z.string().min(1).max(40),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict();

// --- Route Metadata Registry (for N5 OpenAPI generator / Redocly) ---

export const bookingTicketRoutes = Object.freeze([
  {
    method: "post",
    path: "/showtimes/{showtimeId}/holds",
    operationId: "post_showtimes_showtimeId_holds",
    summary: "Giữ ghế (1–8 vị trí)",
    tags: ["booking"],
    permissions: "Guest X-Guest-Session / Customer JWT",
    request: {
      params: showtimeIdParamSchema,
      headers: createHoldHeadersSchema,
      body: createHoldBodySchema,
    },
    responses: {
      201: holdSchema,
    },
    errorCodes: {
      409: [
        "SEAT_UNAVAILABLE",
        "ORPHAN_SEAT",
        "HOLD_ALREADY_ACTIVE",
        "SHOWTIME_NOT_BOOKABLE",
        "PRICE_UNAVAILABLE",
        "IDEMPOTENCY_MISMATCH",
      ],
    },
  },
  {
    method: "patch",
    path: "/holds/{holdId}",
    operationId: "patch_holds_holdId",
    summary: "Đổi danh sách ghế atomic trước khi tạo đơn",
    tags: ["booking"],
    permissions: "Customer chủ hold / Guest X-Hold-Token",
    request: {
      params: holdIdParamSchema,
      headers: holdOwnerHeadersSchema,
      body: updateHoldBodySchema,
    },
    responses: {
      200: holdUpdatedSchema,
    },
    errorCodes: {
      409: [
        "HOLD_EXPIRED",
        "HOLD_NOT_ACTIVE",
        "HOLD_VERSION_CONFLICT",
        "SEAT_UNAVAILABLE",
        "ORPHAN_SEAT",
        "PRICE_UNAVAILABLE",
      ],
    },
  },
  {
    method: "delete",
    path: "/holds/{holdId}",
    operationId: "delete_holds_holdId",
    summary: "Giải phóng phiên giữ chưa tạo đơn",
    tags: ["booking"],
    permissions: "Customer chủ hold / Guest X-Hold-Token",
    request: {
      params: holdIdParamSchema,
      headers: holdOwnerHeadersSchema,
    },
    responses: {
      200: holdReleasedSchema,
    },
    errorCodes: {
      409: ["HOLD_CONVERTED"],
    },
  },
  {
    method: "post",
    path: "/bookings",
    operationId: "post_bookings",
    summary: "Tạo đơn và chốt giá",
    tags: ["booking"],
    permissions: "Customer chủ hold / Guest X-Hold-Token",
    request: {
      headers: holdOwnerHeadersSchema,
      body: createBookingBodySchema,
    },
    responses: {
      201: bookingCreatedSchema,
    },
    errorCodes: {
      409: [
        "HOLD_EXPIRED",
        "HOLD_NOT_ACTIVE",
        "HOLD_VERSION_CONFLICT",
        "IDEMPOTENCY_MISMATCH",
        "COMBO_UNAVAILABLE",
        "PRICE_UNAVAILABLE",
      ],
    },
  },
  {
    method: "post",
    path: "/bookings/lookup",
    operationId: "post_bookings_lookup",
    summary: "Tra cứu guest bằng mã trong body",
    tags: ["booking"],
    permissions: "Public + mã guest",
    request: {
      body: lookupBookingBodySchema,
    },
    responses: {
      200: guestBookingDetailSchema,
    },
  },
  {
    method: "get",
    path: "/me/bookings",
    operationId: "get_me_bookings",
    summary: "Lịch sử đơn của khách hàng",
    tags: ["booking"],
    permissions: "Customer",
    request: {
      query: bookingHistoryQuerySchema,
    },
    responses: {
      200: bookingListResponseSchema,
    },
  },
  {
    method: "get",
    path: "/bookings/{bookingId}",
    operationId: "get_bookings_bookingId",
    summary: "Chi tiết đơn của chính chủ",
    tags: ["booking"],
    permissions: "Customer chủ đơn",
    request: {
      params: bookingIdParamSchema,
    },
    responses: {
      200: bookingDetailSchema,
    },
  },
  {
    method: "post",
    path: "/bookings/{bookingId}/payments",
    operationId: "post_bookings_bookingId_payments",
    summary: "Khởi tạo một lần thanh toán",
    tags: ["booking"],
    permissions: "Customer chủ đơn / Guest X-Booking-Code",
    request: {
      params: bookingIdParamSchema,
      headers: bookingOwnerHeadersSchema,
    },
    responses: {
      201: paymentInitiatedSchema,
      202: paymentProcessingSchema,
    },
    errorCodes: {
      409: ["BOOKING_NOT_PAYABLE", "PAYMENT_ALREADY_PENDING", "PAYMENT_CONFLICT"],
      429: ["PAYMENT_RETRY_COOLDOWN", "PAYMENT_RETRY_LIMIT"],
      502: ["PAYMENT_CONFIGURATION_ERROR", "PAYMENT_INVALID_REQUEST", "PAYMENT_INVALID_RESPONSE"],
      503: ["PAYMENT_UNAVAILABLE"],
    },
  },
  {
    method: "post",
    path: "/bookings/{bookingId}/payments/{paymentId}/simulations",
    operationId: "post_bookings_bookingId_payments_paymentId_simulations",
    summary: "Mô phỏng kết quả thanh toán (chỉ demo)",
    tags: ["booking"],
    permissions: "Customer chủ đơn / Guest X-Booking-Code",
    request: {
      params: bookingPaymentParamsSchema,
      headers: bookingOwnerHeadersSchema,
      body: simulatePaymentBodySchema,
    },
    responses: {
      202: paymentProcessingSchema,
    },
    errorCodes: {
      409: [
        "BOOKING_NOT_PAYABLE",
        "PAYMENT_NOT_READY",
        "PAYMENT_OUTCOME_CONFLICT",
      ],
    },
  },
  {
    method: "post",
    path: "/bookings/{bookingId}/cancellations",
    operationId: "post_bookings_bookingId_cancellations",
    summary: "Hủy đơn theo chính sách",
    tags: ["booking"],
    permissions: "Customer chủ đơn / Guest X-Booking-Code",
    request: {
      params: bookingIdParamSchema,
      headers: bookingOwnerHeadersSchema,
    },
    responses: {
      200: bookingCancelledSchema,
      202: bookingCancellationPendingSchema,
    },
    errorCodes: {
      409: [
        "CANCELLATION_NOT_ALLOWED",
        "TICKET_ALREADY_USED",
        "CANCELLATION_ALREADY_REQUESTED",
      ],
    },
  },
  {
    method: "get",
    path: "/operations/bookings",
    operationId: "get_operations_bookings",
    summary: "Danh sách đơn vận hành theo phạm vi rạp",
    tags: ["booking"],
    permissions: "Manager@rạp / Admin",
    request: {
      query: operationsBookingsQuerySchema,
    },
    responses: {
      200: bookingListResponseSchema,
    },
  },
  {
    method: "get",
    path: "/operations/bookings/{bookingId}",
    operationId: "get_operations_bookings_bookingId",
    summary: "Chi tiết đơn vận hành (contact masked, không raw QR)",
    tags: ["booking"],
    permissions: "Manager@rạp / Admin",
    request: {
      params: bookingIdParamSchema,
    },
    responses: {
      200: operationsBookingDetailSchema,
    },
  },
  {
    method: "post",
    path: "/operations/bookings/{bookingId}/cancellations",
    operationId: "post_operations_bookings_bookingId_cancellations",
    summary: "Admin hủy hỗ trợ",
    tags: ["booking"],
    permissions: "Admin",
    request: {
      params: bookingIdParamSchema,
      body: adminCancelBookingBodySchema,
    },
    responses: {
      200: bookingCancelledSchema,
      202: bookingCancellationPendingSchema,
    },
    errorCodes: {
      409: [
        "CANCELLATION_NOT_ALLOWED",
        "TICKET_ALREADY_USED",
        "CANCELLATION_ALREADY_REQUESTED",
      ],
    },
  },
]);
