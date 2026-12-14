import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { join, relative, isAbsolute } from "node:path";

test("W2 DB orchestration refuses missing handoffs and cloud/demo URLs", () => {
  const run = values => spawnSync(process.execPath, ["scripts/w2-db-handoff.mjs"], {
    encoding: "utf8", env: { ...process.env, W2_MIGRATE_SCRIPT: "", W2_SEED_SCRIPT: "", ...values },
  });
  const pending = run({});
  assert.notEqual(pending.status, 0);
  assert.match(pending.stderr, /pending N2 handoff/);
  const outside = run({ W2_MIGRATE_SCRIPT: "../outside.js", W2_SEED_SCRIPT: "../outside.js" });
  assert.notEqual(outside.status, 0);
  assert.match(outside.stderr, /project-relative/);
  const cloud = run({ W2_MIGRATE_SCRIPT: "scripts/w2-db-handoff.mjs", W2_SEED_SCRIPT: "scripts/w2-db-handoff.mjs", DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo" });
  assert.notEqual(cloud.status, 0);
  assert.match(cloud.stderr, /Refusing non-test database/);
  for (const target of ["127.0.0.1:5432/cinema_w2_test", "127.0.0.1:55432/production", "db/cinema_w2_test?host=other"]) {
    const result = run({ CI: "true", W2_MIGRATE_SCRIPT: "scripts/w2-db-handoff.mjs", W2_SEED_SCRIPT: "scripts/w2-db-handoff.mjs", DATABASE_URL: "postgresql://" + target });
    assert.match(result.stderr, /Refusing non-test database/);
  }
  const malformed = run({ W2_MIGRATE_SCRIPT: "scripts/w2-db-handoff.mjs", W2_SEED_SCRIPT: "scripts/w2-db-handoff.mjs", DATABASE_URL: "malformed-private-fixture-value" });
  assert.notEqual(malformed.status, 0);
  assert.match(malformed.stderr, /expected isolated test PostgreSQL URL/);
  assert.ok(!malformed.stderr.includes("malformed-private-fixture-value"));
});

test("handoff runners receive only the isolated URL even when service-specific cloud URLs are inherited", () => {
  const testRoot = realpathSync("test");
  const directory = mkdtempSync(join(testRoot, ".db-runner-"));
  try {
    const file = join(directory, "fixture.mjs");
    writeFileSync(file, `const keys = ['DATABASE_URL','CORE_DATABASE_URL','PAYMENT_DATABASE_URL','NOTIFICATION_DATABASE_URL','TEST_DATABASE_URL']; if(!keys.every(key=>process.env[key]===process.env.DATABASE_URL))process.exit(2); console.log('isolated');`);
    const script = relative(process.cwd(), file);
    const result = spawnSync(process.execPath, ["scripts/w2-db-handoff.mjs"], { encoding: "utf8", env: {
      ...process.env, W2_MIGRATE_SCRIPT: script, W2_SEED_SCRIPT: script,
      DATABASE_URL: "postgresql://fixture:fixture@db/cinema_w2_test",
      CORE_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      PAYMENT_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      NOTIFICATION_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      TEST_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
    } });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split(/\r?\n/), ["isolated", "isolated"]);
  } finally {
    const location = relative(testRoot, realpathSync(directory));
    if (!location || location.startsWith("..") || isAbsolute(location)) throw new Error("Refusing cleanup outside test fixture directory");
    rmSync(directory, { recursive: true, force: true });
  }
});
