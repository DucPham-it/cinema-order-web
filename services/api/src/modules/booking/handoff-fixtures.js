import {
  HOLD_TTL_MS,
  CANCELLATION_CUTOFF_MS,
} from "./rules.js";
import { deterministicUuid } from "./seed.js";

const HOLD_TTL_MINUTES = HOLD_TTL_MS / 60000;
const CANCELLATION_CUTOFF_MINUTES = CANCELLATION_CUTOFF_MS / 60000;
const MAX_HOLD_SEATS = 8;

/**
 * W2-N3-AC28: Standardized API / Fixture / Test Case handoff bundle for N5 (SeatMap, Hold,
 * Countdown, E2E) and N4 (Checkout, Payment, Lookup, Bookings, Tickets, Webhook handoff).
 *
 * - Pure data & scenario catalog — contains NO real secrets and does NOT touch frontend code.
 * - All UUIDs are deterministic RFC 4122 v4 UUIDs consistent across related responses.
 * - Credential tokens below (`MOCK_HOLD_TOKEN`, `MOCK_BOOKING_CODE`, `MOCK_QR_TOKEN`) are
 *   format-valid mock placeholders for Week 2 mock UI/Playwright; live Core API derives real
 *   HMAC tokens via N1's `modules/credentials/crypto.js`.
 */

export const HANDOFF_MOCK_TOKENS = Object.freeze({
  holdToken: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQ",
  bookingCode: "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBQ",
  qrTokenCanonical: "K7M9Q3XA",
  qrTokenCanonicalB1: "P8N4R6YB",
  qrTokenDisplay: "K7M9-Q3XA",
});

export const HANDOFF_IDS = Object.freeze({
  cinemaA: deterministicUuid("w2-n3-handoff:cinema:a"),
  cinemaB: deterministicUuid("w2-n3-handoff:cinema:b"),
  auditorium1: deterministicUuid("w2-n3-handoff:auditorium:1"),
  movie1: deterministicUuid("w2-n3-handoff:movie:1"),
  showtimePaid: deterministicUuid("w2-n3-handoff:showtime:paid-2d"),
  showtimeFree: deterministicUuid("w2-n3-handoff:showtime:free-3d"),
  showtimeNearStart: deterministicUuid("w2-n3-handoff:showtime:near-start"),
  guestSession: deterministicUuid("w2-n3-handoff:guest-session:1"),
  customer1: deterministicUuid("w2-n3-handoff:user:customer-1"),

  // Row A (segment 1: A1..A4, aisle, segment 2: A5..A6), Row B (segment 1: B1..B2 VIP), Row C (segment 1: C1..C2 Couple)
  seatA1: deterministicUuid("w2-n3-handoff:seat:A1"),
  seatA2: deterministicUuid("w2-n3-handoff:seat:A2"),
  seatA3: deterministicUuid("w2-n3-handoff:seat:A3"),
  seatA4: deterministicUuid("w2-n3-handoff:seat:A4"),
  seatA5: deterministicUuid("w2-n3-handoff:seat:A5"),
  seatA6: deterministicUuid("w2-n3-handoff:seat:A6"),
  seatB1: deterministicUuid("w2-n3-handoff:seat:B1"),
  seatB2: deterministicUuid("w2-n3-handoff:seat:B2"),
  seatC1: deterministicUuid("w2-n3-handoff:seat:C1"),
  seatC2: deterministicUuid("w2-n3-handoff:seat:C2"),

  comboPopcorn: deterministicUuid("w2-n3-handoff:combo:popcorn"),
  comboOtherCinema: deterministicUuid("w2-n3-handoff:combo:cinema-b"),

  hold1: deterministicUuid("w2-n3-handoff:hold:1"),
  holdFree: deterministicUuid("w2-n3-handoff:hold:free"),
  bookingPaidGuest: deterministicUuid("w2-n3-handoff:booking:paid-guest"),
  bookingFreeCustomer: deterministicUuid("w2-n3-handoff:booking:free-customer"),
  paymentAttempt1: deterministicUuid("w2-n3-handoff:payment-attempt:1"),
  externalPayment1: deterministicUuid("w2-n3-handoff:external-payment:1"),
  ticketA1: deterministicUuid("w2-n3-handoff:ticket:A1"),
  ticketB1: deterministicUuid("w2-n3-handoff:ticket:B1"),
  ticketC1: deterministicUuid("w2-n3-handoff:ticket:C1"),
  ticketFree: deterministicUuid("w2-n3-handoff:ticket:free"),
});

