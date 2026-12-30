// No demo/cloud config or starter SQL. Only GitHub Actions' disposable PG17.
import { Client } from "pg";
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { seedEnv } from "./lib/test-env.mjs";

const { TEST_DB_MIGRATION_SCRIPT: migrate, TEST_DB_SEED_SCRIPT: seed, API_BENCHMARK_ENABLED: perf } = process.env;
if (Boolean(migrate) !== Boolean(seed)) throw new Error("Set both TEST_DB_MIGRATION_SCRIPT and TEST_DB_SEED_SCRIPT or neither");
if (perf && !["true", "false"].includes(perf)) throw new Error("API_BENCHMARK_ENABLED must be true or false");
if (perf === "true" && !migrate) throw new Error("API benchmark requires migration and seed runners");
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
  // Payment suites own the schemas in their dedicated test databases.
  const paymentDatabases = {
    PAYMENT_TEST_DATABASE_URL: "cinema_payment_test",
    CORE_PAYMENT_TEST_DATABASE_URL: "cinema_w3_core_test",
    PAYMENT_WEBHOOK_TEST_DATABASE_URL: "cinema_w3_payment_test",
  };
  for (const [variable, database] of Object.entries(paymentDatabases)) {
    await db.query(`CREATE DATABASE "${database}"`);
    const testUrl = new URL(url);
    testUrl.pathname = `/${database}`;
    if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, `${variable}=${testUrl.href}\n`);
  }
  console.log("PostgreSQL 17 test connection verified. Payment test databases created.");
} finally {
  await db.end();
}

if (!migrate) {
  console.log("::warning::Core and Notification DB integration skipped. Migration and seed runners are not configured.");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    "Core and Notification DB integration skipped. Set both TEST_DB_MIGRATION_SCRIPT and TEST_DB_SEED_SCRIPT to enable PostgreSQL tests.\n");
} else {
  execFileSync(process.execPath, ["scripts/initialize-test-db.mjs"], {
    env: { ...process.env, ...seedEnv(), NODE_ENV: "test", DATABASE_URL: url }, stdio: "inherit",
  });
  // Enable DB suites only after BOTH migration and seed succeeded.
  if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV,
    `TEST_DATABASE_URL=${url}\nNOTIFICATION_TEST_DATABASE_URL=${url}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    "PostgreSQL 17 migration and seed passed. Core and Notification DB tests enabled.\n");
  console.log("Migration and seed completed.");
}
if (perf !== "true" && process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, "API benchmark skipped (API_BENCHMARK_ENABLED is not true).\n");
}
