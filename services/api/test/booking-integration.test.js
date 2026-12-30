import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import request from "supertest";

import { AppError, createApp } from "../../../packages/server/http.js";
import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createBookingRouter } from "../src/modules/booking/routes.js";
import { createBookingService } from "../src/modules/booking/service.js";
import { createTicketsService } from "../src/modules/tickets/service.js";

const ENV = {
  CORE_CREDENTIAL_KEY: Buffer.alloc(32, 3).toString("base64"),
  TICKET_SECRET: Buffer.alloc(32, 5).toString("base64"),
};

const CINEMA_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CINEMA_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ROOM_A = "11111111-1111-4111-8111-111111111111";
const MOVIE_1 = "22222222-2222-4222-8222-222222222222";
const SHOWTIME_PAID = "33333333-3333-4333-8333-333333333333";
const SHOWTIME_FREE = "44444444-4444-4444-8444-444444444444";

const SEAT_1 = "55555555-5555-4555-8555-555555555501";
const SEAT_2 = "55555555-5555-4555-8555-555555555502";
const SEAT_3 = "55555555-5555-4555-8555-555555555503";
const SEAT_4 = "55555555-5555-4555-8555-555555555504";
const SEAT_5 = "55555555-5555-4555-8555-555555555505"; // Segment 2 (across aisle)

const COMBO_A = "66666666-6666-4666-8666-666666666601";
const COMBO_B = "66666666-6666-4666-8666-666666666602"; // Belongs to CINEMA_B

const CUSTOMER_1 = "77777777-7777-4777-8777-777777777701";
const CUSTOMER_2 = "77777777-7777-4777-8777-777777777702";
const MANAGER_A = "77777777-7777-4777-8777-777777777703";
const MANAGER_B = "77777777-7777-4777-8777-777777777704";
const STAFF_A = "77777777-7777-4777-8777-777777777705";
const ADMIN_1 = "77777777-7777-4777-8777-777777777706";

const GUEST_SESSION_1 = "88888888-8888-4888-8888-888888888801";
const GUEST_SESSION_2 = "88888888-8888-4888-8888-888888888802";

const VALID_CONTACT = {
  name: "Nguyễn Linh",
  email: "linh@example.test",
  phone: "0900000000",
};

/**
 * Transactional in-memory harness simulating PostgreSQL row locking (`FOR UPDATE` mutex per showtime)
 * and atomic transaction rollback so concurrency races, expiry, and webhooks are exercised faithfully.
 */
