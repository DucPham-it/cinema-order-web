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
    async listShowtimesAdmin({ page = 1, pageSize = 20, movieId, cinemaId, auditoriumId, status, format, q } = {}) {
      let query = from("showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .join("movies as m", "m.id", "s.movie_id");
      if (movieId) query.where("s.movie_id", movieId);
      if (cinemaId) query.where("c.id", cinemaId);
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
        .andWhere("s.ends_at", ">", startsAt);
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

    async changeStatus(showtimeId, status) {
      await from("showtimes").where({ id: showtimeId }).update({ status });
    },

    async deleteShowtimeRows(showtimeId) {
      await from("showtime_seats").where({ showtime_id: showtimeId }).del();
      await from("showtimes").where({ id: showtimeId }).del();
    },

    async createSeatSnapshot(showtimeId, auditoriumId) {
      const seats = await from("seats")
        .where({ auditorium_id: auditoriumId, is_active: true })
        .select("id as seat_id");
      if (seats.length === 0) return;
      await from("showtime_seats").insert(
        seats.map((seat) => ({
          showtime_id: showtimeId, seat_id: seat.seat_id, auditorium_id: auditoriumId, status: "available",
        }))
      );
    },
  };
}
