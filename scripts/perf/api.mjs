import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import knex from "knex";
import { createApp } from "../../packages/server/http.js";
import { createCatalogRepository } from "../../services/api/src/modules/catalog/repository.js";
import { createCatalogRouter } from "../../services/api/src/modules/catalog/routes.js";

const manifest = JSON.parse(readFileSync(new URL("../../database/perf-fixture/manifest.json", import.meta.url)));
const databaseUrl = process.env.TEST_DATABASE_URL;
assert.ok(databaseUrl, "TEST_DATABASE_URL is required");
const target = new URL(databaseUrl);
assert.ok(["postgres:", "postgresql:"].includes(target.protocol)
  && ["127.0.0.1", "localhost"].includes(target.hostname) && target.pathname.endsWith("_test"),
"Use a dedicated local PostgreSQL database ending in _test");

async function withApi(operation) {
  const db = knex({ client: "pg", connection: databaseUrl, pool: { min: 0, max: 3 } });
  const app = createApp({
    serviceName: "api-perf", logLevel: "silent", apiRouter: createCatalogRouter(createCatalogRepository(db)),
  });
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    return await operation(db, new URL("http://127.0.0.1:" + server.address().port));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await db.destroy();
  }
}

async function timeRequest(origin, path, verify) {
  const start = performance.now();
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000) });
  const body = await response.json();
  const ms = performance.now() - start;
  assert.equal(response.status, 200, JSON.stringify(body));
  verify(body.data);
  return Number(ms.toFixed(3));
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return {
    medianMs: sorted.length % 2 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
  };
}

async function benchmark(path, verify) {
  const cold = [];
  for (let i = 0; i < 3; i++) {
    cold.push(await withApi((_db, origin) => timeRequest(origin, path, verify)));
  }
  return withApi(async (db, origin) => {
    const warmup = [];
    for (let i = 0; i < 5; i++) warmup.push(await timeRequest(origin, path, verify));
    const warm = [];
    for (let i = 0; i < 30; i++) warm.push(await timeRequest(origin, path, verify));

    const statements = [];
    const capture = ({ sql, bindings }) => statements.push({ sql, bindings });
    db.on("query", capture);
    await timeRequest(origin, path, verify);
    db.off("query", capture);
    const connection = await db.client.acquireConnection();
    try {
      const explain = [];
      for (const { sql, bindings } of statements) {
        const { rows } = await connection.query("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + sql, bindings);
        explain.push({ sql, plan: rows[0]["QUERY PLAN"][0] });
      }
      return { path, cold, warmup, warm, coldSummary: summarize(cold), warmSummary: summarize(warm), explain };
    } finally {
      await db.client.releaseConnection(connection);
    }
  });
}

const filters = new URLSearchParams({ movieId: manifest.movieId, cinemaId: manifest.cinemaId, date: manifest.date });
const list = await benchmark("/api/v1/showtimes?" + filters, (data) =>
  assert.ok(data.items.some(({ id }) => id === manifest.showtimeId), "Load manifest's showtime before benchmarking"));
const seats = await benchmark(`/api/v1/showtimes/${manifest.showtimeId}/seats`, (data) =>
  assert.equal(data.seats.length, manifest.counts.seatsPerAuditorium));
console.log(JSON.stringify({
  measuredAt: new Date().toISOString(), node: process.version, manifest,
  coldDefinition: "First request on a fresh Express server and PostgreSQL pool; OS/DB caches retained",
  list, seats,
}, null, 2));