function createTestHarness({
  initialNow = "2026-12-20T10:00:00.000Z",
  paymentClient = null,
  simulationEnabled = true,
  issueTicketPublicCodeOverride = null,
} = {}) {
  let currentNow = new Date(initialNow);
  const credentials = createCredentialCrypto(ENV);
  const locks = new Map();

  let state = {
    showtimes: new Map([
      [
        SHOWTIME_PAID,
        {
          id: SHOWTIME_PAID,
          movieId: MOVIE_1,
          cinemaId: CINEMA_A,
          auditoriumId: ROOM_A,
          format: "2D",
          startsAt: "2026-12-20T13:00:00.000Z",
          endsAt: "2026-12-20T14:40:00.000Z",
          status: "on_sale",
        },
      ],
      [
        SHOWTIME_FREE,
        {
          id: SHOWTIME_FREE,
          movieId: MOVIE_1,
          cinemaId: CINEMA_A,
          auditoriumId: ROOM_A,
          format: "3D",
          startsAt: "2026-12-20T15:00:00.000Z",
          endsAt: "2026-12-20T16:40:00.000Z",
          status: "on_sale",
        },
      ],
    ]),
    priceRules: [
      { cinemaId: CINEMA_A, format: "2D", seatKind: "standard", amountVnd: 95000, active: true },
      { cinemaId: CINEMA_A, format: "2D", seatKind: "vip", amountVnd: 130000, active: true },
      { cinemaId: CINEMA_A, format: "2D", seatKind: "couple", amountVnd: 170000, active: true },
      { cinemaId: CINEMA_A, format: "3D", seatKind: "standard", amountVnd: 0, active: true },
    ],
    combos: [
      { id: COMBO_A, cinemaId: CINEMA_A, name: "Combo Bắp Nước", priceVnd: 65000, active: true },
      { id: COMBO_B, cinemaId: CINEMA_B, name: "Combo Rạp B", priceVnd: 65000, active: true },
    ],
    showtimeSeats: [
      // Paid showtime: A1..A4 in segment 1, A5 in segment 2
      { showtimeId: SHOWTIME_PAID, seatId: SEAT_1, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 1, segmentNo: 1, seatKind: "standard", x: 1, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      { showtimeId: SHOWTIME_PAID, seatId: SEAT_2, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 2, segmentNo: 1, seatKind: "standard", x: 2, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      { showtimeId: SHOWTIME_PAID, seatId: SEAT_3, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 3, segmentNo: 1, seatKind: "vip", x: 3, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      { showtimeId: SHOWTIME_PAID, seatId: SEAT_4, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 4, segmentNo: 1, seatKind: "vip", x: 4, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      { showtimeId: SHOWTIME_PAID, seatId: SEAT_5, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 5, segmentNo: 2, seatKind: "couple", x: 6, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      // Free showtime (3D = 0 VND)
      { showtimeId: SHOWTIME_FREE, seatId: SEAT_1, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 1, segmentNo: 1, seatKind: "standard", x: 1, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
      { showtimeId: SHOWTIME_FREE, seatId: SEAT_2, auditoriumId: ROOM_A, rowLabel: "A", seatNumber: 2, segmentNo: 1, seatKind: "standard", x: 2, y: 1, status: "available", holdId: null, holdExpiresAt: null, bookingId: null },
    ],
    holds: [],
    bookings: [],
    bookingSeats: [],
    bookingCombos: [],
    paymentAttempts: [],
    processedEvents: [],
    tickets: [],
    outboxEvents: [],
  };

  function cloneState(src) {
    return {
      showtimes: new Map(
        Array.from(src.showtimes.entries()).map(([k, v]) => [k, { ...v }]),
      ),
      priceRules: src.priceRules.map((r) => ({ ...r })),
      combos: src.combos.map((c) => ({ ...c })),
      showtimeSeats: src.showtimeSeats.map((s) => ({ ...s })),
      holds: src.holds.map((h) => ({ ...h })),
      bookings: src.bookings.map((b) => ({ ...b })),
      bookingSeats: src.bookingSeats.map((bs) => ({ ...bs })),
      bookingCombos: src.bookingCombos.map((bc) => ({ ...bc })),
      paymentAttempts: src.paymentAttempts.map((pa) => ({ ...pa })),
      processedEvents: src.processedEvents.map((pe) => ({ ...pe })),
      tickets: src.tickets.map((t) => ({ ...t })),
      outboxEvents: src.outboxEvents.map((oe) => ({
        ...oe,
        payload: structuredClone(oe.payload),
      })),
    };
  }

  async function withShowtimeLock(showtimeId, fn) {
    const prev = locks.get(showtimeId) ?? Promise.resolve();
    let release;
    const next = new Promise((resolve) => {
      release = resolve;
    });
    locks.set(showtimeId, next);
    await prev;

    const snapshot = cloneState(state);
    try {
      // Simulate slight async scheduling yield to expose race conditions if lock were missing
      await Promise.resolve();
      const result = await fn(state);
      return result;
    } catch (error) {
      state = snapshot; // Atomic rollback!
      throw error;
    } finally {
      if (locks.get(showtimeId) === next) locks.delete(showtimeId);
      release();
    }
  }

  const bookingRepo = {
    db: {},
    async findHoldShowtimeId(holdId) {
      return state.holds.find((h) => h.id === holdId)?.showtimeId ?? null;
    },
    async findBookingShowtimeId(bookingId) {
      return state.bookings.find((b) => b.id === bookingId)?.showtimeId ?? null;
    },
    async findBookingByCodeHash(hash) {
      return state.bookings.find((b) => b.bookingCodeHash === hash) ?? null;
    },
    async findBookingById(bookingId) {
      return state.bookings.find((b) => b.id === bookingId) ?? null;
    },
    async getShowtimeById(_trx, showtimeId) {
      return state.showtimes.get(showtimeId) ?? null;
    },
    async withLockedShowtime(showtimeId, operation) {
      return withShowtimeLock(showtimeId, async (txState) => {
        const showtime = txState.showtimes.get(showtimeId) ?? null;
        return operation({ trx: txState, showtime, dbNow: new Date(currentNow) });
      });
    },
    async expireStaleForShowtime(trx, showtimeId, dbNow) {
      const expiredHoldIds = [];
      for (const h of trx.holds) {
        if (
          h.showtimeId === showtimeId &&
          h.status === "active" &&
          new Date(h.expiresAt).getTime() <= dbNow.getTime()
        ) {
          h.status = "expired";
          expiredHoldIds.push(h.id);
        }
      }
      if (expiredHoldIds.length) {
        const set = new Set(expiredHoldIds);
        for (const s of trx.showtimeSeats) {
          if (s.showtimeId === showtimeId && s.status === "held" && set.has(s.holdId)) {
            s.status = "available";
            s.holdId = null;
            s.holdExpiresAt = null;
            s.bookingId = null;
          }
        }
      }

      const expiredBookingIds = [];
      for (const b of trx.bookings) {
        if (
          b.showtimeId === showtimeId &&
          b.status === "pending_payment" &&
          new Date(b.expiresAt).getTime() <= dbNow.getTime()
        ) {
          b.status = "expired";
          expiredBookingIds.push(b.id);
        }
      }
      if (expiredBookingIds.length) {
        const set = new Set(expiredBookingIds);
        for (const s of trx.showtimeSeats) {
          if (s.showtimeId === showtimeId && s.status === "held" && set.has(s.bookingId)) {
            s.status = "available";
            s.holdId = null;
            s.holdExpiresAt = null;
            s.bookingId = null;
          }
        }
      }
    },
    async lockHoldById(trx, holdId) {
      return trx.holds.find((h) => h.id === holdId) ?? null;
    },
    async findHoldByIdempotencyKey(trx, { actorKey, showtimeId, createKey }) {
      return (
        trx.holds.find(
          (h) =>
            h.actorKey === actorKey &&
            h.showtimeId === showtimeId &&
            h.createKey === createKey,
        ) ?? null
      );
    },
    async hasActiveHoldOrPendingBookingForActor(trx, { showtimeId, actorKey, dbNow }) {
      const hasHold = trx.holds.some(
        (h) =>
          h.showtimeId === showtimeId &&
          h.actorKey === actorKey &&
          h.status === "active" &&
          new Date(h.expiresAt).getTime() > dbNow.getTime(),
      );
      if (hasHold) return true;
      return trx.bookings.some((b) => {
        if (
          b.showtimeId !== showtimeId ||
          b.status !== "pending_payment" ||
          new Date(b.expiresAt).getTime() <= dbNow.getTime()
        ) {
          return false;
        }
        const h = trx.holds.find((x) => x.id === b.holdId);
        return h?.actorKey === actorKey;
      });
    },
    async insertHold(trx, hold) {
      const row = {
        ...hold,
        expiresAt: new Date(hold.expiresAt).toISOString(),
      };
      trx.holds.push(row);
      return row;
    },
    async updateHoldStatus(trx, holdId, status) {
      const h = trx.holds.find((x) => x.id === holdId);
      if (h) h.status = status;
    },
    async incrementHoldVersion(trx, holdId, nextVersion) {
      const h = trx.holds.find((x) => x.id === holdId);
      if (h) h.version = nextVersion;
    },
    async lockBookingById(trx, bookingId) {
      return trx.bookings.find((b) => b.id === bookingId) ?? null;
    },
    async lockBookingByHoldId(trx, holdId) {
      return trx.bookings.find((b) => b.holdId === holdId) ?? null;
    },
    async insertBooking(trx, booking) {
      const row = {
        ...booking,
        expiresAt: new Date(booking.expiresAt).toISOString(),
        confirmedAt: booking.confirmedAt ? new Date(booking.confirmedAt).toISOString() : null,
        cancelledAt: booking.cancelledAt ? new Date(booking.cancelledAt).toISOString() : null,
        createdAt: new Date(booking.createdAt).toISOString(),
        failureReason: booking.failureReason ?? null,
        cancellationRequestedAt: null,
        cancellationReason: null,
        cancelledByUserId: null,
      };
      trx.bookings.push(row);
      return row;
    },
    async updateBooking(trx, bookingId, patch) {
      const b = trx.bookings.find((x) => x.id === bookingId);
      if (!b) return null;
      if (patch.status !== undefined) b.status = patch.status;
      if (patch.confirmed_at !== undefined) {
        b.confirmedAt = patch.confirmed_at ? new Date(patch.confirmed_at).toISOString() : null;
      }
      if (patch.cancelled_at !== undefined) {
        b.cancelledAt = patch.cancelled_at ? new Date(patch.cancelled_at).toISOString() : null;
      }
      if (patch.failure_reason !== undefined) b.failureReason = patch.failure_reason;
      if (patch.cancellation_requested_at !== undefined) {
        b.cancellationRequestedAt = new Date(patch.cancellation_requested_at).toISOString();
      }
      if (patch.cancellation_reason !== undefined) b.cancellationReason = patch.cancellation_reason;
      if (patch.cancelled_by_user_id !== undefined) b.cancelledByUserId = patch.cancelled_by_user_id;
      return b;
    },
    async insertBookingSeats(trx, bookingId, showtimeId, seats) {
      for (const s of seats) {
        trx.bookingSeats.push({ bookingId, showtimeId, ...s });
      }
    },
    async findBookingSeats(trxOrDb, bookingId) {
      const src = trxOrDb?.bookingSeats ? trxOrDb : state;
      return src.bookingSeats
        .filter((bs) => bs.bookingId === bookingId)
        .map(({ seatId, seatLabel, seatKind, priceVnd }) => ({
          seatId,
          seatLabel,
          seatKind,
          priceVnd,
        }));
    },
    async insertBookingCombos(trx, bookingId, combos) {
      for (const c of combos) {
        trx.bookingCombos.push({ bookingId, ...c });
      }
    },
    async findBookingCombos(trxOrDb, bookingId) {
      const src = trxOrDb?.bookingCombos ? trxOrDb : state;
      return src.bookingCombos
        .filter((bc) => bc.bookingId === bookingId)
        .map(({ comboId, name, unitPriceVnd, quantity }) => ({
          comboId,
          name,
          unitPriceVnd,
          quantity,
        }));
    },
    async lockPaymentAttemptByBookingId(trx, bookingId) {
      return trx.paymentAttempts.find((pa) => pa.bookingId === bookingId) ?? null;
    },
    async lockPaymentAttemptById(trx, attemptId) {
      return trx.paymentAttempts.find((pa) => pa.id === attemptId) ?? null;
    },
    async insertPaymentAttempt(trx, attempt) {
      const row = { ...attempt, createdAt: new Date(attempt.createdAt).toISOString() };
      trx.paymentAttempts.push(row);
      return row;
    },
    async updatePaymentAttempt(trx, attemptId, patch) {
      const pa = trx.paymentAttempts.find((x) => x.id === attemptId);
      if (!pa) return null;
      if (patch.external_payment_id !== undefined) pa.externalPaymentId = patch.external_payment_id;
      if (patch.status !== undefined) pa.status = patch.status;
      if (patch.confirmed_for_booking !== undefined) pa.confirmedForBooking = patch.confirmed_for_booking;
      return pa;
    },
    async findProcessedPaymentEvent(trx, eventId) {
      return trx.processedEvents.find((pe) => pe.event_id === eventId) ?? null;
    },
    async findProcessedEventByAttemptAndKind(trx, paymentAttemptId, kind) {
      return (
        trx.processedEvents.find(
          (pe) => pe.payment_attempt_id === paymentAttemptId && pe.kind === kind,
        ) ?? null
      );
    },
    async findDuplicatePaymentEventHash(trx, paymentAttemptId, eventId) {
      for (const pe of trx.processedEvents) {
        if (pe.payment_attempt_id !== paymentAttemptId) continue;
        const hashes = pe.payload?._duplicateEventHashes;
        if (hashes && Object.prototype.hasOwnProperty.call(hashes, eventId)) {
          return hashes[eventId];
        }
      }
      return null;
    },
    async recordDuplicatePaymentEventHash(
      trx,
      { paymentAttemptId, kind, eventId, payloadHash },
    ) {
      const target = trx.processedEvents.find(
        (pe) => pe.payment_attempt_id === paymentAttemptId && pe.kind === kind,
      );
      if (target) {
        target.payload = {
          ...(target.payload ?? {}),
          _duplicateEventHashes: {
            ...(target.payload?._duplicateEventHashes ?? {}),
            [eventId]: payloadHash,
          },
        };
      }
    },
    async insertProcessedPaymentEvent(trx, rec) {
      trx.processedEvents.push({
        event_id: rec.eventId,
        payment_attempt_id: rec.paymentAttemptId,
        kind: rec.kind,
        payload: rec.payload,
        payload_hash: rec.payloadHash,
        payment_id: rec.paymentId,
        refund_id: rec.refundId ?? null,
        refund_ref: rec.refundRef ?? null,
        reason: rec.reason ?? null,
        amount_vnd: rec.amountVnd,
        currency: rec.currency ?? "VND",
      });
    },
    async lockShowtimeSeats(trx, showtimeId) {
      return trx.showtimeSeats
        .filter((s) => s.showtimeId === showtimeId)
        .sort((a, b) => a.seatId.localeCompare(b.seatId));
    },
    async updateSeatsToHeld(trx, { showtimeId, seatIds, holdId, holdExpiresAt, bookingId }) {
      const set = new Set(seatIds);
      for (const s of trx.showtimeSeats) {
        if (s.showtimeId === showtimeId && set.has(s.seatId)) {
          s.status = "held";
          s.holdId = holdId;
          s.holdExpiresAt = new Date(holdExpiresAt).toISOString();
          s.bookingId = bookingId ?? null;
        }
      }
    },
    async releaseSeatsForHold(trx, { showtimeId, holdId, seatIds = null }) {
      const set = seatIds ? new Set(seatIds) : null;
      for (const s of trx.showtimeSeats) {
        if (
          s.showtimeId === showtimeId &&
          s.holdId === holdId &&
          s.status === "held" &&
          (!set || set.has(s.seatId))
        ) {
          s.status = "available";
          s.holdId = null;
          s.holdExpiresAt = null;
          s.bookingId = null;
        }
      }
    },
    async releaseSeatsForBooking(trx, { showtimeId, bookingId, fromStatus }) {
      for (const s of trx.showtimeSeats) {
        if (
          s.showtimeId === showtimeId &&
          s.bookingId === bookingId &&
          s.status === fromStatus
        ) {
          s.status = "available";
          s.holdId = null;
          s.holdExpiresAt = null;
          s.bookingId = null;
        }
      }
    },
    async markBookingSeatsSold(trx, { showtimeId, bookingId, seatIds }) {
      const set = new Set(seatIds);
      for (const s of trx.showtimeSeats) {
        if (s.showtimeId === showtimeId && set.has(s.seatId)) {
          s.status = "sold";
          s.holdId = null;
          s.holdExpiresAt = null;
          s.bookingId = bookingId;
        }
      }
    },
    async getActivePriceRulesMap(trx, cinemaId, format) {
      return new Map(
        trx.priceRules
          .filter((r) => r.cinemaId === cinemaId && r.format === format && r.active)
          .map((r) => [r.seatKind, r.amountVnd]),
      );
    },
    async getCombosMap(trx, cinemaId, comboIds) {
      const set = new Set(comboIds);
      return new Map(
        trx.combos
          .filter((c) => c.cinemaId === cinemaId && set.has(c.id))
          .map((c) => [c.id, c]),
      );
    },
    async listCustomerBookings(userId, { page, pageSize, status }) {
      const all = state.bookings
        .filter((b) => b.userId === userId && (!status || b.status === status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
      const items = all.slice((page - 1) * pageSize, page * pageSize).map((b) => ({
        id: b.id,
        showtimeId: b.showtimeId,
        status: b.status,
        totalVnd: b.totalVnd,
        createdAt: b.createdAt,
        expiresAt: b.expiresAt,
      }));
      return { items, pagination: { page, pageSize, total: all.length } };
    },
    async listOperationsBookings({ page, pageSize, cinemaId, showtimeId, status }) {
      const all = state.bookings.filter((b) => {
        const st = state.showtimes.get(b.showtimeId);
        if (cinemaId && st?.cinemaId !== cinemaId) return false;
        if (showtimeId && b.showtimeId !== showtimeId) return false;
        if (status && b.status !== status) return false;
        return true;
      });
      const items = all.slice((page - 1) * pageSize, page * pageSize).map((b) => ({
        id: b.id,
        showtimeId: b.showtimeId,
        status: b.status,
        totalVnd: b.totalVnd,
        createdAt: b.createdAt,
        expiresAt: b.expiresAt,
      }));
      return { items, pagination: { page, pageSize, total: all.length } };
    },
    async insertOutboxEvent(trx, { id = randomUUID(), kind, dedupKey, payload, now, claimUntil = null }) {
      const dup = trx.outboxEvents.find(
        (e) => e.kind === kind && e.dedupKey === dedupKey,
      );
      if (dup) return null;
      const ev = {
        id, kind, dedupKey, payload, status: claimUntil ? "processing" : "pending",
        attempts: 0, createdAt: now, nextAttemptAt: now, manualRetries: 0, claimUntil,
      };
      trx.outboxEvents.push(ev);
      return ev;
    },
    async findRefundOutboxById(trx, refundRef) {
      return (
        trx.outboxEvents.find(
          (e) => e.id === refundRef && e.kind === "payment.refund",
        ) ?? null
      );
    },
    async findPaymentCreateOutboxByBookingId(trx, bookingId) {
      return (
        trx.outboxEvents.find(
          (e) => e.kind === "payment.create" && e.dedupKey === `payment_create:${bookingId}`,
        ) ?? null
      );
    },
    async claimFailedPaymentCreateOutbox(trx, outboxId, code, now) {
      const ev = trx.outboxEvents.find(
        e => e.id === outboxId && e.status === "failed" && e.lastErrorCode === code,
      );
      if (!ev || ev.manualRetries >= 3 || new Date(ev.nextAttemptAt) > now) return null;
      ev.status = "processing";
      ev.claimUntil = new Date(now.getTime() + 45_000);
      ev.nextAttemptAt = new Date(now.getTime() + 30_000);
      ev.manualRetries += 1;
      return { claimUntil: ev.claimUntil, manualRetries: ev.manualRetries };
    },
    async finishPaymentCreate(trx, id, claimUntil, { status, code, nextAttemptAt }) {
      const ev = trx.outboxEvents.find(e => e.id === id && e.status === "processing");
      if (!ev || +new Date(ev.claimUntil) !== +new Date(claimUntil)) return false;
      ev.status = status;
      ev.lastErrorCode = code;
      ev.claimUntil = null;
      if (nextAttemptAt) ev.nextAttemptAt = nextAttemptAt;
      return true;
    },
    async markOutboxFailed(outboxId, lastErrorCode) {
      const ev = state.outboxEvents.find((e) => e.id === outboxId);
      if (ev) {
        ev.status = "failed";
        ev.lastErrorCode = lastErrorCode ?? "DELIVERY_FAILED";
      }
    },
    async markOutboxSent(outboxId) {
      const ev = state.outboxEvents.find((e) => e.id === outboxId);
      if (ev) ev.status = "sent";
    },
  };

  const ticketsRepo = {
    db: {},
    async issueTicketsForBooking(trx, { bookingId, seats, issuePublicCode }) {
      const genCode = issueTicketPublicCodeOverride ?? issuePublicCode;
      const issued = [];
      for (const seat of seats) {
        let code = null;
        for (let attempt = 0; attempt < 10; attempt++) {
          const candidate = genCode();
          if (!trx.tickets.some((t) => t.ticketPublicCode === candidate)) {
            code = candidate;
            break;
          }
        }
        if (!code) {
          throw new AppError(
            500,
            "INTERNAL_ERROR",
            "Không thể cấp mã vé duy nhất sau 10 lần thử",
          );
        }
        const row = {
          id: randomUUID(),
          bookingId,
          seatId: seat.seatId,
          seatLabel: seat.seatLabel,
          ticketPublicCode: code,
          status: "valid",
        };
        trx.tickets.push(row);
        issued.push(row);
      }
      return issued;
    },
    async insertTicketIssuedOutbox(trx, { bookingId, recipient, isGuest, tickets, now }) {
      return bookingRepo.insertOutboxEvent(trx, {
        kind: "notification.send",
        dedupKey: `ticket_issued:${bookingId}`,
        payload: {
          template: "ticket_issued",
          recipient,
          bookingId,
          isGuest,
          tickets: tickets.map((t) => ({ ticketId: t.id, seatLabel: t.seatLabel })),
        },
        now,
      });
    },
    async findTicketsByBookingId(trxOrDb, bookingId) {
      const src = trxOrDb?.tickets ? trxOrDb : state;
      return src.tickets.filter((t) => t.bookingId === bookingId);
    },
    async lockAndVoidTicketsForBooking(trx, bookingId) {
      const rows = trx.tickets.filter((t) => t.bookingId === bookingId);
      if (rows.some((t) => t.status === "checked_in")) {
        throw new AppError(409, "TICKET_ALREADY_USED", "Vé đã soát");
      }
      for (const t of rows) {
        if (t.status === "valid") t.status = "void";
      }
      return rows;
    },
  };

  const ticketsService = createTicketsService({
    repository: ticketsRepo,
    credentials,
  });

  const bookingService = createBookingService({
    repository: bookingRepo,
    ticketsService,
    credentials,
    paymentClient,
    simulationEnabled,
  });

  // Mock JWT auth middleware decoding `Authorization: Bearer <role>:<id>:<cinemaId>`
  const auth = {
    optionalAuthenticate(req, _res, next) {
      const header = req.get("Authorization");
      if (!header) return next();
      const match = /^Bearer ([^:]+):([^:]+)(?::([^:]+))?$/.exec(header);
      if (!match) {
        throw new AppError(401, "UNAUTHENTICATED", "Invalid token");
      }
      req.user = {
        id: match[2],
        sub: match[2],
        role: match[1],
        cinemaId: match[3] || null,
      };
      return next();
    },
    authenticate(req, res, next) {
      auth.optionalAuthenticate(req, res, () => {
        if (!req.user) {
          throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
        }
        return next();
      });
    },
  };

  const router = createBookingRouter({ bookingService, auth });
  const app = createApp({
    serviceName: "booking-test",
    probe: async () => {},
    logLevel: "silent",
    apiRouter: router,
  });

  return {
    app,
    bookingService,
    createFreshBookingService: () =>
      createBookingService({
        repository: bookingRepo,
        ticketsService,
        credentials,
        paymentClient,
        simulationEnabled,
      }),
    credentials,
    getState: () => state,
    setNow: (iso) => {
      currentNow = new Date(iso);
    },
  };
}

const bearer = (role, id, cinemaId = "") =>
  `Bearer ${role}:${id}${cinemaId ? `:${cinemaId}` : ""}`;

describe("W2-N3 Integration: Hold, Idempotency, Concurrency, PATCH & Expiry (AC05..AC20)", () => {
  it("enforces X-Guest-Session, checkout role ban, max 8 seats, and orphan seat rule", async () => {
    const { app } = createTestHarness();

    // Guest missing X-Guest-Session -> 422
    const noSession = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "hold-1")
      .send({ seatIds: [SEAT_1] });
    expect(noSession.status).toBe(422);

    // Operational roles cannot hold seats -> 403
    for (const token of [
      bearer("staff", STAFF_A, CINEMA_A),
      bearer("manager", MANAGER_A, CINEMA_A),
      bearer("admin", ADMIN_1),
    ]) {
      const forbidden = await request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Authorization", token)
        .set("Idempotency-Key", "hold-op")
        .send({ seatIds: [SEAT_1] });
      expect(forbidden.status).toBe(403);
    }

    // 9 seats -> 422
    const nineSeats = Array.from({ length: 9 }, () => randomUUID());
    const tooMany = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "hold-9")
      .set("X-Guest-Session", GUEST_SESSION_1)
      .send({ seatIds: nineSeats });
    expect(tooMany.status).toBe(422);

    // Selecting SEAT_1 + SEAT_3 orphans SEAT_2 -> 409 ORPHAN_SEAT
    const orphan = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "hold-orphan")
      .set("X-Guest-Session", GUEST_SESSION_1)
      .send({ seatIds: [SEAT_1, SEAT_3] });
    expect(orphan.status).toBe(409);
    expect(orphan.body.error.code).toBe("ORPHAN_SEAT");
  });

  it("handles concurrent seat contention (1 wins, 1 gets 409) and multi-seat atomic rollback", async () => {
    const { app, getState } = createTestHarness();

    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Idempotency-Key", "race-1")
        .set("X-Guest-Session", GUEST_SESSION_1)
        .send({ seatIds: [SEAT_1] }),
      request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Idempotency-Key", "race-2")
        .set("X-Guest-Session", GUEST_SESSION_2)
        .send({ seatIds: [SEAT_1] }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    const loser = r1.status === 409 ? r1 : r2;
    expect(loser.body.error.code).toBe("SEAT_UNAVAILABLE");

    // Multi-seat hold where SEAT_1 is held and SEAT_2 is available -> rolls back completely, SEAT_2 remains available
    const atomicFail = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "atomic-fail")
      .send({ seatIds: [SEAT_1, SEAT_2] });
    expect(atomicFail.status).toBe(409);
    const seat2 = getState().showtimeSeats.find(
      (s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_2,
    );
    expect(seat2.status).toBe("available");
  });

  it("enforces DB-02 hold idempotency (concurrent replay + mismatch) and PATCH atomic swap / rollback / TTL", async () => {
    const { app, getState, setNow } = createTestHarness();

    // Concurrent identical idempotency key -> same hold & same holdToken
    const [h1, h2] = await Promise.all([
      request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Idempotency-Key", "idem-hold-1")
        .set("X-Guest-Session", GUEST_SESSION_1)
        .send({ seatIds: [SEAT_1] }),
      request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Idempotency-Key", "idem-hold-1")
        .set("X-Guest-Session", GUEST_SESSION_1)
        .send({ seatIds: [SEAT_1] }),
    ]);

    expect(h1.status).toBe(201);
    expect(h2.status).toBe(201);
    expect(h1.body.data.id).toBe(h2.body.data.id);
    expect(h1.body.data.holdToken).toBe(h2.body.data.holdToken);
    expect(getState().holds).toHaveLength(1);

    // Same Idempotency-Key with different seatIds -> 409 IDEMPOTENCY_MISMATCH
    const mismatch = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "idem-hold-1")
      .set("X-Guest-Session", GUEST_SESSION_1)
      .send({ seatIds: [SEAT_2] });
    expect(mismatch.status).toBe(409);
    expect(mismatch.body.error.code).toBe("IDEMPOTENCY_MISMATCH");

    const { id: holdId, holdToken, expiresAt } = h1.body.data;

    // Wrong owner token on PATCH -> 404 NOT_FOUND
    const wrongOwner = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", "X".repeat(43))
      .send({ seatIds: [SEAT_2], expectedVersion: 1 });
    expect(wrongOwner.status).toBe(404);

    // PATCH no-op (same seats) -> 200, version stays 1, expiresAt unchanged
    setNow("2026-12-20T10:02:00.000Z");
    const noop = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [SEAT_1], expectedVersion: 1 });
    expect(noop.status).toBe(200);
    expect(noop.body.data.version).toBe(1);
    expect(noop.body.data.expiresAt).toBe(expiresAt);

    // PATCH creating orphan seat (SEAT_1 + SEAT_3) -> 409 ORPHAN_SEAT & rolls back keeping SEAT_1
    const orphanPatch = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [SEAT_1, SEAT_3], expectedVersion: 1 });
    expect(orphanPatch.status).toBe(409);
    expect(orphanPatch.body.error.code).toBe("ORPHAN_SEAT");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("held");

    // Valid PATCH SEAT_1 -> SEAT_2: version 1 -> 2, expiresAt unchanged!
    const swapped = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [SEAT_2], expectedVersion: 1 });
    expect(swapped.status).toBe(200);
    expect(swapped.body.data.version).toBe(2);
    expect(swapped.body.data.seatIds).toEqual([SEAT_2]);
    expect(swapped.body.data.expiresAt).toBe(expiresAt);

    // Stale expectedVersion = 1 -> 409 HOLD_VERSION_CONFLICT
    const stale = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [SEAT_5], expectedVersion: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("HOLD_VERSION_CONFLICT");

    // Advance past 5m TTL (10:05:00) -> old hold cannot PATCH (409 HOLD_EXPIRED), SEAT_2 released for new hold!
    setNow("2026-12-20T10:05:00.000Z");
    const expiredPatch = await request(app)
      .patch(`/api/v1/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [SEAT_5], expectedVersion: 2 });
    expect(expiredPatch.status).toBe(409);
    expect(expiredPatch.body.error.code).toBe("HOLD_EXPIRED");

    const newCustomerHold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "after-expiry-1")
      .send({ seatIds: [SEAT_2] });
    expect(newCustomerHold.status).toBe(201);
    expect(newCustomerHold.body.data.holdToken).toBeNull();
  });

  it("serializes concurrent PATCH and POST /bookings race cleanly", async () => {
    const { app } = createTestHarness();
    const holdRes = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "race-patch-book")
      .send({ seatIds: [SEAT_1] });
    const holdId = holdRes.body.data.id;

    const [patchRes, bookRes] = await Promise.all([
      request(app)
        .patch(`/api/v1/holds/${holdId}`)
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send({ seatIds: [SEAT_2], expectedVersion: 1 }),
      request(app)
        .post("/api/v1/bookings")
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send({ holdId, holdVersion: 1, combos: [], contact: VALID_CONTACT }),
    ]);

    // Either PATCH wins (200) and booking sees HOLD_VERSION_CONFLICT (409),
    // OR booking wins (201) and PATCH sees HOLD_NOT_ACTIVE (409).
    expect([patchRes.status, bookRes.status].sort()).toEqual(
      patchRes.status === 200 ? [200, 409] : [201, 409],
    );
  });
});

describe("W2-N3 Integration: Checkout, Free Booking, Payment Webhooks, Lookup & Cancellation (AC12..AC27)", () => {
  it("completes free 0 VND booking atomically without Payment and issues valid QR ticket + immutable outbox", async () => {
    const { app, getState, credentials } = createTestHarness();

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_FREE}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "free-hold-1")
      .send({ seatIds: [SEAT_1] });
    expect(hold.status).toBe(201);

    const book = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({
        holdId: hold.body.data.id,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
      });

    expect(book.status).toBe(201);
    expect(book.body.data.status).toBe("confirmed");
    expect(book.body.data.paymentRequired).toBe(false);
    expect(book.body.data.totalVnd).toBe(0);
    expect(book.body.data.bookingCode).toBeNull();
    expect(book.body.data.tickets).toHaveLength(1);

    const qr = book.body.data.tickets[0].qrToken;
    expect(credentials.verifyTicketSignature(qr.slice(0, 5), qr.slice(5))).toBe(true);
    expect(getState().paymentAttempts).toHaveLength(0);

    // Outbox payload must NOT contain raw qrToken
    expect(getState().outboxEvents).toHaveLength(1);
    expect(JSON.stringify(getState().outboxEvents[0].payload)).not.toContain(qr);

    // Cancel free confirmed booking >= 120m before startsAt -> 200 cancelled & releases sold seat immediately
    const cancel = await request(app)
      .post(`/api/v1/bookings/${book.body.data.id}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe("cancelled");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_FREE && s.seatId === SEAT_1).status,
    ).toBe("available");
    expect(getState().tickets[0].status).toBe("void");

    // Customer detail after cancel returns qrToken: null for void ticket
    const detail = await request(app)
      .get(`/api/v1/bookings/${book.body.data.id}`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(detail.status).toBe(200);
    expect(detail.body.data.tickets[0].qrToken).toBeNull();
  });

  it("handles Guest checkout, wrong-cinema combo 409, early webhook bind, replay, mismatch, lookup & Operations scope", async () => {
    const { app, bookingService, getState } = createTestHarness({
      // Simulate slow/missing response so external_payment_id stays NULL before webhook arrives!
      paymentClient: null,
    });

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "guest-hold-1")
      .set("X-Guest-Session", GUEST_SESSION_1)
      .send({ seatIds: [SEAT_1] });
    const { id: holdId, holdToken } = hold.body.data;

    // Combo from another cinema -> 409 COMBO_UNAVAILABLE
    const badCombo = await request(app)
      .post("/api/v1/bookings")
      .set("X-Hold-Token", holdToken)
      .send({
        holdId,
        holdVersion: 1,
        combos: [{ comboId: COMBO_B, quantity: 1 }],
        contact: VALID_CONTACT,
      });
    expect(badCombo.status).toBe(409);
    expect(badCombo.body.error.code).toBe("COMBO_UNAVAILABLE");

    // Valid Guest booking with combo from Cinema A (95000 + 65000 = 160000)
    const book = await request(app)
      .post("/api/v1/bookings")
      .set("X-Hold-Token", holdToken)
      .send({
        holdId,
        holdVersion: 1,
        combos: [{ comboId: COMBO_A, quantity: 1 }],
        contact: VALID_CONTACT,
      });
    expect(book.status).toBe(201);
    expect(book.body.data.totalVnd).toBe(160000);
    expect(book.body.data.paymentRequired).toBe(true);
    const { id: bookingId, bookingCode } = book.body.data;

    // Booking idempotency replay (same snapshot -> 201 same code; different payload -> 409)
    const replayBook = await request(app)
      .post("/api/v1/bookings")
      .set("X-Hold-Token", holdToken)
      .send({
        holdId,
        holdVersion: 1,
        combos: [{ comboId: COMBO_A, quantity: 1 }],
        contact: VALID_CONTACT,
      });
    expect(replayBook.status).toBe(201);
    expect(replayBook.body.data.id).toBe(bookingId);
    expect(replayBook.body.data.bookingCode).toBe(bookingCode);

    const mismatchBook = await request(app)
      .post("/api/v1/bookings")
      .set("X-Hold-Token", holdToken)
      .send({
        holdId,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
      });
    expect(mismatchBook.status).toBe(409);
    expect(mismatchBook.body.error.code).toBe("IDEMPOTENCY_MISMATCH");

    // Initiate payment -> 202 processing (external_payment_id IS NULL)
    const payInit = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("X-Booking-Code", bookingCode);
    expect(payInit.status).toBe(202);
    const attemptRef = payInit.body.data.paymentId;
    expect(getState().paymentAttempts[0].externalPaymentId).toBeNull();

    const extPayId = randomUUID();
    const eventId = randomUUID();

    // W2-N3-AC22: Mismatched amountVnd -> 409 IDENTITY_MISMATCH, does NOT bind ID or mutate DB
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef,
        paymentId: extPayId,
        bookingRef: bookingId,
        amountVnd: 999999,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    expect(getState().paymentAttempts[0].externalPaymentId).toBeNull();
    expect(getState().processedEvents).toHaveLength(0);

    // W2-N3-AC22: Early valid webhook binds external_payment_id and confirms booking!
    const earlySuccessEvent = {
      eventId,
      type: "payment.succeeded",
      attemptRef,
      paymentId: extPayId,
      bookingRef: bookingId,
      amountVnd: 160000,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:00.000Z",
    };
    const confirmed = await bookingService.handlePaymentEvent(earlySuccessEvent);
    expect(confirmed.outcome).toBe("confirmed");
    expect(getState().paymentAttempts[0].externalPaymentId).toBe(extPayId);
    expect(getState().tickets).toHaveLength(1);

    // Replay same eventId + same payload -> 200 duplicate no-op (still 1 ticket!)
    const dup = await bookingService.handlePaymentEvent(earlySuccessEvent);
    expect(dup).toEqual({ status: 200, duplicate: true });
    expect(getState().tickets).toHaveLength(1);

    // Replay same eventId + different payload -> 409 IDEMPOTENCY_MISMATCH
    await expect(
      bookingService.handlePaymentEvent({
        ...earlySuccessEvent,
        occurredAt: "2026-12-20T10:02:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    // Guest lookup returns masked contact & valid canonical qrToken; wrong code -> 404
    const lookupOk = await request(app)
      .post("/api/v1/bookings/lookup")
      .send({ bookingCode });
    expect(lookupOk.status).toBe(200);
    expect(lookupOk.body.data.contact.name).toBe("Nguyễn L***");
    expect(lookupOk.body.data.tickets[0].qrToken).toMatch(/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/);

    const lookupBad = await request(app)
      .post("/api/v1/bookings/lookup")
      .send({ bookingCode: "Z".repeat(43) });
    expect(lookupBad.status).toBe(404);

    // Operations detail: Manager A sees masked contact WITHOUT qrToken; Manager B gets 404; Staff gets 403
    const opsA = await request(app)
      .get(`/api/v1/operations/bookings/${bookingId}`)
      .set("Authorization", bearer("manager", MANAGER_A, CINEMA_A));
    expect(opsA.status).toBe(200);
    expect(opsA.body.data.tickets[0]).not.toHaveProperty("qrToken");

    const opsB = await request(app)
      .get(`/api/v1/operations/bookings/${bookingId}`)
      .set("Authorization", bearer("manager", MANAGER_B, CINEMA_B));
    expect(opsB.status).toBe(404);

    const opsListOtherCinema = await request(app)
      .get("/api/v1/operations/bookings")
      .query({ cinemaId: CINEMA_B })
      .set("Authorization", bearer("manager", MANAGER_A, CINEMA_A));
    expect(opsListOtherCinema.status).toBe(403);
  });

  it("handles payment.failed terminal, late payment refund, cancellation_pending, refund.failed terminal, and refund.succeeded", async () => {
    const extPayId1 = randomUUID();
    const extPayId2 = randomUUID();
    let payCalls = 0;
    const { app, bookingService, getState, setNow } = createTestHarness({
      paymentClient: {
        async createPayment() {
          payCalls += 1;
          return {
            status: 201,
            data: { paymentId: payCalls === 1 ? extPayId1 : extPayId2 },
          };
        },
      },
    });

    // --- Flow A: payment.failed releases seats immediately & blocks retry on same booking ---
    const hFail = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "fail-hold")
      .send({ seatIds: [SEAT_1] });
    const bFail = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hFail.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const pFail = await request(app)
      .post(`/api/v1/bookings/${bFail.body.data.id}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(pFail.status).toBe(201);

    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.failed",
      attemptRef: pFail.body.data.paymentId,
      paymentId: extPayId1,
      bookingRef: bFail.body.data.id,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:00.000Z",
    });

    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("available");
    expect(getState().tickets).toHaveLength(0);

    // Retry payment on failed booking -> 409 BOOKING_NOT_PAYABLE
    const retryPayFail = await request(app)
      .post(`/api/v1/bookings/${bFail.body.data.id}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(retryPayFail.status).toBe(409);

    // --- Flow B: Confirmed paid booking -> cancel -> refund.failed (terminal) vs refund.succeeded ---
    const hPaid = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_2))
      .set("Idempotency-Key", "paid-cancel-hold")
      .send({ seatIds: [SEAT_1] });
    const bPaid = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_2))
      .send({
        holdId: hPaid.body.data.id,
        holdVersion: 1,
        combos: [{ comboId: COMBO_A, quantity: 1 }],
        contact: VALID_CONTACT,
      });
    const pPaid = await request(app)
      .post(`/api/v1/bookings/${bPaid.body.data.id}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_2));

    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: pPaid.body.data.paymentId,
      paymentId: extPayId2,
      bookingRef: bPaid.body.data.id,
      amountVnd: 160000,
      currency: "VND",
      occurredAt: "2026-12-20T10:02:00.000Z",
    });

    // Too close to startsAt (11:30 for 13:00 showtime = 90m < 120m) -> 409 for BOTH Customer and Admin!
    setNow("2026-12-20T11:30:00.000Z");
    const lateCancelCustomer = await request(app)
      .post(`/api/v1/bookings/${bPaid.body.data.id}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_2));
    expect(lateCancelCustomer.status).toBe(409);
    expect(lateCancelCustomer.body.error.code).toBe("CANCELLATION_NOT_ALLOWED");

    const lateCancelAdmin = await request(app)
      .post(`/api/v1/operations/bookings/${bPaid.body.data.id}/cancellations`)
      .set("Authorization", bearer("admin", ADMIN_1))
      .send({ reason: "Khách yêu cầu hủy muộn" });
    expect(lateCancelAdmin.status).toBe(409);
    expect(lateCancelAdmin.body.error.code).toBe("CANCELLATION_NOT_ALLOWED");

    // Manager calling Admin cancel -> 403
    const managerCancel = await request(app)
      .post(`/api/v1/operations/bookings/${bPaid.body.data.id}/cancellations`)
      .set("Authorization", bearer("manager", MANAGER_A, CINEMA_A))
      .send({ reason: "Manager thử hủy" });
    expect(managerCancel.status).toBe(403);

    // Back within 120m cutoff (10:30 for 13:00 showtime = 150m >= 120m): Admin cancels -> 202 cancellation_pending
    setNow("2026-12-20T10:30:00.000Z");
    const adminCancel = await request(app)
      .post(`/api/v1/operations/bookings/${bPaid.body.data.id}/cancellations`)
      .set("Authorization", bearer("admin", ADMIN_1))
      .send({ reason: "Khách yêu cầu hỗ trợ hủy" });
    expect(adminCancel.status).toBe(202);
    expect(adminCancel.body.data.status).toBe("cancellation_pending");
    expect(getState().tickets[0].status).toBe("void");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("sold");

    const refundOutbox = getState().outboxEvents.find(
      (e) => e.kind === "payment.refund" && e.payload.bookingId === bPaid.body.data.id,
    );
    expect(refundOutbox.payload.amountVnd).toBe(160000); // 100% including combo!

    // refund.failed is terminal: keeps cancellation_pending, keeps seats sold, cancelledAt stays null
    const refundId = randomUUID();
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "refund.failed",
      attemptRef: pPaid.body.data.paymentId,
      paymentId: extPayId2,
      bookingRef: bPaid.body.data.id,
      refundId,
      refundRef: refundOutbox.id,
      reason: "booking_cancellation",
      amountVnd: 160000,
      currency: "VND",
      occurredAt: "2026-12-20T10:31:00.000Z",
    });
    const bookingAfterFail = getState().bookings.find((b) => b.id === bPaid.body.data.id);
    expect(bookingAfterFail.status).toBe("cancellation_pending");
    expect(bookingAfterFail.cancelledAt).toBeNull();
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("sold");

    // refund.succeeded (booking_cancellation) -> transitions to cancelled & releases sold seat!
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: pPaid.body.data.paymentId,
      paymentId: extPayId2,
      bookingRef: bPaid.body.data.id,
      refundId: randomUUID(),
      refundRef: refundOutbox.id,
      reason: "booking_cancellation",
      amountVnd: 160000,
      currency: "VND",
      occurredAt: "2026-12-20T10:32:00.000Z",
    });
    const bookingAfterRefund = getState().bookings.find((b) => b.id === bPaid.body.data.id);
    expect(bookingAfterRefund.status).toBe("cancelled");
    expect(bookingAfterRefund.cancelledAt).not.toBeNull();
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("available");
  });

  it("handles late payment.succeeded after expiry by queueing late_payment refund without touching another customer's seat", async () => {
    const extPayLate = randomUUID();
    const { app, bookingService, getState, setNow } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPayLate } };
        },
      },
    });

    // Customer 1 creates hold & pending booking, initiates payment
    const h1 = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "late-hold-1")
      .send({ seatIds: [SEAT_1] });
    const b1 = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: h1.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const p1 = await request(app)
      .post(`/api/v1/bookings/${b1.body.data.id}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));

    // Advance past 5m expiry -> Customer 2 acquires SEAT_1!
    setNow("2026-12-20T10:06:00.000Z");
    const h2 = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_2))
      .set("Idempotency-Key", "customer-2-hold")
      .send({ seatIds: [SEAT_1] });
    expect(h2.status).toBe(201);

    // Late payment.succeeded arrives for Customer 1
    const lateRes = await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: p1.body.data.paymentId,
      paymentId: extPayLate,
      bookingRef: b1.body.data.id,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:06:05.000Z",
    });

    expect(lateRes.outcome).toBe("late_payment_refund_queued");
    expect(getState().tickets).toHaveLength(0);
    // Customer 2 still owns SEAT_1!
    const seat1 = getState().showtimeSeats.find(
      (s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1,
    );
    expect(seat1.status).toBe("held");
    expect(seat1.holdId).toBe(h2.body.data.id);

    const lateRefundOutbox = getState().outboxEvents.find(
      (e) => e.kind === "payment.refund" && e.payload.reason === "late_payment",
    );
    expect(lateRefundOutbox).toBeDefined();

    // When late_payment refund.succeeded arrives, Customer 2's seat is STILL untouched!
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: p1.body.data.paymentId,
      paymentId: extPayLate,
      bookingRef: b1.body.data.id,
      refundId: randomUUID(),
      refundRef: lateRefundOutbox.id,
      reason: "late_payment",
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:07:00.000Z",
    });
    expect(seat1.status).toBe("held");
    expect(seat1.holdId).toBe(h2.body.data.id);
  });

  it("covers DELETE hold states, pending_payment cancel, checked_in cancel 409, payment simulation 202, and /me/bookings isolation", async () => {
    const extPaySim = randomUUID();
    let simCalledWith = null;
    const { app, getState } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPaySim } };
        },
        async simulatePayment(payload) {
          simCalledWith = payload;
          return { status: 202 };
        },
      },
      simulationEnabled: true,
    });

    // 1. DELETE active hold -> 200 released, repeat -> 200 released
    const hDel = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Idempotency-Key", "del-hold-1")
      .set("X-Guest-Session", GUEST_SESSION_1)
      .send({ seatIds: [SEAT_1] });
    const del1 = await request(app)
      .delete(`/api/v1/holds/${hDel.body.data.id}`)
      .set("X-Hold-Token", hDel.body.data.holdToken);
    expect(del1.status).toBe(200);
    expect(del1.body.data.status).toBe("released");

    const del2 = await request(app)
      .delete(`/api/v1/holds/${hDel.body.data.id}`)
      .set("X-Hold-Token", hDel.body.data.holdToken);
    expect(del2.status).toBe(200);
    expect(del2.body.data.status).toBe("released");

    // 2. Customer creates hold -> converts to pending booking -> DELETE hold gets 409 HOLD_CONVERTED
    const hPend = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "pend-cancel-hold")
      .send({ seatIds: [SEAT_1] });
    const bPend = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hPend.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });

    const delConverted = await request(app)
      .delete(`/api/v1/holds/${hPend.body.data.id}`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(delConverted.status).toBe(409);
    expect(delConverted.body.error.code).toBe("HOLD_CONVERTED");

    // 3. Payment simulation returns 202 processing and NEVER confirms booking directly
    const payInit = await request(app)
      .post(`/api/v1/bookings/${bPend.body.data.id}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    const sim = await request(app)
      .post(`/api/v1/bookings/${bPend.body.data.id}/payments/${payInit.body.data.paymentId}/simulations`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ outcome: "succeeded" });
    expect(sim.status).toBe(202);
    expect(sim.body.data.status).toBe("processing");
    expect(simCalledWith).toEqual({ paymentId: extPaySim, outcome: "succeeded" });
    expect(getState().bookings.find((b) => b.id === bPend.body.data.id).status).toBe("pending_payment");

    // 4. Cancel pending_payment -> 200 cancelled & releases held seat immediately
    const cancelPend = await request(app)
      .post(`/api/v1/bookings/${bPend.body.data.id}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(cancelPend.status).toBe(200);
    expect(cancelPend.body.data.status).toBe("cancelled");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("available");

    // 5. Free confirmed booking with checked_in ticket -> cancel blocked with 409 TICKET_ALREADY_USED
    const hFree = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_FREE}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "checked-in-cancel")
      .send({ seatIds: [SEAT_1] });
    const bFree = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hFree.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    getState().tickets[0].status = "checked_in";

    const cancelUsed = await request(app)
      .post(`/api/v1/bookings/${bFree.body.data.id}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(cancelUsed.status).toBe(409);
    expect(cancelUsed.body.error.code).toBe("TICKET_ALREADY_USED");

    // 6. GET /me/bookings returns Customer 1's 2 bookings; Customer 2 gets 404 on Customer 1's detail
    const myList = await request(app)
      .get("/api/v1/me/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(myList.status).toBe(200);
    expect(myList.body.data.pagination.total).toBe(2);
    const confirmedList = await request(app)
      .get("/api/v1/me/bookings?status=confirmed&pageSize=1")
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(confirmedList.status).toBe(200);
    expect(confirmedList.body.data.pagination.total).toBe(1);
    expect(confirmedList.body.data.items).toEqual([expect.objectContaining({ id: bFree.body.data.id, status: "confirmed" })]);

    const otherDetail = await request(app)
      .get(`/api/v1/bookings/${bFree.body.data.id}`)
      .set("Authorization", bearer("customer", CUSTOMER_2));
    expect(otherDetail.status).toBe(404);
  });

  it("enforces concurrent idempotency for booking/payment/cancel (AC05), contact validation (AC14), and Guest vs Customer pricing parity (AC15)", async () => {
    const extPaymentId = randomUUID();
    const { app, bookingService, createFreshBookingService, getState } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPaymentId } };
        },
      },
    });

    // 1. Missing required contact fields -> 422 VALIDATION_ERROR (W2-N3-AC14)
    const holdCust = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "ac05-cust-hold")
      .send({ seatIds: [SEAT_1] });
    expect(holdCust.status).toBe(201);

    for (const badContact of [
      { email: "a@b.test", phone: "0900000000" },
      { name: "Nguyễn A", phone: "0900000000" },
      { name: "Nguyễn A", email: "a@b.test" },
    ]) {
      const badRes = await request(app)
        .post("/api/v1/bookings")
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send({
          holdId: holdCust.body.data.id,
          holdVersion: 1,
          combos: [],
          contact: badContact,
        });
      expect(badRes.status).toBe(422);
      expect(badRes.body.error.code).toBe("VALIDATION_ERROR");
    }

    // 2. Concurrent POST /bookings with same holdId -> single booking row, both return 201 with same ID (W2-N3-AC05)
    const bookingPayload = {
      holdId: holdCust.body.data.id,
      holdVersion: 1,
      combos: [{ comboId: COMBO_A, quantity: 1 }],
      contact: VALID_CONTACT,
    };
    const [b1, b2] = await Promise.all([
      request(app)
        .post("/api/v1/bookings")
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send(bookingPayload),
      request(app)
        .post("/api/v1/bookings")
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send(bookingPayload),
    ]);
    expect(b1.status).toBe(201);
    expect(b2.status).toBe(201);
    expect(b1.body.data.id).toBe(b2.body.data.id);
    expect(getState().bookings).toHaveLength(1);

    // 3. Guest checkout for equivalent standard seat + combo gets identical server totals (W2-N3-AC15)
    const holdGuest = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("X-Guest-Session", GUEST_SESSION_1)
      .set("Idempotency-Key", "ac15-guest-hold")
      .send({ seatIds: [SEAT_2] });
    expect(holdGuest.status).toBe(201);

    const bGuest = await request(app)
      .post("/api/v1/bookings")
      .set("X-Hold-Token", holdGuest.body.data.holdToken)
      .send({
        holdId: holdGuest.body.data.id,
        holdVersion: 1,
        combos: [{ comboId: COMBO_A, quantity: 1 }],
        contact: VALID_CONTACT,
      });
    expect(bGuest.status).toBe(201);
    expect(bGuest.body.data.ticketSubtotalVnd).toBe(b1.body.data.ticketSubtotalVnd);
    expect(bGuest.body.data.comboSubtotalVnd).toBe(b1.body.data.comboSubtotalVnd);
    expect(bGuest.body.data.totalVnd).toBe(b1.body.data.totalVnd);

    // 4. Concurrent POST /bookings/:id/payments -> single payment_attempts row (W2-N3-AC05)
    const bookingId = b1.body.data.id;
    const [p1, p2] = await Promise.all([
      request(app)
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set("Authorization", bearer("customer", CUSTOMER_1)),
      request(app)
        .post(`/api/v1/bookings/${bookingId}/payments`)
        .set("Authorization", bearer("customer", CUSTOMER_1)),
    ]);
    expect([201, 202]).toContain(p1.status);
    expect([201, 202]).toContain(p2.status);
    expect(p1.body.data.paymentId).toBe(p2.body.data.paymentId);
    expect(getState().paymentAttempts.filter((a) => a.bookingId === bookingId)).toHaveLength(1);

    // Confirm paid booking via webhook
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: p1.body.data.paymentId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      amountVnd: b1.body.data.totalVnd,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:00.000Z",
    });

    // 5. Concurrent POST /bookings/:id/cancellations -> single payment.refund outbox row (W2-N3-AC05)
    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/v1/bookings/${bookingId}/cancellations`)
        .set("Authorization", bearer("customer", CUSTOMER_1)),
      request(app)
        .post(`/api/v1/bookings/${bookingId}/cancellations`)
        .set("Authorization", bearer("customer", CUSTOMER_1)),
    ]);
    expect(c1.status).toBe(202);
    expect(c2.status).toBe(202);
    expect(c1.body.data.status).toBe("cancellation_pending");
    expect(c2.body.data.status).toBe("cancellation_pending");
    const refundOutboxRows = getState().outboxEvents.filter(
      (o) => o.kind === "payment.refund" && o.payload.bookingId === bookingId,
    );
    expect(refundOutboxRows).toHaveLength(1);
  });

  it("rejects mismatched refundRef, refund reason, attemptRef, and bookingRef with 409 without mutating state (AC22)", async () => {
    const extPaymentId = randomUUID();
    const { app, bookingService, createFreshBookingService, getState } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPaymentId } };
        },
      },
    });

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "ac22-mismatch-hold")
      .send({ seatIds: [SEAT_1] });
    const booking = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hold.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const bookingId = booking.body.data.id;

    const payment = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    const attemptId = payment.body.data.paymentId;

    // 1. Wrong attemptRef -> 409 IDENTITY_MISMATCH, booking stays pending_payment, 0 tickets, 0 processedEvents
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: randomUUID(),
        paymentId: extPaymentId,
        bookingRef: bookingId,
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    expect(getState().bookings.find((b) => b.id === bookingId).status).toBe("pending_payment");
    expect(getState().tickets).toHaveLength(0);
    expect(getState().processedEvents).toHaveLength(0);

    // 2. Wrong bookingRef -> 409 IDENTITY_MISMATCH, no mutation
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: randomUUID(),
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    expect(getState().bookings.find((b) => b.id === bookingId).status).toBe("pending_payment");
    expect(getState().processedEvents).toHaveLength(0);

    // Confirm and request paid cancellation -> queues payment.refund outbox (reason: booking_cancellation)
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: attemptId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:00.000Z",
    });
    const cancelRes = await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(cancelRes.status).toBe(202);

    const refundOutbox = getState().outboxEvents.find(
      (e) => e.kind === "payment.refund" && e.payload.bookingId === bookingId,
    );
    const eventsBeforeRefund = getState().processedEvents.length;

    // 3. Random refundRef on refund.succeeded -> 409 IDENTITY_MISMATCH, booking stays cancellation_pending, seat stays sold
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId: randomUUID(),
        refundRef: randomUUID(),
        reason: "booking_cancellation",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:02:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

    // 4. Matching refundRef but wrong reason ("late_payment" != "booking_cancellation") -> 409 IDENTITY_MISMATCH
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId: randomUUID(),
        refundRef: refundOutbox.id,
        reason: "late_payment",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:02:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

    // 5. Random refundRef on refund.failed -> 409 IDENTITY_MISMATCH
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.failed",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId: randomUUID(),
        refundRef: randomUUID(),
        reason: "booking_cancellation",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:02:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

    // State completely untouched by all mismatched refund webhooks
    expect(getState().bookings.find((b) => b.id === bookingId).status).toBe("cancellation_pending");
    expect(getState().paymentAttempts.find((a) => a.id === attemptId).status).toBe("succeeded");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("sold");
    expect(getState().processedEvents).toHaveLength(eventsBeforeRefund);
  });

  it("serializes concurrent PATCH vs POST hold and PATCH vs DELETE hold preserving seat invariants (AC20)", async () => {
    const { app, getState } = createTestHarness();

    // 1. Concurrent PATCH (C1 swapping A1->A2) vs POST hold (C2 trying to hold A2)
    const h1 = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "ac20-race-1")
      .send({ seatIds: [SEAT_1] });
    expect(h1.status).toBe(201);

    const [patchRes, postRes] = await Promise.all([
      request(app)
        .patch(`/api/v1/holds/${h1.body.data.id}`)
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send({ seatIds: [SEAT_2], expectedVersion: 1 }),
      request(app)
        .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
        .set("Authorization", bearer("customer", CUSTOMER_2))
        .set("Idempotency-Key", "ac20-race-2")
        .send({ seatIds: [SEAT_2] }),
    ]);
    // Exactly one acquires SEAT_2 (either PATCH 200 + POST 409, or POST 201 + PATCH 409)
    expect([patchRes.status, postRes.status].sort()).toEqual(
      patchRes.status === 200 ? [200, 409] : [201, 409],
    );
    const seat2 = getState().showtimeSeats.find(
      (s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_2,
    );
    expect(seat2.status).toBe("held");

    // 2. Concurrent PATCH vs DELETE on same hold (fresh hold on SHOWTIME_FREE)
    const hFree = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_FREE}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "ac20-race-del")
      .send({ seatIds: [SEAT_1] });
    expect(hFree.status).toBe(201);

    const [patchDelRes, delRes] = await Promise.all([
      request(app)
        .patch(`/api/v1/holds/${hFree.body.data.id}`)
        .set("Authorization", bearer("customer", CUSTOMER_1))
        .send({ seatIds: [SEAT_2], expectedVersion: 1 }),
      request(app)
        .delete(`/api/v1/holds/${hFree.body.data.id}`)
        .set("Authorization", bearer("customer", CUSTOMER_1)),
    ]);
    // DELETE always ends hold in released state and leaves both seats available
    expect(delRes.status).toBe(200);
    expect([200, 409]).toContain(patchDelRes.status);
    const freeSeats = getState().showtimeSeats.filter((s) => s.showtimeId === SHOWTIME_FREE);
    expect(freeSeats.every((s) => s.status === "available")).toBe(true);
  });

  it("rolls back entire confirmation transaction when ticket public-code collision exhausts 10 attempts (AC24)", async () => {
    const extPaymentId = randomUUID();
    const forcedCode = "AAAAA";
    const { app, bookingService, getState } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPaymentId } };
        },
      },
      issueTicketPublicCodeOverride: () => forcedCode,
    });

    // Pre-populate an existing ticket with the same public code so all 10 attempts collide
    getState().tickets.push({
      id: randomUUID(),
      bookingId: randomUUID(),
      seatId: SEAT_5,
      seatLabel: "A5",
      ticketPublicCode: forcedCode,
      status: "valid",
    });

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "ac24-rollback-hold")
      .send({ seatIds: [SEAT_1] });
    const booking = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hold.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const bookingId = booking.body.data.id;
    const payment = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    const attemptId = payment.body.data.paymentId;

    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 500, code: "INTERNAL_ERROR" });

    // Entire confirmation transaction rolled back: no confirmed booking without tickets
    expect(getState().bookings.find((b) => b.id === bookingId).status).toBe("pending_payment");
    expect(getState().paymentAttempts.find((a) => a.id === attemptId).status).toBe("pending");
    expect(
      getState().showtimeSeats.find((s) => s.showtimeId === SHOWTIME_PAID && s.seatId === SEAT_1).status,
    ).toBe("held");
    expect(getState().tickets.filter((t) => t.bookingId === bookingId)).toHaveLength(0);
    expect(getState().processedEvents).toHaveLength(0);
    expect(
      getState().outboxEvents.filter(
        (o) => o.kind === "notification.send" && o.payload?.bookingId === bookingId,
      ),
    ).toHaveLength(0);
  });

  it("treats consistent duplicate payment.succeeded and refund.succeeded with new eventId as 200 no-op while rejecting mismatched identity or missing attemptRef (W3-N3-AC02/06/08)", async () => {
    const extPaymentId = randomUUID();
    const { app, bookingService, createFreshBookingService, getState } = createTestHarness({
      paymentClient: {
        async createPayment() {
          return { status: 201, data: { paymentId: extPaymentId } };
        },
      },
    });

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "w3-dup-success-hold")
      .send({ seatIds: [SEAT_1] });
    const booking = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hold.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const bookingId = booking.body.data.id;
    const pay = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    const attemptId = pay.body.data.paymentId;

    // Missing attemptRef -> 409 IDENTITY_MISMATCH
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        paymentId: extPaymentId,
        bookingRef: bookingId,
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

    // First payment.succeeded confirms booking
    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: attemptId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:00.000Z",
    });

    // Duplicate payment.succeeded with NEW eventId + consistent identity -> 200 no-op, still 1 ticket
    const dupPayEvent = {
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: attemptId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:01:05.000Z",
    };
    const dupPay = await bookingService.handlePaymentEvent(dupPayEvent);
    expect(dupPay).toEqual({ status: 200, duplicate: true });
    expect(getState().tickets).toHaveLength(1);

    // Replaying that SAME new eventId across a fresh/restarted service instance:
    // identical payload -> 200 no-op; mutated payload -> 409 IDEMPOTENCY_MISMATCH
    const restartedServiceForPay = createFreshBookingService();
    expect(await restartedServiceForPay.handlePaymentEvent(dupPayEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    await expect(
      restartedServiceForPay.handlePaymentEvent({
        ...dupPayEvent,
        occurredAt: "2026-12-20T10:01:09.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    // Cancel and complete refund.succeeded
    await request(app)
      .post(`/api/v1/bookings/${bookingId}/cancellations`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .expect(202);
    const refundOutbox = getState().outboxEvents.find(
      (o) => o.kind === "payment.refund" && o.payload.bookingId === bookingId,
    );
    const refundId = randomUUID();

    // Missing attemptRef in refundOutbox.payload MUST be rejected with 409 on both refund.succeeded and refund.failed
    const savedAttemptRef = refundOutbox.payload.attemptRef;
    delete refundOutbox.payload.attemptRef;
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.failed",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId,
        refundRef: refundOutbox.id,
        reason: "booking_cancellation",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:55.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId,
        refundRef: refundOutbox.id,
        reason: "booking_cancellation",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:01:58.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    getState().outboxEvents.find((o) => o.id === refundOutbox.id).payload.attemptRef =
      savedAttemptRef;

    await bookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: attemptId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      refundId,
      refundRef: refundOutbox.id,
      reason: "booking_cancellation",
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:02:00.000Z",
    });

    // Duplicate refund.succeeded with NEW eventId + SAME refundId -> 200 no-op; replaying that eventId with mutated payload -> 409
    const dupRefundEvent = {
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: attemptId,
      paymentId: extPaymentId,
      bookingRef: bookingId,
      refundId,
      refundRef: refundOutbox.id,
      reason: "booking_cancellation",
      amountVnd: 95000,
      currency: "VND",
      occurredAt: "2026-12-20T10:02:05.000Z",
    };
    const dupRefund = await bookingService.handlePaymentEvent(dupRefundEvent);
    expect(dupRefund).toEqual({ status: 200, duplicate: true });

    // Replaying that SAME duplicate refund eventId across a fresh/restarted service instance:
    // identical payload -> 200 no-op; mutated payload -> 409 IDEMPOTENCY_MISMATCH
    const restartedServiceForRefund = createFreshBookingService();
    expect(await restartedServiceForRefund.handlePaymentEvent(dupRefundEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    await expect(
      restartedServiceForRefund.handlePaymentEvent({
        ...dupRefundEvent,
        occurredAt: "2026-12-20T10:02:09.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    // Duplicate refund.succeeded with NEW eventId + DIFFERENT refundId -> 409 IDENTITY_MISMATCH
    await expect(
      bookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "refund.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        refundId: randomUUID(),
        refundRef: refundOutbox.id,
        reason: "booking_cancellation",
        amountVnd: 95000,
        currency: "VND",
        occurredAt: "2026-12-20T10:02:10.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
  });

  it("returns HTTP 503 PAYMENT_UNAVAILABLE after payment.create outbox fails, then 201 with same paymentId on recovery", async () => {
    let paymentAvailable = false;
    const extPaymentId = randomUUID();
    const { app, getState, setNow } = createTestHarness({
      paymentClient: {
        async createPayment() {
          if (!paymentAvailable) {
            throw new AppError(503, "PAYMENT_UNAVAILABLE", "Payment Service down");
          }
          return { status: 201, data: { paymentId: extPaymentId } };
        },
      },
    });

    const hold = await request(app)
      .post(`/api/v1/showtimes/${SHOWTIME_PAID}/holds`)
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .set("Idempotency-Key", "w3-http-503-payment-hold")
      .send({ seatIds: [SEAT_1] });
    const booking = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", bearer("customer", CUSTOMER_1))
      .send({ holdId: hold.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT });
    const bookingId = booking.body.data.id;

    // 1. Initial call while Payment is down -> 202 processing
    const init = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(init.status).toBe(202);
    expect(init.body.data.status).toBe("processing");
    const paymentId = init.body.data.paymentId;

    // 2. Simulate outbox reaching failed state after worker retries
    const outbox = getState().outboxEvents.find(
      (e) => e.kind === "payment.create" && e.dedupKey === `payment_create:${bookingId}`,
    );
    expect(outbox).toBeDefined();
    outbox.status = "failed";
    outbox.attempts = 4;

    await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_2))
      .expect(404);
    expect(getState().outboxEvents.find(e => e.id === outbox.id)).toMatchObject({
      status: "failed", manualRetries: 0,
    });

    // 3. Checking payment while Payment is still down -> HTTP 503 PAYMENT_UNAVAILABLE
    const unavailable = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(unavailable.status).toBe(503);
    expect(unavailable.body).toMatchObject({
      success: false,
      statusCode: 503,
      error: { code: "PAYMENT_UNAVAILABLE" },
    });
    expect(getState().paymentAttempts).toHaveLength(1);

    // 4. Payment recovers -> HTTP 201 with the same paymentId, single attempt
    setNow("2026-12-20T10:00:31.000Z");
    paymentAvailable = true;
    const recovered = await request(app)
      .post(`/api/v1/bookings/${bookingId}/payments`)
      .set("Authorization", bearer("customer", CUSTOMER_1));
    expect(recovered.status).toBe(201);
    expect(recovered.body.data).toMatchObject({
      paymentId,
      status: "pending",
    });
    expect(getState().paymentAttempts).toHaveLength(1);
  });
});
