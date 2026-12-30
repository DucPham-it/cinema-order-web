import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { prepare, validateConfig, parseSettings } from "../scripts/sandbox-credentials.mjs";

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

test("Core image contains the shared SeatMap parser and writable sandbox directories for the node user", () => {
  const dockerfile = readFileSync("Dockerfile", "utf8");
  const parser = "apps/web/src/features/seatmap/seat-websocket-url.js";
  assert.ok(existsSync(parser));
  assert.ok(dockerfile.includes(`COPY ${parser} ./${parser}`));
  const setup = dockerfile.split(/\r?\n/).find(line => line.startsWith("RUN mkdir -p /sandbox/"));
  assert.ok(setup);
  for (const volume of services.keys.volumes) {
    assert.ok(setup.split(" ").includes(volume.split(":")[1]), volume);
  }
  assert.match(setup, /chown -R node:node \/sandbox/);
  assert.ok(dockerfile.indexOf(setup) < dockerfile.lastIndexOf("USER node"));
});

test("the default stack requires keys, a healthy database, migration, seed and three healthy APIs", () => {
  assert.equal(services.db.depends_on.keys.condition, "service_completed_successfully");
  assert.equal(services.initialize.depends_on.db.condition, "service_healthy");
  assert.equal(services.initialize.environment.TEST_DB_MIGRATION_SCRIPT, "database/migrate-test.mjs");
  assert.equal(services.initialize.environment.TEST_DB_SEED_SCRIPT, "database/seed-test.mjs");
  assert.equal(services.initialize.command.at(-1), "scripts/initialize-test-db.mjs");
  for (const role of roles) {
    const service = services[role];
    assert.equal(service.environment.SANDBOX_SERVICE, role);
    assert.equal(service.environment.NODE_ENV, "test");
    assert.ok(service.command.includes("./scripts/sandbox-env.mjs"));
    assert.deepEqual(service.volumes, [(role === "initialize" ? "seed" : role) + "_keys:/sandbox/" + role + ":ro"]);
    if (role !== "initialize") {
      assert.equal(services.web.depends_on[role].condition, "service_healthy");
      if (role !== "notification") assert.equal(service.depends_on.initialize.condition, "service_completed_successfully");
    }
  }
});

