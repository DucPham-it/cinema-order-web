import { describe, it, expect } from "vitest";

import { MAX_SAFE_VND } from "../../../packages/contracts/schemas/booking-tickets.js";
import {
  assertNoNewOrphanSeats,
  calculateBookingPricing,
  computeHoldExpiresAt,
  isWithinCancellationWindow,
  maskContact,
} from "../src/modules/booking/rules.js";

function seat(seatId, rowLabel, segmentNo, seatNumber, status = "available", holdExpiresAt = null) {
  return { seatId, rowLabel, segmentNo, seatNumber, status, holdExpiresAt };
}

describe("W2-N3-AC08: Orphan seat rule (pure unit tests)", () => {
  const now = new Date("2026-12-20T10:00:00Z");

  it("blocks creating a new orphan seat between two unavailable seats in the same segment", () => {
    const seats = [
      seat("s1", "A", 1, 1, "sold"),
      seat("s2", "A", 1, 2, "available"),
      seat("s3", "A", 1, 3, "available"),
      seat("s4", "A", 1, 4, "available"),
    ];

    // Selecting s3 leaves s2 orphaned between s1 (sold) and s3 (held)
    expect(() =>
      assertNoNewOrphanSeats(seats, { acquireSeatIds: ["s3"], now }),
    ).toThrow(expect.objectContaining({ status: 409, code: "ORPHAN_SEAT" }));

    // Selecting s1 and s3 on an empty row leaves s2 orphaned
    const emptyRow = [
      seat("s1", "A", 1, 1),
      seat("s2", "A", 1, 2),
      seat("s3", "A", 1, 3),
      seat("s4", "A", 1, 4),
    ];
    expect(() =>
      assertNoNewOrphanSeats(emptyRow, { acquireSeatIds: ["s1", "s3"], now }),
    ).toThrow(expect.objectContaining({ status: 409, code: "ORPHAN_SEAT" }));
  });

  it("allows leaving an edge seat or aisle-adjacent seat open", () => {
    const seats = [
      seat("s1", "A", 1, 1),
      seat("s2", "A", 1, 2),
      seat("s3", "A", 1, 3),
      seat("s4", "A", 1, 4),
    ];

    // Selecting s2 leaves s1 on the left edge -> allowed
    expect(() =>
      assertNoNewOrphanSeats(seats, { acquireSeatIds: ["s2"], now }),
    ).not.toThrow();

    // Selecting s3 leaves s4 on the right edge -> allowed
    expect(() =>
      assertNoNewOrphanSeats(seats, { acquireSeatIds: ["s3"], now }),
    ).not.toThrow();

    // Across aisle (segment 1 vs segment 2): s1 sold, s2 open at aisle, selecting s3 in segment 2 -> allowed
    const twoSegments = [
      seat("s1", "A", 1, 1, "sold"),
      seat("s2", "A", 1, 2, "available"),
      seat("s3", "A", 2, 3, "available"),
      seat("s4", "A", 2, 4, "available"),
    ];
    expect(() =>
      assertNoNewOrphanSeats(twoSegments, { acquireSeatIds: ["s3"], now }),
    ).not.toThrow();
  });

  it("allows buying a pre-existing orphan seat and treats expired holds as available", () => {
    const existingOrphan = [
      seat("s1", "A", 1, 1, "sold"),
      seat("s2", "A", 1, 2, "available"),
      seat("s3", "A", 1, 3, "sold"),
      seat("s4", "A", 1, 4, "available"),
    ];

    expect(() =>
      assertNoNewOrphanSeats(existingOrphan, { acquireSeatIds: ["s2"], now }),
    ).not.toThrow();

    // s1 hold already expired at 09:59 -> effectively available -> selecting s3 does NOT orphan s2
    const expiredNeighbor = [
      seat("s1", "A", 1, 1, "held", "2026-12-20T09:59:00Z"),
      seat("s2", "A", 1, 2, "available"),
      seat("s3", "A", 1, 3, "available"),
      seat("s4", "A", 1, 4, "available"),
    ];
    expect(() =>
      assertNoNewOrphanSeats(expiredNeighbor, { acquireSeatIds: ["s3"], now }),
    ).not.toThrow();
  });

  it("evaluates projected state on PATCH (releasing old seats and acquiring new seats)", () => {
    const seats = [
      seat("s1", "A", 1, 1, "sold"),
      seat("s2", "A", 1, 2, "held", "2026-12-20T10:05:00Z"),
      seat("s3", "A", 1, 3, "available"),
      seat("s4", "A", 1, 4, "available"),
    ];

    // Moving from s2 -> s3 leaves s2 orphaned between s1(sold) and s3(held) -> blocked
    expect(() =>
      assertNoNewOrphanSeats(seats, {
        releaseSeatIds: ["s2"],
        acquireSeatIds: ["s3"],
        now,
      }),
    ).toThrow(expect.objectContaining({ status: 409, code: "ORPHAN_SEAT" }));

    // Moving from s2 -> s4 leaves s2 and s3 both open -> allowed
    expect(() =>
      assertNoNewOrphanSeats(seats, {
        releaseSeatIds: ["s2"],
        acquireSeatIds: ["s4"],
        now,
      }),
    ).not.toThrow();
  });
});

