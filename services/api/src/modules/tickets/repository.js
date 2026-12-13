import { randomUUID } from "node:crypto";

import { AppError } from "../../../../../packages/server/http.js";
import { ticketIssuedOutboxPayloadSchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";

export const MAX_TICKET_COLLISION_ATTEMPTS = 10;

export function createTicketsRepository(db) {
  const from = (trxOrDb, table) =>
    trxOrDb.withSchema("cinema_core").from(table);

  return {
    /**
     * Inserts a single ticket row with `ON CONFLICT (ticket_public_code) DO NOTHING RETURNING ...`.
     * Retries ONLY when `ticket_public_code` collides (up to 10 total attempts: 1 initial + 9 retries).
     * Never swallows other database constraint errors (e.g. UNIQUE(booking_id, seat_id) or FK errors).
     */
    async insertTicketWithCollisionRetry(
      trx,
      {
        bookingId,
        seatId,
        issuePublicCode,
        maxAttempts = MAX_TICKET_COLLISION_ATTEMPTS,
      },
    ) {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const ticketId = randomUUID();
        const publicCode = issuePublicCode();

        const [inserted] = await from(trx, "tickets")
          .insert({
            id: ticketId,
            booking_id: bookingId,
            seat_id: seatId,
            ticket_public_code: publicCode,
            status: "valid",
          })
          .onConflict("ticket_public_code")
          .ignore()
          .returning([
            "id",
            "booking_id as bookingId",
            "seat_id as seatId",
            "ticket_public_code as ticketPublicCode",
            "status",
          ]);

        if (inserted) {
          return inserted;
        }
      }

      throw new AppError(
        503,
        "TICKET_ISSUANCE_FAILED",
        "Không thể cấp phát mã vé duy nhất sau tối đa 10 lần thử",
      );
    },

    /**
     * Issues one ticket per booked seat inside the caller's DB transaction.
     * Any failure (including 10-attempt collision exhaustion) throws so the caller's transaction rolls back atomically.
     */
    async issueTicketsForBooking(
      trx,
      { bookingId, seats, issuePublicCode, maxAttempts = MAX_TICKET_COLLISION_ATTEMPTS },
    ) {
      const sortedSeats = [...seats].sort((a, b) =>
        a.seatLabel.localeCompare(b.seatLabel) || a.seatId.localeCompare(b.seatId),
      );
      const issued = [];

      for (const seat of sortedSeats) {
        const row = await this.insertTicketWithCollisionRetry(trx, {
          bookingId,
          seatId: seat.seatId,
          issuePublicCode,
          maxAttempts,
        });
        issued.push({
          ...row,
          seatLabel: seat.seatLabel,
        });
      }

      return issued;
    },

    /**
     * Reads all tickets for a booking joined with `booking_seats` labels.
     */
    async findTicketsByBookingId(trxOrDb, bookingId) {
      return from(trxOrDb, "tickets as t")
        .join("booking_seats as bs", function joinBookingSeats() {
          this.on("bs.booking_id", "=", "t.booking_id").andOn(
            "bs.seat_id",
            "=",
            "t.seat_id",
          );
        })
        .where("t.booking_id", bookingId)
        .orderBy([
          { column: "bs.seat_label", order: "asc" },
          { column: "t.id", order: "asc" },
        ])
        .select({
          id: "t.id",
          bookingId: "t.booking_id",
          seatId: "t.seat_id",
          seatLabel: "bs.seat_label",
          ticketPublicCode: "t.ticket_public_code",
          status: "t.status",
        });
    },

    /**
     * Reads tickets by IDs regardless of current status (`valid`/`checked_in`/`void`)
     * for immutable `ticket_issued` email retry payload reconstruction.
     */
    async findTicketsByIds(trxOrDb, ticketIds) {
      if (!ticketIds.length) return [];
      return from(trxOrDb, "tickets")
        .whereIn("id", ticketIds)
        .select({
          id: "id",
          bookingId: "booking_id",
          seatId: "seat_id",
          ticketPublicCode: "ticket_public_code",
          status: "status",
        });
    },

    /**
     * Locks tickets in `ORDER BY id ASC FOR UPDATE` (Database Contract §3.1 step 6),
     * verifies none is already `checked_in`, and voids all remaining `valid` tickets.
     */
    async lockAndVoidTicketsForBooking(trx, bookingId) {
      const locked = await from(trx, "tickets")
        .where({ booking_id: bookingId })
        .orderBy("id", "asc")
        .forUpdate()
        .select({
          id: "id",
          status: "status",
        });

      if (locked.some((ticket) => ticket.status === "checked_in")) {
        throw new AppError(
          409,
          "TICKET_ALREADY_USED",
          "Không thể hủy đơn vì đã có vé được soát tại rạp",
        );
      }

      if (locked.length > 0) {
        await from(trx, "tickets")
          .where({ booking_id: bookingId, status: "valid" })
          .update({ status: "void" });
      }

      return locked;
    },

    /**
     * Inserts an immutable `ticket_issued` outbox record (`kind = 'notification.send'`)
     * inside the confirmation transaction. Never stores raw `qrToken` or raw `bookingCode`.
     */
    async insertTicketIssuedOutbox(trx, { bookingId, recipient, isGuest, tickets, now }) {
      const payload = ticketIssuedOutboxPayloadSchema.parse({
        template: "ticket_issued",
        recipient,
        bookingId,
        isGuest,
        tickets: tickets.map((ticket) => ({
          ticketId: ticket.id,
          seatLabel: ticket.seatLabel,
        })),
      });

      const outboxId = randomUUID();
      const dedupKey = `ticket_issued:${bookingId}`;

      const [inserted] = await from(trx, "outbox_events")
        .insert({
          id: outboxId,
          kind: "notification.send",
          dedup_key: dedupKey,
          payload,
          status: "pending",
          attempts: 0,
          next_attempt_at: now,
          created_at: now,
          last_error_code: null,
        })
        .onConflict(["kind", "dedup_key"])
        .ignore()
        .returning(["id", "kind", "dedup_key as dedupKey", "payload", "status"]);

      return inserted ?? null;
    },

    db,
  };
}
