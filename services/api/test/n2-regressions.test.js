import assert from "node:assert/strict";
import { test } from "vitest";
import knex from "knex";
import request from "supertest";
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

test("showtime status uses the database clock after locking the showtime", async () => {
  const startsAt = new Date("2035-01-01T12:00:00Z");
  const endsAt = new Date("2035-01-01T13:30:00Z");
  const showtime = { auditoriumId: "room", format: "2D", status: "on_sale", startsAt, endsAt };
  const actor = { role: "manager", cinemaId };
  let now = new Date(startsAt.getTime() - 1);
  const calls = [];
  const service = createShowtimesService({
    async withLockedShowtime(id, operation) {
      calls.push("lock");
      return operation(showtime, {
        getAuditorium: () => ({ cinemaId, cinemaStatus: "active", auditoriumStatus: "active" }),
        getCurrentTime() {
          calls.push("clock");
          return now;
        },
        transitionShowtime(id, lockedShowtime, lockedCinemaId, status) {
          assert.equal(lockedShowtime, showtime);
          assert.equal(lockedCinemaId, cinemaId);
          calls.push(status);
        },
      });
    },
  });

  await assert.rejects(service.changeStatus("showtime", "started", actor), {
    status: 409, code: "INVALID_SHOWTIME_TRANSITION",
  });
  now = startsAt;
  assert.deepEqual(await service.changeStatus("showtime", "started", actor), { id: "showtime", status: "started" });
  assert.deepEqual(calls, ["lock", "clock", "lock", "clock", "started"]);
});

test("admin movie PUT persists genres for GET and rolls back on an insert failure", async (t) => {
  const db = knex({ client: "pg" });
  t.onTestFinished(() => db.destroy());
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
  const path = `/api/v1/admin/movies/${movieId}`;
  const update = {
    title: "New title", slug: "new-title", synopsis: "", posterUrl: null, durationMinutes: 90,
    ageRating: "P", releaseDate: "2026-01-01", status: "now_showing", genreIds: [genreId],
  };
  const updated = await request(app).put(path).send(update);
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body.data.genreIds, [genreId]);
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "SELECT", "COMMIT"]);
  assert.deepEqual(statements[3].values, [genreId, movieId]);

  const detail = await request(app).get(path);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body.data.genreIds, [genreId]);

  statements.length = 0;
  failInsert = true;
  await assert.rejects(catalog.updateMovie(movieId, update), (error) => error === insertError);
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "ROLLBACK"]);
});

test("operations showtime list forwards cinema, status and date filters and rejects invalid values", async () => {
  const calls = [];
  const app = createApp({
    serviceName: "test",
    logLevel: "silent",
    beforeApi: [(req, _res, next) => {
      req.user = { role: "admin" };
      next();
    }],
    apiRouter: createShowtimesRouter({
      listShowtimesAdmin(filters) {
        calls.push(filters);
        return { items: [] };
      },
    }),
  });
  const path = "/api/v1/operations/showtimes";

  const ok = await request(app).get(`${path}?cinemaId=${cinemaId}&status=cancelled&date=2026-12-11&page=2&pageSize=10`);
  assert.equal(ok.status, 200);
  assert.deepEqual(calls, [{ cinemaId, status: "cancelled", date: "2026-12-11", page: 2, pageSize: 10 }]);

  for (const query of ["cinemaId=invalid", "status=invalid", "date=2026-02-30"]) {
    const response = await request(app).get(`${path}?${query}`);
    assert.equal(response.status, 422);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
  assert.equal(calls.length, 1);
});