describe("W2-N3-AC12: Server pricing, 0 VND, overflow, TTL & cancellation cutoff", () => {
  it("computes exact server totals including 0 VND seats/combos", () => {
    const priceByKind = new Map([
      ["standard", 95000],
      ["vip", 130000],
      ["couple", 0],
    ]);
    const combosById = new Map([
      ["c1", { id: "c1", name: "Combo 1", priceVnd: 65000, active: true }],
      ["c0", { id: "c0", name: "Free Water", priceVnd: 0, active: true }],
    ]);

    const paid = calculateBookingPricing({
      seats: [
        { seatId: "s1", rowLabel: "A", seatNumber: 1, seatKind: "standard" },
        { seatId: "s2", rowLabel: "A", seatNumber: 2, seatKind: "vip" },
      ],
      priceByKind,
      comboRequests: [{ comboId: "c1", quantity: 2 }],
      combosById,
    });
    expect(paid.ticketSubtotalVnd).toBe(225000);
    expect(paid.comboSubtotalVnd).toBe(130000);
    expect(paid.totalVnd).toBe(355000);
    expect(paid.paymentRequired).toBe(true);

    const free = calculateBookingPricing({
      seats: [{ seatId: "s3", rowLabel: "B", seatNumber: 1, seatKind: "couple" }],
      priceByKind,
      comboRequests: [{ comboId: "c0", quantity: 3 }],
      combosById,
    });
    expect(free.totalVnd).toBe(0);
    expect(free.paymentRequired).toBe(false);
  });

  it("rejects missing price rule, unavailable combo, and safe-integer overflow", () => {
    expect(() =>
      calculateBookingPricing({
        seats: [{ seatId: "s1", rowLabel: "A", seatNumber: 1, seatKind: "vip" }],
        priceByKind: new Map([["standard", 95000]]),
      }),
    ).toThrow(expect.objectContaining({ status: 409, code: "PRICE_UNAVAILABLE" }));

    expect(() =>
      calculateBookingPricing({
        seats: [{ seatId: "s1", rowLabel: "A", seatNumber: 1, seatKind: "standard" }],
        priceByKind: new Map([["standard", 95000]]),
        comboRequests: [{ comboId: "other-cinema-combo", quantity: 1 }],
        combosById: new Map(),
      }),
    ).toThrow(expect.objectContaining({ status: 409, code: "COMBO_UNAVAILABLE" }));

    expect(() =>
      calculateBookingPricing({
        seats: [{ seatId: "s1", rowLabel: "A", seatNumber: 1, seatKind: "standard" }],
        priceByKind: new Map([["standard", 95000]]),
        comboRequests: [{ comboId: "c1", quantity: 2 }],
        combosById: new Map([
          ["c1", { id: "c1", name: "Huge", priceVnd: MAX_SAFE_VND, active: true }],
        ]),
      }),
    ).toThrow(expect.objectContaining({ status: 422, code: "VALIDATION_ERROR" }));
  });

  it("caps hold TTL at startsAt, checks 120m cancellation cutoff, and masks PII", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    expect(
      computeHoldExpiresAt(now, "2026-12-20T10:03:00Z").toISOString(),
    ).toBe("2026-12-20T10:03:00.000Z");
    expect(
      computeHoldExpiresAt(now, "2026-12-20T12:00:00Z").toISOString(),
    ).toBe("2026-12-20T10:05:00.000Z");

    expect(isWithinCancellationWindow(now, "2026-12-20T12:00:00Z")).toBe(true);
    expect(isWithinCancellationWindow(now, "2026-12-20T11:59:59Z")).toBe(false);

    expect(
      maskContact({
        name: "Nguyễn Linh",
        email: "linh@example.test",
        phone: "0900000000",
      }),
    ).toEqual({
      name: "Nguyễn L***",
      email: "l***@example.test",
      phone: "******0000",
    });
  });
});
