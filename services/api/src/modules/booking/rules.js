import { createHash } from "node:crypto";

import { AppError } from "../../../../../packages/server/http.js";
import { MAX_SAFE_VND } from "../../../../../packages/contracts/schemas/booking-tickets.js";

const MAX_SAFE_VND_BIGINT = BigInt(MAX_SAFE_VND);

export const HOLD_TTL_MS = 5 * 60 * 1000;
export const CANCELLATION_CUTOFF_MS = 120 * 60 * 1000;
export const OUTBOX_BACKOFF_SECONDS = Object.freeze([5, 30, 120]);
export const OUTBOX_MAX_ATTEMPTS = 4; // 1 initial + 3 retries

/**
 * Computes canonical SHA-256 hex digest of sorted, lowercased seatIds for DB-02 hold idempotency.
 */
export function hashSeatIds(seatIds) {
  const canonical = [...seatIds]
    .map((id) => id.toLowerCase())
    .sort()
    .join(",");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

/**
 * Computes canonical SHA-256 hex digest of a payment webhook event's economic identity payload.
 */
export function hashPaymentEventPayload(event) {
  const canonical = JSON.stringify({
    eventId: event.eventId,
    type: event.type,
    attemptRef: event.attemptRef ?? null,
    paymentId: event.paymentId,
    bookingRef: event.bookingRef,
    refundId: event.refundId ?? null,
    refundRef: event.refundRef ?? null,
    reason: event.reason ?? null,
    amountVnd: event.amountVnd,
    currency: event.currency,
    occurredAt: event.occurredAt,
  });
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

/**
 * Determines whether a showtime_seat row is effectively available at `now`.
 * Expired `held` seats are treated as available.
 */
export function isSeatEffectivelyAvailable(seat, now) {
  if (seat.status === "available") return true;
  if (seat.status === "held" && seat.holdExpiresAt) {
    const expiresMs = new Date(seat.holdExpiresAt).getTime();
    return expiresMs <= now.getTime();
  }
  return false;
}

/**
 * Finds all orphan seats (available seats whose both immediate left and right neighbors
 * in the same `(rowLabel, segmentNo)` are unavailable).
 *
 * Per Database Contract §3.1 & Booking README §1.3 #4:
 * - Edge seats (first or last in a segment) and aisle-adjacent seats are NEVER orphans.
 * - A gap in `seatNumber` between two seats in the same segment represents an inactive/missing seat
 *   (unavailable neighbor).
 *
 * @param {Array<{seatId: string, rowLabel: string, segmentNo: number, seatNumber: number, available: boolean}>} seats
 * @returns {Set<string>} Set of orphan `seatId`s.
 */
export function findOrphanSeats(seats) {
  const segments = new Map();

  for (const seat of seats) {
    const key = `${seat.rowLabel}\u0000${seat.segmentNo}`;
    let list = segments.get(key);
    if (!list) {
      list = [];
      segments.set(key, list);
    }
    list.push(seat);
  }

  const orphans = new Set();

  for (const list of segments.values()) {
    if (list.length < 3) continue;
    list.sort((a, b) => a.seatNumber - b.seatNumber);

    for (let i = 1; i < list.length - 1; i++) {
      const current = list[i];
      if (!current.available) continue;

      const left = list[i - 1];
      const right = list[i + 1];

      const leftUnavailable =
        left.seatNumber !== current.seatNumber - 1 || !left.available;
      const rightUnavailable =
        right.seatNumber !== current.seatNumber + 1 || !right.available;

      if (leftUnavailable && rightUnavailable) {
        orphans.add(current.seatId);
      }
    }
  }

  return orphans;
}

/**
 * Validates that applying a hold/PATCH transition does not create any NEW orphan seat.
 * Existing orphan seats may still be purchased.
 *
 * @param {Array<{seatId: string, rowLabel: string, segmentNo: number, seatNumber: number, status: string, holdExpiresAt?: string|Date|null}>} currentSeats
 * @param {object} options
 * @param {Iterable<string>} [options.releaseSeatIds] - Seat IDs released by this operation (e.g. old PATCH seats).
 * @param {Iterable<string>} options.acquireSeatIds - Seat IDs acquired by this operation.
 * @param {Date} options.now - Current DB timestamp.
 */
export function assertNoNewOrphanSeats(
  currentSeats,
  { releaseSeatIds = [], acquireSeatIds = [], now = new Date() },
) {
  const releaseSet = new Set(releaseSeatIds);
  const acquireSet = new Set(acquireSeatIds);

  const beforeState = currentSeats.map((seat) => ({
    seatId: seat.seatId,
    rowLabel: seat.rowLabel,
    segmentNo: seat.segmentNo,
    seatNumber: seat.seatNumber,
    available: isSeatEffectivelyAvailable(seat, now),
  }));

  const afterState = beforeState.map((seat) => {
    let available = seat.available;
    if (releaseSet.has(seat.seatId)) available = true;
    if (acquireSet.has(seat.seatId)) available = false;
    return { ...seat, available };
  });

  const oldOrphans = findOrphanSeats(beforeState);
  const newOrphans = findOrphanSeats(afterState);

  for (const orphanSeatId of newOrphans) {
    if (!oldOrphans.has(orphanSeatId)) {
      throw new AppError(
        409,
        "ORPHAN_SEAT",
        "Không được để trống một ghế lẻ giữa hai ghế không khả dụng trong cùng phân đoạn hàng",
        [{ field: "seatIds", code: "ORPHAN_SEAT" }],
      );
    }
  }
}

/**
 * Calculates server-authoritative booking totals using BigInt to prevent float/overflow bugs.
 * Zero VND (`0`) is a valid price; missing active price rules throw `409 PRICE_UNAVAILABLE`.
 */
export function calculateBookingPricing({ seats, priceByKind, comboRequests = [], combosById = new Map() }) {
  let ticketSubtotal = 0n;
  const seatSnapshots = [];

  for (const seat of seats) {
    if (!priceByKind.has(seat.seatKind)) {
      throw new AppError(
        409,
        "PRICE_UNAVAILABLE",
        `Chưa cấu hình giá cho loại ghế ${seat.seatKind}`,
      );
    }

    const priceNum = Number(priceByKind.get(seat.seatKind));
    if (!Number.isSafeInteger(priceNum) || priceNum < 0) {
      throw new AppError(409, "PRICE_UNAVAILABLE", "Giá vé không hợp lệ");
    }

    ticketSubtotal += BigInt(priceNum);
    seatSnapshots.push({
      seatId: seat.seatId,
      seatLabel: `${seat.rowLabel}${seat.seatNumber}`,
      seatKind: seat.seatKind,
      priceVnd: priceNum,
    });
  }

  let comboSubtotal = 0n;
  const comboSnapshots = [];

  for (const reqCombo of comboRequests) {
    const combo = combosById.get(reqCombo.comboId);
    if (!combo || !combo.active) {
      throw new AppError(
        409,
        "COMBO_UNAVAILABLE",
        "Combo không khả dụng hoặc không thuộc rạp của suất chiếu",
      );
    }

    const unitPriceNum = Number(combo.priceVnd);
    if (!Number.isSafeInteger(unitPriceNum) || unitPriceNum < 0) {
      throw new AppError(409, "COMBO_UNAVAILABLE", "Giá combo không hợp lệ");
    }

    const lineTotal = BigInt(unitPriceNum) * BigInt(reqCombo.quantity);
    comboSubtotal += lineTotal;
    if (comboSubtotal > MAX_SAFE_VND_BIGINT) {
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        "Tổng tiền combo vượt quá giới hạn số nguyên an toàn",
        [{ field: "combos", code: "too_big" }],
      );
    }

    comboSnapshots.push({
      comboId: combo.id,
      name: combo.name,
      unitPriceVnd: unitPriceNum,
      quantity: reqCombo.quantity,
    });
  }

  const total = ticketSubtotal + comboSubtotal;
  if (total > MAX_SAFE_VND_BIGINT) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Tổng tiền đơn hàng vượt quá giới hạn số nguyên an toàn",
      [{ field: "combos", code: "too_big" }],
    );
  }

  const ticketSubtotalVnd = Number(ticketSubtotal);
  const comboSubtotalVnd = Number(comboSubtotal);
  const totalVnd = Number(total);

  return {
    ticketSubtotalVnd,
    comboSubtotalVnd,
    totalVnd,
    paymentRequired: totalVnd > 0,
    seatSnapshots,
    comboSnapshots,
  };
}

