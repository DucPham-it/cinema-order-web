const FIFTEEN_MIN_MS = 15 * 60 * 1000;

export function createShowtimesRepository(db) {
  const from = (table) => db.withSchema("cinema_core").from(table);

  async function paginate(query, columns, sort, page, pageSize) {
    const [{ count }] = await query.clone().count({ count: "*" });
    const items = await query.select(columns).orderBy(sort).limit(pageSize).offset((page - 1) * pageSize);
    return { items, pagination: { page, pageSize, total: Number(count) } };
  }

  return {
    withTransaction(operation) {
      return db.transaction((trx) => operation(createShowtimesRepository(trx)));
    },

    withLockedShowtime(showtimeId, operation) {
      return db.transaction(async (trx) => {
        const showtime = await trx.withSchema("cinema_core").from("showtimes")
          .where({ id: showtimeId })
          .forUpdate()
          .first({
            id: "id", movieId: "movie_id", auditoriumId: "auditorium_id",
            format: "format", status: "status", startsAt: "starts_at", endsAt: "ends_at",
          });
        return operation(showtime, createShowtimesRepository(trx));
      });
    },

    async getCurrentTime() {
      const { rows: [{ now }] } = await db.raw("SELECT clock_timestamp() AS now");
      return now;
    },

    async listShowtimesAdmin({ page = 1, pageSize = 20, movieId, cinemaId, auditoriumId, date, status, format, q } = {}) {
      let query = from("showtimes as s")
        .join("auditoriums as a", "a.id", "s.auditorium_id")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .join("movies as m", "m.id", "s.movie_id");
      if (movieId) query.where("s.movie_id", movieId);
      if (cinemaId) query.where("c.id", cinemaId);
      if (auditoriumId) query.where("a.id", auditoriumId);
      if (date) {
        query.whereRaw(
          "s.starts_at >= (?::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AND s.starts_at < ((?::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')",
          [date, date],
        );
      }
      if (status) query.where("s.status", status);
      if (format) query.where("s.format", format);
      if (q) {
        const pattern = q.replace(/[\\%_]/g, "\\$&");
        query.whereILike("m.title", `%${pattern}%`);
      }
      return paginate(query, {
        id: "s.id", movieId: "s.movie_id", cinemaId: "c.id", auditoriumId: "a.id", auditoriumName: "a.name",
        startsAt: "s.starts_at", endsAt: "s.ends_at", format: "s.format", status: "s.status",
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
      // Serialize eligibility checks with a concurrent movie archive.
      return from("movies").where({ id: movieId }).forShare().first([
        "id", "duration_minutes as durationMinutes", "status",
      ]);
    },

    async getAuditorium(auditoriumId, lock = false) {
      const query = from("auditoriums as a")
        .join("cinemas as c", "c.id", "a.cinema_id")
        .where("a.id", auditoriumId);
      if (lock) query.forShare();
      return query.first({
        id: "a.id", cinemaId: "c.id", cinemaStatus: "c.status",
        auditoriumName: "a.name", auditoriumStatus: "a.status",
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

    async transitionShowtime(showtimeId, { auditoriumId, format }, cinemaId, status) {
      if (status === "on_sale") {
        const seats = await from("seats")
          .where({ auditorium_id: auditoriumId, is_active: true })
          .orderBy("id")
          .forShare()
          .select({
            seat_id: "id", row_label: "row_label", seat_number: "seat_number",
            segment_no: "segment_no", seat_kind: "kind", x: "x", y: "y",
          });
        if (seats.length === 0) return "no-seats";
        const seatKinds = [...new Set(seats.map((seat) => seat.seat_kind))];
        const prices = await from("price_rules")
          .where({ cinema_id: cinemaId, format, active: true })
          .whereIn("seat_kind", seatKinds)
          .where("amount_vnd", ">=", 0)
          .orderBy("seat_kind")
          .forShare()
          .pluck("seat_kind");
        if (prices.length !== seatKinds.length) return "no-prices";

        await from("showtime_seats").insert(seats.map((seat) => ({
          showtime_id: showtimeId, seat_id: seat.seat_id, auditorium_id: auditoriumId,
          row_label: seat.row_label, seat_number: seat.seat_number, segment_no: seat.segment_no,
          seat_kind: seat.seat_kind, x: seat.x, y: seat.y, status: "available",
        })));
      }

      await from("showtimes").where({ id: showtimeId }).update({ status });
    },
    async deleteShowtimeRows(showtimeId) {
      await from("showtime_seats").where({ showtime_id: showtimeId }).del();
      await from("showtimes").where({ id: showtimeId }).del();
    },

  };
}