test("repeated startup keeps signing keys stable and limits each service to its own credentials", t => {
  const root = mkdtempSync(join(tmpdir(), "sandbox-keys-"));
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
  const root = mkdtempSync(join(tmpdir(), "sandbox-recovery-"));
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

test("the legacy developer DB remains distinct from the default sandbox", () => {
  const dev = parse(readFileSync("docker-compose.yml", "utf8"), { merge: true });
  assert.equal(dev.name, "cinema-local");
  assert.notEqual(dev.name, name);
  const db = dev.services.db;
  assert.equal(db.environment.POSTGRES_USER, "cinema_local");
  assert.equal(db.environment.POSTGRES_DB, "cinema_local");
  assert.deepEqual(db.ports, ["127.0.0.1:15432:5432"]);
  assert.ok(db.volumes.includes("cinema_local_data:/var/lib/postgresql/data"));
  assert.equal(services.db.ports, undefined);
  assert.equal(services.db.environment.POSTGRES_USER, "cinema_test");
  assert.ok(!services.db.volumes.some(v => v.startsWith("cinema_local_data:")));
  const guide = readFileSync("README.md", "utf8");
  assert.ok(guide.includes("docker compose -f docker-compose.yml up -d db"));
  assert.ok(guide.includes("docker compose -f docker-compose.yml exec -T db"));
});

test("development instructions select the legacy file for database and mail commands", () => {
  const dev = parse(readFileSync("docker-compose.yml", "utf8"));
  assert.deepEqual(dev.services.mailpit.profiles, ["mail"]);
  assert.deepEqual(dev.services.mailpit.ports, ["127.0.0.1:1025:1025", "127.0.0.1:8025:8025"]);
  const guide = readFileSync("README.md", "utf8");
  for (const command of ["--profile mail up -d --wait", "exec -T db createdb -U cinema_local cinema_google_test",
    "--profile mail up -d mailpit", "exec -T db psql -v ON_ERROR_STOP=1 -U cinema_local"]) {
    assert.ok(guide.includes("docker compose -f docker-compose.yml " + command), command);
  }
  for (const file of ["README.md", "services/api/README.md", "services/api/src/modules/auth/README.md", "services/notification/README.md"]) {
    checkDevelopmentCommands(readFileSync(file, "utf8"));
  }
});

function checkDevelopmentCommands(markdown) {
  const text = markdown.replace(/\\\r?\n\s*/g, " ");
  for (const [cmd] of text.matchAll(/\bdocker[ \t]+compose\b[^\x60\r\n|;&]*/g)) {
    if (/\bcinema_local\b|--profile[ =]+mail\b|\bup\b.*\b(?:db|mailpit)\b/.test(cmd)) {
      const files = [...cmd.matchAll(/\s(?:-f\s+|--file[ =]+)(?:\.\/)?(\S+)/g)].map(m => m[1]);
      assert.deepEqual(files, ["docker-compose.yml"], "expected only docker-compose.yml for development");
    }
  }
}

test("legacy DB instructions are checked inside tables, inline code and fenced blocks", () => {
  for (const sample of [
    "| Auth | `docker compose exec -T db createdb -U cinema_local demo` |",
    "Chạy `docker compose --profile mail up -d mailpit`.",
    "```bash\r\ndocker compose up -d db\r\n```",
    "`docker compose -f compose.yaml up -d db`",
  ]) {
    assert.throws(() => checkDevelopmentCommands(sample), /docker/);
    checkDevelopmentCommands(sample.replace(" -f compose.yaml", "").replace("docker compose", "docker compose -f docker-compose.yml"));
  }
  checkDevelopmentCommands("Chạy `docker compose up -d --build --wait`.");
});

function requireSwagger(job, step) {
  const env = { ...job.env, ...step.env };
  assert.equal(env.SANDBOX_TEST_CONTRACT, "1", "Swagger must be enabled for " + step.name);
}

test("CI enables Swagger on every live sandbox step even with step overrides", () => {
  const { jobs } = parse(readFileSync(".github/workflows/verify.yml", "utf8"));
  for (const [name, count] of [["compose-acceptance", 1], ["sandbox-smoke", 2]]) {
    const job = jobs[name];
    const steps = job.steps.filter(step => step.run?.includes("test/sandbox.test.js"));
    assert.equal(steps.length, count);
    for (const step of steps) {
      requireSwagger(job, step);
      for (const value of ["0", "", null]) {
        const disabled = { ...step, env: { ...step.env, SANDBOX_TEST_CONTRACT: value } };
        assert.throws(() => requireSwagger(job, disabled), /Swagger must be enabled/);
      }
    }
  }
});

test("CI checks the default stack twice on an isolated runner without removing volumes", () => {
  const job = parse(readFileSync(".github/workflows/verify.yml", "utf8")).jobs["sandbox-smoke"];
  assert.equal(job["runs-on"], "ubuntu-latest");
  assert.equal(job.env.SANDBOX_TEST_LIVE, "1");
  assert.equal(job.env.SANDBOX_TEST_DB, "1");
  assert.match(job.env.COMPOSE_PROJECT_NAME, /github\.run_id.*github\.run_attempt/);
  const runs = job.steps.map(step => step.run ?? "").join("\n");
  assert.equal(runs.match(/check-artifacts\.py --run node --test test\/sandbox\.test\.js/g)?.length, 2);
  assert.match(runs, /docker compose up -d --build --wait/);
  const [before, after] = job.steps.filter(step => step.run?.includes("test/sandbox.test.js"));
  assert.ok(before.env.SANDBOX_SAVE_SNAPSHOT);
  assert.equal(after.env.SANDBOX_COMPARE_SNAPSHOT, before.env.SANDBOX_SAVE_SNAPSHOT);
  assert.match(after.run, /^docker compose -f compose\.yaml down\ndocker compose -f compose\.yaml up .*--wait.*\npython3 /);
  assert.doesNotMatch(runs, /\bdown\b.*(?:-v\b|--volumes)/);
  assert.equal(job.steps.at(-1).if, "always()");
  assert.equal(job.steps.at(-1).run, "docker compose -f compose.yaml down");
});

const migrations = [
  "001_init_schema.sql", "002_notification_delivery.sql", "003_supabase_roles.sql",
  "004_core_auth_version.sql", "005_week3_contract.sql", "006_google_auth.sql",
  "007_google_login_challenges.sql",
  "008_booking_showtime_snapshot.sql",
  "009_community_posts.sql",
  "010_payment_create_recovery.sql",
  "011_community_moderation.sql",
  "012_community_rls_policies.sql",
];

function verifyDatabase(snapshot) {
  assert.equal(snapshot.database, "cinema_w2_test");
  assert.deepEqual(snapshot.versions, migrations);
  assert.ok(snapshot.users === 7 && snapshot.roles === 3 && snapshot.movies === 5, "unexpected sandbox seed");
  assert.ok(snapshot.google, "missing Google auth migrations");
  assert.ok(snapshot.cluster && snapshot.accounts?.length === 7 && snapshot.catalog?.length === 5);
}

function verifyCommunityUpgrade(snapshot, baseline) {
  verifyDatabase(snapshot);
  assert.equal(snapshot.versions[8], "009_community_posts.sql");
  // Reconstruct the exact v8 snapshot layout used by the previous sandbox.
  const previous = { ...snapshot, versions: snapshot.versions.slice(0, 8) };
  assert.ok(snapshotDigest(previous) === baseline, "expected the same v8 cluster and seed");
}

function snapshotDigest(snapshot) {
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}

function checkSnapshot(snapshot, { SANDBOX_SAVE_SNAPSHOT: save, SANDBOX_COMPARE_SNAPSHOT: compare }) {
  verifyDatabase(snapshot);
  assert.ok(!(save && compare), "choose either save or compare");
  // Keep only a digest of stable fixture fields. Salted password hashes change on seed.
  const digest = snapshotDigest(snapshot);
  if (save) writeFileSync(save, digest, { flag: "wx", mode: 0o600 });
  if (compare) assert.ok(readFileSync(compare, "utf8") === digest, "database or seed changed after restart");
}

function databaseFixture() {
  return { database: "cinema_w2_test", versions: migrations, cluster: "a",
    users: 7, accounts: [1, 2, 3, 4, 5, 6, 7], roles: 3, movies: 5, catalog: [1, 2, 3, 4, 5], google: true };
}

test("database smoke rejects missing, renamed or duplicated migrations and unexpected seed", () => {
  const sample = databaseFixture();
  verifyDatabase(sample);
  for (const patch of [{ database: "cinema_demo" }, { versions: migrations.slice(1) },
    { versions: ["001_wrong.sql", ...migrations.slice(1)] }, { versions: [...migrations, migrations[0]] },
    { users: 6 }, { users: 14 }, { movies: 10 }, { movies: 0 }, { roles: 2 }, { google: false }]) {
    assert.throws(() => verifyDatabase({ ...sample, ...patch }));
  }
});

test("restart requires the same cluster and fixtures even when counts match", t => {
  const path = join(fixture(t), "baseline");
  const save = { SANDBOX_SAVE_SNAPSHOT: path };
  const compare = { SANDBOX_COMPARE_SNAPSHOT: path };
  const sample = databaseFixture();
  assert.throws(() => checkSnapshot(sample, compare), { code: "ENOENT" });
  checkSnapshot(sample, save);
  assert.throws(() => checkSnapshot(sample, save), { code: "EEXIST" });
  checkSnapshot(sample, compare);
  for (const patch of [{ cluster: "b" }, { catalog: [1, 2, 3, 4, 6] }, { accounts: [1, 2, 3, 4, 5, 6, 8] }]) {
    assert.throws(() => checkSnapshot({ ...sample, ...patch }, compare), /changed after restart/);
  }
});

test("upgrades from eight migrations through Community and Payment recovery without replacing the database or seed", () => {
  const current = databaseFixture();
  const old = { ...current, versions: current.versions.slice(0, 8) };
  const baseline = snapshotDigest(old);
  verifyCommunityUpgrade(current, baseline);
  assert.throws(() => verifyCommunityUpgrade(current, snapshotDigest(current)));
  for (const patch of [{ versions: old.versions }, { versions: [...current.versions, current.versions[8]] },
    { versions: [...old.versions, "009_wrong.sql"] }, { cluster: "b" },
    { accounts: [1, 2, 3, 4, 5, 6, 8] }, { catalog: [1, 2, 3, 4, 6] }]) {
    assert.throws(() => verifyCommunityUpgrade({ ...current, ...patch }, baseline));
  }
});

if (process.env.SANDBOX_UPGRADE_FROM_V8 !== undefined) {
  assert.ok(process.env.SANDBOX_UPGRADE_FROM_V8 && process.env.SANDBOX_TEST_DB === "1"
    && !process.env.SANDBOX_SAVE_SNAPSHOT && !process.env.SANDBOX_COMPARE_SNAPSHOT,
    "v8 upgrade requires a baseline and DB smoke without restart flags");
}

if (process.env.SANDBOX_TEST_DB === "1") {
  test("live database has the sandbox migrations and seed", () => {
    const result = spawnSync("docker", ["compose", "-f", "compose.yaml", "exec", "-T", "db",
      "psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "cinema_test", "-d", "cinema_w2_test", "-c",
      `SELECT json_build_object(
        'community', (SELECT count(*) FROM pg_tables WHERE schemaname='cinema_core'
          AND tablename IN ('posts','post_comments','post_reactions')),
        'database', current_database(),
        'versions', (SELECT json_agg(name ORDER BY id) FROM cinema_migration.knex_migrations),
        'legacyVersions', (SELECT json_agg(name ORDER BY name) FROM cinema_core.schema_migrations),
        'migrationLocks', (SELECT json_agg(is_locked) FROM cinema_migration.knex_migrations_lock),
        'cluster', (SELECT system_identifier::text FROM pg_control_system()),
        'accounts', (SELECT json_agg(json_build_array(id, role, cinema_id) ORDER BY id) FROM cinema_core.users),
        'catalog', (SELECT json_agg(json_build_array(id, slug, title) ORDER BY id) FROM cinema_core.movies),
        'users', (SELECT count(*) FROM cinema_core.users),
        'roles', (SELECT count(DISTINCT role) FROM cinema_core.users WHERE role IN ('admin','manager','staff')),
        'movies', (SELECT count(*) FROM cinema_core.movies),
        'google', to_regclass('cinema_core.google_login_challenges') IS NOT NULL AND EXISTS (
          SELECT 1 FROM information_schema.columns WHERE table_schema='cinema_core'
            AND table_name='users' AND column_name='google_sub'))`], { encoding: "utf8", timeout: 30000 });
    assert.equal(result.status, 0, "Cannot query sandbox. Check COMPOSE_PROJECT_NAME.");
    const { community, legacyVersions, migrationLocks, ...snapshot } = JSON.parse(result.stdout);
    assert.deepEqual(legacyVersions, snapshot.versions, "legacy migration history differs from Knex");
    assert.deepEqual(migrationLocks, [0], "Knex migration lock must be released");
    assert.equal(community, 3, "missing Community tables");
    if (process.env.SANDBOX_UPGRADE_FROM_V8) {
      verifyCommunityUpgrade(snapshot, readFileSync(process.env.SANDBOX_UPGRADE_FROM_V8, "utf8"));
    }
    checkSnapshot(snapshot, process.env);
    console.log("Sandbox migrations %d, users %d, movies %d", snapshot.versions.length, snapshot.users, snapshot.movies);
  });
}

function operations(spec) {
  const methods = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace"]);
  return new Set(Object.entries(spec.paths).flatMap(([path, item]) =>
    Object.keys(item).filter(key => methods.has(key)).map(key => key.toUpperCase() + " " + path)));
}

function operationDrift(expected, actual) {
  const registry = operations(expected);
  const live = operations(actual);
  assert.ok(registry.size > 0, "empty Core registry");
  return {
    missing: [...registry].filter(op => !live.has(op)).sort(),
    extra: [...live].filter(op => !registry.has(op)).sort(),
  };
}

test("Swagger comparison ignores metadata but detects method swaps even with equal counts", () => {
  const registry = { paths: { "/movies": { get: {}, parameters: [] }, "/auth/google": { post: {} } } };
  const live = { paths: { "/auth/google": { post: {}, summary: "OAuth" }, "/movies": { get: {} } } };
  assert.deepEqual(operationDrift(registry, live), { missing: [], extra: [] });
  delete live.paths["/auth/google"].post;
  assert.deepEqual(operationDrift(registry, live), { missing: ["POST /auth/google"], extra: [] });
  live.paths["/auth/google"].get = {};
  assert.deepEqual(operationDrift(registry, live), {
    missing: ["POST /auth/google"], extra: ["GET /auth/google"],
  });
  assert.throws(() => operationDrift({ paths: {} }, live), /empty Core registry/);
});

const communityRoutes = {
  "/posts/upload-url": ["post"],
  "/posts": ["get", "post"],
  "/posts/{postId}": ["get", "patch", "delete"],
  "/posts/{postId}/reaction": ["put", "delete"],
  "/posts/{postId}/comments": ["get", "post"],
  "/comments/{commentId}": ["patch", "delete"],
};

// Ignore documentation text, never a schema property named "description" or "summary".
function contractShape(value) {
  if (Array.isArray(value)) return value.map(contractShape);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key, item]) => !(typeof item === "string" && (key === "description" || key === "summary")))
    .map(([key, item]) => [key, ["const", "enum", "default", "example"].includes(key) ? item : contractShape(item)]));
}