/**
 * Normalizes contact details for storage and DB-02 snapshot comparison.
 */
export function normalizeContact(contact) {
  return {
    name: contact.name.trim(),
    email: contact.email.trim().toLowerCase(),
    phone: contact.phone.trim(),
  };
}

/**
 * Compares an incoming `POST /bookings` payload against an existing booking's immutable snapshot
 * to enforce DB-02 idempotency on `UNIQUE(hold_id)`.
 */
export function isBookingPayloadMatchingSnapshot({
  incomingHoldVersion,
  holdVersion,
  incomingContact,
  existingContact,
  incomingCombos = [],
  existingCombos = [],
}) {
  if (incomingHoldVersion !== holdVersion) return false;

  const normIn = normalizeContact(incomingContact);
  const normEx = normalizeContact(existingContact);
  if (
    normIn.name !== normEx.name ||
    normIn.email !== normEx.email ||
    normIn.phone !== normEx.phone
  ) {
    return false;
  }

  if (incomingCombos.length !== existingCombos.length) return false;

  const sortedIn = [...incomingCombos].sort((a, b) =>
    a.comboId.localeCompare(b.comboId),
  );
  const sortedEx = [...existingCombos].sort((a, b) =>
    a.comboId.localeCompare(b.comboId),
  );

  for (let i = 0; i < sortedIn.length; i++) {
    if (
      sortedIn[i].comboId !== sortedEx[i].comboId ||
      sortedIn[i].quantity !== sortedEx[i].quantity
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Masks PII contact fields for Guest lookup (`POST /bookings/lookup`)
 * and Operations booking details (`GET /operations/bookings/:bookingId`).
 */
export function maskContact(contact) {
  const rawName = (contact.name ?? "").trim();
  const nameParts = rawName.split(/\s+/).filter(Boolean);
  let maskedName = "***";
  if (nameParts.length === 1) {
    maskedName = `${nameParts[0][0]}***`;
  } else if (nameParts.length > 1) {
    const last = nameParts[nameParts.length - 1];
    maskedName = `${nameParts.slice(0, -1).join(" ")} ${last[0]}***`;
  }

  const rawEmail = (contact.email ?? "").trim();
  const atIndex = rawEmail.indexOf("@");
  const maskedEmail =
    atIndex > 0
      ? `${rawEmail[0]}***${rawEmail.slice(atIndex)}`
      : "***";

  const rawPhone = (contact.phone ?? "").trim();
  const maskedPhone =
    rawPhone.length > 4
      ? `${"*".repeat(Math.max(4, rawPhone.length - 4))}${rawPhone.slice(-4)}`
      : "****";

  return {
    name: maskedName.slice(0, 100),
    email: maskedEmail.slice(0, 254),
    phone: maskedPhone.slice(0, 30),
  };
}

/**
 * Computes hold expiration: `min(now + 5 minutes, startsAt)`.
 */
export function computeHoldExpiresAt(now, startsAt) {
  const fiveMinLater = now.getTime() + HOLD_TTL_MS;
  const startMs = new Date(startsAt).getTime();
  return new Date(Math.min(fiveMinLater, startMs));
}

/**
 * Checks whether a confirmed booking is within the allowed cancellation cutoff (`now <= startsAt - 120m`).
 */
export function isWithinCancellationWindow(now, startsAt) {
  const cutoffMs = new Date(startsAt).getTime() - CANCELLATION_CUTOFF_MS;
  return now.getTime() <= cutoffMs;
}
