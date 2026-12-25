import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { prepare, validateConfig, parseSettings } from "../scripts/n5-sandbox.mjs";

const text = readFileSync("compose.yaml", "utf8");
const { services, networks, name } = parse(text, { merge: true });
const roles = ["initialize", "api", "payment", "notification"];

test("sandbox has its own database and exposes only loopback SPA and inbox", () => {
  assert.equal(name, "cinema-sandbox");
  assert.ok(!text.includes("$") && !text.includes("cinema_local"));
  assert.equal(networks.private.internal, true);
  assert.deepEqual(services.db.volumes, ["db_keys:/keys:ro", "sandbox_data:/var/lib/postgresql/data"]);
  assert.equal(services.db.environment.POSTGRES_DB, "cinema_w2_test");
  assert.equal(services.keys.network_mode, "none");
  for (const [id, service] of Object.entries(services)) {
    if (id === "web" || id === "mailpit") continue;
    assert.equal(service.ports, undefined);
    if (id !== "guard" && id !== "keys" && id !== "notification") assert.deepEqual(service.networks, ["private"]);
  }
  assert.deepEqual(services.web.ports, ["127.0.0.1:4182:80"]);
  assert.deepEqual(services.mailpit.ports, ["127.0.0.1:8028:8025"]);
  assert.equal(services.notification.network_mode, "service:api");
});

test("the default stack requires keys, a healthy database, migration, seed and three healthy APIs", () => {
  assert.equal(services.db.depends_on.keys.condition, "service_completed_successfully");
  assert.equal(services.initialize.depends_on.db.condition, "service_healthy");
  assert.equal(services.initialize.environment.W2_MIGRATE_SCRIPT, "database/migrate-w3.mjs");
  assert.equal(services.initialize.environment.W2_SEED_SCRIPT, "database/seed-w3.mjs");
  assert.equal(services.initialize.command.at(-1), "scripts/w2-db-handoff.mjs");
  for (const role of roles) {
    const service = services[role];
    assert.equal(service.environment.SANDBOX_SERVICE, role);
    assert.equal(service.environment.NODE_ENV, "test");
    assert.ok(service.command.includes("./scripts/n5-sandbox-env.mjs"));
    assert.deepEqual(service.volumes, [(role === "initialize" ? "seed" : role) + "_keys:/sandbox/" + role + ":ro"]);
    if (role !== "initialize") {
      assert.equal(services.web.depends_on[role].condition, "service_healthy");
      if (role !== "notification") assert.equal(service.depends_on.initialize.condition, "service_completed_successfully");
    }
  }
});

