// W1 integration evidence only: mock examples do not prove business implementation.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import knex from "knex";

mkdirSync("test-results/verification", { recursive: true });

const children = [];
const report = {
  sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  startedAt: new Date().toISOString(), node: process.version,
  scope: "W1 starter/mock; not W2 business acceptance or independent clean-clone review",
  mock: [], local: [],
};
function start(file, env = {}) {
  const child = spawn(process.execPath, [file], {
    env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"],
  });
  child.output = "";
  child.stdout.on("data", chunk => { child.output += chunk; });
  child.stderr.on("data", chunk => { child.output += chunk; });
  children.push(child);
  return child;
}
async function ready(child, url) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) throw new Error(`Service exited: ${child.output}`);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (res.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`Service not ready: ${url}\n${child.output}`);
}
async function get(url, status = 200) {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const body = await res.json();
  assert.equal(res.status, status, url);
  assert.equal(body.statusCode, status, url);
  return body;
}
let db;
try {
  const mock = start("scripts/mock.mjs");
  await ready(mock, "http://127.0.0.1:4010/api/v1/movies");
  for (const [service, port] of Object.entries({ core: 4010, payment: 4011, notification: 4012 })) {
    const spec = JSON.parse(readFileSync(`contracts/openapi.${service}.json`, "utf8"));
    let count = 0;
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        if (!operation.responses) continue;
        for (const [status, response] of Object.entries(operation.responses)) {
          const example = response.content?.["application/json"]?.example;
          if (!example) continue;
          const concrete = path.replace(/\{[^}]+\}/g, "00000000-0000-4000-8000-000000000001");
          const res = await fetch(`http://127.0.0.1:${port}/api/v1${concrete}?__status=${status}`, {
            method: method.toUpperCase(), signal: AbortSignal.timeout(5000),
          });
          assert.equal(res.status, Number(status), `${method} ${path} ${status}`);
          const actual = await res.json();
          assert.deepEqual(actual, example, `${method} ${path} ${status}`);
          assert.equal(actual.statusCode, Number(status));
          if (response.headers?.["Set-Cookie"]?.example) {
            assert.equal(res.headers.get("set-cookie"), response.headers["Set-Cookie"].example);
          }
          count++;
          if ((path === "/movies" && status === "200") ||
              (path.endsWith("/holds") && status === "409") ||
              (path.endsWith("/cancellations") && status === "202") ||
              path === "/internal/payments" || path === "/internal/notifications") {
            report.mock.push({ service, method, path, status: Number(status), body: actual });
          }
        }
      }
    }
    report.mock.push({ service, paths: Object.keys(spec.paths).length, examplesMatched: count });
  }
  const cors = await fetch("http://127.0.0.1:4010/api/v1/holds/00000000-0000-4000-8000-000000000001", {
    method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "PATCH" },
  });
  assert.equal(cors.status, 204);
  assert.match(cors.headers.get("access-control-allow-methods"), /\bPATCH\b/);
  assert.equal(cors.headers.get("access-control-allow-origin"), "http://localhost:5173");
  report.cors = { status: cors.status, methods: cors.headers.get("access-control-allow-methods") };
  const core = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const payment = JSON.parse(readFileSync("contracts/openapi.payment.json", "utf8"));
  const example = (spec, path, method, status) => spec.paths[path][method].responses[status].content["application/json"].example.data;
  const movie = example(core, "/movies/{movieId}", "get", "200");
  const showtime = example(core, "/showtimes", "get", "200").items[0];
  const stock = example(core, "/showtimes/{showtimeId}/seats", "get", "200");
  const hold = example(core, "/showtimes/{showtimeId}/holds", "post", "201");
  const booking = example(core, "/bookings", "post", "201");
  const attempt = example(core, "/bookings/{bookingId}/payments", "post", "201");
  const transaction = example(payment, "/internal/payments", "post", "201");
  assert.equal(showtime.movieId, movie.id);
  assert.equal(stock.showtimeId, showtime.id);
  assert.equal(hold.showtimeId, showtime.id);
  assert.deepEqual(hold.seatIds, stock.seats.map(seat => seat.id));
  assert.deepEqual(booking.seats.map(seat => seat.seatId), hold.seatIds);
  assert.equal(transaction.bookingRef, booking.id);
  assert.equal(transaction.attemptRef, attempt.paymentId); // Core ID is the attempt, not the external Payment ID.
  assert.equal(transaction.amountVnd, booking.totalVnd);
  report.fixture = { result: "Pass", movieId: movie.id, showtimeId: showtime.id, holdId: hold.id,
    bookingId: booking.id, attemptRef: transaction.attemptRef, externalPaymentId: transaction.id };

  const env = { ...parseEnv(readFileSync(".env.example", "utf8")), LOG_LEVEL: "silent" };
  if (process.env.STARTER_DB_PORT) {
    for (const key of ["CORE_DATABASE_URL", "PAYMENT_DATABASE_URL", "NOTIFICATION_DATABASE_URL"]) {
      const url = new URL(env[key]);
      url.port = process.env.STARTER_DB_PORT;
      env[key] = url.href;
    }
  }
  report.databasePort = new URL(env.CORE_DATABASE_URL).port;
  // Ephemeral test credentials stay in process memory. No email is sent.
  env.CORE_TO_NOTIFICATION_API_KEY = randomBytes(32).toString("hex");
  env.CORE_SERVICE_PUBLIC_KEY = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" });
  for (const [service, directory, key, port] of [
    ["core", "api", "API_PORT", 3300],
    ["payment", "payment", "PAYMENT_PORT", 3301],
    ["notification", "notification", "NOTIFICATION_PORT", 3302],
  ]) {
    const child = start(`services/${directory}/src/server.js`, { ...env, PORT: String(port), [key]: String(port) });
    await ready(child, `http://127.0.0.1:${port}/health`);
    report.local.push({ service, path: "/health", port, body: await get(`http://127.0.0.1:${port}/health`) });
  }
  db = knex({ client: "pg", connection: env.CORE_DATABASE_URL });
  report.database = {
    version: (await db.raw("SHOW server_version")).rows[0].server_version,
    schemas: (await db.raw("SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE 'cinema_%' ORDER BY schema_name")).rows.map(row => row.schema_name),
    showtimes: (await db.raw("SELECT status,count(*)::int AS count FROM cinema_core.showtimes GROUP BY status ORDER BY status")).rows,
  };
  assert.equal(report.database.schemas.length, 3);
  const base = "http://127.0.0.1:3300/api/v1";
  const movies = await get(`${base}/movies`);
  assert.ok(movies.data.items.length);
  const showtimes = await get(`${base}/showtimes`);
  const show = showtimes.data.items.find(item => item.status === "on_sale");
  assert.ok(show, "Seed needs a future on_sale showtime");
  const paths = ["/movies", "/movies/suggestions?q=M", `/movies/${show.movieId}`, "/genres", "/cinemas",
    `/cinemas/${show.cinemaId}/combos`, `/showtimes?movieId=${show.movieId}`, `/showtimes/${show.id}`, `/showtimes/${show.id}/seats`,
    `/movies?q=${encodeURIComponent("khong-co-phim-smoke-test")}`];
  for (const path of paths) {
    const body = await get(`${base}${path}`);
    if (path.includes("khong-co-phim")) assert.equal(body.data.items.length, 0);
    report.local.push({ path, body });
  }
  report.local.push({ path: "/movies/00000000-0000-4000-8000-000000000000", body: await get(`${base}/movies/00000000-0000-4000-8000-000000000000`, 404) });
  report.result = "Pass";
} catch (error) {
  report.result = "Fail";
  report.error = error.message;
  process.exitCode = 1;
} finally {
  if (db) await db.destroy();
  await Promise.all(children.map(child => new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    child.kill();
  })));
  report.finishedAt = new Date().toISOString();
  writeFileSync("test-results/verification/starter-smoke.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ result: report.result, sha: report.sha, error: report.error,
    examples: report.mock.filter(item => item.examplesMatched), localChecks: report.local.length,
    evidence: "test-results/verification/starter-smoke.json" }, null, 2));
}
