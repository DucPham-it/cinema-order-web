import { AppError } from "../../../../../packages/server/http.js";
import { ticketIssuedOutboxPayloadSchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";

/**
 * Tickets domain service (N3 scope: issuance, lookup QR derivation, and immutable outbox payload).
 * Check-in (`POST /ticket-check-ins`) and attendees (`GET /operations/showtimes/:id/attendees`)
 * belong strictly to N2's `operations` module.
 */
export function createTicketsService({ repository, credentials }) {
  if (!repository) {
    throw new TypeError("Tickets repository is required");
  }
  if (!credentials) {
    throw new TypeError("Credential crypto helper is required");
  }

  function deriveQrTokenSafely(publicCode) {
    try {
      return credentials.deriveTicketQrToken(publicCode);
    } catch {
      throw new AppError(
        503,
        "SERVICE_UNAVAILABLE",
        "Không thể tái tạo mã vé từ cấu hình bảo mật",
      );
    }
  }

  return {
    /**
     * Formats ticket DTOs for authorized owners (Guest lookup & Customer detail).
     * Returns canonical 8-char `qrToken` ONLY when `bookingStatus === "confirmed"` AND `ticket.status === "valid"`.
     * Returns `qrToken: null` for `checked_in`, `void`, or non-confirmed bookings.
     */
    formatTicketsForOwner(tickets, bookingStatus) {
      return tickets.map((ticket) => ({
        id: ticket.id,
        seatLabel: ticket.seatLabel,
        status: ticket.status,
        qrToken:
          bookingStatus === "confirmed" && ticket.status === "valid"
            ? deriveQrTokenSafely(ticket.ticketPublicCode)
            : null,
      }));
    },

    /**
     * Formats ticket DTOs for Operations (`GET /operations/bookings/:bookingId`).
     * Never exposes `qrToken` or `ticketPublicCode`.
     */
    formatTicketsForOperations(tickets) {
      return tickets.map((ticket) => ({
        id: ticket.id,
        seatLabel: ticket.seatLabel,
        status: ticket.status,
      }));
    },

    /**
     * Atomically issues 1 ticket per booked seat (with max 10 public-code collision attempts)
     * and enqueues the immutable `ticket_issued` outbox snapshot inside the caller's transaction.
     */
    async issueTicketsAndQueueEmail(
      trx,
      { bookingId, recipient, isGuest, seats, now },
    ) {
      const issued = await repository.issueTicketsForBooking(trx, {
        bookingId,
        seats,
        issuePublicCode: () => credentials.issueTicketPublicCode(),
      });

      const outbox = await repository.insertTicketIssuedOutbox(trx, {
        bookingId,
        recipient,
        isGuest,
        tickets: issued,
        now,
      });

      return {
        tickets: issued,
        outbox,
      };
    },

    /**
     * Locks and voids all tickets of a booking inside a cancellation transaction.
     * Throws `409 TICKET_ALREADY_USED` if any ticket is already `checked_in`.
     */
    async lockAndVoidTickets(trx, bookingId) {
      return repository.lockAndVoidTicketsForBooking(trx, bookingId);
    },

    async findTicketsByBookingId(trxOrDb, bookingId) {
      return repository.findTicketsByBookingId(trxOrDb, bookingId);
    },

    /**
     * Reconstructs the immutable Notification REST payload for `ticket_issued`
     * from an `outbox_events` snapshot.
     * Always preserves original `bookingId`, `bookingCode`, `seatLabel`, and canonical `qrToken`
     * across retries even if tickets have later transitioned to `checked_in` or `void`.
     */
    async buildTicketIssuedNotificationRequest(outboxEvent) {
      const snapshot = ticketIssuedOutboxPayloadSchema.parse(outboxEvent.payload);
      const ticketIds = snapshot.tickets.map((t) => t.ticketId);
      const rows = await repository.findTicketsByIds(repository.db, ticketIds);
      const byId = new Map(rows.map((row) => [row.id, row]));

      const ticketsPayload = snapshot.tickets.map((snapTicket) => {
        const row = byId.get(snapTicket.ticketId);
        if (!row) {
          throw new AppError(
            500,
            "INTERNAL_ERROR",
            "Không tìm thấy dữ liệu vé để dựng email phát hành vé",
          );
        }
        return {
          seatLabel: snapTicket.seatLabel,
          qrToken: deriveQrTokenSafely(row.ticketPublicCode),
        };
      });

      const bookingCode = snapshot.isGuest
        ? credentials.issueCredential("booking", snapshot.bookingId).token
        : null;

      return {
        idempotencyKey: outboxEvent.id,
        template: "ticket_issued",
        recipient: snapshot.recipient,
        data: {
          bookingId: snapshot.bookingId,
          bookingCode,
          tickets: ticketsPayload,
        },
      };
    },
  };
}
