import { randomUUID } from "node:crypto";

const FIFTEEN_MIN_MS = 15 * 60 * 1000;

export function createShowtimesRepository(db) {
  const from = (table) => db.withSchema("cinema_core").from(table);

  async function paginate(query, columns, sort, page, pageSize) {
    const [{ count }] = await query.clone().count({ count: "*" });
    const items = await query.select(columns).orderBy(sort).limit(pageSize).offset((page - 1) * pageSize);
    return { items, pagination: { page, pageSize, total: Number(count) } };
  }

  return {
    async listShowtimesAdmin({ page = 1, pageSize = 20, movieId, cinemaId, auditoriumId, date, status, format, q } = {}) {
      let query = from("showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .join("movies as m", "m.id", "s.movie_id");
      if (movieId) query.where("s.movie_id", movieId);
      if (cinemaId) query.where("c.id", cinemaId);
      if (date) {
        query.whereRaw(
          "(s.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?::date",
          [date],
        );
      }
      if (auditoriumId) query.where("a.id", auditoriumId);
      if (status) query.where("s.status", status);
      if (format) query.where("s.format", format);
      if (q) {
        const pattern = q.replace(/[\\%_]/g, "\\$&");
        query.whereILike("m.title", `%${pattern}%`);
      }
      return paginate(query, {
        id: "s.id", movieId: "s.movie_id", cinemaId: "c.id", auditoriumId: "a.id",
        startsAt: "s.starts_at", endsAt: "s.ends_at", format: "s.format", status: "s.status",
        movieTitle: "m.title", cinemaName: "c.name", auditoriumName: "a.name",
      }, ["s.starts_at", "s.id"], page, pageSize);
    },

    async getShowtimeAdmin(showtimeId) {
      return from("showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .join("movies as m", "m.id", "s.movie_id")
        .where("s.id", showtimeId)
        .first({
          id: "s.id", movieId: "s.movie_id", cinemaId: "c.id", auditoriumId: "a.id",
          startsAt: "s.starts_at", endsAt: "s.ends_at", format: "s.format", status: "s.status",
          movieTitle: "m.title", cinemaName: "c.name", auditoriumName: "a.name",
        });
    },

    async getMovie(movieId) {
      return from("movies").where({ id: movieId }).first([
        "id", "duration_minutes as durationMinutes", "status",
      ]);
    },

    async getAuditorium(auditoriumId) {
      return from("auditoriums as a")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .where("a.id", auditoriumId)
        .first({
          id: "a.id", cinemaId: "c.id", cinemaStatus: "c.status",
          auditoriumStatus: "a.status",
        });
    },

    /* Same-auditorium overlap, respecting the 15-minute room turnover buffer. */
    async findOverlappingShowtime(auditoriumId, startsAt, endsAt, excludeId = null) {
      const until = new Date(new Date(endsAt).getTime() + FIFTEEN_MIN_MS);
      let query = from("showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .where("a.id", auditoriumId)
        .where("s.status", "<>", "cancelled")
        .where("s.starts_at", "<", until)
        .andWhere("s.occupied_until", ">", startsAt);
      if (excludeId) query.whereNot("s.id", excludeId);
      return query.first(["s.id", "s.starts_at", "s.ends_at", "s.status"]);
    },

    async countBookings(showtimeId) {
      const [{ count }] = await from("bookings").where({ showtime_id: showtimeId }).count({ count: "*" });
      return Number(count);
    },

    async insertShowtime({ id, movieId, auditoriumId, startsAt, endsAt, format, status }) {
      await from("showtimes").insert({
        id, movie_id: movieId, auditorium_id: auditoriumId, starts_at: startsAt,
        ends_at: endsAt, format, status,
      });
    },

    async updateShowtime(showtimeId, { movieId, auditoriumId, startsAt, endsAt, format }) {
      await from("showtimes").where({ id: showtimeId }).update({
        movie_id: movieId, auditorium_id: auditoriumId, starts_at: startsAt, ends_at: endsAt, format,
      });
    },

    async transitionShowtime(showtimeId, expectedStatus, status) {
      return db.transaction(async (trx) => {
        const fromTransaction = (table) => trx.withSchema("cinema_core").from(table);
        const showtime = await fromTransaction("showtimes")
          .where({ id: showtimeId })
          .forUpdate()
          .first(["status", "auditorium_id"]);
        if (!showtime || showtime.status !== expectedStatus) return false;

        if (status === "on_sale") {
          const seats = await fromTransaction("seats")
            .where({ auditorium_id: showtime.auditorium_id, is_active: true })
            .select({
              seat_id: "id", row_label: "row_label", seat_number: "seat_number",
              segment_no: "segment_no", seat_kind: "kind", x: "x", y: "y",
            });
          if (seats.length === 0) {
            return "no-seats";
          }
          await fromTransaction("showtime_seats").insert(seats.map((seat) => ({
            showtime_id: showtimeId, seat_id: seat.seat_id, auditorium_id: showtime.auditorium_id,
            row_label: seat.row_label, seat_number: seat.seat_number, segment_no: seat.segment_no,
            seat_kind: seat.seat_kind, x: seat.x, y: seat.y, status: "available",
          })));
        }

        await fromTransaction("showtimes").where({ id: showtimeId }).update({ status });
        return true;
      });
    },

    async deleteShowtimeRows(showtimeId) {
      await from("showtime_seats").where({ showtime_id: showtimeId }).del();
      await from("showtimes").where({ id: showtimeId }).del();
    },

  };
}
