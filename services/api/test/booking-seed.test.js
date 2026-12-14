import { describe, it, expect } from "vitest";

import {
  createCredentialCrypto,
  verifyCredentialHash,
} from "../src/modules/credentials/crypto.js";
import {
  buildBookingTicketSeedData,
  seedBookingAndTickets,
} from "../src/modules/booking/seed.js";
import {
  CANONICAL_QR_TOKEN_REGEX,
  TICKET_ALPHABET_REGEX,
  ticketIssuedOutboxPayloadSchema,
} from "../../../packages/contracts/schemas/booking-tickets.js";

const testEnv = {
  CORE_CREDENTIAL_KEY: Buffer.alloc(32, 11).toString("base64"),
  TICKET_SECRET: Buffer.alloc(32, 22).toString("base64"),
};

describe("W2-N3-AC04: Booking & Tickets seed module", () => {
  it("fails closed when Core credential secrets are missing", () => {
    expect(() => buildBookingTicketSeedData({ env: {} })).toThrow();
  });

  it("builds consistent holds, bookings, seats, tickets, check-ins, and outbox using N1 helper", () => {
    const data = buildBookingTicketSeedData({
      env: testEnv,
      now: new Date("2026-12-20T10:00:00Z"),
    });
    const crypto = createCredentialCrypto(testEnv);

    // 1. Hold invariants: customer_id XOR guest_secret_hash, guest_session_hash iff guest
    for (const hold of data.seatHolds) {
      const isCustomer = hold.customer_id !== null;
      const isGuest = hold.guest_secret_hash !== null;
      expect(isCustomer).not.toBe(isGuest);
      expect(hold.guest_session_hash !== null).toBe(isGuest);
      expect(hold.version).toBeGreaterThanOrEqual(1);
      expect(hold.create_key.length).toBeGreaterThan(0);
      expect(hold.create_hash).toMatch(/^[0-9a-f]{64}$/);
    }

    // Verify Guest hold credentials match stored hashes
    const activeHoldRow = data.seatHolds.find(
      (h) => h.id === data.credentials.holds.activeGuest.holdId,
    );
    expect(
      verifyCredentialHash(
        data.credentials.holds.activeGuest.holdToken,
        activeHoldRow.guest_secret_hash,
      ),
    ).toBe(true);

    // 2. Booking invariants: booking_code_hash iff guest; total_vnd matches seats + combos
    const statuses = new Set(data.bookings.map((b) => b.status));
    expect(statuses).toEqual(
      new Set([
        "confirmed",
        "pending_payment",
        "payment_failed",
        "expired",
        "cancelled",
        "cancellation_pending",
      ]),
    );

    const freeBooking = data.bookings.find((b) => b.total_vnd === 0);
    expect(freeBooking).toBeDefined();
    expect(freeBooking.status).toBe("confirmed");

    for (const booking of data.bookings) {
      const isGuest = booking.user_id === null;
      expect(booking.booking_code_hash !== null).toBe(isGuest);
      expect(booking.contact_phone).toBeTruthy();

      const seatSum = data.bookingSeats
        .filter((s) => s.booking_id === booking.id)
        .reduce((acc, s) => acc + s.price_vnd, 0);
      const comboSum = data.bookingCombos
        .filter((c) => c.booking_id === booking.id)
        .reduce((acc, c) => acc + c.unit_price_vnd * c.quantity, 0);
      expect(booking.total_vnd).toBe(seatSum + comboSum);
    }

    // Verify Guest booking credentials match stored hashes
    const paidGuestBooking = data.bookings.find(
      (b) => b.id === data.credentials.bookings.paidGuest.bookingId,
    );
    expect(
      verifyCredentialHash(
        data.credentials.bookings.paidGuest.bookingCode,
        paidGuestBooking.booking_code_hash,
      ),
    ).toBe(true);

    // 3. Showtime seats CHECK invariants
    for (const seat of data.showtimeSeats) {
      if (seat.status === "available") {
        expect(seat.hold_id).toBeNull();
        expect(seat.hold_expires_at).toBeNull();
        expect(seat.booking_id).toBeNull();
      } else if (seat.status === "held") {
        expect(seat.hold_id).not.toBeNull();
        expect(seat.hold_expires_at).not.toBeNull();
      } else if (seat.status === "sold") {
        expect(seat.hold_id).toBeNull();
        expect(seat.hold_expires_at).toBeNull();
        expect(seat.booking_id).not.toBeNull();
      }
    }

    // 4. Ticket invariants: 5-char unique ticket_public_code only, valid HMAC derivation
    const publicCodes = data.tickets.map((t) => t.ticket_public_code);
    expect(new Set(publicCodes).size).toBe(publicCodes.length);

    for (const ticket of data.tickets) {
      expect(ticket.ticket_public_code).toMatch(TICKET_ALPHABET_REGEX);
      expect(ticket).not.toHaveProperty("qr_token_hash");
      expect(ticket).not.toHaveProperty("qrToken");

      const derived = data.credentials.tickets[ticket.id].qrToken;
      expect(derived).toMatch(CANONICAL_QR_TOKEN_REGEX);
      expect(derived.startsWith(ticket.ticket_public_code)).toBe(true);
      expect(
        crypto.verifyTicketSignature(ticket.ticket_public_code, derived.slice(5)),
      ).toBe(true);
    }

    // 5. Outbox invariants: immutable ticket_issued payload without raw credentials
    const ticketOutboxes = data.outboxEvents.filter(
      (e) => e.kind === "notification.send",
    );
    expect(ticketOutboxes.length).toBe(3);
    for (const ev of ticketOutboxes) {
      expect(ticketIssuedOutboxPayloadSchema.safeParse(ev.payload).success).toBe(true);
      const serialized = JSON.stringify(ev.payload);
      expect(serialized).not.toContain("qrToken");
      expect(serialized).not.toContain("bookingCode");
    }
  });

  it("inserts all tables in FK dependency order with ON CONFLICT DO NOTHING", async () => {
    const insertedTables = [];

    const mockDb = {
      async transaction(fn) {
        const trx = {
          withSchema(schema) {
            expect(schema).toBe("cinema_core");
            return {
              from(tableName) {
                return {
                  insert(rows) {
                    expect(Array.isArray(rows)).toBe(true);
                    expect(rows.length).toBeGreaterThan(0);
                    return {
                      onConflict() {
                        return {
                          async ignore() {
                            insertedTables.push(tableName);
                          },
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
        return fn(trx);
      },
    };

    await seedBookingAndTickets(mockDb, { env: testEnv });

    expect(insertedTables).toEqual([
      "seat_holds",
      "bookings",
      "showtime_seats",
      "booking_seats",
      "booking_combos",
      "tickets",
      "ticket_check_ins",
      "outbox_events",
    ]);
  });
});
