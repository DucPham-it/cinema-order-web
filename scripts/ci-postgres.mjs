// No demo/cloud config or starter SQL. Only GitHub Actions' disposable PG17.
import { Client } from "pg";
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { seedEnv } from "./lib/test-env.mjs";

if (process.env.CI !== "true") throw new Error("Requires an isolated CI runner");
const url = "postgresql://cinema_test:local-test-only@127.0.0.1:55432/cinema_w2_test";
const db = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
await db.connect();
try {
  const { rows: [info] } = await db.query(
    "SELECT current_database() AS name, current_user AS role, current_setting('server_version_num')::int AS version");
  assert.equal(info.name, "cinema_w2_test");
  assert.equal(info.role, "cinema_test");
  assert.equal(Math.floor(info.version / 10000), 17);
  // Payment creates and drops its own schema inside a separate test database.
  await db.query("CREATE DATABASE cinema_payment_test");
  const paymentUrl = new URL(url);
  paymentUrl.pathname = "/cinema_payment_test";
  if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV,
    `PAYMENT_TEST_DATABASE_URL=${paymentUrl.href}\n`);
  console.log("PostgreSQL 17 test connection verified. Payment test database created.");
} finally {
  await db.end();
}

if (!process.env.W2_MIGRATE_SCRIPT && !process.env.W2_SEED_SCRIPT) {
  if (process.env.W2_API_PERF === "true") throw new Error("API benchmark requires migration and seed runners");
  console.log("::notice::N2 runners pending. Core and Notification DB integration tests not enabled.");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    "Core and Notification DB integration skipped. Set both W2_MIGRATE_SCRIPT and W2_SEED_SCRIPT after handoff.\n");
} else {
  execFileSync(process.execPath, ["scripts/w2-db-handoff.mjs"], {
    env: { ...process.env, ...seedEnv(), NODE_ENV: "test", DATABASE_URL: url }, stdio: "inherit",
  });
  // Enable DB suites only after BOTH migration and seed succeeded.
  if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV,
    `TEST_DATABASE_URL=${url}\nNOTIFICATION_TEST_DATABASE_URL=${url}\n`);
  console.log("Migration and seed completed.");
}