function verifyCommunity(registry, live) {
  assert.deepEqual(live.security, registry.security, "Document security");
  const schemes = new Set();
  for (const [path, methods] of Object.entries(communityRoutes)) {
    const expectedPath = registry.paths[path];
    const actualPath = live.paths[path];
    assert.ok(expectedPath && actualPath, path);
    assert.deepEqual(contractShape(actualPath.parameters),
      contractShape(expectedPath.parameters), "Path parameters " + path);
    for (const method of methods) {
      const expected = expectedPath[method];
      const label = method.toUpperCase() + " " + path;
      assert.ok(expected?.tags?.includes("community") && expected.responses, label);
      assert.deepEqual(contractShape(actualPath[method]), contractShape(expected), label);
      for (const requirement of expected.security ?? registry.security ?? []) {
        for (const name of Object.keys(requirement)) schemes.add(name);
      }
    }
  }
  for (const name of schemes) {
    const expected = registry.components?.securitySchemes?.[name];
    assert.ok(expected, "Missing registry security scheme " + name);
    assert.deepEqual(contractShape(live.components?.securitySchemes?.[name]),
      contractShape(expected), "Security scheme " + name);
  }
}

test("Community requires all twelve routes and detects changes beyond HTTP methods", () => {
  const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const live = structuredClone(registry);
  verifyCommunity(registry, live);
  for (const [path, methods] of Object.entries(communityRoutes)) {
    for (const method of methods) {
      const operation = live.paths[path][method];
      delete live.paths[path][method];
      assert.throws(() => verifyCommunity(registry, live));
      live.paths[path][method] = operation;
    }
  }
  for (const mutate of [
    op => { op.security = [{ bearerAuth: [] }]; },
    op => { op.parameters = op.parameters.filter(param => param.name !== "movieId"); },
    op => { op.responses[200].content["application/json"].schema = {}; },
  ]) {
    const changed = structuredClone(registry);
    mutate(changed.paths["/posts"].get);
    assert.throws(() => verifyCommunity(registry, changed), /GET \/posts/);
  }
});

