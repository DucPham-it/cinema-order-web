import { randomUUID } from "node:crypto";
import { AppError } from "../../../../../packages/server/http.js";

const id = (value) => (typeof value === "string" && value.length > 0 ? value : randomUUID());

function moneyRow(row, field) {
  if (!row) return row;
  const value = Number(row[field]);
  if (!Number.isSafeInteger(value)) {
    throw new AppError(500, "INTERNAL_ERROR", "Giá trị tiền vượt giới hạn API");
  }
  return { ...row, [field]: value };
}

export function createCatalogRepository(db) {
  const from = (table) => db.withSchema("cinema_core").from(table);
  const movieColumns = () => [
    "id", "title", "slug", "synopsis", "poster_url as posterUrl", "trailer_url as trailerUrl",
    "duration_minutes as durationMinutes", "age_rating as ageRating", "status",
    db.raw("to_char(??, 'YYYY-MM-DD') as ??", ["release_date", "releaseDate"]),
  ];

  async function writeMovie(operation) {
    try {
      return await db.transaction((trx) => operation((table) => trx.withSchema("cinema_core").from(table)));
    } catch (error) {
      if (error.code === "23503" && error.constraint === "movie_genres_genre_id_fkey") {
        throw new AppError(404, "NOT_FOUND", "Thể loại không tồn tại");
      }
      if (error.code === "23505" && error.constraint === "movie_genres_pkey") {
        throw new AppError(409, "RESOURCE_CONFLICT", "Danh sách thể loại bị trùng");
      }
      if (error.code === "23505" && error.constraint === "movies_slug_key") {
        throw new AppError(409, "RESOURCE_CONFLICT", "Slug phim đã tồn tại");
      }
      throw error;
    }
  }

async function writeCatalog(operation) {
  try {
    return await operation();
  } catch (error) {
    const conflicts = {
      combos_cinema_id_name_key: "Tên combo đã tồn tại trong rạp",
      genres_name_key: "Tên thể loại đã tồn tại",
      auditoriums_cinema_id_name_key: "Tên phòng đã tồn tại trong rạp",
      price_rules_one_active: "Quy tắc giá đang hoạt động đã tồn tại",
    };

    if (
      error.code === "23505" &&
      Object.hasOwn(conflicts, error.constraint)
    ) {
      throw new AppError(
        409,
        "RESOURCE_CONFLICT",
        conflicts[error.constraint],
      );
    }

    const references = [
      "auditoriums_cinema_id_fkey",
      "booking_combos_combo_id_fkey",
      "combos_cinema_id_fkey",
      "movie_genres_genre_id_fkey",
      "movie_genres_movie_id_fkey",
      "posts_movie_id_fkey",
      "price_rules_cinema_id_fkey",
      "showtimes_movie_id_fkey",
      "showtimes_auditorium_id_fkey",
      "seats_auditorium_id_fkey",
      "users_cinema_id_fkey",
    ];

    if (
      error.code === "23503" &&
      references.includes(error.constraint)
    ) {
      throw new AppError(
        409,
        "RESOURCE_REFERENCED",
        "Dữ liệu đang được sử dụng, không thể xóa",
      );
    }

    throw error;
  }
}

  function moviesQuery({ q, genreId, status } = {}) {
    const query = from("movies").whereNot("movies.status", "archived");
    if (q) {
      const pattern = q.replace(/[\\%_]/g, "\\$&");
      query.whereILike("movies.title", `%${pattern}%`);
    }
    if (status) query.where("movies.status", status);
    if (genreId) {
      const genre = from("movie_genres").select("movie_id").where({ genre_id: genreId });
      query.whereIn("movies.id", genre);
    }
    return query;
  }

  async function editPriceRule(ruleId, next) {
    return db.transaction(async trx => {
      const table = name => trx.withSchema("cinema_core").from(name);
      // Opening sales takes a shared lock on each required rule before creating inventory.
      const rule = await table("price_rules").where({ id: ruleId }).forUpdate().first();
      if (!rule) return null;
      const keepsCoverage = next?.active && next.cinemaId === rule.cinema_id
        && next.format === rule.format && next.seatKind === rule.seat_kind;
      if (rule.active && !keepsCoverage) {
        const needed = await table("showtimes as s").join("auditoriums as a", "a.id", "s.auditorium_id")
          .join("showtime_seats as seat", "seat.showtime_id", "s.id")
          .where({ "s.status": "on_sale", "a.cinema_id": rule.cinema_id, "s.format": rule.format, "seat.seat_kind": rule.seat_kind })
          .where("s.starts_at", ">", trx.fn.now()).first("s.id");
        if (needed) throw new AppError(409, "RESOURCE_REFERENCED", "Suất đang mở bán cần giá vé này");
      }
      const target = table("price_rules").where({ id: ruleId });
      if (!next) return target.del();
      await target.update({ cinema_id: next.cinemaId, format: next.format, seat_kind: next.seatKind,
        amount_vnd: next.amountVnd, active: next.active });
      return { id: ruleId, ...next };
    });
  }

  async function paginate(query, columns, sort, page, pageSize, scope) {
    const count = query.clone().count({ total: "*" });
    if (scope) count.havingRaw("exists (?)", [scope]);
    const items = query.select(columns).orderBy(sort).limit(pageSize).offset((page - 1) * pageSize);

    // The count anchors the result even when OFFSET leaves no page rows.
    // Separate subqueries let PostgreSQL plan the count and bounded page independently.
    const rows = await db.from(count.as("page_count"))
      .leftJoin(items.as("page_items"), function () { this.on(db.raw("true")); })
      .select("page_items.*", "page_count.total")
      .orderBy(sort);
    if (!rows.length) return null;

    return {
      items: rows.filter(row => row.id !== null).map(({ total, ...item }) => item),
      pagination: { page, pageSize, total: Number(rows[0].total) },
    };
  }

  async function editLayout(roomIds, operation) {
    try {
      return await db.transaction(async (trx) => {
        const table = (name) => trx.withSchema("cinema_core").from(name);
        const rooms = await table("auditoriums").whereIn("id", roomIds).orderBy("id").forUpdate().pluck("id");
        if (rooms.length !== roomIds.length) throw new AppError(404, "NOT_FOUND", "Phòng chiếu không tồn tại");
        const locked = await table("showtimes").whereIn("auditorium_id", rooms)
          .whereIn("status", ["on_sale", "started"]).where("ends_at", ">", trx.raw("clock_timestamp()")).first("id");
        if (locked) throw new AppError(409, "LAYOUT_LOCKED", "Phòng còn suất đang mở bán hoặc đang chiếu");
        return operation(table);
      });
    } catch (error) {
      if (error.code === "23505") throw new AppError(409, "RESOURCE_CONFLICT", "Vị trí ghế đã tồn tại");
      if (error.code === "23503") throw new AppError(409, "RESOURCE_REFERENCED", "Ghế đã được tham chiếu");
      throw error;
    }
  }

  function showtimesQuery({ movieId, cinemaId, format, date, fromTime, toTime } = {}) {
    const query = from("showtimes as s")
      .join("auditoriums as a", "a.id", "s.auditorium_id")
      .join("cinemas as c", "c.id", "a.cinema_id")
      .where({ "s.status": "on_sale", "a.status": "active", "c.status": "active" })
      .where("s.starts_at", ">", db.fn.now());
    if (movieId) query.where("s.movie_id", movieId);
    if (cinemaId) query.where("a.cinema_id", cinemaId);
    if (format) query.where("s.format", format);
    if (date) {
      const fromTimeIso = new Date(`${date}T${fromTime ?? "00:00"}:00+07:00`);
      const until = toTime
        ? new Date(`${date}T${toTime}:00+07:00`)
        : new Date(Date.parse(`${date}T00:00:00+07:00`) + 86_400_000);
      query.where("s.starts_at", ">=", fromTimeIso).where("s.starts_at", "<", until);
    }
    return query;
  }

  const showtimeColumns = {
    id: "s.id",
    movieId: "s.movie_id",
    cinemaId: "a.cinema_id",
    auditoriumId: "s.auditorium_id",
    startsAt: "s.starts_at",
    endsAt: "s.ends_at",
    format: "s.format",
    status: "s.status",
  };

  /* ---------------- existing public catalog ---------------- */

  return {
    listMovies(filters) {
      return paginate(moviesQuery(filters), {
        id: "id", title: "title", posterUrl: "poster_url", status: "status",
      }, ["title", "id"], filters.page, filters.pageSize);
    },
    suggestMovies(q, pageSize) {
      return moviesQuery({ q }).select("id", "title").orderBy(["title", "id"]).limit(pageSize);
    },
    movieById(id) {
      const genres = from("movie_genres").select("genre_id").whereColumn("movie_id", "movies.id").orderBy("genre_id");
      return moviesQuery().where("movies.id", id).first({
        id: "id", title: "title", slug: "slug", synopsis: "synopsis",
        posterUrl: "poster_url", trailerUrl: "trailer_url", durationMinutes: "duration_minutes",
        ageRating: "age_rating", status: "status", genreIds: db.raw("array(?)", [genres]),
      });
    },
    listGenres({ page, pageSize }) {
      return paginate(from("genres"), ["id", "name"], ["name", "id"], page, pageSize);
    },
    listCinemas({ page, pageSize }) {
      return paginate(from("cinemas").where({ status: "active" }),
        ["id", "name", "address"], ["name", "id"], page, pageSize);
    },
    async listCombos(cinemaId, { page, pageSize }) {
      const cinema = from("cinemas").where({ id: cinemaId, status: "active" }).select("id");
      const result = await paginate(from("combos").where({ cinema_id: cinemaId, active: true }),
        { id: "id", name: "name", priceVnd: "price_vnd" }, ["name", "id"], page, pageSize, cinema);
      if (!result) return null;
      result.items = result.items.map(({ priceVnd, ...combo }) => ({ ...combo, priceVnd: Number(priceVnd) }));
      return result;
    },
    listShowtimes(filters) {
      return paginate(showtimesQuery(filters), showtimeColumns, ["startsAt", "id"], filters.page, filters.pageSize);
    },
    showtimeById(id) {
      return showtimesQuery().where("s.id", id).first({ ...showtimeColumns, auditoriumName: "a.name" });
    },
    async showtimeSeats(showtimeId) {
      const rows = await showtimesQuery().where("s.id", showtimeId)
        .leftJoin("showtime_seats as stock", "stock.showtime_id", "s.id")
        .leftJoin("price_rules as price", function () {
          this.on("price.seat_kind", "=", "stock.seat_kind")
            .andOn("price.cinema_id", "=", "a.cinema_id")
            .andOn("price.format", "=", "s.format")
            .andOn("price.active", "=", db.raw("?", [true]));
        })
        .orderBy(["stock.row_label", "stock.segment_no", "stock.seat_number"])
        .select({
          id: "stock.seat_id", kind: "stock.seat_kind", x: "stock.x", y: "stock.y", priceVnd: "price.amount_vnd",
          rowLabel: "stock.row_label", seatNumber: "stock.seat_number", segmentNo: "stock.segment_no",
          label: db.raw("concat(??, ??)", ["stock.row_label", "stock.seat_number"]),
          status: db.raw("case when ?? = ? and ?? <= now() then ? else ?? end",
            ["stock.status", "held", "stock.hold_expires_at", "available", "stock.status"]),
        });
      if (!rows.length) return null;
      const seats = rows[0].id === null ? [] : rows.map(({ priceVnd, ...seat }) =>
        ({ ...seat, priceVnd: priceVnd === null ? null : Number(priceVnd) }));
      return { showtimeId, seats };
    },

    /* ---------------- admin CRUD: cinemas ---------------- */
    async listCinemasAdmin({ page = 1, pageSize = 20, status, q } = {}) {
      let query = from("cinemas");
      if (status) query.where("status", status);
      if (q) {
        const pattern = q.replace(/[\\%_]/g, "\\$&");
        query.whereILike("name", `%${pattern}%`);
      }
      return paginate(query, ["id", "name", "address", "status"], ["name", "id"], page, pageSize);
    },
    async getCinemaAdmin(cinemaId) {
      return from("cinemas").where({ id: cinemaId }).first(["id", "name", "address", "status"]);
    },
    async createCinema({ name, address, status }) {
      const insertId = id();
      await from("cinemas").insert({ id: insertId, name, address, status });
      return { id: insertId, name, address, status };
    },
    async updateCinema(cinemaId, { name, address, status }) {
      return db.transaction(async (trx) => {
        const table = (name) => trx.withSchema("cinema_core").from(name);
        const changed = await table("cinemas").where({ id: cinemaId }).update({ name, address, status });
        if (!changed) return null;
        if (status === "inactive") {
          const upcoming = await table("showtimes as s").join("auditoriums as a", "a.id", "s.auditorium_id")
            .where("a.cinema_id", cinemaId).whereIn("s.status", ["draft", "on_sale", "started"]).first("s.id");
          if (upcoming) throw new AppError(409, "RESOURCE_REFERENCED", "Rạp còn suất chiếu chưa hoàn tất");
        }
        return { id: cinemaId, name, address, status };
      });
    },
    async deleteCinema(cinemaId) {
      return writeCatalog(async () => Boolean(await from("cinemas").where({ id: cinemaId }).del()));
    },

    /* ---------------- admin CRUD: auditoriums ---------------- */
    async listAuditoriumsAdmin({ page = 1, pageSize = 20, cinemaId, status } = {}) {
      let query = from("auditoriums");
      if (cinemaId) query.where("cinema_id", cinemaId);
      if (status) query.where("status", status);
      return paginate(query, ["id", "cinema_id as cinemaId", "name", "status"], ["name", "id"], page, pageSize);
    },
    async getAuditoriumAdmin(auditoriumId) {
      return from("auditoriums").where({ id: auditoriumId }).first(["id", "cinema_id as cinemaId", "name", "status"]);
    },
    async createAuditorium({ cinemaId, name, status }) {
      const insertId = id();
      await from("auditoriums").insert({ id: insertId, cinema_id: cinemaId, name, status });
      return { id: insertId, cinemaId, name, status };
    },
    async updateAuditorium(auditoriumId, { cinemaId, name, status }) {
      try {
        return await db.transaction(async (trx) => {
          const table = (name) => trx.withSchema("cinema_core").from(name);
          const room = await table("auditoriums").where({ id: auditoriumId }).forUpdate().first("cinema_id");
          if (!room) return null;
          const cinema = await table("cinemas").where({ id: cinemaId }).forShare().first("status");
          if (!cinema) throw new AppError(404, "NOT_FOUND", "Không tìm thấy rạp chiếu");
          if (cinema.status !== "active") throw new AppError(409, "RESOURCE_INACTIVE", "Rạp chưa hoạt động");

          const moved = room.cinema_id !== cinemaId;
          if (moved || status === "inactive") {
            const sessions = table("showtimes").where({ auditorium_id: auditoriumId });
            if (!moved) sessions.whereIn("status", ["draft", "on_sale", "started"]);
            if (await sessions.first("id")) throw new AppError(409, "RESOURCE_REFERENCED", "Phòng đã có suất chiếu");
          }
          await table("auditoriums").where({ id: auditoriumId }).update({ cinema_id: cinemaId, name, status });
          return { id: auditoriumId, cinemaId, name, status };
        });
      } catch (error) {
        if (error.code === "23505" && error.constraint === "auditoriums_cinema_id_name_key") {
          throw new AppError(409, "RESOURCE_CONFLICT", "Tên phòng đã tồn tại trong rạp");
        }
        throw error;
      }
    },
    async deleteAuditorium(auditoriumId) {
      return writeCatalog(async () => Boolean(await from("auditoriums").where({ id: auditoriumId }).del()));
    },

    /* ---------------- admin CRUD: seats ---------------- */
    async listSeatsAdmin({ page = 1, pageSize = 20, auditoriumId, kind, isActive } = {}) {
      let query = from("seats");
      if (auditoriumId) query.where("auditorium_id", auditoriumId);
      if (kind) query.where("kind", kind);
      if (isActive !== undefined) query.where("is_active", isActive);
      return paginate(query, ["id", "auditorium_id as auditoriumId", "row_label as rowLabel", "seat_number as seatNumber", "segment_no as segmentNo", "kind", "x", "y", "is_active as isActive"],
        ["rowLabel", "seatNumber", "id"], page, pageSize);
    },
    async getSeatAdmin(seatId) {
      return from("seats").where({ id: seatId }).first([
        "id", "auditorium_id as auditoriumId", "row_label as rowLabel", "seat_number as seatNumber",
        "segment_no as segmentNo", "kind", "x", "y", "is_active as isActive",
      ]);
    },
    async createSeat({ auditoriumId, rowLabel, seatNumber, segmentNo, kind, x, y, isActive }) {
      const insertId = id();
      return editLayout([auditoriumId], async (table) => {
        await table("seats").insert({
          id: insertId, auditorium_id: auditoriumId, row_label: rowLabel, seat_number: seatNumber,
          segment_no: segmentNo, kind, x, y, is_active: isActive,
        });
        return { id: insertId, auditoriumId, rowLabel, seatNumber, segmentNo, kind, x, y, isActive };
      });
    },
    async updateSeat(seatId, { auditoriumId, rowLabel, seatNumber, segmentNo, kind, x, y, isActive }) {
      const current = await from("seats").where({ id: seatId }).first("auditorium_id");
      if (!current) return null;
      return editLayout([...new Set([current.auditorium_id, auditoriumId])], async (table) => {
        const changed = await table("seats").where({ id: seatId, auditorium_id: current.auditorium_id }).update({
          auditorium_id: auditoriumId, row_label: rowLabel, seat_number: seatNumber,
          segment_no: segmentNo, kind, x, y, is_active: isActive,
        });
        if (!changed) return null;
        return { id: seatId, auditoriumId, rowLabel, seatNumber, segmentNo, kind, x, y, isActive };
      });
    },
    async deleteSeat(seatId) {
      const current = await from("seats").where({ id: seatId }).first("auditorium_id");
      if (!current) return false;
      return editLayout([current.auditorium_id], async (table) =>
        Boolean(await table("seats").where({ id: seatId, auditorium_id: current.auditorium_id }).del()));
    },

    /* ---------------- admin CRUD: genres ---------------- */
    async listGenresAdmin({ page = 1, pageSize = 20 } = {}) {
      return paginate(from("genres"), ["id", "name"], ["name", "id"], page, pageSize);
    },
    async getGenreAdmin(genreId) {
      return from("genres").where({ id: genreId }).first(["id", "name"]);
    },
    async createGenre({ name }) {
      const insertId = id();
      await from("genres").insert({ id: insertId, name });
      return { id: insertId, name };
    },
    async updateGenre(genreId, { name }) {
      const exists = await from("genres").where({ id: genreId }).first("id");
      if (!exists) return null;
      await from("genres").where({ id: genreId }).update({ name });
      return { id: genreId, name };
    },
    async deleteGenre(genreId) {
      return writeCatalog(async () => Boolean(await from("genres").where({ id: genreId }).del()));
    },

    /* ---------------- admin CRUD: movies ---------------- */
    async listMoviesAdmin({ page = 1, pageSize = 20, status } = {}) {
      let query = from("movies");
      if (status) query.where("status", status);
      const genres = from("movie_genres").select("genre_id").whereColumn("movie_id", "movies.id").orderBy("genre_id");
      return paginate(query, [...movieColumns(), db.raw("array(?) as ??", [genres, "genreIds"])],
        ["title", "id"], page, pageSize);
    },
    async getMovieAdmin(movieId) {
      const movie = await from("movies").where({ id: movieId }).first(movieColumns());
      if (!movie) return null;
      const genreIds = await from("movie_genres").where({ movie_id: movieId }).orderBy("genre_id").pluck("genre_id");
      return { ...movie, genreIds };
    },
    async createMovie({ title, slug, synopsis, posterUrl, durationMinutes, ageRating, releaseDate, genreIds, status, trailerUrl = null }) {
      const insertId = id();
      return writeMovie(async (table) => {
        await table("movies").insert({
          id: insertId, title, slug, synopsis, poster_url: posterUrl, trailer_url: trailerUrl,
          duration_minutes: durationMinutes, age_rating: ageRating, release_date: releaseDate, status,
        });
        if (genreIds.length) {
          await table("movie_genres").insert(genreIds.map((genreId) => ({ movie_id: insertId, genre_id: genreId })));
        }
        return { id: insertId, title, slug, synopsis, posterUrl, trailerUrl, durationMinutes, ageRating, releaseDate, genreIds, status };
      });
    },
    async updateMovie(movieId, { title, slug, synopsis, posterUrl, durationMinutes, ageRating, releaseDate, genreIds, status, trailerUrl }) {
      return writeMovie(async (table) => {
        const [movie] = await table("movies").where({ id: movieId }).update({
          title, slug, synopsis, poster_url: posterUrl, trailer_url: trailerUrl,
          duration_minutes: durationMinutes, age_rating: ageRating, release_date: releaseDate, status,
        }).returning(movieColumns());
        if (!movie) return null;
        if (status === "archived") {
          const unfinished = await table("showtimes").where({ movie_id: movieId })
            .whereIn("status", ["draft", "on_sale", "started"]).first("id");
          if (unfinished) throw new AppError(409, "RESOURCE_REFERENCED", "Phim còn suất chiếu chưa hoàn tất");
        }
        if (genreIds !== undefined) {
          await table("movie_genres").where({ movie_id: movieId }).del();
          if (genreIds.length) {
            await table("movie_genres").insert(genreIds.map((genreId) => ({ movie_id: movieId, genre_id: genreId })));
          }
        }
        movie.genreIds = await table("movie_genres").where({ movie_id: movieId }).orderBy("genre_id").pluck("genre_id");
        return movie;
      });
    },
    async deleteMovie(movieId) {
      return writeCatalog(async () => Boolean(await from("movies").where({ id: movieId }).del()));
    },

    /* ---------------- admin CRUD: price rules ---------------- */
    async listPriceRulesAdmin({ page = 1, pageSize = 20, cinemaId, format, seatKind, active } = {}) {
      let query = from("price_rules");
      if (cinemaId) query.where("cinema_id", cinemaId);
      if (format) query.where("format", format);
      if (seatKind) query.where("seat_kind", seatKind);
      if (active !== undefined) query.where("active", active);
      const result = await paginate(query, ["id", "cinema_id as cinemaId", "format", "seat_kind as seatKind", "amount_vnd as amountVnd", "active"], ["format", "seatKind", "id"], page, pageSize);
      return { ...result, items: result.items.map(row => moneyRow(row, "amountVnd")) };
    },
    async getPriceRuleAdmin(priceRuleId) {
      const row = await from("price_rules").where({ id: priceRuleId }).first([
        "id", "cinema_id as cinemaId", "format", "seat_kind as seatKind", "amount_vnd as amountVnd", "active",
      ]);
      return moneyRow(row, "amountVnd");
    },
    async createPriceRule({ cinemaId, format, seatKind, amountVnd, active }) {
      const insertId = id();
      await from("price_rules").insert({ id: insertId, cinema_id: cinemaId, format, seat_kind: seatKind, amount_vnd: amountVnd, active });
      return { id: insertId, cinemaId, format, seatKind, amountVnd, active };
    },
    updatePriceRule: editPriceRule,
    async deletePriceRule(priceRuleId) {
      return Boolean(await editPriceRule(priceRuleId));
    },

    /* ---------------- admin CRUD: combos ---------------- */
    async listCombosAdmin({ page = 1, pageSize = 20, cinemaId, active } = {}) {
      let query = from("combos");
      if (cinemaId) query.where("cinema_id", cinemaId);
      if (active !== undefined) query.where("active", active);
      const result = await paginate(query, ["id", "cinema_id as cinemaId", "name", "price_vnd as priceVnd", "active"], ["name", "id"], page, pageSize);
      return { ...result, items: result.items.map(row => moneyRow(row, "priceVnd")) };
    },
    async getComboAdmin(comboId) {
      const row = await from("combos").where({ id: comboId }).first(["id", "cinema_id as cinemaId", "name", "price_vnd as priceVnd", "active"]);
      return moneyRow(row, "priceVnd");
    },
    async createCombo({ cinemaId, name, priceVnd, active }) {
      return writeCatalog(async () => {
        const insertId = id();

        await from("combos").insert({
          id: insertId,
          cinema_id: cinemaId,
          name,
          price_vnd: priceVnd,
          active,
        });

        return { id: insertId, cinemaId, name, priceVnd, active };
      });
    },
    async updateCombo(comboId, { cinemaId, name, priceVnd, active }) {
      return writeCatalog(() => db.transaction(async trx => {
        const table = name => trx.withSchema("cinema_core").from(name);

        const combo = await table("combos")
          .where({ id: comboId })
          .forUpdate()
          .first("cinema_id");

        if (!combo) return null;

        if (
          cinemaId !== combo.cinema_id &&
          await table("booking_combos")
            .where({ combo_id: comboId })
            .first("booking_id")
        ) {
          throw new AppError(
            409,
            "RESOURCE_REFERENCED",
            "Combo đã được đặt nên không thể chuyển rạp",
          );
        }

        await table("combos")
          .where({ id: comboId })
          .update({
            cinema_id: cinemaId,
            name,
            price_vnd: priceVnd,
            active,
          });

        return { id: comboId, cinemaId, name, priceVnd, active };
      }));
    },
    async deleteCombo(comboId) {
      return writeCatalog(async () => {
        const deleted = await from("combos")
          .where({ id: comboId })
          .del();

        return Boolean(deleted);
      });
    },
  };
}
