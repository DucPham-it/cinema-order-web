import { describe, it, expect } from "vitest";

import {
  adminCancelBookingBodySchema,
  bookingCancellationPendingSchema,
  bookingCancelledSchema,
  bookingCreatedSchema,
  bookingOwnerHeadersSchema,
  createBookingBodySchema,
  createHoldBodySchema,
  createHoldHeadersSchema,
  guestBookingDetailSchema,
  holdOwnerHeadersSchema,
  holdSchema,
  holdUpdatedSchema,
  lookupBookingBodySchema,
  paymentInitiatedSchema,
  paymentProcessingSchema,
  simulatePaymentBodySchema,
  updateHoldBodySchema,
} from "../../../packages/contracts/schemas/booking-tickets.js";
import {
  buildHandoffFixtures,
  HANDOFF_IDS,
} from "../src/modules/booking/handoff-fixtures.js";
import {
  assertNoNewOrphanSeats,
  calculateBookingPricing,
  isWithinCancellationWindow,
} from "../src/modules/booking/rules.js";

describe("W2-N3-AC28: N5/N4 handoff fixtures & test cases", () => {
  const fixtures = buildHandoffFixtures();

  it("includes all 3 seat kinds (standard, vip, couple), multi-segment aisle, and combo fixtures", () => {
    const kinds = new Set(fixtures.seatMapPaid.seats.map((s) => s.kind));
    expect(kinds).toEqual(new Set(["standard", "vip", "couple"]));

    const segments = new Set(fixtures.seatMapPaid.seats.map((s) => s.segmentNo));
    expect(segments).toEqual(new Set([1, 2]));

    expect(fixtures.seatMapPaid.combos).toHaveLength(1);
    expect(fixtures.seatMapPaid.otherCinemaCombo.cinemaId).not.toBe(
      fixtures.seatMapPaid.combos[0].cinemaId,
    );

    // Strict OpenAPI `GET /showtimes/{showtimeId}/seats` data DTO has no extra properties
    expect(Object.keys(fixtures.showtimeSeatsPaidResponse200).sort()).toEqual([
      "seats",
      "showtimeId",
    ]);
    expect(fixtures.showtimeSeatsPaidResponse200.showtimeId).toBe(HANDOFF_IDS.showtimePaid);
    expect(fixtures.showtimeSeatsPaidResponse200.seats).toEqual(fixtures.seatMapPaid.seats);
  });

  it("enforces 1-to-1 seat-to-ticket parity on every confirmed booking fixture", () => {
    const confirmedFixtures = [
      fixtures.bookingCreateFreeCustomer.response201,
      fixtures.guestLookupConfirmed.response200,
    ];

    for (const booking of confirmedFixtures) {
      expect(booking.status).toBe("confirmed");
      expect(booking.tickets).toHaveLength(booking.seats.length);
      expect(booking.tickets.map((t) => t.seatLabel)).toEqual(
        booking.seats.map((s) => s.seatLabel),
      );
    }
  });

  it("validates every handoff request and response DTO against shared Booking/Ticket Zod schemas", () => {
    expect(
      createHoldHeadersSchema.safeParse({
        "idempotency-key": fixtures.holdCreateGuest.request.headers["Idempotency-Key"],
        "x-guest-session": fixtures.holdCreateGuest.request.headers["X-Guest-Session"],
      }).success,
    ).toBe(true);
    expect(createHoldBodySchema.safeParse(fixtures.holdCreateGuest.request.body).success).toBe(true);
    expect(holdSchema.safeParse(fixtures.holdCreateGuest.response201).success).toBe(true);

    expect(holdOwnerHeadersSchema.safeParse(fixtures.holdPatchSwap.request.headers).success).toBe(true);
    expect(updateHoldBodySchema.safeParse(fixtures.holdPatchSwap.request.body).success).toBe(true);
    expect(holdUpdatedSchema.safeParse(fixtures.holdPatchSwap.response200).success).toBe(true);
    // PATCH keeps hold ID and expiresAt while incrementing version
    expect(fixtures.holdPatchSwap.response200.id).toBe(fixtures.holdCreateGuest.response201.id);
    expect(fixtures.holdPatchSwap.response200.expiresAt).toBe(
      fixtures.holdCreateGuest.response201.expiresAt,
    );

    expect(
      holdOwnerHeadersSchema.safeParse(fixtures.bookingCreatePaidGuest.request.headers).success,
    ).toBe(true);
    expect(
      createBookingBodySchema.safeParse(fixtures.bookingCreatePaidGuest.request.body).success,
    ).toBe(true);
    expect(
      bookingCreatedSchema.safeParse(fixtures.bookingCreatePaidGuest.response201).success,
    ).toBe(true);

    expect(
      createBookingBodySchema.safeParse(fixtures.bookingCreateFreeCustomer.request.body).success,
    ).toBe(true);
    expect(
      bookingCreatedSchema.safeParse(fixtures.bookingCreateFreeCustomer.response201).success,
    ).toBe(true);

    expect(
      bookingOwnerHeadersSchema.safeParse({ "X-Booking-Code": fixtures.mockTokens.bookingCode })
        .success,
    ).toBe(true);
    expect(paymentInitiatedSchema.safeParse(fixtures.paymentFlow.initiate201).success).toBe(true);
    expect(simulatePaymentBodySchema.safeParse(fixtures.paymentFlow.simulateRequest).success).toBe(
      true,
    );
    expect(paymentProcessingSchema.safeParse(fixtures.paymentFlow.simulate202).success).toBe(true);

    expect(lookupBookingBodySchema.safeParse(fixtures.guestLookupConfirmed.request).success).toBe(
      true,
    );
    expect(
      guestBookingDetailSchema.safeParse(fixtures.guestLookupConfirmed.response200).success,
    ).toBe(true);

    expect(bookingCancelledSchema.safeParse(fixtures.cancellations.pendingOrFree200).success).toBe(
      true,
    );
    expect(
      bookingCancellationPendingSchema.safeParse(fixtures.cancellations.confirmedPaid202).success,
    ).toBe(true);
    expect(adminCancelBookingBodySchema.safeParse(fixtures.cancellations.adminRequest).success).toBe(
      true,
    );
  });

  it("matches Booking domain rules on orphan seats, server pricing totals, and 120m cancel cutoff", () => {
    const now = new Date(fixtures.meta.baseNow);
    const domainSeats = fixtures.seatMapPaid.seats.map((s) => ({
      seatId: s.id,
      rowLabel: s.rowLabel,
      seatNumber: s.seatNumber,
      segmentNo: s.segmentNo,
      seatKind: s.kind,
      status: s.status,
      holdExpiresAt: s.status === "held" ? fixtures.holdCreateGuest.response201.expiresAt : null,
    }));

    // Selecting A2 with A4 sold creates a new orphan seat at A3 -> throws 409 ORPHAN_SEAT
    expect(() =>
      assertNoNewOrphanSeats(domainSeats, {
        acquireSeatIds: [HANDOFF_IDS.seatA2],
        now,
      }),
    ).toThrowError(/ghế lẻ/);

    // Selecting A2+A3 leaves edge seat A1 open -> allowed (no new orphan)
    expect(() =>
      assertNoNewOrphanSeats(domainSeats, {
        acquireSeatIds: [HANDOFF_IDS.seatA2, HANDOFF_IDS.seatA3],
        now,
      }),
    ).not.toThrow();

    // Server pricing matches handoff paid booking DTO (A1 + B1 + C1 + 2x Combo = 525,000 VND)
    const totals = calculateBookingPricing({
      seats: [
        { seatId: HANDOFF_IDS.seatA1, rowLabel: "A", seatNumber: 1, seatKind: "standard" },
        { seatId: HANDOFF_IDS.seatB1, rowLabel: "B", seatNumber: 1, seatKind: "vip" },
        { seatId: HANDOFF_IDS.seatC1, rowLabel: "C", seatNumber: 1, seatKind: "couple" },
      ],
      priceByKind: new Map([
        ["standard", 95000],
        ["vip", 130000],
        ["couple", 170000],
      ]),
      comboRequests: [{ comboId: HANDOFF_IDS.comboPopcorn, quantity: 2 }],
      combosById: new Map([
        [
          HANDOFF_IDS.comboPopcorn,
          { id: HANDOFF_IDS.comboPopcorn, name: "Combo Bắp Nước", priceVnd: 65000, active: true },
        ],
      ]),
    });
    expect(totals.ticketSubtotalVnd).toBe(395000);
    expect(totals.comboSubtotalVnd).toBe(130000);
    expect(totals.totalVnd).toBe(525000);

    // 120-minute cancellation cutoff
    expect(isWithinCancellationWindow(now, fixtures.meta.showtimePaidStartsAt)).toBe(true);
    expect(isWithinCancellationWindow(now, fixtures.meta.showtimeNearStartsAt)).toBe(false);
  });
});