test("repeated startup keeps signing keys stable and limits each service to its own credentials", t => {
  const root = mkdtempSync(join(tmpdir(), "n5-sandbox-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["master", "db", ...roles]) mkdirSync(join(root, dir));
  const load = role => JSON.parse(readFileSync(join(root, role, "env.json"), "utf8"));
  prepare(root);
  const before = roles.map(load);
  prepare(root);
  assert.ok(roles.every((role, i) => JSON.stringify(load(role)) === JSON.stringify(before[i])));
  const [seed, api, payment, notification] = before;
  const password = readFileSync(join(root, "db", "password"), "utf8");
  assert.ok(password.length === 64 && before.every(env =>
    env.DATABASE_URL === "postgresql://cinema_test:" + password + "@db:5432/cinema_w2_test"));
  assert.ok(seed.W3_SEED_PASSWORD && seed.TICKET_SECRET === api.TICKET_SECRET);
  assert.ok(api.CORE_SERVICE_PRIVATE_KEY && payment.PAYMENT_SERVICE_PRIVATE_KEY);
  assert.ok(payment.CORE_SERVICE_PUBLIC_KEY && payment.CORE_SERVICE_PUBLIC_KEY === notification.CORE_SERVICE_PUBLIC_KEY);
  assert.ok(!api.PAYMENT_SERVICE_PRIVATE_KEY && !payment.CORE_SERVICE_PRIVATE_KEY && !notification.CORE_SERVICE_PRIVATE_KEY);
  assert.ok([api, payment, notification].every(env => !env.W3_SEED_PASSWORD));
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "n5-recovery-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["master", "db", ...roles]) mkdirSync(join(root, dir));
  prepare(root);
  return root;
}

test("existing DB or service credentials cannot be silently rotated without a master", t => {
  const root = fixture(t);
  const file = join(root, "master", "keys.json");
  const password = join(root, "db", "password");
  const original = readFileSync(password);
  rmSync(file);
  assert.throws(() => prepare(root), /Missing sandbox master/);
  assert.ok(original.equals(readFileSync(password)));
  rmSync(password);
  assert.throws(() => prepare(root), /Missing sandbox master/);
  assert.ok(!existsSync(file) && !existsSync(password));
});

test("invalid or mismatched master leaves every derived file untouched", t => {
  const root = fixture(t);
  const master = join(root, "master", "keys.json");
  const keys = JSON.parse(readFileSync(master, "utf8"));
  const files = [join(root, "db", "password"), ...roles.map(role => join(root, role, "env.json"))];
  const snapshots = files.map(file => readFileSync(file));
  for (const change of [
    { database: "0".repeat(64), PAYMENT_SERVICE_PRIVATE_KEY: undefined },
    { PAYMENT_SERVICE_PUBLIC_KEY: keys.CORE_SERVICE_PUBLIC_KEY },
    { database: "1".repeat(64) },
    { TICKET_SECRET: false },
    { NODE_ENV: "production" },
  ]) {
    writeFileSync(master, JSON.stringify({ ...keys, ...change }));
    assert.throws(() => prepare(root), /sandbox|signing keys|master keys|volumes/);
    assert.ok(files.every((file, i) => snapshots[i].equals(readFileSync(file))));
  }
});

test("a conflict in the last volume blocks all writes, then a missing file can be restored", t => {
  const root = fixture(t);
  const first = join(root, "initialize", "env.json");
  const last = join(root, "notification", "env.json");
  const saved = readFileSync(first);
  const original = readFileSync(last);
  rmSync(first);
  writeFileSync(last, "{}");
  assert.throws(() => prepare(root), /volumes disagree/);
  assert.ok(!existsSync(first));
  writeFileSync(last, original);
  prepare(root);
  assert.ok(saved.equals(readFileSync(first)));
});

test("loader rejects missing, foreign, malformed and wrong-service values without disclosing them", t => {
  const root = fixture(t);
  for (const role of roles) {
    const config = JSON.parse(readFileSync(join(root, role, "env.json"), "utf8"));
    validateConfig(role, config);
    for (const key of Object.keys(config)) {
      const missing = { ...config };
      delete missing[key];
      assert.throws(() => validateConfig(role, missing), /missing/);
      for (const value of [null, 42, [], "invalid"]) {
        assert.throws(() => validateConfig(role, { ...config, [key]: value }), /Invalid sandbox/);
      }
    }
    assert.throws(() => validateConfig(role, { ...config, NODE_ENV: "production" }), /Unexpected/);
    assert.throws(() => validateConfig(role, { ...config, DATABASE_URL: "postgresql://remote/other" }), /Invalid/);
    assert.throws(() => validateConfig(role === "api" ? "payment" : "api", config), /sandbox/);
  }
  assert.throws(() => validateConfig("__proto__", {}), /Unknown/);
  assert.throws(() => parseSettings('{"sensitive":"not-for-logs"'), { message: "Invalid sandbox JSON" });
});

test("data-only recovery guard blocks missing master before keys run", t => {
  const root = fixture(t);
  const guard = services.guard;
  assert.equal(services.keys.depends_on.guard.condition, "service_completed_successfully");
  assert.equal(guard.network_mode, "none");
  assert.deepEqual(guard.volumes, ["sandbox_data:/pgdata:ro", "master:/sandbox/master:ro"]);
  const script = guard.command.at(-1).replaceAll("/pgdata", "pgdata").replaceAll("/sandbox/master", "master");
  const run = () => spawnSync(process.execPath, ["-e", script], { cwd: root, encoding: "utf8" });
  mkdirSync(join(root, "pgdata"));
  writeFileSync(join(root, "pgdata", "PG_VERSION"), "17");
  assert.equal(run().status, 0);
  rmSync(join(root, "master", "keys.json"));
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /without master/);
  rmSync(join(root, "pgdata", "PG_VERSION"));
  assert.equal(run().status, 0);
});

test("nginx forwards Core and Swagger assets without swallowing SPA navigation", () => {
  const nginx = readFileSync("apps/web/nginx.conf", "utf8");
  const [, expression, block] = nginx.match(/location ~ (\S+) \{([^}]+)\}/) ?? [];
  assert.match(block, /proxy_pass http:\/\/api:3000;/);
  const matcher = new RegExp(expression);
  for (const path of ["/health", "/openapi.json", "/docs/", "/docs/swagger-ui-init.js"]) {
    assert.ok(matcher.test(path), path);
  }
  for (const path of ["/login", "/docs-other", "/healthcheck", "/openapiXjson"]) {
    assert.ok(!matcher.test(path), path);
  }
  assert.match(nginx, /location = \/docs \{[^}]+return 308 \/docs\//);
  assert.match(nginx, /try_files \$uri \$uri\/ \/index.html/);
});

if (process.env.N5_SANDBOX_LIVE === "1") {
  test("live sandbox returns real Core payloads and keeps SPA deep links", async () => {
    async function get(path, type) {
      const response = await fetch("http://localhost:4182" + path, { signal: AbortSignal.timeout(8000) });
      assert.equal(response.status, 200);
      assert.ok(response.headers.get("content-type")?.includes(type), path);
      return type === "application/json" ? response.json() : response.text();
    }
    const health = await get("/health", "application/json");
    assert.equal(health.data.service, "core");
    assert.equal(health.data.database, "ready");
    const spec = await get("/openapi.json", "application/json");
    assert.ok(spec.openapi && spec.paths["/movies"]?.get);
    for (const path of ["/docs", "/docs/"]) assert.match(await get(path, "text/html"), /id="swagger-ui"/);
    assert.match(await get("/docs/swagger-ui-init.js", "javascript"), /SwaggerUIBundle/);
    assert.match(await get("/login", "text/html"), /id="root"/);
  });
}

test("preload rejects malformed files before applying any environment changes", t => {
  const root = fixture(t);
  const original = JSON.parse(readFileSync(join(root, "api", "env.json"), "utf8"));
  for (const bad of [{ NODE_ENV: "production" }, { JWT_ACCESS_SECRET: null }, { TICKET_SECRET: undefined }]) {
    // Feed only the isolated child process a broken settings file.
    const script = `
      import fs from "node:fs";
      import { syncBuiltinESMExports } from "node:module";
      const read = fs.readFileSync;
      const file = "/sandbox/api/env.json";
      let loaded = false;
      fs.readFileSync = (path, ...args) => {
        if (path !== file) return read(path, ...args);
        loaded = true;
        return fs.readFileSync(0, "utf8");
      };
      syncBuiltinESMExports();
      let rejected = false;
      const before = JSON.stringify(process.env);
      try { await import("./scripts/n5-sandbox-env.mjs"); }
      catch (error) { rejected = /sandbox/i.test(error.message); }
      if (!loaded || !rejected || JSON.stringify(process.env) !== before) process.exitCode = 1;
    `;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, NODE_ENV: "test", SANDBOX_SERVICE: "api" },
      input: JSON.stringify({ ...original, ...bad }),
    });
    assert.equal(result.status, 0);
  }
});
