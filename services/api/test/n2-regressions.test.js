import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import knex from "knex";
import { createApp } from "../../../packages/server/http.js";
import { createCatalogRepository } from "../src/modules/catalog/repository.js";
import { createCatalogAdminRouter } from "../src/modules/catalog/routes.js";
import { createShowtimesRouter } from "../src/modules/showtimes/routes.js";
import { createShowtimesService } from "../src/modules/showtimes/service.js";

const movieId = "00000000-0000-4000-8000-000000000001";
const genreId = "00000000-0000-4000-8000-000000000002";
const cinemaId = "00000000-0000-4000-8000-000000000003";

test("showtime writes recheck the locked cinema and prevent cross-cinema moves", async () => {
  const otherCinemaId = "00000000-0000-4000-8000-000000000004";
  const actor = { role: "manager", cinemaId };
  let currentCinemaId = otherCinemaId;
  let transactions = 0;
  const service = createShowtimesService({
    async withLockedShowtime(id, operation) {
      transactions++;
      return operation({ auditoriumId: "current", status: "draft" }, {
        getAuditorium(id, lock) {
          assert.equal(lock, true);
          return { cinemaId: id === "current" ? currentCinemaId : otherCinemaId };
        },
        getMovie: () => ({ status: "now_showing", durationMinutes: 90 }),
        updateShowtime: () => assert.fail("out-of-scope write"),
        deleteShowtimeRows: () => assert.fail("out-of-scope delete"),
        transitionShowtime: () => assert.fail("out-of-scope transition"),
      });
    },
  });
  const edit = { movieId, auditoriumId: "target", startsAt: "2035-01-01T12:00:00Z", format: "2D" };
  await assert.rejects(service.updateShowtime("showtime", edit, actor), { status: 404 });
  await assert.rejects(service.deleteShowtime("showtime", actor), { status: 404 });
  await assert.rejects(service.changeStatus("showtime", "on_sale", actor), { status: 404 });
  currentCinemaId = cinemaId;
  await assert.rejects(service.updateShowtime("showtime", edit, actor), { status: 404 });
  await assert.rejects(service.deleteShowtime("showtime"), { status: 401 });
  assert.equal(transactions, 4);
});

test("admin movie PUT persists genres for GET and rolls back on an insert failure", async (t) => {
  const db = knex({ client: "pg" });
  t.after(() => db.destroy());
  const statements = [];
  const insertError = new Error("genre foreign key violation");
  let failInsert = false;
  let genreIds = [];
  const connection = {
    query({ text, values }, callback) {
      const command = text.split(/\s/, 1)[0].replace(";", "").toUpperCase();
      statements.push({ command, values });
      if (command === "INSERT" && failInsert) return callback(insertError);
      if (command === "DELETE") genreIds = [];
      if (command === "INSERT") genreIds = [values[0]];
      const rows = command === "UPDATE" ? [{ id: movieId, title: "New title" }]
        : command === "SELECT" && text.includes('"movie_genres"') ? genreIds.map((id) => ({ genre_id: id }))
        : command === "SELECT" ? [{ id: movieId, title: "New title" }] : [];
      callback(null, { command, rows, rowCount: rows.length });
    },
  };
  db.client.acquireConnection = async () => connection;
  db.client.releaseConnection = async () => {};
  const catalog = createCatalogRepository(db);

  const app = createApp({ serviceName: "test", logLevel: "silent", apiRouter: createCatalogAdminRouter(catalog) });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/api/v1/admin/movies/${movieId}`;
  const update = {
    title: "New title", slug: "new-title", synopsis: "", posterUrl: null, durationMinutes: 90,
    ageRating: "P", releaseDate: "2026-01-01", status: "now_showing", genreIds: [genreId],
  };
  const updated = await fetch(url, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(update),
  });
  assert.equal(updated.status, 200);
  assert.deepEqual((await updated.json()).data.genreIds, [genreId]);
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "SELECT", "COMMIT"]);
  assert.deepEqual(statements[3].values, [genreId, movieId]);

  const detail = await fetch(url);
  assert.equal(detail.status, 200);
  assert.deepEqual((await detail.json()).data.genreIds, [genreId]);

  statements.length = 0;
  failInsert = true;
  await assert.rejects(catalog.updateMovie(movieId, update), (error) => error === insertError);
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "ROLLBACK"]);
});

test("operations showtime list forwards cinema, status and date filters and rejects invalid values", async (t) => {
  const calls = [];
  const app = createApp({
    serviceName: "test",
    logLevel: "silent",
    apiRouter: createShowtimesRouter({
      listShowtimesAdmin(filters) {
        calls.push(filters);
        return { items: [] };
      },
    }),
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/api/v1/operations/showtimes`;

  const ok = await fetch(`${url}?cinemaId=${cinemaId}&status=cancelled&date=2026-12-11&page=2&pageSize=10`);
  assert.equal(ok.status, 200);
  await ok.json();
  assert.deepEqual(calls, [{ cinemaId, status: "cancelled", date: "2026-12-11", page: 2, pageSize: 10 }]);

  for (const query of ["cinemaId=invalid", "status=invalid", "date=2026-02-30"]) {
    const response = await fetch(`${url}?${query}`);
    assert.equal(response.status, 422);
    assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
  }
  assert.equal(calls.length, 1);
});
