import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import knex from "knex";
import pg from "pg";
import { createCatalogRepository } from "../../services/api/src/modules/catalog/repository.js";
import { createCatalogRouter } from "../../services/api/src/modules/catalog/routes.js";
import { createApp } from "../../packages/server/http.js";

const [baseline, output] = process.argv.slice(2);
assert.match(baseline ?? "", /^[0-9a-f]{7,40}$/i, "Provide a baseline Git SHA");
assert.ok(output, "Provide a new output directory");
const connection = new URL(process.env.CATALOG_BENCH_DATABASE_URL);
assert.ok(["postgres:", "postgresql:"].includes(connection.protocol)
  && ["127.0.0.1", "localhost"].includes(connection.hostname)
  && connection.pathname.endsWith("_bench_test")
  && !connection.search && !connection.hash, "Use a dedicated local benchmark database");
const outputDir = resolve(output);

const repository = "services/api/src/modules/catalog/repository.js";
const beforeSource = execFileSync("git", ["show", `${baseline}:${repository}`], { encoding: "utf8" });
const beforeModule = beforeSource.replace("../../../../../packages/server/http.js",
  new URL("../../packages/server/http.js", import.meta.url).href);
const { createCatalogRepository: createBaseline } = await import("data:text/javascript;base64," + Buffer.from(beforeModule).toString("base64"));
const fixture = JSON.parse(await readFile(new URL("../../database/perf-fixture/manifest.json", import.meta.url), "utf8"));
const query = new URLSearchParams({
  cinemaId: fixture.cinemaId, movieId: fixture.movieId, date: fixture.date,
  format: "2D", fromTime: "08:00", toTime: "18:00", pageSize: 5,
});
const workloads = {
  movies: "/movies?status=now_showing&q=perf&pageSize=10",
  "movies-past-end": "/movies?status=now_showing&q=perf&pageSize=10&page=100",
  genres: "/genres?pageSize=5",
  showtimes: "/showtimes?" + query,
  combos: `/cinemas/${fixture.cinemaId}/combos?pageSize=2`,
};
const proxy = "http://127.0.0.1:18474/proxies/catalog-pagination";
const rtts = process.env.CATALOG_BENCH_TOXIPROXY === "true" ? [0, 20, 60] : [0];
const samples = 45;
const warmups = 8;

async function proxyRequest(url, method, body, allowedStatus) {
  const response = await fetch(url, {
    method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body),
  });
  assert.ok(response.ok || response.status === allowedStatus, `Toxiproxy ${method}: ${response.status}`);
  return response;
}

async function setRtt(rtt) {
  for (const direction of ["upstream", "downstream"]) {
    const name = "catalog-" + direction;
    await proxyRequest(`${proxy}/toxics/${name}`, "DELETE", null, 404);
    if (rtt) await proxyRequest(proxy + "/toxics", "POST", {
      name, type: "latency", stream: direction, attributes: { latency: rtt / 2, jitter: 0 },
    });
  }
}

async function startVersion(createRepository) {
  const db = knex({ client: "pg", connection: connection.href, pool: { min: 0, max: 1 } });
  const statements = [];
  db.on("query-response", (_result, statement) => statements.push(statement));
  const app = createApp({ serviceName: "catalog-bench", logLevel: "silent", apiRouter: createCatalogRouter(createRepository(db)) });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { db, statements, server, origin: `http://127.0.0.1:${server.address().port}/api/v1` };
}

async function sample(version, path) {
  version.statements.length = 0;
  const start = performance.now();
  const response = await fetch(version.origin + path);
  const { data } = await response.json();
  assert.equal(response.status, 200);
  return { data, ms: performance.now() - start, statements: [...version.statements] };
}

function summarize(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const at = p => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(3));
  return { medianMs: at(0.5), p95Ms: at(0.95), samplesMs: times.map(ms => Number(ms.toFixed(3))) };
}

async function explain(client, statements) {
  const plans = [];
  for (const { sql, bindings } of statements) {
    const result = await client.query("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + sql, bindings);
    plans.push({ sql, plan: result.rows[0]["QUERY PLAN"][0] });
  }
  return plans;
}

const save = (name, data) => writeFile(resolve(outputDir, name), JSON.stringify(data, null, 2) + "\n");
await mkdir(outputDir);
if (rtts.length > 1) await proxyRequest("http://127.0.0.1:18474/proxies", "POST", {
  name: "catalog-pagination", listen: "0.0.0.0:15432", upstream: "cinema-catalog-pagination-db:5432",
}, 409);

const before = await startVersion(createBaseline);
const after = await startVersion(createCatalogRepository);
const planner = new pg.Client({ connectionString: connection.href });
try {
  if (rtts.length > 1) await setRtt(0);
  await planner.connect();
  const { rows: [{ server_version: version }] } = await after.db.raw("SHOW server_version");
  const fixtureCounts = {};
  for (const table of ["movies", "genres", "cinemas", "auditoriums", "showtimes", "combos", "showtime_seats"]) {
    const [{ count }] = await after.db.withSchema("cinema_core").from(table).count("*");
    fixtureCounts[table] = Number(count);
  }
  const plans = {};
  for (const [name, path] of Object.entries(workloads)) {
    const old = await sample(before, path);
    const current = await sample(after, path);
    assert.deepEqual(current.data, old.data, name);
    plans[name] = { before: await explain(planner, old.statements), after: await explain(planner, current.statements) };
  }
  await save("explain-analyze.json", plans);

  const results = [];
  for (const rtt of rtts) {
    if (rtts.length > 1) await setRtt(rtt);
    const probes = [];
    for (let index = 0; index < warmups; index++) {
      const start = performance.now();
      await after.db.raw("select ?::int", [1]);
      probes.push(performance.now() - start);
    }
    for (const [name, path] of Object.entries(workloads)) {
      const times = { before: [], after: [] };
      const baselineCount = name === "combos" ? 3 : 2;
      for (let index = 0; index < samples + warmups; index++) {
        const [first, second] = index % 2 ? ["after", "before"] : ["before", "after"];
        const versions = { before, after };
        const measured = {};
        for (const key of [first, second]) measured[key] = await sample(versions[key], path);
        assert.deepEqual(measured.after.data, measured.before.data, name);
        assert.equal(measured.before.statements.length, baselineCount, name);
        assert.equal(measured.after.statements.length, 1, name);
        if (index >= warmups) {
          times.before.push(measured.before.ms);
          times.after.push(measured.after.ms);
        }
      }
      const row = {
        workload: name, path, addedRttMs: rtt, probe: summarize(probes),
        before: { statements: baselineCount, ...summarize(times.before) },
        after: { statements: 1, ...summarize(times.after) },
      };
      console.log(name, rtt, row.before.medianMs, row.after.medianMs);
      results.push(row);
    }
  }
  await save("benchmark.json", { baseline, node: process.version, postgres: version, fixtureCounts, samples, warmups, results });
} finally {
  await planner.end();
  for (const version of [before, after]) {
    version.server.close();
    await version.db.destroy();
  }
  if (rtts.length > 1) await setRtt(0);
}
