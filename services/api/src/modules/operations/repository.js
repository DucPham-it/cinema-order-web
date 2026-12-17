export function createOperationsRepository(db) {
  const from = (context, table) => context.withSchema("cinema_core").from(table);
  const activeTickets = ["valid", "checked_in"];

  return {
    getShowtimeCinema(showtimeId) {
      return from(db, "showtimes as s").join("auditoriums as a", "a.id", "s.auditorium_id")
        .where("s.id", showtimeId).first({ cinemaId: "a.cinema_id" });
    },

    async listAttendees(showtimeId, { page, pageSize }) {
      const query = from(db, "tickets as t").join("bookings as b", "b.id", "t.booking_id")
        .where("b.showtime_id", showtimeId).whereIn("t.status", activeTickets);
      const [{ count }] = await query.clone().count("* as count");
      const items = await query
        .join("booking_seats as bs", function () {
          this.on("bs.booking_id", "=", "t.booking_id").andOn("bs.seat_id", "=", "t.seat_id");
        })
        .leftJoin("ticket_check_ins as ci", "ci.ticket_id", "t.id")
        .select({
          ticketId: "t.id", seatLabel: "bs.seat_label", status: "t.status",
          contactName: "b.contact_name", checkedInAt: "ci.checked_in_at",
        })
        .orderBy(["bs.seat_label", "t.id"]).limit(pageSize).offset((page - 1) * pageSize);
      return { items, pagination: { page, pageSize, total: Number(count) } };
    },

    async withLockedTicket(publicCode, operation) {
      return db.transaction(async (trx) => {
        const table = (name) => from(trx, name);
        const target = await table("tickets as t").join("bookings as b", "b.id", "t.booking_id")
          .where("t.ticket_public_code", publicCode).first({
            ticketId: "t.id", bookingId: "b.id", showtimeId: "b.showtime_id",
          });
        if (!target) return operation();

        // Follow Booking cancellation's lock order and reread all eligibility under the locks.
        const showtime = await table("showtimes").where({ id: target.showtimeId }).forUpdate()
          .first({ auditoriumId: "auditorium_id", startsAt: "starts_at", endsAt: "ends_at", status: "status" });
        if (!showtime) return operation();
        const room = await table("auditoriums").where({ id: showtime.auditoriumId }).forShare().first("cinema_id");
        const booking = await table("bookings").where({ id: target.bookingId, showtime_id: target.showtimeId })
          .forUpdate().first("status");
        const ticket = await table("tickets").where({
          id: target.ticketId, booking_id: target.bookingId, ticket_public_code: publicCode,
        }).forUpdate().first("id", "seat_id", "status");
        if (!room || !booking || !ticket) return operation();

        const seat = await table("booking_seats")
          .where({ booking_id: target.bookingId, seat_id: ticket.seat_id }).first("seat_label");
        const { rows: [{ now }] } = await trx.raw("SELECT clock_timestamp() AS now");
        return operation({
          ticket, booking, showtime, cinemaId: room.cinema_id, now, seatLabel: seat.seat_label,
        }, async (staffId) => {
          await table("ticket_check_ins").insert({ ticket_id: ticket.id, staff_id: staffId, checked_in_at: now });
          await table("tickets").where({ id: ticket.id }).update({ status: "checked_in" });
          return { ticketId: ticket.id, seatLabel: seat.seat_label, checkedInAt: now };
        });
      });
    },
  };
}
