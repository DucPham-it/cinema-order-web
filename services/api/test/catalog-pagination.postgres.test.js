import { randomUUID } from "node:crypto";
import { Router } from "express";
import knex from "knex";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createCatalogRepository } from "../src/modules/catalog/repository.js";
import { createMovieBenchmarkRouter } from "../src/modules/catalog/benchmark.js";
import { createCatalogAdminRouter, createCatalogRouter } from "../src/modules/catalog/routes.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol)
    || !["localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.endsWith("_test")) {
    throw new Error("Use a dedicated local PostgreSQL test database");
  }
}

describe.skipIf(!databaseUrl)("Catalog pagination on PostgreSQL and HTTP", () => {
  const cinemaId = randomUUID();
  const emptyCinemaId = randomUUID();
  const inactiveCinemaId = randomUUID();
  const auditoriumId = randomUUID();
  const genreId = randomUUID();
  const movieIds = [randomUUID(), randomUUID(), randomUUID(), randomUUID()].sort();
  const showtimeIds = [randomUUID(), randomUUID()].sort();
  const marker = "Pagination %_ " + randomUUID();
  let db;
  let trx;
  let app;

  beforeAll(async () => {
    db = knex({ client: "pg", connection: databaseUrl });
    trx = await db.transaction();
    const from = table => trx.withSchema("cinema_core").from(table);
    await from("cinemas").insert([
      { id: cinemaId, name: marker, address: "Test", status: "active" },
      { id: emptyCinemaId, name: marker + " empty", address: "Test", status: "active" },
      { id: inactiveCinemaId, name: marker + " inactive", address: "Test", status: "inactive" },
    ]);
    const otherRoomId = randomUUID();
    await from("auditoriums").insert([
      { id: auditoriumId, cinema_id: cinemaId, name: "A" },
      { id: otherRoomId, cinema_id: cinemaId, name: "B" },
    ]);
    await from("genres").insert({ id: genreId, name: marker });
    await from("movies").insert(movieIds.map((id, index) => ({
      id, slug: id, title: marker, synopsis: "", duration_minutes: 90,
      age_rating: "P", release_date: "2098-11-10", status: index === 3 ? "coming_soon" : "now_showing",
    })));
    await from("movie_genres").insert([0, 1, 3].map(index => ({ movie_id: movieIds[index], genre_id: genreId })));
    await from("showtimes").insert([auditoriumId, otherRoomId].map((roomId, index) => ({
      id: showtimeIds[index], movie_id: movieIds[0], auditorium_id: roomId, format: "2D", status: "on_sale",
      starts_at: new Date("2098-11-10T08:00:00+07:00"),
      ends_at: new Date("2098-11-10T09:30:00+07:00"),
    })));
    await from("seats").insert([
      { auditorium_id: auditoriumId, row_label: "B", seat_number: 2, kind: "vip", x: 1, y: 3, is_active: true },
      { auditorium_id: auditoriumId, row_label: "A", seat_number: 10, kind: "vip", x: 1, y: 2, is_active: true },
      { auditorium_id: auditoriumId, row_label: "A", seat_number: 2, kind: "vip", x: 2, y: 2, is_active: true },
      { auditorium_id: auditoriumId, row_label: "A", seat_number: 3, kind: "vip", x: 3, y: 2, is_active: false },
    ]);
    await from("price_rules").insert({ cinema_id: cinemaId, format: "2D", seat_kind: "vip", amount_vnd: 95000, active: true });
    await from("combos").insert([
      { cinema_id: cinemaId, name: "A", price_vnd: 65000, active: true },
      { cinema_id: cinemaId, name: "Inactive", price_vnd: 75000, active: false },
      { cinema_id: inactiveCinemaId, name: "Hidden", price_vnd: 85000, active: true },
    ]);
    const catalog = createCatalogRepository(trx);
    const apiRouter = Router().use(createCatalogRouter(catalog), createCatalogAdminRouter(catalog));
    app = createApp({ serviceName: "test", logLevel: "silent", apiRouter, pageRouter: createMovieBenchmarkRouter(catalog) });
  });

  test("API and SSR use the same public movie and genre data from PostgreSQL", async () => {
    const id = movieIds[0];
    const { body: { data } } = await request(app).get(`/api/v1/movies/${id}`).expect(200);
    expect(data).toMatchObject({ title: marker, genreIds: [genreId], releaseDate: "2098-11-10" });
    const { text } = await request(app).get(`/benchmark/ssr/movies/${id}`).expect(200);
    expect(text).toContain(`data-benchmark-movie="${id}"`);
    expect(text).toContain(`<h1>${marker}</h1>`);
    expect(text).toContain(`<dt>Thể loại</dt><dd>${marker}</dd>`);
    expect(text).toContain("<dt>Khởi chiếu</dt><dd>10/11/2098</dd>");
    expect(text).not.toContain("<script");
  });

  afterAll(async () => {
    if (trx) await trx.rollback();
    if (db) await db.destroy();
  });

  async function get(path, query = {}, status = 200) {
    const statements = [];
    const collect = (_result, statement) => statements.push(statement);
    trx.on("query-response", collect);
    try {
      const response = await request(app).get("/api/v1" + path).query(query);
      expect(response.status, JSON.stringify(response.body)).toBe(status);
      expect(statements).toHaveLength(1);
      return { data: response.body.data, statement: statements[0] };
    } finally {
      trx.off("query-response", collect);
    }
  }

  test("movies bind combined filters and retain the count on empty and out-of-range pages", async () => {
    const filters = { q: marker, genreId, status: "now_showing", pageSize: 1 };
    const { data, statement } = await get("/movies", filters);
    expect(data).toEqual({
      items: [{ id: movieIds[0], title: marker, status: "now_showing", posterUrl: null }],
      pagination: { page: 1, pageSize: 1, total: 2 },
    });
    expect(statement.sql).not.toContain(marker);
    expect(statement.bindings).toContain(genreId);
    expect(statement.bindings).toContain("%" + marker.replace(/[\%_]/g, "\\$&") + "%");
    const second = await get("/movies", { ...filters, page: 2 });
    expect(second.data.items.map(movie => movie.id)).toEqual([movieIds[1]]);
    const pastEnd = await get("/movies", { ...filters, page: 3 });
    expect(pastEnd.data).toEqual({ items: [], pagination: { page: 3, pageSize: 1, total: 2 } });
    const none = await get("/movies", { ...filters, status: "coming_soon", genreId: randomUUID() });
    expect(none.data).toEqual({ items: [], pagination: { page: 1, pageSize: 1, total: 0 } });
  });

  test("showtimes retain timestamp formatting, time window and ID tie breaking", async () => {
    const filters = { cinemaId, movieId: movieIds[0], format: "2D", date: "2098-11-10", fromTime: "08:00", toTime: "08:01", pageSize: 2 };
    const { data } = await get("/showtimes", filters);
    expect(data.pagination.total).toBe(2);
    expect(data.items.map(row => [row.id, row.startsAt])).toEqual(
      showtimeIds.map(id => [id, "2098-11-10T01:00:00.000Z"]));
    const pastEnd = await get("/showtimes", { ...filters, page: 2 });
    expect(pastEnd.data).toEqual({ items: [], pagination: { page: 2, pageSize: 2, total: 2 } });
  });

  test("public combos retain the active cinema scope and numeric price in one statement", async () => {
    const path = id => "/cinemas/" + id + "/combos";
    const { data } = await get(path(cinemaId));
    expect(data.pagination.total).toBe(1);
    expect(data.items).toEqual([{ id: expect.any(String), name: "A", priceVnd: 65000 }]);
    const pastEnd = await get(path(cinemaId), { page: 2 });
    expect(pastEnd.data.pagination.total).toBe(1);
    expect(pastEnd.data.items).toEqual([]);
    const empty = await get(path(emptyCinemaId));
    expect(empty.data.pagination.total).toBe(0);
    expect(empty.data.items).toEqual([]);
    await get(path(inactiveCinemaId), {}, 404);
    await get(path(randomUUID()), {}, 404);
  });

  test("admin seats and prices preserve projected sort keys and value types", async () => {
    const { data: seats } = await get("/admin/seats", { auditoriumId });
    expect(seats.pagination.total).toBe(4);
    expect(seats.items.map(row => [row.rowLabel, row.seatNumber, row.isActive]))
      .toEqual([["A", 2, true], ["A", 3, false], ["A", 10, true], ["B", 2, true]]);
    const { data: prices } = await get("/admin/price-rules", { cinemaId });
    expect(prices.items).toEqual([{
      id: expect.any(String), cinemaId, format: "2D", seatKind: "vip", amountVnd: 95000, active: true,
    }]);
  });

  test("all remaining public and admin lists execute one statement and retain their totals", async () => {
    for (const [path, filters] of [
      ["/genres"], ["/cinemas"], ["/admin/cinemas"],
      ["/admin/auditoriums", { cinemaId }], ["/admin/genres"],
      ["/admin/movies"], ["/admin/combos", { cinemaId }],
    ]) {
      const first = await get(path, { ...filters, pageSize: 1 });
      expect(first.data.items, path).toHaveLength(1);
      expect(first.data.items[0], path).not.toHaveProperty("total");
      const pastEnd = await get(path, { ...filters, page: first.data.pagination.total + 1, pageSize: 1 });
      expect(pastEnd.data, path).toEqual({
        items: [], pagination: { page: first.data.pagination.total + 1, pageSize: 1, total: first.data.pagination.total },
      });
    }
    const { data } = await get("/admin/movies", { pageSize: 100 });
    expect(data.items.find(movie => movie.id === movieIds[0])).toMatchObject({ genreIds: [genreId], releaseDate: "2098-11-10" });
    const { data: combos } = await get("/admin/combos", { cinemaId });
    expect(combos.items.map(row => [row.priceVnd, row.active])).toEqual([[65000, true], [75000, false]]);
  });
});
