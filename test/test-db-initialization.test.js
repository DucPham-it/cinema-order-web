import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { join, relative, isAbsolute } from "node:path";
import { composeEnv } from "../scripts/lib/test-env.mjs";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { validateCoreSecrets } from "../services/api/src/modules/credentials/crypto.js";
import { demoDatabaseUrl, demoRolePasswords } from "../database/demo-database.mjs";

test("demo runners accept only the dedicated local owner and distinct runtime credentials", () => {
  const env = { NODE_ENV: "development", DATABASE_URL: "postgresql://demo_owner:fixture@db/cinema_demo" };
  assert.equal(demoDatabaseUrl(env).pathname, "/cinema_demo");
  for (const target of ["", "postgresql://demo_owner:fixture@db/cinema_w2_test",
    "postgresql://demo_owner:fixture@host.invalid/cinema_demo",
    "postgresql://demo_owner:fixture@db/cinema_demo?host=host.invalid",
    "postgresql://cinema_core_app:fixture@db/cinema_demo"]) {
    assert.throws(() => demoDatabaseUrl({ ...env, DATABASE_URL: target }), /isolated local cinema_demo/);
  }
  assert.throws(() => demoDatabaseUrl({ ...env, NODE_ENV: "test" }), /isolated local cinema_demo/);
  const passwords = { CORE_DB_PASSWORD: "core-fixture", PAYMENT_DB_PASSWORD: "payment-fixture", NOTIFICATION_DB_PASSWORD: "notification-fixture" };
  assert.equal(demoRolePasswords(passwords).length, 3);
  assert.throws(() => demoRolePasswords({ ...passwords, PAYMENT_DB_PASSWORD: passwords.CORE_DB_PASSWORD }), /distinct/);
});

test("test credentials are independent, ephemeral and use a matching service key pair", () => {
  const env = composeEnv();
  validateCoreSecrets(env);
  assert.notEqual(env.TEST_SEED_PASSWORD, composeEnv().TEST_SEED_PASSWORD);
  const publicKey = createPublicKey(createPrivateKey(env.CORE_SERVICE_PRIVATE_KEY));
  assert.equal(publicKey.asymmetricKeyType, "ed25519");
  assert.ok(publicKey.equals(createPublicKey(env.CORE_SERVICE_PUBLIC_KEY)));
});

test("Compose shares the E2E seed password but generates fresh service secrets", () => {
  const source = { TEST_SEED_PASSWORD: "fixture-e2e-password", CORE_CREDENTIAL_KEY: "ignored" };
  const env = composeEnv(source);
  assert.equal(env.TEST_SEED_PASSWORD, source.TEST_SEED_PASSWORD);
  assert.notEqual(env.CORE_CREDENTIAL_KEY, source.CORE_CREDENTIAL_KEY);
  assert.ok(composeEnv({ TEST_SEED_PASSWORD: "" }).TEST_SEED_PASSWORD.length >= 8);
});

