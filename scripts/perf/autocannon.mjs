import autocannon from "autocannon";
import knex from "knex";
import { once } from "node:events";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createApp } from "../../packages/server/http.js";
import { createCatalogRepository } from "../../services/api/src/modules/catalog/repository.js";
import { createCatalogRouter } from "../../services/api/src/modules/catalog/routes.js";

const url = process.env.TEST_DATABASE_URL;
const target = new URL(url);

if (
  !["localhost", "127.0.0.1"].includes(target.hostname) ||
  !target.pathname.endsWith("_test")
) {
  throw new Error("Use a dedicated local test database");
}

const manifest = JSON.parse(
  readFileSync("database/perf-fixture/manifest.json", "utf8")
);

const db = knex({
  client: "pg",
  connection: url,
  pool: { min: 0, max: 3 }
});

const app = createApp({
  serviceName: "api-load-test",
  logLevel: "silent",
  apiRouter: createCatalogRouter(
    createCatalogRepository(db)
  )
});

const server = app.listen(0, "127.0.0.1");

try {
  await once(server, "listening");

  const base = `http://127.0.0.1:${server.address().port}`;

  const filters = new URLSearchParams({
    movieId: manifest.movieId,
    cinemaId: manifest.cinemaId,
    date: manifest.date,
    page: "1",
    pageSize: "20"
  });

  const targets = [
    ["Showtimes", `/api/v1/showtimes?${filters}`],
    ["Seats", `/api/v1/showtimes/${manifest.showtimeId}/seats`]
  ];

  const results = [];
  const raw = [];

  for (const [name, path] of targets) {
    for (let i = 0; i < 5; i++) {
      const response = await fetch(base + path);
      const body = await response.json();

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      if (name === "Seats" &&
          body.data.seats.length !== manifest.counts.seatsPerAuditorium) {
        throw new Error("Invalid seat fixture");
      }

      if (name === "Showtimes" &&
          !body.data.items.some(s => s.id === manifest.showtimeId)) {
        throw new Error("Invalid showtime fixture");
      }
    }

    for (const connections of [1, 5, 10]) {
      console.log(`Testing ${name}, connections=${connections}`);

      const r = await autocannon({
        url: base + path,
        connections,
        duration: 10,
        pipelining: 1
      });

      raw.push({ name, connections, result: r });

      results.push({
        name,
        connections,
        averageMs: r.latency.average,
        medianMs: r.latency.p50,
        p99Ms: r.latency.p99,
        requestsPerSecond: r.requests.average,
        totalRequests: r.requests.total,
        successful: r["2xx"],
        non2xx: r.non2xx,
        errors: r.errors,
        timeouts: r.timeouts
      });
    }
  }

  console.table(results);

  mkdirSync("perf-results/final/autocannon", {
    recursive: true
  });

  writeFileSync(
    "perf-results/final/autocannon/results.json",
    JSON.stringify({
      measuredAt: new Date().toISOString(),
      environment: "Local Express + PostgreSQL 17",
      node: process.version,
      fixture: manifest,
      durationSeconds: 10,
      pipelining: 1,
      results,
      raw
    }, null, 2)
  );

} finally {
  await new Promise(resolve => server.close(resolve));

  const pool = db.client.pool;
  const deadline = Date.now() + 5000;

  while (
    (pool.numUsed() > 0 ||
     pool.numPendingAcquires() > 0 ||
     pool.numPendingCreates() > 0) &&
    Date.now() < deadline
  ) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  await db.destroy();
}