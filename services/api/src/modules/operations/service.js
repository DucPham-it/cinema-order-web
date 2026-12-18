import { AppError } from "../../../../../packages/server/http.js";
import { assertCinemaScope } from "../auth/middleware.js";

const CHECK_IN_WINDOW_MS = 30 * 60 * 1000;
const ticketNotFound = () => new AppError(404, "NOT_FOUND", "Không tìm thấy vé");

export function createOperationsService(repository, credentials) {
  return {
    async listAttendees(showtimeId, page, actor) {
      const showtime = await repository.getShowtimeCinema(showtimeId);
      assertCinemaScope(actor, showtime?.cinemaId);
      const result = await repository.listAttendees(showtimeId, page);
      return {
        ...result,
        items: result.items.map(({ contactName, ...item }) => {
          const name = contactName.trim().split(/\s+/u);
          const initial = Array.from(name.pop())[0] ?? "";
          const masked = [...name, `${initial}***`].join(" ");
          return { ...item, contactNameMasked: Array.from(masked).slice(0, 100).join("") };
        }),
      };
    },

    async checkIn(rawToken, actor) {
      const token = credentials.normalizeQrTokenInput(rawToken);
      const publicCode = token.slice(0, 5);
      if (!credentials.verifyTicketSignature(publicCode, token.slice(5))) throw ticketNotFound();

      return repository.withLockedTicket(publicCode, async (record, markCheckedIn) => {
        if (!record || (actor.role !== "admin" && actor.cinemaId !== record.cinemaId)) throw ticketNotFound();
        const { ticket, showtime, booking, now } = record;
        if (ticket.status === "checked_in") throw new AppError(409, "TICKET_ALREADY_USED", "Vé đã được soát");
        if (ticket.status !== "valid" || booking.status !== "confirmed") {
          throw new AppError(409, "TICKET_NOT_VALID", "Vé không hợp lệ để soát");
        }
        const windowOffset = Math.abs(now - showtime.startsAt);
        if (!["on_sale", "started"].includes(showtime.status) || windowOffset > CHECK_IN_WINDOW_MS || now >= showtime.endsAt) {
          throw new AppError(409, "CHECK_IN_WINDOW_CLOSED", "Ngoài thời gian soát vé");
        }
        return markCheckedIn(actor.id);
      });
    },
  };
}