export function buildHandoffFixtures({
  baseNow = "2026-12-20T10:00:00.000Z",
} = {}) {
  const nowMs = new Date(baseNow).getTime();
  const isoPlusMinutes = (minutes) =>
    new Date(nowMs + minutes * 60 * 1000).toISOString();

  const holdExpiresAt = isoPlusMinutes(HOLD_TTL_MINUTES); // +5m
  const showtimePaidStartsAt = isoPlusMinutes(180); // +3h (>= 120m cancel window)
  const showtimeFreeStartsAt = isoPlusMinutes(240); // +4h
  const showtimeNearStartsAt = isoPlusMinutes(90); // +90m (< 120m cancel cutoff)

  // SeatMap fixture covering all 3 seat kinds (standard, vip, couple), 2 segments (aisle),
  // available / held / sold states, and pricing rules.
  const seatMapPaid = {
    showtimeId: HANDOFF_IDS.showtimePaid,
    startsAt: showtimePaidStartsAt,
    format: "2D",
    status: "on_sale",
    seats: [
      // Row A, Segment 1 (Standard - 95,000 VND)
      { id: HANDOFF_IDS.seatA1, label: "A1", rowLabel: "A", seatNumber: 1, segmentNo: 1, kind: "standard", status: "available", x: 1, y: 1, priceVnd: 95000 },
      { id: HANDOFF_IDS.seatA2, label: "A2", rowLabel: "A", seatNumber: 2, segmentNo: 1, kind: "standard", status: "available", x: 2, y: 1, priceVnd: 95000 },
      { id: HANDOFF_IDS.seatA3, label: "A3", rowLabel: "A", seatNumber: 3, segmentNo: 1, kind: "standard", status: "available", x: 3, y: 1, priceVnd: 95000 },
      { id: HANDOFF_IDS.seatA4, label: "A4", rowLabel: "A", seatNumber: 4, segmentNo: 1, kind: "standard", status: "sold", x: 4, y: 1, priceVnd: 95000 },
      // Row A, Segment 2 across aisle (Standard - 95,000 VND)
      { id: HANDOFF_IDS.seatA5, label: "A5", rowLabel: "A", seatNumber: 5, segmentNo: 2, kind: "standard", status: "available", x: 6, y: 1, priceVnd: 95000 },
      { id: HANDOFF_IDS.seatA6, label: "A6", rowLabel: "A", seatNumber: 6, segmentNo: 2, kind: "standard", status: "held", x: 7, y: 1, priceVnd: 95000 },
      // Row B, Segment 1 (VIP - 130,000 VND)
      { id: HANDOFF_IDS.seatB1, label: "B1", rowLabel: "B", seatNumber: 1, segmentNo: 1, kind: "vip", status: "available", x: 1, y: 2, priceVnd: 130000 },
      { id: HANDOFF_IDS.seatB2, label: "B2", rowLabel: "B", seatNumber: 2, segmentNo: 1, kind: "vip", status: "available", x: 2, y: 2, priceVnd: 130000 },
      // Row C, Segment 1 (Couple - 170,000 VND, counts as 1 seat position toward max 8)
      { id: HANDOFF_IDS.seatC1, label: "C1", rowLabel: "C", seatNumber: 1, segmentNo: 1, kind: "couple", status: "available", x: 1, y: 3, priceVnd: 170000 },
      { id: HANDOFF_IDS.seatC2, label: "C2", rowLabel: "C", seatNumber: 2, segmentNo: 1, kind: "couple", status: "available", x: 3, y: 3, priceVnd: 170000 },
    ],
    combos: [
      { id: HANDOFF_IDS.comboPopcorn, cinemaId: HANDOFF_IDS.cinemaA, name: "Combo Bắp Nước", priceVnd: 65000, active: true },
    ],
    otherCinemaCombo: {
      id: HANDOFF_IDS.comboOtherCinema,
      cinemaId: HANDOFF_IDS.cinemaB,
      name: "Combo Rạp B",
      priceVnd: 65000,
      active: true,
    },
  };

  // Strict OpenAPI `data` DTO for `GET /api/v1/showtimes/{showtimeId}/seats`
  // (only `{ showtimeId, seats }` — no additional scenario metadata fields).
  const showtimeSeatsPaidResponse200 = {
    showtimeId: seatMapPaid.showtimeId,
    seats: seatMapPaid.seats,
  };

  // Hold -> PATCH (keep holdId & expiresAt, bump version) -> Checkout -> Payment -> Lookup -> Cancel
  const holdCreateGuest = {
    request: {
      headers: {
        "Idempotency-Key": "handoff-hold-guest-1",
        "X-Guest-Session": HANDOFF_IDS.guestSession,
      },
      body: { seatIds: [HANDOFF_IDS.seatA1, HANDOFF_IDS.seatC1] },
    },
    response201: {
      id: HANDOFF_IDS.hold1,
      showtimeId: HANDOFF_IDS.showtimePaid,
      seatIds: [HANDOFF_IDS.seatA1, HANDOFF_IDS.seatC1],
      version: 1,
      expiresAt: holdExpiresAt,
      holdToken: HANDOFF_MOCK_TOKENS.holdToken,
    },
  };

  const holdPatchSwap = {
    request: {
      headers: { "X-Hold-Token": HANDOFF_MOCK_TOKENS.holdToken },
      body: {
        seatIds: [HANDOFF_IDS.seatA1, HANDOFF_IDS.seatB1, HANDOFF_IDS.seatC1],
        expectedVersion: 1,
      },
    },
    response200: {
      id: HANDOFF_IDS.hold1,
      showtimeId: HANDOFF_IDS.showtimePaid,
      seatIds: [HANDOFF_IDS.seatA1, HANDOFF_IDS.seatB1, HANDOFF_IDS.seatC1],
      version: 2,
      expiresAt: holdExpiresAt, // TTL unchanged on PATCH
    },
  };

  const bookingCreatePaidGuest = {
    request: {
      headers: { "X-Hold-Token": HANDOFF_MOCK_TOKENS.holdToken },
      body: {
        holdId: HANDOFF_IDS.hold1,
        holdVersion: 2,
        combos: [{ comboId: HANDOFF_IDS.comboPopcorn, quantity: 2 }],
        contact: {
          name: "Nguyễn Linh",
          email: "linh@example.test",
          phone: "0900000000",
        },
      },
    },
    // Server totals: A1 (95,000) + B1 (130,000) + C1 (170,000) = 395,000; Combo 2 * 65,000 = 130,000; Total = 525,000
    response201: {
      id: HANDOFF_IDS.bookingPaidGuest,
      bookingCode: HANDOFF_MOCK_TOKENS.bookingCode,
      status: "pending_payment",
      paymentRequired: true,
      totalVnd: 525000,
      ticketSubtotalVnd: 395000,
      comboSubtotalVnd: 130000,
      expiresAt: holdExpiresAt,
      seats: [
        { seatId: HANDOFF_IDS.seatA1, seatLabel: "A1", seatKind: "standard", priceVnd: 95000 },
        { seatId: HANDOFF_IDS.seatB1, seatLabel: "B1", seatKind: "vip", priceVnd: 130000 },
        { seatId: HANDOFF_IDS.seatC1, seatLabel: "C1", seatKind: "couple", priceVnd: 170000 },
      ],
      combos: [
        { comboId: HANDOFF_IDS.comboPopcorn, name: "Combo Bắp Nước", unitPriceVnd: 65000, quantity: 2 },
      ],
      tickets: [],
    },
  };

  const bookingCreateFreeCustomer = {
    request: {
      body: {
        holdId: HANDOFF_IDS.holdFree,
        holdVersion: 1,
        combos: [],
        contact: {
          name: "Trần Minh",
          email: "minh@example.test",
          phone: "0911222333",
        },
      },
    },
    // Free 0 VND booking confirms immediately without Payment Service
    response201: {
      id: HANDOFF_IDS.bookingFreeCustomer,
      bookingCode: null,
      status: "confirmed",
      paymentRequired: false,
      totalVnd: 0,
      ticketSubtotalVnd: 0,
      comboSubtotalVnd: 0,
      expiresAt: holdExpiresAt,
      seats: [
        { seatId: HANDOFF_IDS.seatA1, seatLabel: "A1", seatKind: "standard", priceVnd: 0 },
      ],
      combos: [],
      tickets: [
        {
          id: HANDOFF_IDS.ticketFree,
          seatLabel: "A1",
          status: "valid",
          qrToken: HANDOFF_MOCK_TOKENS.qrTokenCanonical,
        },
      ],
    },
  };

  const paymentFlow = {
    initiate201: {
      paymentId: HANDOFF_IDS.paymentAttempt1,
      status: "pending",
      checkoutPath: `/api/v1/bookings/${HANDOFF_IDS.bookingPaidGuest}/payments/${HANDOFF_IDS.paymentAttempt1}/simulations`,
    },
    simulateRequest: { outcome: "succeeded" },
    simulate202: {
      paymentId: HANDOFF_IDS.paymentAttempt1,
      status: "processing",
    },
    // Verified webhook event shape forwarded from N4 transport (`payment-events`) to N3 `handlePaymentEvent`
    webhookSucceededEvent: {
      eventId: deterministicUuid("w2-n3-handoff:event:payment-succeeded"),
      type: "payment.succeeded",
      attemptRef: HANDOFF_IDS.paymentAttempt1,
      paymentId: HANDOFF_IDS.externalPayment1,
      bookingRef: HANDOFF_IDS.bookingPaidGuest,
      amountVnd: 525000,
      currency: "VND",
      occurredAt: isoPlusMinutes(1),
    },
  };

  const guestLookupConfirmed = {
    request: { bookingCode: HANDOFF_MOCK_TOKENS.bookingCode },
    response200: {
      id: HANDOFF_IDS.bookingPaidGuest,
      showtimeId: HANDOFF_IDS.showtimePaid,
      status: "confirmed",
      totalVnd: 525000,
      ticketSubtotalVnd: 395000,
      comboSubtotalVnd: 130000,
      createdAt: baseNow,
      expiresAt: holdExpiresAt,
      confirmedAt: isoPlusMinutes(1),
      cancelledAt: null,
      showtime: {
        id: HANDOFF_IDS.showtimePaid,
        movieId: HANDOFF_IDS.movie1,
        cinemaId: HANDOFF_IDS.cinemaA,
        auditoriumId: HANDOFF_IDS.auditorium1,
        startsAt: showtimePaidStartsAt,
        endsAt: isoPlusMinutes(280),
        format: "2D",
        status: "on_sale",
      },
      contact: {
        name: "Nguyễn L***",
        email: "l***@example.test",
        phone: "******0000",
      },
      seats: bookingCreatePaidGuest.response201.seats,
      combos: bookingCreatePaidGuest.response201.combos,
      tickets: [
        {
          id: HANDOFF_IDS.ticketA1,
          seatLabel: "A1",
          status: "valid",
          qrToken: HANDOFF_MOCK_TOKENS.qrTokenCanonical,
        },
        {
          id: HANDOFF_IDS.ticketB1,
          seatLabel: "B1",
          status: "valid",
          qrToken: HANDOFF_MOCK_TOKENS.qrTokenCanonicalB1,
        },
        {
          id: HANDOFF_IDS.ticketC1,
          seatLabel: "C1",
          status: "checked_in",
          qrToken: null, // checked_in / void MUST return null
        },
      ],
    },
  };

  const cancellations = {
    pendingOrFree200: { id: HANDOFF_IDS.bookingFreeCustomer, status: "cancelled" },
    confirmedPaid202: { id: HANDOFF_IDS.bookingPaidGuest, status: "cancellation_pending" },
    adminRequest: { reason: "Khách yêu cầu hủy hỗ trợ trước giờ chiếu" },
  };

  // Structured test-case matrix for N5 (SeatMap/Countdown/E2E) and N4 (Checkout/Payment/Tickets UI)
  const testCases = [
    {
      id: "N3-TC-SEATMAP-01",
      target: "N5",
      feature: "SeatMap 3 seat kinds & couple = 1 position",
      input: { seatIds: [HANDOFF_IDS.seatA1, HANDOFF_IDS.seatB1, HANDOFF_IDS.seatC1] },
      expected: {
        positionCount: 3,
        maxPositionsAllowed: MAX_HOLD_SEATS,
        ticketSubtotalVnd: 395000,
      },
    },
    {
      id: "N3-TC-ORPHAN-01",
      target: "N5",
      feature: "Orphan seat blocked in middle of segment (A2 with A4 sold leaves A3 orphaned)",
      input: { seatIds: [HANDOFF_IDS.seatA2] },
      expected: { status: 409, errorCode: "ORPHAN_SEAT", orphanedSeatId: HANDOFF_IDS.seatA3 },
    },
    {
      id: "N3-TC-ORPHAN-02",
      target: "N5",
      feature: "Edge seat or aisle-adjacent seat allowed (selecting A2+A3 leaves edge A1 open)",
      input: { seatIds: [HANDOFF_IDS.seatA2, HANDOFF_IDS.seatA3] },
      expected: { status: 201, allowed: true },
    },
    {
      id: "N3-TC-PATCH-TTL-01",
      target: "N5",
      feature: "PATCH atomic swap increments version and keeps expiresAt countdown unchanged",
      input: holdPatchSwap.request.body,
      expected: { status: 200, version: 2, expiresAt: holdExpiresAt },
    },
    {
      id: "N3-TC-EXPIRY-01",
      target: "N5",
      feature: "Hold expires after 5 minutes (capped at startsAt); expired hold cannot PATCH or book",
      input: { at: isoPlusMinutes(HOLD_TTL_MINUTES) },
      expected: { status: 409, errorCode: "HOLD_EXPIRED" },
    },
    {
      id: "N3-TC-CHECKOUT-FREE-01",
      target: "N4",
      feature: "0 VND booking confirms immediately with paymentRequired=false and skips Payment",
      input: bookingCreateFreeCustomer.request.body,
      expected: { status: 201, bookingStatus: "confirmed", paymentRequired: false, totalVnd: 0 },
    },
    {
      id: "N3-TC-CHECKOUT-COMBO-01",
      target: "N4",
      feature: "Combo from another cinema is rejected with 409 COMBO_UNAVAILABLE",
      input: { comboId: HANDOFF_IDS.comboOtherCinema, quantity: 1 },
      expected: { status: 409, errorCode: "COMBO_UNAVAILABLE" },
    },
    {
      id: "N3-TC-CANCEL-CUTOFF-01",
      target: "N4",
      feature: `Confirmed booking within ${CANCELLATION_CUTOFF_MINUTES}m of startsAt is rejected`,
      input: { showtimeId: HANDOFF_IDS.showtimeNearStart, startsAt: showtimeNearStartsAt, now: baseNow },
      expected: { status: 409, errorCode: "CANCELLATION_NOT_ALLOWED" },
    },
  ];

  return {
    meta: {
      owner: "N3",
      taskId: "W2-N3-AC28",
      baseNow,
      holdTtlMinutes: HOLD_TTL_MINUTES,
      maxHoldSeats: MAX_HOLD_SEATS,
      cancellationCutoffMinutes: CANCELLATION_CUTOFF_MINUTES,
      showtimePaidStartsAt,
      showtimeFreeStartsAt,
      showtimeNearStartsAt,
    },
    ids: HANDOFF_IDS,
    mockTokens: HANDOFF_MOCK_TOKENS,
    seatMapPaid,
    showtimeSeatsPaidResponse200,
    holdCreateGuest,
    holdPatchSwap,
    bookingCreatePaidGuest,
    bookingCreateFreeCustomer,
    paymentFlow,
    guestLookupConfirmed,
    cancellations,
    testCases,
  };
}