test("a failed migration prevents seed execution", t => {
  const dir = mkdtempSync(join(realpathSync("test"), ".db-runner-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const migration = join(dir, "migration.mjs");
  const seed = join(dir, "seed.mjs");
  writeFileSync(migration, "process.exit(7)");
  writeFileSync(seed, "console.log('unexpected seed')");
  const result = spawnSync(process.execPath, ["scripts/initialize-test-db.mjs"], {
    encoding: "utf8", env: { ...process.env, TEST_DB_MIGRATION_SCRIPT: relative(process.cwd(), migration),
      TEST_DB_SEED_SCRIPT: relative(process.cwd(), seed), DATABASE_URL: "postgresql://db/cinema_w2_test" },
  });
  assert.equal(result.status, 7);
  assert.equal(result.stdout, "");
});

test("benchmark refuses a non-CI database before loading fixtures", () => {
  const result = spawnSync(process.execPath, ["scripts/ci-api-perf.mjs"], {
    encoding: "utf8", env: { ...process.env, CI: "true", TEST_DATABASE_URL: "postgres://example.invalid/demo" },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /requires the initialized CI test database/);
});

test("Test DB initialization refuses missing runners and cloud/demo URLs", () => {
  const run = values => spawnSync(process.execPath, ["scripts/initialize-test-db.mjs"], {
    encoding: "utf8", env: { ...process.env, TEST_DB_MIGRATION_SCRIPT: "", TEST_DB_SEED_SCRIPT: "", ...values },
  });
  const pending = run({});
  assert.notEqual(pending.status, 0);
  assert.match(pending.stderr, /missing test database runner/);
  const outside = run({ TEST_DB_MIGRATION_SCRIPT: "../outside.js", TEST_DB_SEED_SCRIPT: "../outside.js" });
  assert.notEqual(outside.status, 0);
  assert.match(outside.stderr, /project-relative/);
  const cloud = run({ TEST_DB_MIGRATION_SCRIPT: "scripts/initialize-test-db.mjs", TEST_DB_SEED_SCRIPT: "scripts/initialize-test-db.mjs", DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo" });
  assert.notEqual(cloud.status, 0);
  assert.match(cloud.stderr, /Refusing non-test database/);
  for (const target of ["127.0.0.1:5432/cinema_w2_test", "127.0.0.1:55432/production", "db/cinema_w2_test?host=other"]) {
    const result = run({ CI: "true", TEST_DB_MIGRATION_SCRIPT: "scripts/initialize-test-db.mjs", TEST_DB_SEED_SCRIPT: "scripts/initialize-test-db.mjs", DATABASE_URL: "postgresql://" + target });
    assert.match(result.stderr, /Refusing non-test database/);
  }
  const malformed = run({ TEST_DB_MIGRATION_SCRIPT: "scripts/initialize-test-db.mjs", TEST_DB_SEED_SCRIPT: "scripts/initialize-test-db.mjs", DATABASE_URL: "malformed-private-fixture-value" });
  assert.notEqual(malformed.status, 0);
  assert.match(malformed.stderr, /expected isolated test PostgreSQL URL/);
  assert.ok(!malformed.stderr.includes("malformed-private-fixture-value"));
});

test("handoff runners receive only the isolated URL even when service-specific cloud URLs are inherited", () => {
  const testRoot = realpathSync("test");
  const directory = mkdtempSync(join(testRoot, ".db-runner-"));
  try {
    const file = join(directory, "fixture.mjs");
    writeFileSync(file, `const keys = ['DATABASE_URL','CORE_DATABASE_URL','PAYMENT_DATABASE_URL','NOTIFICATION_DATABASE_URL','TEST_DATABASE_URL','NOTIFICATION_TEST_DATABASE_URL']; if(!keys.every(key=>process.env[key]===process.env.DATABASE_URL))process.exit(2); console.log('isolated');`);
    const script = relative(process.cwd(), file);
    const result = spawnSync(process.execPath, ["scripts/initialize-test-db.mjs"], { encoding: "utf8", env: {
      ...process.env, TEST_DB_MIGRATION_SCRIPT: script, TEST_DB_SEED_SCRIPT: script,
      DATABASE_URL: "postgresql://fixture:fixture@db/cinema_w2_test",
      CORE_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      PAYMENT_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      NOTIFICATION_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      TEST_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
      NOTIFICATION_TEST_DATABASE_URL: "postgresql://fixture:fixture@cloud.invalid/demo",
    } });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split(/\r?\n/), ["isolated", "isolated"]);
  } finally {
    const location = relative(testRoot, realpathSync(directory));
    if (!location || location.startsWith("..") || isAbsolute(location)) throw new Error("Refusing cleanup outside test fixture directory");
    rmSync(directory, { recursive: true, force: true });
  }
});

test("CI rejects incomplete runner pairs and invalid benchmark switches before connecting", () => {
  for (const [migrate, seed, perf, message] of [
    ["migration.js", "", "", /Set both/], ["", "seed.js", "", /Set both/],
    ["", "", "true", /requires migration/], ["", "", "yes", /must be true or false/],
  ]) {
    const result = spawnSync(process.execPath, ["scripts/ci-postgres.mjs"], {
      encoding: "utf8", env: { ...process.env, CI: "true", TEST_DB_MIGRATION_SCRIPT: migrate, TEST_DB_SEED_SCRIPT: seed, API_BENCHMARK_ENABLED: perf },
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
  }
});

test("handoff propagates a seed failure after a successful migration", t => {
  const dir = mkdtempSync(join(realpathSync("test"), ".db-runner-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const runner = name => relative(process.cwd(), join(dir, name + ".mjs"));
  writeFileSync(runner("migrate"), "console.log('migrated')");
  writeFileSync(runner("seed"), "process.exit(9)");
  const result = spawnSync(process.execPath, ["scripts/initialize-test-db.mjs"], {
    encoding: "utf8", env: { ...process.env, TEST_DB_MIGRATION_SCRIPT: runner("migrate"),
      TEST_DB_SEED_SCRIPT: runner("seed"), DATABASE_URL: "postgresql://db/cinema_w2_test" },
  });
  assert.equal(result.stdout.trim(), "migrated");
  assert.equal(result.status, 9);
});
