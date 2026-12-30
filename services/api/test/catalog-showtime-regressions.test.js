import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "vitest";
import knex from "knex";
import request from "supertest";
import { createApp } from "../../../packages/server/http.js";
import { createCatalogRepository } from "../src/modules/catalog/repository.js";
import { createCatalogAdminRouter } from "../src/modules/catalog/routes.js";
import { createShowtimesRouter } from "../src/modules/showtimes/routes.js";
import { createShowtimesService } from "../src/modules/showtimes/service.js";

function demoId(resource) {
  // Match the deterministic PostgreSQL UUIDs in database/seed.sql.
  const hex = createHash("md5").update(`cinema-demo:${resource}:1`).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

const movieId = demoId("movie");
const genreId = demoId("genre");
const cinemaId = demoId("cinema");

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

test("showtime writes return the full DTO with seeded movie and auditorium IDs", async () => {
  const actor = { role: "manager", cinemaId };
  const auditoriumId = demoId("room");
  const targetId = demoId("target-room");
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 90 * 60 * 1000);
  const draft = { movieId, auditoriumId, startsAt, endsAt, format: "2D", status: "draft" };
  const locked = {
    getAuditorium: (id) => ({
      cinemaId, auditoriumName: id === auditoriumId ? "Phòng A" : "Phòng B",
      cinemaStatus: "active", auditoriumStatus: "active",
    }),
    getMovie: () => ({ status: "now_showing", durationMinutes: 90 }),
    findOverlappingShowtime: () => null,
    insertShowtime: () => {},
    updateShowtime: () => {},
  };
  const service = createShowtimesService({
    withTransaction: (operation) => operation(locked),
    withLockedShowtime: (id, operation) => operation({ id, ...draft }, locked),
  });
  const body = { movieId, auditoriumId, startsAt: startsAt.toISOString(), format: "2D" };
  const created = await service.createShowtime(body, actor);
  assert.deepEqual(created, { id: created.id, ...draft, cinemaId, auditoriumName: "Phòng A" });
  const saved = await service.updateShowtime(demoId("show"), { ...body, auditoriumId: targetId }, actor);
  assert.deepEqual(saved, { id: demoId("show"), ...draft, cinemaId, auditoriumId: targetId, auditoriumName: "Phòng B" });
});

test("showtime status uses the database clock after locking the showtime", async () => {
  const startsAt = new Date("2035-01-01T12:00:00Z");
  const endsAt = new Date("2035-01-01T13:30:00Z");
  const showtime = { id: demoId("show"), movieId, auditoriumId: demoId("room"), format: "2D", status: "on_sale", startsAt, endsAt };
  const actor = { role: "manager", cinemaId };
  const auditoriumName = "Phòng A";
  let now = new Date(startsAt.getTime() - 1);
  const calls = [];
  const service = createShowtimesService({
    async withLockedShowtime(id, operation) {
      calls.push("lock");
      return operation(showtime, {
        getAuditorium: () => ({ cinemaId, auditoriumName, cinemaStatus: "active", auditoriumStatus: "active" }),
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
  assert.deepEqual(await service.changeStatus(showtime.id, "started", actor), { ...showtime, cinemaId, auditoriumName, status: "started" });
  assert.deepEqual(await service.changeStatus(showtime.id, "on_sale", actor), { ...showtime, cinemaId, auditoriumName });
  assert.deepEqual(calls, ["lock", "clock", "lock", "clock", "started", "lock"]);
});

test("admin movie PUT persists genres for GET and rolls back on an insert failure", async (t) => {
  const db = knex({ client: "pg" });
  t.onTestFinished(() => db.destroy());
  const statements = [];
  let insertError;
  let updateError;
  let unfinished = false;
  let genreIds = [];
  const connection = {
    query({ text, values }, callback) {
      const command = text.split(/\s/, 1)[0].replace(";", "").toUpperCase();
      statements.push({ command, values });
      if (command === "INSERT" && insertError) return callback(insertError);
      if (command === "UPDATE" && updateError) return callback(updateError);
      if (command === "DELETE") genreIds = [];
      if (command === "INSERT") genreIds = [values[0]];
      const rows = command === "SELECT" && text.includes('"showtimes"') ? (unfinished ? [{ id: demoId("show") }] : [])
        : command === "SELECT" && text.includes('"movie_genres"') ? genreIds.map((id) => ({ genre_id: id }))
        : ["SELECT", "UPDATE"].includes(command) ? [{ id: movieId, releaseDate: "2026-01-01" }] : [];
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
  assert.equal(updated.body.data.releaseDate, "2026-01-01");
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "SELECT", "COMMIT"]);
  assert.deepEqual(statements[3].values, [genreId, movieId]);

  const detail = await request(app).get(path);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body.data.genreIds, [genreId]);
  assert.equal(detail.body.data.releaseDate, "2026-01-01");

  statements.length = 0;
  const { genreIds: _genreIds, ...missingGenres } = update;
  for (const response of [
    await request(app).put(path).send(missingGenres),
    await request(app).post("/api/v1/admin/movies").send(missingGenres),
  ]) {
    assert.equal(response.status, 422);
    assert.equal(response.body.error.details[0].field, "genreIds");
  }
  assert.deepEqual(statements, []);
  assert.deepEqual(genreIds, [genreId]);

  insertError = Object.assign(new Error(), { code: "23503", constraint: "movie_genres_genre_id_fkey" });
  const unknownGenre = await request(app).put(path).send(update);
  assert.equal(unknownGenre.status, 404);
  assert.equal(unknownGenre.body.error.code, "NOT_FOUND");
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "DELETE", "INSERT", "ROLLBACK"]);

  insertError = Object.assign(new Error(), { code: "23505", constraint: "movie_genres_pkey" });
  const duplicateGenre = await request(app).put(path).send({ ...update, genreIds: [genreId, genreId] });
  assert.equal(duplicateGenre.status, 409);
  assert.equal(duplicateGenre.body.error.code, "RESOURCE_CONFLICT");

  updateError = Object.assign(new Error(), { code: "23505", constraint: "movies_slug_key" });
  const slugConflict = await request(app).put(path).send(update);
  assert.equal(slugConflict.status, 409);
  assert.equal(slugConflict.body.error.code, "RESOURCE_CONFLICT");

  statements.length = 0;
  updateError = undefined;
  unfinished = true;
  const archived = await request(app).put(path).send({ ...update, status: "archived" });
  assert.equal(archived.status, 409);
  assert.equal(archived.body.error.code, "RESOURCE_REFERENCED");
  assert.deepEqual(statements.map(({ command }) => command), ["BEGIN", "UPDATE", "SELECT", "ROLLBACK"]);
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
