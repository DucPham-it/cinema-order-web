import { createHash } from "node:crypto";

import {
  createCredentialCrypto,
  hashCredential,
} from "../credentials/crypto.js";
import { ticketIssuedOutboxPayloadSchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";

/**
 * Matches PostgreSQL `md5(key)::uuid` for referencing existing rows in `database/seed.sql`.
 */
export function pgMd5Uuid(key) {
  const hex = createHash("md5").update(key, "utf8").digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

/**
 * Deterministic RFC 4122 UUID (version 4 / variant 1) for N3 seed fixtures,
 * valid in both PostgreSQL `uuid` and strict Zod v4 `z.string().uuid()`.
 */
export function deterministicUuid(key) {
  const bytes = createHash("sha256").update(key, "utf8").digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

function hashSeatIds(seatIds) {
  const canonical = [...seatIds].map((id) => id.toLowerCase()).sort().join(",");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

function nextUniquePublicCode(crypto, usedCodes) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = crypto.issueTicketPublicCode();
    if (!usedCodes.has(code)) {
      usedCodes.add(code);
      return code;
    }
  }
  throw new Error("Unable to allocate unique ticket_public_code after 10 attempts");
}

export const DEMO_REFS = Object.freeze({
  cinema1: pgMd5Uuid("cinema-demo:cinema:1"),
  room1: pgMd5Uuid("cinema-demo:room:1"),
  showStarted: pgMd5Uuid("cinema-demo:show:1"),
  showOnSale: pgMd5Uuid("cinema-demo:show:2"),
  adminUser: pgMd5Uuid("cinema-demo:user:1"),
  customerUser: pgMd5Uuid("cinema-demo:user:2"),
  staffUser: pgMd5Uuid("cinema-demo:user:3"),
  seat1: pgMd5Uuid("cinema-demo:seat:1"),
  seat2: pgMd5Uuid("cinema-demo:seat:2"),
  seat3: pgMd5Uuid("cinema-demo:seat:3"),
  seat4: pgMd5Uuid("cinema-demo:seat:4"),
  seat5: pgMd5Uuid("cinema-demo:seat:5"),
  combo1: pgMd5Uuid("cinema-demo:combo:1"),
});

/**
 * Builds an invariant-safe, self-consistent Booking & Tickets seed dataset
 * using N1's credential helper (`CORE_CREDENTIAL_KEY` and `TICKET_SECRET` from env).
 * Never hardcodes secrets and never persists raw holdToken, bookingCode, or qrToken.
 */
export function buildBookingTicketSeedData({
  env = process.env,
  now = new Date(),
  refs = DEMO_REFS,
} = {}) {
  const crypto = createCredentialCrypto(env);
  const nowMs = now.getTime();
  const minutesFromNow = (mins) => new Date(nowMs + mins * 60 * 1000).toISOString();
  const hoursAgo = (hrs) => new Date(nowMs - hrs * 60 * 60 * 1000).toISOString();

  const usedPublicCodes = new Set();
  const allocPublicCode = () => nextUniquePublicCode(crypto, usedPublicCodes);

  // Fixture IDs (distinct `cinema-booking-seed:*` namespace to avoid collisions with other demo data)
  const ids = {
    holdPaidCustomer: deterministicUuid("cinema-booking-seed:hold:paid-customer"),
    holdPaidGuest: deterministicUuid("cinema-booking-seed:hold:paid-guest"),
    holdFreeCustomer: deterministicUuid("cinema-booking-seed:hold:free-customer"),
    holdPendingGuest: deterministicUuid("cinema-booking-seed:hold:pending-guest"),
    holdFailedCustomer: deterministicUuid("cinema-booking-seed:hold:failed-customer"),
    holdExpiredGuest: deterministicUuid("cinema-booking-seed:hold:expired-guest"),
    holdCancelledCustomer: deterministicUuid("cinema-booking-seed:hold:cancelled-customer"),
    holdCancelPendingGuest: deterministicUuid("cinema-booking-seed:hold:cancel-pending-guest"),
    holdActiveGuest: deterministicUuid("cinema-booking-seed:hold:active-guest"),
    holdReleasedCustomer: deterministicUuid("cinema-booking-seed:hold:released-customer"),

    bookingPaidCustomer: deterministicUuid("cinema-booking-seed:booking:paid-customer"),
    bookingPaidGuest: deterministicUuid("cinema-booking-seed:booking:paid-guest"),
    bookingFreeCustomer: deterministicUuid("cinema-booking-seed:booking:free-customer"),
    bookingPendingGuest: deterministicUuid("cinema-booking-seed:booking:pending-guest"),
    bookingFailedCustomer: deterministicUuid("cinema-booking-seed:booking:failed-customer"),
    bookingExpiredGuest: deterministicUuid("cinema-booking-seed:booking:expired-guest"),
    bookingCancelledCustomer: deterministicUuid("cinema-booking-seed:booking:cancelled-customer"),
    bookingCancelPendingGuest: deterministicUuid("cinema-booking-seed:booking:cancel-pending-guest"),

    ticketPaidCustomerCheckedIn: deterministicUuid("cinema-booking-seed:ticket:paid-customer"),
    ticketPaidGuestValid: deterministicUuid("cinema-booking-seed:ticket:paid-guest"),
    ticketFreeCustomerValid: deterministicUuid("cinema-booking-seed:ticket:free-customer"),
    ticketCancelledVoid: deterministicUuid("cinema-booking-seed:ticket:cancelled-customer"),
    ticketCancelPendingVoid: deterministicUuid("cinema-booking-seed:ticket:cancel-pending-guest"),

    checkInPaidCustomer: deterministicUuid("cinema-booking-seed:checkin:paid-customer"),

    outboxTicketPaidCustomer: deterministicUuid("cinema-booking-seed:outbox:ticket-paid-customer"),
    outboxTicketPaidGuest: deterministicUuid("cinema-booking-seed:outbox:ticket-paid-guest"),
    outboxTicketFreeCustomer: deterministicUuid("cinema-booking-seed:outbox:ticket-free-customer"),
    outboxRefundCancelPending: deterministicUuid("cinema-booking-seed:outbox:refund-cancel-pending"),

    paymentAttemptPaidCustomer: deterministicUuid("cinema-booking-seed:payment-attempt:paid-customer"),
    paymentAttemptPaidGuest: deterministicUuid("cinema-booking-seed:payment-attempt:paid-guest"),
    paymentAttemptFailedCustomer: deterministicUuid("cinema-booking-seed:payment-attempt:failed-customer"),
    paymentAttemptCancelledCustomer: deterministicUuid("cinema-booking-seed:payment-attempt:cancelled-customer"),
    paymentAttemptCancelPendingGuest: deterministicUuid("cinema-booking-seed:payment-attempt:cancel-pending-guest"),

    externalPaymentPaidCustomer: deterministicUuid("cinema-booking-seed:external-payment:paid-customer"),
    externalPaymentPaidGuest: deterministicUuid("cinema-booking-seed:external-payment:paid-guest"),
    externalPaymentFailedCustomer: deterministicUuid("cinema-booking-seed:external-payment:failed-customer"),
    externalPaymentCancelledCustomer: deterministicUuid("cinema-booking-seed:external-payment:cancelled-customer"),
    externalPaymentCancelPendingGuest: deterministicUuid("cinema-booking-seed:external-payment:cancel-pending-guest"),

    guestSessionPaid: deterministicUuid("cinema-booking-seed:guest-session:paid"),
    guestSessionPending: deterministicUuid("cinema-booking-seed:guest-session:pending"),
    guestSessionExpired: deterministicUuid("cinema-booking-seed:guest-session:expired"),
    guestSessionCancelPending: deterministicUuid("cinema-booking-seed:guest-session:cancel-pending"),
    guestSessionActive: deterministicUuid("cinema-booking-seed:guest-session:active"),
  };

  // Credentials via the shared helper (never persisted in plaintext)
  const guestHoldPaidCred = crypto.issueCredential("hold", ids.holdPaidGuest);
  const guestHoldPendingCred = crypto.issueCredential("hold", ids.holdPendingGuest);
  const guestHoldExpiredCred = crypto.issueCredential("hold", ids.holdExpiredGuest);
  const guestHoldCancelPendingCred = crypto.issueCredential("hold", ids.holdCancelPendingGuest);
  const guestHoldActiveCred = crypto.issueCredential("hold", ids.holdActiveGuest);

  const guestBookingPaidCred = crypto.issueCredential("booking", ids.bookingPaidGuest);
  const guestBookingPendingCred = crypto.issueCredential("booking", ids.bookingPendingGuest);
  const guestBookingExpiredCred = crypto.issueCredential("booking", ids.bookingExpiredGuest);
  const guestBookingCancelPendingCred = crypto.issueCredential("booking", ids.bookingCancelPendingGuest);

  const guestActor = (sessionId) => `guest:${hashCredential(sessionId)}`;
  const customerActor = `customer:${refs.customerUser}`;

  const seatHolds = [
    {
      id: ids.holdPaidCustomer,
      showtime_id: refs.showStarted,
      customer_id: refs.customerUser,
      guest_secret_hash: null,
      guest_session_hash: null,
      expires_at: hoursAgo(23),
      status: "converted",
      version: 1,
      actor_key: customerActor,
      create_key: "seed-hold-paid-customer",
      create_hash: hashSeatIds([refs.seat1]),
    },
    {
      id: ids.holdPaidGuest,
      showtime_id: refs.showOnSale,
      customer_id: null,
      guest_secret_hash: guestHoldPaidCred.tokenHash,
      guest_session_hash: hashCredential(ids.guestSessionPaid),
      expires_at: hoursAgo(2),
      status: "converted",
      version: 1,
      actor_key: guestActor(ids.guestSessionPaid),
      create_key: "seed-hold-paid-guest",
      create_hash: hashSeatIds([refs.seat1]),
    },
    {
      id: ids.holdFreeCustomer,
      showtime_id: refs.showOnSale,
      customer_id: refs.customerUser,
      guest_secret_hash: null,
      guest_session_hash: null,
      expires_at: hoursAgo(1),
      status: "converted",
      version: 1,
      actor_key: customerActor,
      create_key: "seed-hold-free-customer",
      create_hash: hashSeatIds([refs.seat2]),
    },
    {
      id: ids.holdPendingGuest,
      showtime_id: refs.showOnSale,
      customer_id: null,
      guest_secret_hash: guestHoldPendingCred.tokenHash,
      guest_session_hash: hashCredential(ids.guestSessionPending),
      expires_at: minutesFromNow(4),
      status: "converted",
      version: 1,
      actor_key: guestActor(ids.guestSessionPending),
      create_key: "seed-hold-pending-guest",
      create_hash: hashSeatIds([refs.seat3]),
    },
    {
      id: ids.holdFailedCustomer,
      showtime_id: refs.showOnSale,
      customer_id: refs.customerUser,
      guest_secret_hash: null,
      guest_session_hash: null,
      expires_at: hoursAgo(4),
      status: "converted",
      version: 1,
      actor_key: customerActor,
      create_key: "seed-hold-failed-customer",
      create_hash: hashSeatIds([refs.seat4]),
    },
    {
      id: ids.holdExpiredGuest,
      showtime_id: refs.showOnSale,
      customer_id: null,
      guest_secret_hash: guestHoldExpiredCred.tokenHash,
      guest_session_hash: hashCredential(ids.guestSessionExpired),
      expires_at: hoursAgo(3),
      status: "converted",
      version: 1,
      actor_key: guestActor(ids.guestSessionExpired),
      create_key: "seed-hold-expired-guest",
      create_hash: hashSeatIds([refs.seat4]),
    },
    {
      id: ids.holdCancelledCustomer,
      showtime_id: refs.showOnSale,
      customer_id: refs.customerUser,
      guest_secret_hash: null,
      guest_session_hash: null,
      expires_at: hoursAgo(5),
      status: "converted",
      version: 1,
      actor_key: customerActor,
      create_key: "seed-hold-cancelled-customer",
      create_hash: hashSeatIds([refs.seat4]),
    },
    {
      id: ids.holdCancelPendingGuest,
      showtime_id: refs.showOnSale,
      customer_id: null,
      guest_secret_hash: guestHoldCancelPendingCred.tokenHash,
      guest_session_hash: hashCredential(ids.guestSessionCancelPending),
      expires_at: hoursAgo(2),
      status: "converted",
      version: 1,
      actor_key: guestActor(ids.guestSessionCancelPending),
      create_key: "seed-hold-cancel-pending-guest",
      create_hash: hashSeatIds([refs.seat5]),
    },
    {
      id: ids.holdActiveGuest,
      showtime_id: refs.showOnSale,
      customer_id: null,
      guest_secret_hash: guestHoldActiveCred.tokenHash,
      guest_session_hash: hashCredential(ids.guestSessionActive),
      expires_at: minutesFromNow(5),
      status: "active",
      version: 1,
      actor_key: guestActor(ids.guestSessionActive),
      create_key: "seed-hold-active-guest",
      create_hash: hashSeatIds([refs.seat4]),
    },
    {
      id: ids.holdReleasedCustomer,
      showtime_id: refs.showOnSale,
      customer_id: refs.customerUser,
      guest_secret_hash: null,
      guest_session_hash: null,
      expires_at: hoursAgo(6),
      status: "released",
      version: 1,
      actor_key: customerActor,
      create_key: "seed-hold-released-customer",
      create_hash: hashSeatIds([refs.seat4]),
    },
  ];

  const bookings = [
    {
      id: ids.bookingPaidCustomer,
      showtime_id: refs.showStarted,
      hold_id: ids.holdPaidCustomer,
      user_id: refs.customerUser,
      booking_code_hash: null,
      contact_name: "Nguyễn Linh",
      contact_email: "user@cinema.example",
      contact_phone: "0900000001",
      status: "confirmed",
      total_vnd: 160000,
      expires_at: hoursAgo(23),
      confirmed_at: hoursAgo(24),
      cancelled_at: null,
      created_at: hoursAgo(24),
      failure_reason: null,
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingPaidGuest,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdPaidGuest,
      user_id: null,
      booking_code_hash: guestBookingPaidCred.tokenHash,
      contact_name: "Trần Minh",
      contact_email: "guest-paid@cinema.example",
      contact_phone: "0900000002",
      status: "confirmed",
      total_vnd: 160000,
      expires_at: hoursAgo(2),
      confirmed_at: hoursAgo(2),
      cancelled_at: null,
      created_at: hoursAgo(2),
      failure_reason: null,
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingFreeCustomer,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdFreeCustomer,
      user_id: refs.customerUser,
      booking_code_hash: null,
      contact_name: "Nguyễn Linh",
      contact_email: "user@cinema.example",
      contact_phone: "0900000001",
      status: "confirmed",
      total_vnd: 0,
      expires_at: hoursAgo(1),
      confirmed_at: hoursAgo(1),
      cancelled_at: null,
      created_at: hoursAgo(1),
      failure_reason: null,
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingPendingGuest,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdPendingGuest,
      user_id: null,
      booking_code_hash: guestBookingPendingCred.tokenHash,
      contact_name: "Lê Hoàng",
      contact_email: "guest-pending@cinema.example",
      contact_phone: "0900000003",
      status: "pending_payment",
      total_vnd: 130000,
      expires_at: minutesFromNow(4),
      confirmed_at: null,
      cancelled_at: null,
      created_at: minutesFromNow(-1),
      failure_reason: null,
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingFailedCustomer,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdFailedCustomer,
      user_id: refs.customerUser,
      booking_code_hash: null,
      contact_name: "Nguyễn Linh",
      contact_email: "user@cinema.example",
      contact_phone: "0900000001",
      status: "payment_failed",
      total_vnd: 130000,
      expires_at: hoursAgo(4),
      confirmed_at: null,
      cancelled_at: null,
      created_at: hoursAgo(4),
      failure_reason: "PAYMENT_DECLINED",
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingExpiredGuest,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdExpiredGuest,
      user_id: null,
      booking_code_hash: guestBookingExpiredCred.tokenHash,
      contact_name: "Phạm An",
      contact_email: "guest-expired@cinema.example",
      contact_phone: "0900000004",
      status: "expired",
      total_vnd: 130000,
      expires_at: hoursAgo(3),
      confirmed_at: null,
      cancelled_at: null,
      created_at: hoursAgo(3),
      failure_reason: null,
      cancellation_requested_at: null,
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
    {
      id: ids.bookingCancelledCustomer,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdCancelledCustomer,
      user_id: refs.customerUser,
      booking_code_hash: null,
      contact_name: "Nguyễn Linh",
      contact_email: "user@cinema.example",
      contact_phone: "0900000001",
      status: "cancelled",
      total_vnd: 130000,
      expires_at: hoursAgo(5),
      confirmed_at: hoursAgo(5),
      cancelled_at: hoursAgo(4),
      created_at: hoursAgo(5),
      failure_reason: null,
      cancellation_requested_at: hoursAgo(4),
      cancellation_reason: "Admin hỗ trợ hủy theo yêu cầu khách",
      cancelled_by_user_id: refs.adminUser,
    },
    {
      id: ids.bookingCancelPendingGuest,
      showtime_id: refs.showOnSale,
      hold_id: ids.holdCancelPendingGuest,
      user_id: null,
      booking_code_hash: guestBookingCancelPendingCred.tokenHash,
      contact_name: "Vũ Bình",
      contact_email: "guest-cancel-pending@cinema.example",
      contact_phone: "0900000005",
      status: "cancellation_pending",
      total_vnd: 170000,
      expires_at: hoursAgo(2),
      confirmed_at: hoursAgo(2),
      cancelled_at: null,
      created_at: hoursAgo(2),
      failure_reason: null,
      cancellation_requested_at: hoursAgo(1),
      cancellation_reason: null,
      cancelled_by_user_id: null,
    },
  ];

  // Payment attempts (1 per paid booking attempt; 0 VND free booking has none)
  const paymentAttempts = [
    {
      id: ids.paymentAttemptPaidCustomer,
      booking_id: ids.bookingPaidCustomer,
      external_payment_id: ids.externalPaymentPaidCustomer,
      amount_vnd: 160000,
      status: "succeeded",
      created_at: hoursAgo(24),
      confirmed_for_booking: true,
    },
    {
      id: ids.paymentAttemptPaidGuest,
      booking_id: ids.bookingPaidGuest,
      external_payment_id: ids.externalPaymentPaidGuest,
      amount_vnd: 160000,
      status: "succeeded",
      created_at: hoursAgo(2),
      confirmed_for_booking: true,
    },
    {
      id: ids.paymentAttemptFailedCustomer,
      booking_id: ids.bookingFailedCustomer,
      external_payment_id: ids.externalPaymentFailedCustomer,
      amount_vnd: 130000,
      status: "failed",
      created_at: hoursAgo(4),
      confirmed_for_booking: false,
    },
    {
      id: ids.paymentAttemptCancelledCustomer,
      booking_id: ids.bookingCancelledCustomer,
      external_payment_id: ids.externalPaymentCancelledCustomer,
      amount_vnd: 130000,
      status: "refunded",
      created_at: hoursAgo(5),
      confirmed_for_booking: true,
    },
    {
      id: ids.paymentAttemptCancelPendingGuest,
      booking_id: ids.bookingCancelPendingGuest,
      external_payment_id: ids.externalPaymentCancelPendingGuest,
      amount_vnd: 170000,
      status: "succeeded",
      created_at: hoursAgo(2),
      confirmed_for_booking: true,
    },
  ];

  // Showtime seats matching exact Database Contract §3 CHECK constraints
  const showtimeSeats = [
    {
      showtime_id: refs.showStarted,
      seat_id: refs.seat1,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 1,
      segment_no: 1,
      seat_kind: "standard",
      x: 1,
      y: 1,
      status: "sold",
      hold_id: null,
      hold_expires_at: null,
      booking_id: ids.bookingPaidCustomer,
    },
    {
      showtime_id: refs.showOnSale,
      seat_id: refs.seat1,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 1,
      segment_no: 1,
      seat_kind: "standard",
      x: 1,
      y: 1,
      status: "sold",
      hold_id: null,
      hold_expires_at: null,
      booking_id: ids.bookingPaidGuest,
    },
    {
      showtime_id: refs.showOnSale,
      seat_id: refs.seat2,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 2,
      segment_no: 1,
      seat_kind: "standard",
      x: 2,
      y: 1,
      status: "sold",
      hold_id: null,
      hold_expires_at: null,
      booking_id: ids.bookingFreeCustomer,
    },
    {
      showtime_id: refs.showOnSale,
      seat_id: refs.seat3,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 3,
      segment_no: 1,
      seat_kind: "vip",
      x: 3,
      y: 1,
      status: "held",
      hold_id: ids.holdPendingGuest,
      hold_expires_at: minutesFromNow(4),
      booking_id: ids.bookingPendingGuest,
    },
    {
      showtime_id: refs.showOnSale,
      seat_id: refs.seat4,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 4,
      segment_no: 1,
      seat_kind: "vip",
      x: 4,
      y: 1,
      status: "held",
      hold_id: ids.holdActiveGuest,
      hold_expires_at: minutesFromNow(5),
      booking_id: null,
    },
    {
      showtime_id: refs.showOnSale,
      seat_id: refs.seat5,
      auditorium_id: refs.room1,
      row_label: "A",
      seat_number: 5,
      segment_no: 1,
      seat_kind: "couple",
      x: 5,
      y: 1,
      status: "sold",
      hold_id: null,
      hold_expires_at: null,
      booking_id: ids.bookingCancelPendingGuest,
    },
  ];

  const bookingSeats = [
    {
      booking_id: ids.bookingPaidCustomer,
      showtime_id: refs.showStarted,
      seat_id: refs.seat1,
      seat_label: "A1",
      seat_kind: "standard",
      price_vnd: 95000,
    },
    {
      booking_id: ids.bookingPaidGuest,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat1,
      seat_label: "A1",
      seat_kind: "standard",
      price_vnd: 95000,
    },
    {
      booking_id: ids.bookingFreeCustomer,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat2,
      seat_label: "A2",
      seat_kind: "standard",
      price_vnd: 0,
    },
    {
      booking_id: ids.bookingPendingGuest,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat3,
      seat_label: "A3",
      seat_kind: "vip",
      price_vnd: 130000,
    },
    {
      booking_id: ids.bookingFailedCustomer,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat4,
      seat_label: "A4",
      seat_kind: "vip",
      price_vnd: 130000,
    },
    {
      booking_id: ids.bookingExpiredGuest,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat4,
      seat_label: "A4",
      seat_kind: "vip",
      price_vnd: 130000,
    },
    {
      booking_id: ids.bookingCancelledCustomer,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat4,
      seat_label: "A4",
      seat_kind: "vip",
      price_vnd: 130000,
    },
    {
      booking_id: ids.bookingCancelPendingGuest,
      showtime_id: refs.showOnSale,
      seat_id: refs.seat5,
      seat_label: "A5",
      seat_kind: "couple",
      price_vnd: 170000,
    },
  ];

  const bookingCombos = [
    {
      booking_id: ids.bookingPaidCustomer,
      combo_id: refs.combo1,
      name: "Combo Bắp Nước 1",
      unit_price_vnd: 65000,
      quantity: 1,
    },
    {
      booking_id: ids.bookingPaidGuest,
      combo_id: refs.combo1,
      name: "Combo Bắp Nước 1",
      unit_price_vnd: 65000,
      quantity: 1,
    },
  ];

  // Tickets: ONLY 5-char `ticket_public_code` UNIQUE stored in DB (no hash/raw QR)
  const tickets = [
    {
      id: ids.ticketPaidCustomerCheckedIn,
      booking_id: ids.bookingPaidCustomer,
      seat_id: refs.seat1,
      ticket_public_code: allocPublicCode(),
      status: "checked_in",
    },
    {
      id: ids.ticketPaidGuestValid,
      booking_id: ids.bookingPaidGuest,
      seat_id: refs.seat1,
      ticket_public_code: allocPublicCode(),
      status: "valid",
    },
    {
      id: ids.ticketFreeCustomerValid,
      booking_id: ids.bookingFreeCustomer,
      seat_id: refs.seat2,
      ticket_public_code: allocPublicCode(),
      status: "valid",
    },
    {
      id: ids.ticketCancelledVoid,
      booking_id: ids.bookingCancelledCustomer,
      seat_id: refs.seat4,
      ticket_public_code: allocPublicCode(),
      status: "void",
    },
    {
      id: ids.ticketCancelPendingVoid,
      booking_id: ids.bookingCancelPendingGuest,
      seat_id: refs.seat5,
      ticket_public_code: allocPublicCode(),
      status: "void",
    },
  ];

  const ticketCheckIns = [
    {
      id: ids.checkInPaidCustomer,
      ticket_id: ids.ticketPaidCustomerCheckedIn,
      staff_id: refs.staffUser,
      checked_in_at: minutesFromNow(-5),
    },
  ];

  // Immutable outbox payloads (strictly validated; zero raw qrToken / bookingCode)
  const outboxEvents = [
    {
      id: ids.outboxTicketPaidCustomer,
      kind: "notification.send",
      dedup_key: `ticket_issued:${ids.bookingPaidCustomer}`,
      payload: ticketIssuedOutboxPayloadSchema.parse({
        template: "ticket_issued",
        recipient: "user@cinema.example",
        bookingId: ids.bookingPaidCustomer,
        isGuest: false,
        tickets: [{ ticketId: ids.ticketPaidCustomerCheckedIn, seatLabel: "A1" }],
      }),
      status: "sent",
      attempts: 1,
      next_attempt_at: hoursAgo(24),
      created_at: hoursAgo(24),
      last_error_code: null,
    },
    {
      id: ids.outboxTicketPaidGuest,
      kind: "notification.send",
      dedup_key: `ticket_issued:${ids.bookingPaidGuest}`,
      payload: ticketIssuedOutboxPayloadSchema.parse({
        template: "ticket_issued",
        recipient: "guest-paid@cinema.example",
        bookingId: ids.bookingPaidGuest,
        isGuest: true,
        tickets: [{ ticketId: ids.ticketPaidGuestValid, seatLabel: "A1" }],
      }),
      status: "sent",
      attempts: 1,
      next_attempt_at: hoursAgo(2),
      created_at: hoursAgo(2),
      last_error_code: null,
    },
    {
      id: ids.outboxTicketFreeCustomer,
      kind: "notification.send",
      dedup_key: `ticket_issued:${ids.bookingFreeCustomer}`,
      payload: ticketIssuedOutboxPayloadSchema.parse({
        template: "ticket_issued",
        recipient: "user@cinema.example",
        bookingId: ids.bookingFreeCustomer,
        isGuest: false,
        tickets: [{ ticketId: ids.ticketFreeCustomerValid, seatLabel: "A2" }],
      }),
      status: "sent",
      attempts: 1,
      next_attempt_at: hoursAgo(1),
      created_at: hoursAgo(1),
      last_error_code: null,
    },
    {
      id: ids.outboxRefundCancelPending,
      kind: "payment.refund",
      dedup_key: `refund:booking_cancellation:${ids.bookingCancelPendingGuest}`,
      payload: {
        bookingId: ids.bookingCancelPendingGuest,
        paymentId: ids.externalPaymentCancelPendingGuest,
        attemptRef: ids.paymentAttemptCancelPendingGuest,
        reason: "booking_cancellation",
        amountVnd: 170000,
        currency: "VND",
      },
      status: "pending",
      attempts: 0,
      next_attempt_at: hoursAgo(1),
      created_at: hoursAgo(1),
      last_error_code: null,
    },
  ];

  // Runtime-only credentials manifest for test/demo handoff (never persisted to DB)
  const credentials = {
    holds: {
      activeGuest: {
        holdId: ids.holdActiveGuest,
        guestSession: ids.guestSessionActive,
        holdToken: guestHoldActiveCred.token,
      },
      pendingGuest: {
        holdId: ids.holdPendingGuest,
        guestSession: ids.guestSessionPending,
        holdToken: guestHoldPendingCred.token,
      },
    },
    bookings: {
      paidGuest: {
        bookingId: ids.bookingPaidGuest,
        bookingCode: guestBookingPaidCred.token,
      },
      pendingGuest: {
        bookingId: ids.bookingPendingGuest,
        bookingCode: guestBookingPendingCred.token,
      },
      cancelPendingGuest: {
        bookingId: ids.bookingCancelPendingGuest,
        bookingCode: guestBookingCancelPendingCred.token,
      },
    },
    tickets: Object.fromEntries(
      tickets.map((ticket) => [
        ticket.id,
        {
          ticketId: ticket.id,
          bookingId: ticket.booking_id,
          status: ticket.status,
          publicCode: ticket.ticket_public_code,
          qrToken: crypto.deriveTicketQrToken(ticket.ticket_public_code),
        },
      ]),
    ),
  };

  return {
    ids,
    seatHolds,
    bookings,
    paymentAttempts,
    showtimeSeats,
    bookingSeats,
    bookingCombos,
    tickets,
    ticketCheckIns,
    outboxEvents,
    credentials,
  };
}

/**
 * Idempotent Knex seed runner for Booking & Tickets tables in `cinema_core`.
 * Intended to be invoked by N2's unified seed entrypoint after Catalog/Showtimes/Users are seeded.
 */
export async function seedBookingAndTickets(db, options = {}) {
  const data = buildBookingTicketSeedData(options);

  await db.transaction(async (trx) => {
    const table = (name) => trx.withSchema("cinema_core").from(name);

    await table("seat_holds").insert(data.seatHolds).onConflict().ignore();
    await table("bookings").insert(data.bookings).onConflict().ignore();
    await table("payment_attempts").insert(data.paymentAttempts).onConflict().ignore();
    await table("showtime_seats").insert(data.showtimeSeats).onConflict().ignore();
    await table("booking_seats").insert(data.bookingSeats).onConflict().ignore();
    await table("booking_combos").insert(data.bookingCombos).onConflict().ignore();
    await table("tickets").insert(data.tickets).onConflict().ignore();
    await table("ticket_check_ins").insert(data.ticketCheckIns).onConflict().ignore();
    await table("outbox_events").insert(data.outboxEvents).onConflict().ignore();
  });

  return data;
}