test("Community detects added, removed or weakened document security with unchanged operations", () => {
  const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const secured = { ...registry, security: [{ bearerAuth: [] }] };
  const absent = { ...registry };
  delete absent.security;

  verifyCommunity(secured, structuredClone(secured));
  assert.throws(() => verifyCommunity(absent, secured), /Document security/);
  assert.throws(() => verifyCommunity(secured, absent), /Document security/);
  for (const security of [[], [{ bearerAuth: [] }, {}]]) {
    assert.throws(() => verifyCommunity(secured, { ...secured, security }), /Document security/);
  }
});

test("Community rejects missing or changed bearerAuth definitions and weakened operation security", () => {
  const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const live = structuredClone(registry);
  live.components.securitySchemes.bearerAuth.scheme = "basic";
  assert.throws(() => verifyCommunity(registry, live), /Security scheme bearerAuth/);
  delete live.components.securitySchemes.bearerAuth;
  assert.throws(() => verifyCommunity(registry, live), /Security scheme bearerAuth/);
  live.components = registry.components;
  live.paths["/posts"].post.security = [];
  assert.throws(() => verifyCommunity(registry, live), /POST \/posts/);
});

test("Community checks path parameters even when all operation objects match", () => {
  const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const live = structuredClone(registry);
  live.paths["/posts"].parameters = [
    { name: "region", in: "query", required: true, schema: { type: "string" } },
  ];
  assert.throws(() => verifyCommunity(registry, live), /Path parameters \/posts/);
  assert.throws(() => verifyCommunity(live, registry), /Path parameters \/posts/);
});

