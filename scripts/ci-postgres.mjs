// No demo/cloud config or starter SQL. Only GitHub Actions' disposable PG17.
import { Client } from "pg";
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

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
  console.log("PostgreSQL 17 test connection verified.");
} finally {
  await db.end();
}

if (!process.env.W2_MIGRATE_SCRIPT && !process.env.W2_SEED_SCRIPT) {
  console.log("::notice::N2 runners pending. No schema loaded. DB integration tests not enabled.");
} else {
  execFileSync(process.execPath, ["scripts/w2-db-handoff.mjs"], {
    env: { ...process.env, NODE_ENV: "test", DATABASE_URL: url }, stdio: "inherit",
  });
  // Enable DB suites only after BOTH migration and seed succeeded.
  if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, "TEST_DATABASE_URL=" + url + "\n");
  console.log("Migration and seed completed.");
}