test("Community tolerates wording changes but keeps schema fields named description", () => {
  const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const live = structuredClone(registry);
  const list = live.paths["/posts"].get;
  list.summary = "Posts";
  list.description = "Updated documentation";
  list.responses[200].description = "OK";
  live.components.securitySchemes.bearerAuth.description = "Access token";
  verifyCommunity(registry, live);
  const schema = list.responses[200].content["application/json"].schema;
  schema.description = "Response envelope";
  verifyCommunity(registry, live);
  schema.properties.description = { type: "string" };
  assert.throws(() => verifyCommunity(registry, live), /GET \/posts/);
});

if (process.env.SANDBOX_TEST_CONTRACT === "1") {
  test("live Core Swagger matches every registry operation", async () => {
    const registry = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
    const response = await fetch("http://localhost:4182/openapi.json", {
      redirect: "error", signal: AbortSignal.timeout(8000),
    });
    assert.equal(response.status, 200);
    const live = await response.json();
    verifyCommunity(registry, live);
    const drift = operationDrift(registry, live);
    assert.deepEqual(drift, { missing: [], extra: [] }, JSON.stringify(drift));
    console.log("Swagger Core operations matched: %d", operations(live).size);
  });
}

if (process.env.SANDBOX_TEST_BROWSER === "1") {
  test("browser session on the local Compose stack", async t => {
    assert.ok(!process.env.DEBUG && !process.env.PWDEBUG, "Disable debug logging before testing credentials");
    const { chromium } = await import("@playwright/test");
    function compose(...args) {
      const result = spawnSync("docker", ["compose", "-f", "compose.yaml", ...args],
        { encoding: "utf8", timeout: 45000 });
      assert.equal(result.status, 0, "Check the running sandbox and COMPOSE_PROJECT_NAME");
      return result.stdout.trim();
    }
    assert.equal(compose("port", "web", "80"), "127.0.0.1:4182");
    const password = compose("run", "--rm", "--no-deps", "-T", "initialize", "node", "-e",
      "process.stdout.write(require('/sandbox/initialize/env.json').W3_SEED_PASSWORD)");
    assert.ok(password.length > 0);
    const browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
      args: ["--host-resolver-rules=MAP localhost 127.0.0.1"],
    });
    t.after(() => browser.close());
    for (const role of ["admin", "manager", "staff"]) {
      await t.test(role, async sub => {
        const context = await browser.newContext();
        sub.after(() => context.close());
        const page = await context.newPage();
        // Use a same-origin document without the SPA's automatic refresh.
        await page.goto("http://localhost:4182/health");
        assert.equal(page.url(), "http://localhost:4182/health");
        const email = role + "@cinema.example";
        const post = (step, body = {}) => page.evaluate(async ({ step, body }) => {
          const res = await fetch("/api/v1/auth/" + step, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(10000),
          });
          const data = (await res.json()).data;
          return { status: res.status, role: data?.user?.role, email: data?.user?.email,
            token: typeof data?.accessToken === "string" && data.accessToken.length > 0 };
        }, { step, body });
        const cookie = async () => (await context.cookies("http://localhost:4182/api/v1/auth/refresh"))
          .find(item => item.name === "refresh_token");
        assert.deepEqual(await post("login", { email, password }), { status: 200, role, email, token: true });
        const first = await cookie();
        assert.ok(first?.httpOnly && first.secure && first.sameSite === "Strict");
        const refreshed = await post("refresh");
        assert.ok(refreshed.status === 200 && refreshed.token);
        const next = await cookie();
        assert.ok(next?.httpOnly && next.secure && next.value !== first.value);
        assert.equal((await post("logout")).status, 200);
        assert.ok(!(await cookie()));
        assert.equal((await post("refresh")).status, 401);
      });
    }
  });
}

if (process.env.SANDBOX_TEST_LIVE === "1") {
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
    const movies = await get("/api/v1/movies", "application/json");
    const movie = movies.data.items[0];
    assert.ok(movie?.id, "sandbox seed must include a movie");
    const id = encodeURIComponent(movie.id);
    assert.match(await get("/movies/" + id, "text/html"), /id="root"/);
    const csr = await get("/benchmark/csr/movies/" + id, "text/html");
    const ssr = await get("/benchmark/ssr/movies/" + id, "text/html");
    assert.match(csr, /id="benchmark-root"><\/div>/);
    assert.match(csr, /src="\/assets\/benchmark-csr-[^"]+\.js"/);
    assert.doesNotMatch(csr, /data-benchmark-movie/);
    assert.ok(ssr.includes(`data-benchmark-movie="${movie.id}"`));
    assert.doesNotMatch(ssr, /<script\b/);
    for (const html of [csr, ssr]) assert.match(html, /href="\/benchmark-assets\/movie\.css"/);
    assert.match(await get("/benchmark-assets/movie.css", "text/css"), /\.film-detail/);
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
      try { await import("./scripts/sandbox-env.mjs"); }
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
