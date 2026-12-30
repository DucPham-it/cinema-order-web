import test from "node:test";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { checkProfiles, inspect as inspectDb } from "../scripts/n5-db-preflight.mjs";
import assert from "node:assert/strict";
import { parse } from "yaml";
import { demoModel, validateDemo, runDemo } from "../scripts/demo-compose.mjs";
import { blueprint, httpSmoke, isolated, probeRoles } from "../scripts/cloud-smoke.mjs";

function assertDemoOnly(model) {
  const reused = /cinema_local|cinema_w2_test|W3_SEED|W2_MIGRATE|starter|seed\.sql/.test(JSON.stringify(model));
  assert.equal(reused, false, "Demo must not reuse local or test settings");
}

test("failed demo assertions never include rendered credentials", () => {
  const model = demoModel();
  model.source = "cinema_local";
  const { POSTGRES_PASSWORD: password } = model.services.db.environment;
  assert.throws(() => assertDemoOnly(model), error => {
    const output = [error.stack, error.actual, error.expected, JSON.stringify(error)].join(" ");
    return error.code === "ERR_ASSERTION" && !output.includes(password) && !output.includes("postgresql://");
  });
});

test("demo keeps developer storage separate and runs migration before seed", () => {
  const local = parse(readFileSync("docker-compose.yml", "utf8"));
  assert.ok(local.services.db.volumes.includes("cinema_local_data:/var/lib/postgresql/data"));
  const model = demoModel();
  validateDemo(model);
  const { initialize, api, payment, notification } = model.services;
  assert.deepEqual(initialize.command, ["sh", "-ec",
    "node database/migrate-demo.mjs && node database/seed-demo.mjs"]);
  assertDemoOnly(model);
  for (const [role, service] of Object.entries({ core: api, payment, notification })) {
    const uri = new URL(service.environment.DATABASE_URL);
    assert.ok(uri.password === initialize.environment[role.toUpperCase() + "_DB_PASSWORD"]);
    assert.equal(service.environment.NODE_ENV, "development");
  }
  assert.throws(() => demoModel(["database/migrate-x;exit-demo.mjs", "database/seed-demo.mjs"]));
  assert.throws(() => demoModel(["database/migrate-w3.mjs", "database/seed-w3.mjs"]));
  assert.throws(() => demoModel(["database/migrate-demo.mjs", "../seed-demo.mjs"]));
});

test("demo forbids service-specific overrides even when DATABASE_URL is valid", () => {
  const keys = { api: "CORE_DATABASE_URL", payment: "PAYMENT_DATABASE_URL", notification: "NOTIFICATION_DATABASE_URL" };
  for (const [service, key] of Object.entries(keys)) {
    const model = demoModel();
    validateDemo(model);
    const env = model.services[service].environment;
    for (const override of [model.services.initialize.environment.DATABASE_URL, env.DATABASE_URL, ""]) {
      env[key] = override;
      assert.throws(() => validateDemo(model), { message: "Invalid demo database override: " + service });
    }
  }
});

test("demo rejects owner or shared runtime passwords even when the service URI matches", () => {
  for (const source of ["owner", "other", "empty"]) {
    const model = demoModel();
    const { db, initialize, payment } = model.services;
    const env = initialize.environment;
    const replacement = source === "owner" ? db.environment.POSTGRES_PASSWORD
      : source === "other" ? env.CORE_DB_PASSWORD : "";
    const uri = new URL(payment.environment.DATABASE_URL);
    uri.password = replacement;
    payment.environment.DATABASE_URL = uri.href;
    env.PAYMENT_DB_PASSWORD = replacement;
    assert.throws(() => validateDemo(model), { message: "Invalid demo role credentials" });
  }
});

test("demo rejects missing services, test DB reuse and premature startup", () => {
  for (const key of ["db", "web", "initialize", "mailpit", "api", "payment", "notification"]) {
    const model = demoModel();
    delete model.services[key];
    assert.throws(() => validateDemo(model));
  }
  for (const change of [
    s => { s.api.environment.DATABASE_URL = "postgresql://db/cinema_w2_test"; },
    s => { s.payment.depends_on.initialize.condition = "service_started"; },
    s => { s.initialize.environment.DATABASE_URL = "postgresql://db/cinema_local"; },
    s => { s.web.ports.push("4182:80"); },
    s => { s.db.volumes = ["cinema_local_data:/data"]; },
    s => { delete s.web.depends_on.notification; },
  ]) {
    const model = demoModel();
    change(model.services);
    assert.throws(() => validateDemo(model));
  }
});

test("demo enforces an exclusive PostgreSQL 17 network and loopback-only publishing", () => {
  for (const change of [
    m => { m.services.db.networks = ["local"]; },
    m => { m.services.api.networks.push("local"); },
    m => { m.services.notification.network_mode = "host"; },
    m => { m.networks.test.name = "cinema-w2-test"; },
    m => { m.services.initialize.ports = ["5555:5555"]; },
    m => { m.services.mailpit.ports = ["8027:8025"]; },
    m => { m.services.extra = { image: "postgres:17", ports: ["5556:5432"] }; },
    m => { m.services.db.image = "postgres:16"; },
    m => { m.services.db.tmpfs.push("/data"); },
    m => { m.services.initialize.volumes = ["./database:/data"]; },
    m => { m.volumes = { data: { external: true } }; },
  ]) {
    const model = demoModel();
    change(model);
    assert.throws(() => validateDemo(model), /Invalid demo/);
  }
});

const socket = "unix:///var/run/docker.sock";
const lockId = "a".repeat(64);
const marked = 'owner="disposable"';
function simulateDemo(action, { password = "fixture-only", missing, labels = "", fail,
  endpoint = socket, env = {}, daemon = {}, during } = {}) {
  const calls = [];
  const exec = (command, args, options) => {
    if (args[0] === "context") {
      if (fail === "inspect") throw new Error("inspect failed");
      return endpoint + "\r\n";
    }
    if (action !== "check" && (options.env.DOCKER_CONTEXT ||
        options.env.DOCKER_HOST !== (env.DOCKER_HOST || endpoint))) throw new Error("Endpoint changed");
    if (args[0] === "create") {
      if (daemon.lock || fail === "create") throw new Error("name conflict");
      daemon.lock = args[args.indexOf("--name") + 1];
      return lockId + "\r\n";
    }
    if (args[0] === "rm") {
      if (args.at(-1) !== lockId || fail === "rm") throw new Error("release failed");
      delete daemon.lock;
      return "";
    }
    calls.push([command, ...args].join(" "));
    if (args[0] === "ps" || ["up", "down"].includes(args[5])) during?.(args[0] === "ps" ? "ps" : args[5]);
    if (args[0] === "ps" && fail === "ps") throw new Error("ps failed");
    if (args[0] === "ps") return labels;
    if (args[5] === fail) throw new Error("sensitive fixture " + password);
    return "";
  };
  const result = runDemo(action, { ...env, DEMO_SEED_PASSWORD: password }, exec,
    path => path === missing ? undefined : { isFile: () => true });
  return { calls, result };
}

test("demo locks the daemon project across inspection and mutation, even through another endpoint", () => {
  for (const action of ["up", "down"]) {
    const daemon = {};
    const observed = [];
    const outer = simulateDemo(action, { daemon, labels: action === "up" ? "" : marked, during(step) {
      const competing = simulateDemo(step === "ps" ? "up" : "down", {
        daemon, endpoint: "unix:///alternate.sock", labels: step === "ps" ? "" : marked,
      });
      observed.push([step, daemon.lock, competing.result, competing.calls.some(c => c.startsWith("docker ps"))]);
    } });
    assert.equal(outer.result, true);
    assert.deepEqual(observed, ["ps", action].map(step => [step, "cinema-demo-n5-lock", false, false]));
    assert.equal(daemon.lock, undefined);
  }
});

test("demo releases only its own lock on refusal or failure and reports cleanup failures", () => {
  const daemon = { lock: "cinema-demo-n5-lock" };
  assert.equal(simulateDemo("up", { daemon }).result, false);
  assert.equal(daemon.lock, "cinema-demo-n5-lock");
  delete daemon.lock;
  for (const fail of ["ps", "up", "down", "occupied"]) {
    assert.equal(simulateDemo(fail === "down" ? "down" : "up", {
      daemon, fail, labels: ["occupied", "down"].includes(fail) ? marked : "",
    }).result, false);
    assert.equal(daemon.lock, undefined);
  }
  assert.equal(simulateDemo("up", { daemon, fail: "rm" }).result, false);
  assert.equal(daemon.lock, "cinema-demo-n5-lock");
});

test("demo up rejects absent handoffs and invalid passwords before Docker", () => {
  for (const missing of ["database/migrate-demo.mjs", "database/seed-demo.mjs"])
    assert.deepEqual(simulateDemo("up", { missing }), { result: false, calls: [] });
  for (const password of ["", "short", "        ", "🎬".repeat(4), "á".repeat(37)])
    assert.deepEqual(simulateDemo("up", { password }), { result: false, calls: [] });
});

test("only up starts a fresh isolated project, and Docker failures stay private", () => {
  const prefix = "docker compose -p cinema-demo -f - ";
  const check = prefix + "config --quiet";
  assert.deepEqual(simulateDemo("check"), { result: true, calls: [check] });
  const started = simulateDemo("up");
  assert.equal(started.result, true);
  assert.equal(started.calls[0], check);
  assert.match(started.calls[1], /docker ps -a --filter label=com\.docker\.compose\.project=cinema-demo /);
  assert.equal(started.calls[2], prefix + "up --build --wait --wait-timeout 180");
  assert.deepEqual(simulateDemo("up", { labels: marked }),
    { result: false, calls: started.calls.slice(0, 2) });
  assert.deepEqual(simulateDemo("up", { fail: "config" }), { result: false, calls: [check] });
  assert.deepEqual(simulateDemo("up", { fail: "up" }), { result: false, calls: started.calls });
});

test("down refuses absent, foreign or mixed demo projects and targets only the marked stack", () => {
  for (const labels of ["", 'owner=""', marked + '\nowner="other"', 'owner="disposable "',
    " " + marked, marked + " ", marked + "\n\n", marked + "\r\n" + 'owner=" disposable"']) {
    const stopped = simulateDemo("down", { labels });
    assert.equal(stopped.result, false);
    assert.equal(stopped.calls.length, 1);
  }
  const stopped = simulateDemo("down", { labels: marked + "\r\n" + marked + "\r\n" });
  assert.equal(stopped.result, true);
  assert.equal(stopped.calls[1], "docker compose -p cinema-demo -f - down");
});

test("demo refuses remote, ambiguous or unresolved daemons before any project operation", () => {
  for (const action of ["up", "down"]) {
    const labels = action === "down" ? marked : "";
    for (const options of [
      { env: { DOCKER_HOST: "tcp://demo.invalid:2376" } },
      { env: { DOCKER_CONTEXT: "remote" }, endpoint: "ssh://demo.invalid" },
      { env: { DOCKER_CONTEXT: "desktop-linux", DOCKER_HOST: socket } },
      { endpoint: "tcp://127.0.0.1:2375" }, { endpoint: "npipe:////server/pipe/docker_engine" },
      { endpoint: "" }, { fail: "inspect" },
    ]) assert.deepEqual(simulateDemo(action, { labels, ...options }), { result: false, calls: [] });
    for (const endpoint of [socket, "npipe:////./pipe/dockerDesktopLinuxEngine", "npipe:////./pipe/docker_engine"]) {
      assert.equal(simulateDemo(action, { labels, endpoint, env: { DOCKER_CONTEXT: "local" } }).result, true);
      assert.equal(simulateDemo(action, { labels, env: { DOCKER_HOST: endpoint } }).result, true);
    }
  }
});

test("Render requires three matching start commands, probes and external database secrets", () => {
  assert.ok(blueprint());
  for (const change of [
    s => s.pop(), s => { s[0].startCommand = s[1].startCommand; },
    s => { s[1].healthCheckPath = "/"; },
    s => { s[2].envVars.find(v => v.key === "DATABASE_URL").value = "inline"; },
    s => { s[0].envVars.find(v => v.key === "DB_SSL_MODE").value = "disable"; },
  ]) {
    const config = parse(readFileSync("render.yaml", "utf8"));
    change(config.services);
    assert.equal(blueprint(config), false);
  }
});

test("every Render service requires its own external settings", () => {
  const original = parse(readFileSync("render.yaml", "utf8"));
  for (const [i, service] of original.services.entries()) {
    for (const [j, variable] of service.envVars.entries()) {
      const missing = structuredClone(original);
      missing.services[i].envVars.splice(j, 1);
      assert.equal(blueprint(missing), false, service.name + " missing " + variable.key);
      if (variable.sync === false) {
        const inline = structuredClone(original);
        inline.services[i].envVars[j].value = "fixture";
        assert.equal(blueprint(inline), false, service.name + " inline " + variable.key);
      }
    }
  }
});

const roles = ["core", "payment", "notification"];
const rows = roles.flatMap(role => roles.map(schema => ({
  login: "cinema_core_app", role_name: "cinema_" + role + "_app", schema_name: "cinema_" + schema,
  schema_exists: true, schema_create: false, schema_usage: role === schema,
  any_table_dml: role === schema, all_business_table_dml: role === schema,
})));

test("rejects wrong login, missing schemas, cross grants and partial privileges", () => {
  assert.ok(isolated("core", rows));
  assert.equal(isolated("payment", rows), false);
  assert.equal(isolated("core", rows.slice(1)), false);
  for (const [index, key] of [[0, "schema_exists"], [0, "schema_create"], [0, "all_business_table_dml"],
    [1, "schema_usage"], [1, "any_table_dml"]]) {
    const bad = structuredClone(rows);
    bad[index][key] = !bad[index][key];
    assert.equal(isolated("core", bad), false);
  }
});

test("always rolls the read-only role probe back, including query errors", async () => {
  const calls = [];
  await assert.rejects(probeRoles({ async query(sql) {
    calls.push(sql);
    if (calls.length === 2) throw new Error("fixture");
  } }, "core"));
  assert.equal(calls[0], "BEGIN READ ONLY");
  assert.match(calls[1], /has_schema_privilege/);
  assert.equal(calls[2], "ROLLBACK");
});

const env = {
  CORE_ORIGIN: "https://core-demo.onrender.com", PAYMENT_ORIGIN: "https://payment-demo.onrender.com",
  NOTIFICATION_ORIGIN: "https://notification-demo.onrender.com", WEB_ORIGIN: "https://cinema-demo.vercel.app",
};
const config = { rewrites: [
  ...["/api/v1/:path*", "/share/:path*", "/benchmark/ssr/:path*"].map(source =>
    ({ source, destination: env.CORE_ORIGIN + source })),
  { source: "/benchmark/csr/movies/:movieId", destination: "/benchmark-csr.html" },
  { source: "/(.*)", destination: "/index.html" },
] };
const id = "11111111-1111-4111-8111-111111111111";
const json = data => Response.json({ success: true, statusCode: 200, data });
const html = text => new Response(text, { headers: { "Content-Type": "text/html; charset=utf-8" } });
const swaggerPage = '<div id="swagger-ui"></div><script src="./swagger-ui-bundle.js"></script>' +
  '<script src="./swagger-ui-standalone-preset.js"></script><script src="./swagger-ui-init.js"></script>';
const js = (text, status = 200) => new Response(text, { status, headers: { "Content-Type": "text/javascript" } });
function fixture(url, options) {
  assert.equal(options.redirect, "error");
  for (const role of roles) if (url === env[role.toUpperCase() + "_ORIGIN"] + "/health")
    return json({ service: role, database: "ready" });
  for (const service of ["core", "payment"]) {
    const origin = env[service.toUpperCase() + "_ORIGIN"];
    if (url === origin + "/docs/") return html(swaggerPage);
    if (url === origin + "/docs/swagger-ui-bundle.js") return js("window.SwaggerUIBundle = function() {}");
    if (url === origin + "/docs/swagger-ui-standalone-preset.js") return js("window.SwaggerUIStandalonePreset = {}");
    if (url === origin + "/docs/swagger-ui-init.js") return js("SwaggerUIBundle({})");
    if (url === origin + "/openapi.json")
      return Response.json(JSON.parse(readFileSync("contracts/openapi." + service + ".json", "utf8")));
  }
  if (url === env.WEB_ORIGIN + "/") return html('<div id="root"></div>');
  if (url === env.WEB_ORIGIN + "/api/v1/movies") return json({ items: [{ id, title: "Film" }] });
  if (url === env.WEB_ORIGIN + "/share/movies/" + id)
    return html('<meta property="og:title" content="Film"><meta content="Demo" property="og:description"><a href="' + env.WEB_ORIGIN + '/movies/' + id + '">');
  throw new Error("Unexpected URL");
}

test("HTTP smoke checks identities, proxy and share without retaining response data", async () => {
  assert.deepEqual(await httpSmoke(env, fixture, config),
    { core: 200, payment: 200, notification: 200, coreDocs: 200, coreSpec: 200,
      coreBundle: 200, corePreset: 200, coreInit: 200,
      paymentDocs: 200, paymentBundle: 200, paymentPreset: 200, paymentInit: 200, paymentSpec: 200, spa: 200, catalog: 200, share: 200 });
  for (const [path, response] of [
    ["/health", json({ service: "payment", database: "ready" })],
    ["/health", new Response("", { status: 503 })],
    ["/api/v1/movies", json({ items: [] })],
    ["/share/", html('<div id="root"></div>')],
  ]) await assert.rejects(httpSmoke(env, (url, opts) => url.includes(path) ? response : fixture(url, opts), config));
});

test("Swagger rejects SPA fallbacks, wrong services, missing operations and obsolete specs", async () => {
  const core = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  for (const [url, response] of [
    [env.CORE_ORIGIN + "/docs/", html('<div id="root"></div>')],
    [env.PAYMENT_ORIGIN + "/docs/", html('<div id="swagger-ui"></div>')],
    [env.PAYMENT_ORIGIN + "/openapi.json", Response.json(core)],
    [env.CORE_ORIGIN + "/openapi.json", html('<div id="root"></div>')],
    [env.CORE_ORIGIN + "/openapi.json", Response.json({ ...core, openapi: "3.0.3" })],
    [env.CORE_ORIGIN + "/openapi.json", Response.json({ ...core, paths: {} })],
  ]) await assert.rejects(httpSmoke(env, (target, opts) =>
    target === url ? response : fixture(target, opts), config), /Missing Swagger|HTTP check failed|Unexpected service contract/);
});

test("Swagger requires executable, ordered classic scripts on both services", async () => {
  for (const [origin, attrs] of [
    [env.CORE_ORIGIN, ['type="text/plain"', 'type="module"', 'async="false"', 'language="vbscript"']],
    [env.PAYMENT_ORIGIN, ["nomodule", "defer", 'type="application/json"', 'type="   "']],
  ]) {
    for (const attr of attrs) {
      const page = swaggerPage.replace('<script src="./swagger-ui-standalone', '<script ' + attr + ' src="./swagger-ui-standalone');
      await assert.rejects(httpSmoke(env, (url, opts) =>
        url === origin + "/docs/" ? html(page) : fixture(url, opts), config), /Invalid Swagger script/);
    }
  }
  for (const page of [
    swaggerPage.replaceAll("<script ", '<script type="text/plain" '),
    swaggerPage + '<script src="./swagger-ui-init.js"></script>',
    "<noscript>" + swaggerPage + "</noscript>",
    swaggerPage.replace("<script ", "<noscript><script ").replace("</script>", "</script></noscript>"),
  ]) {
    await assert.rejects(httpSmoke(env, (url, opts) =>
      url === env.CORE_ORIGIN + "/docs/" ? html(page) : fixture(url, opts), config),
    /Invalid Swagger script|Missing Swagger UI/);
  }
  const valid = swaggerPage.replaceAll("<script ", '<script type="Text/JavaScript" ');
  const statuses = await httpSmoke(env, (url, opts) =>
    url.endsWith("/docs/") ? html(valid) : fixture(url, opts), config);
  assert.equal(Object.keys(statuses).length, 16);
});

test("Swagger requires exact same-origin scripts, correct order and readable JavaScript", async () => {
  for (const [path, response] of [
    ["", html(swaggerPage.replace("swagger-ui-init.js", "missing.js"))],
    ["", html(swaggerPage.replace("./swagger-ui-bundle.js", "/missing/not-swagger-ui-bundle.js"))],
    ["", html(swaggerPage.replace("./swagger-ui-init.js", "https://other.invalid/docs/swagger-ui-init.js"))],
    ["", html(swaggerPage.replace(/bundle|init/g, part => part === "bundle" ? "init" : "bundle"))],
    ["swagger-ui-bundle.js", js("SwaggerUIBundle", 404)],
    ["swagger-ui-standalone-preset.js", html("SwaggerUIStandalonePreset")],
    ["swagger-ui-init.js", js("")],
  ]) await assert.rejects(httpSmoke(env, (url, opts) =>
    url === env.CORE_ORIGIN + "/docs/" + path ? response : fixture(url, opts), config),
  /Missing Swagger UI asset|Invalid Swagger asset/);
});

test("OpenAPI success statuses, response definitions and info.version match the service", async () => {
  const probe = (responses, version, definitions = {}) => {
    const doc = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
    doc.paths["/movies"].get.responses = responses;
    doc.components.responses = definitions;
    if (version === null) delete doc.info.version;
    else if (version !== undefined) doc.info.version = version;
    return httpSmoke(env, (url, opts) => url === env.CORE_ORIGIN + "/openapi.json" ?
      Response.json(doc) : fixture(url, opts), config);
  };
  const valid = { description: "OK" };
  const ref = { $ref: "#/components/responses/Success" };
  for (const responses of [{ 200: null }, { 299: valid }, { 200: valid, 299: valid },
    { 200: {} }, { 200: { description: " " } }, { 200: ref }, { 200: { $ref: "other.json" } }])
    await assert.rejects(probe(responses), /Unexpected service contract/);
  await assert.rejects(probe({ 200: valid }, null), /Unexpected service contract/);
  await assert.rejects(probe({ 200: valid }, "invalid"), /Unexpected service contract/);
  await probe({ 200: ref }, undefined, { Success: valid });
});

test("share requires populated Open Graph tags and the actual movie link", async () => {
  const title = '<meta property="og:title" content="Film">';
  const description = '<meta property="og:description" content="Demo">';
  const link = '<a href="' + env.WEB_ORIGIN + '/movies/' + id + '">Film</a>';
  for (const page of [
    '<meta property="og:title">' + description + link,
    '<meta property="og:title" content=" &nbsp; ">' + description + link,
    title + link, title + '<meta property="og:description" content="">' + link,
    "<!--" + title + "-->" + description + link,
    title + description + "<!--" + link + "-->",
  ]) {
    await assert.rejects(httpSmoke(env, (url, opts) =>
      url.includes("/share/") ? html(page) : fixture(url, opts), config), /Invalid share page/);
  }
});

test("HTTP smoke refuses API overrides before any network call", async () => {
  let calls = 0;
  for (const base of ["https://different.onrender.com/api/v1", env.CORE_ORIGIN + "/api/v1"]) {
    await assert.rejects(httpSmoke({ ...env, VITE_API_BASE_URL: base }, () => { calls++; }, config),
      /Expected API proxy/);
  }
  assert.equal(calls, 0);
  await httpSmoke({ ...env, VITE_API_BASE_URL: "/api/v1" }, fixture, config);
});

test("invalid origins and mismatched proxy destinations fail before any request", async () => {
  let requests = 0;
  const request = () => { requests++; };
  for (const origin of ["http://core-demo.onrender.com", "https://user@core-demo.onrender.com",
    "https://replace-with-core.onrender.com", "https://other.onrender.com"]) {
    await assert.rejects(httpSmoke({ ...env, CORE_ORIGIN: origin }, request, config));
  }
  assert.equal(requests, 0);
});

const projectRef = "a".repeat(20);
const dbServices = ["core", "payment", "notification"];
function dbProfile(name) {
  const inspect = name === "inspect";
  const user = inspect ? "postgres" : "cinema_" + name + "_app";
  return { NODE_ENV: "production", DB_SSL_MODE: "verify-full",
    [inspect ? "N5_PREFLIGHT_URL" : "DATABASE_URL"]:
      "postgresql://" + user + ":fixture-" + name + "@db." + projectRef + ".supabase.co:5432/postgres" };
}

test("offline DB profiles pin all three roles to the same project with separate passwords", () => {
  const profiles = Object.fromEntries(dbServices.map(s => [s, dbProfile(s)]));
  checkProfiles(projectRef, profiles);
  for (const name of dbServices) {
    const uri = profiles[name].DATABASE_URL;
    const pool = uri.replace("_app:", "_app." + projectRef + ":")
      .replace("db." + projectRef + ".supabase.co:5432", "aws-0-region.pooler.supabase.com:6543");
    const check = patch => checkProfiles(projectRef, { ...profiles, [name]: { ...profiles[name], ...patch } });
    check({ DATABASE_URL: pool });
    const other = name === "core" ? "payment" : "core";
    for (const patch of [
      { NODE_ENV: "test" }, { DB_SSL_MODE: "require" }, { DB_SSL_CA_FILE: "absent-ca.invalid" },
      { CORE_DATABASE_URL: uri }, { PGPORT: "6543" }, { N5_PREFLIGHT_URL: uri },
      { DATABASE_URL: profiles[other].DATABASE_URL },
      { DATABASE_URL: uri.replace("fixture-" + name, "fixture-" + other) },
      ...[uri.replace(":5432", ":6543"), uri.replace(projectRef, "b".repeat(20)),
        pool.replace(projectRef, "b".repeat(20)), uri.replace("db.", "localhost."),
        uri.replace(".co:", ".co.invalid:"), uri + "?sslmode=disable", uri + "#fragment",
        uri.replace("fixture-" + name, ""), uri.replace("fixture-" + name, "REPLACE_ME"),
        ...["cinema_test", "cinema_demo", "cinema_local", "cinema_test/../postgres"]
          .map(db => uri.replace("/postgres", "/" + db)),
      ].map(DATABASE_URL => ({ DATABASE_URL })),
    ]) assert.throws(() => check(patch));
  }
});

test("pre-migration inventory refuses unsafe targets before connecting", async () => {
  let calls = 0;
  class Unexpected { constructor() { calls++; } }
  const env = dbProfile("inspect");
  const uri = env.N5_PREFLIGHT_URL;
  for (const patch of [{ DATABASE_URL: uri }, { DB_SSL_MODE: "disable" }, { NODE_ENV: "test" },
    ...[uri.replace("postgres:", "cinema_core_app:"), uri.replace(":5432", ":6543"),
      uri.replace("/postgres", "/cinema_demo"), uri.replace("/postgres", "/cinema_test"),
      uri.replace(projectRef, "b".repeat(20)), uri + "?sslmode=disable"].map(N5_PREFLIGHT_URL => ({ N5_PREFLIGHT_URL }))])
    await assert.rejects(inspectDb(projectRef, { ...env, ...patch }, Unexpected));
  assert.equal(calls, 0);
});

test("pre-migration inventory checks PG17 and rolls back even on failure or an existing schema", async () => {
  for (const patch of [{}, { roles: 1 }, { schemas: 1 }, { histories: 1 },
    { readonly: false }, { major: 16 }, { expected_db: false }, { fail: true }]) {
    const calls = [];
    class FakeClient {
      constructor(config) { assert.equal(config.ssl.rejectUnauthorized, true); }
      async connect() { calls.push("connect"); }
      async query(sql, params) {
        if (!params) return calls.push(sql);
        assert.match(sql, /^\s*SELECT /);
        assert.doesNotMatch(sql, /;|\b(?:INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|COPY|CALL)\b/i);
        assert.deepEqual(params, [dbServices.map(s => "cinema_" + s), dbServices.map(s => "cinema_" + s + "_app")]);
        calls.push("inventory");
        if (patch.fail) throw new Error("fixture");
        return { rows: [{ major: 17, readonly: true, expected_db: true, schemas: 0, roles: 0, histories: 0, ...patch }] };
      }
      async end() { calls.push("end"); }
    }
    const result = inspectDb(projectRef, dbProfile("inspect"), FakeClient);
    if (patch.fail || patch.major || patch.readonly === false || patch.expected_db === false) await assert.rejects(result);
    else assert.equal(await result, Object.keys(patch).length ? "review" : "empty");
    assert.deepEqual(calls, ["connect", "BEGIN READ ONLY", "inventory", "ROLLBACK", "end"]);
  }
});

function dbFiles(t) {
  const dir = mkdtempSync(join(tmpdir(), "n5-db-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const paths = [...dbServices, "inspect"].map(name => {
    const path = join(dir, name);
    const template = readFileSync(new URL("../docs/runbooks/n5-db/" + name + "/.env.example", import.meta.url), "utf8");
    writeFileSync(path, template.replace("PROJECT_REF", projectRef).replace("REPLACE_ME", "fixture-" + name));
    return path;
  });
  return paths;
}

function run(...args) {
  return spawnSync(process.execPath, ["scripts/n5-db-preflight.mjs", ...args], { encoding: "utf8" });
}

test("DB CLI validates the three templates offline and never echoes invalid input", t => {
  const paths = dbFiles(t);
  assert.equal(run("profiles", projectRef, ...paths.slice(0, 3)).status, 0);
  writeFileSync(paths[3], "N5_PREFLIGHT_URL=postgresql://malformed:private-fixture@invalid\n");
  for (const r of [run("profiles", projectRef, paths[1], paths[0], paths[2]),
    run("inspect", projectRef, paths[3]), run("inspect", projectRef, paths[3] + ".missing")]) {
    assert.equal(r.status, 1);
    assert.equal(r.stdout, "");
    assert.equal(r.stderr.trim(), "FAIL DB preflight: check arguments, profile, TLS and database access");
  }
});

test("DB profiles reject repeated keys even if the last value is valid", t => {
  const paths = dbFiles(t).slice(0, 3);
  const valid = readFileSync(paths[0], "utf8");
  for (const duplicate of ["DATABASE_URL=private-fixture", " DB_SSL_MODE = disable", "export NODE_ENV=test",
    "DB_SSL_CA_FILE=\nDB_SSL_CA_FILE="]) {
    writeFileSync(paths[0], duplicate + "\r\n" + valid);
    const r = run("profiles", projectRef, ...paths);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, "");
    assert.equal(r.stderr.trim(), "FAIL DB preflight: check arguments, profile, TLS and database access");
  }
});

test("DB profiles do not silently inherit a different port from PGPORT", t => {
  const paths = dbFiles(t).slice(0, 3);
  const status = PGPORT => spawnSync(process.execPath, ["scripts/n5-db-preflight.mjs", "profiles", projectRef, ...paths],
    { env: { ...process.env, PGPORT } }).status;
  assert.equal(status("6543"), 0);
  writeFileSync(paths[0], readFileSync(paths[0], "utf8").replace(":5432/", "/"));
  assert.equal(status("5432"), 0);
  assert.equal(status("6543"), 1);
});

function checkCoreUri(uri) {
  const profiles = Object.fromEntries(dbServices.map(name => [name, dbProfile(name)]));
  profiles.core.DATABASE_URL = uri;
  checkProfiles(projectRef, profiles);
}

test("DB profiles reject placeholder and control characters after URL decoding", () => {
  const uri = dbProfile("core").DATABASE_URL;
  for (const value of ["your-password", "LOCAL-test-only", "%20your_key", "value%00nul", "value%0D%0A", "%7F", "x%C2%85"]) {
    assert.throws(() => checkCoreUri(uri.replace("fixture-core", value)));
  }
  checkCoreUri(uri.replace("fixture-core", "fixture%40%23%2F%25"));
});

test("pooler host labels have valid boundaries and at most 63 characters", () => {
  const uri = dbProfile("core").DATABASE_URL.replace("_app:", "_app." + projectRef + ":");
  const pool = label => uri.replace("db." + projectRef + ".supabase.co", label + ".pooler.supabase.com");
  for (const label of ["-", "-aws", "aws-", "a".repeat(64), "a_b"]) assert.throws(() => checkCoreUri(pool(label)));
  for (const label of ["a", "aws-0-region", "a".repeat(63)]) checkCoreUri(pool(label));
});

const evidenceDoc = path => readFileSync(new URL("../docs/" + path, import.meta.url), "utf8");
const dbCompose = "evidence/w3-n5-db-compose.json";

// Each row must retain its DB handoff even when the frontend evidence is refreshed.
for (const [number, targets] of [
  [21, [dbCompose, "evidence/w3-n5-compose.json", "evidence/release.md#n5-admin-cancel"]],
  [22, [dbCompose]],
  [23, ["runbooks/n5-cloud-readiness.md#bàn-giao-db-trước-và-sau-migration"]],
]) {
  test(`N5 AC${number} retains DB and release references in its own row`, () => {
    const table = evidenceDoc("notes/ac-evidence.md").split(/\r?\n/);
    const rows = table.filter(line => line.startsWith(`| [W3-N5-AC${number}]`));
    assert.equal(rows.length, 1, "Expected exactly one evidence row");
    for (const target of [...targets.map(path => "../" + path), "#n5-db-clean"]) {
      assert.ok(rows[0].includes(`](${target})`), `Missing AC${number} link to ${target}`);
    }
  });
}

test("N5 clean DB Compose evidence covers all four groups", () => {
  const groups = JSON.parse(evidenceDoc(dbCompose));
  for (const name of ["auth-staff", "auth-customer", "operations", "booking"]) {
    assert.equal(groups[name].dirty, false);
    assert.equal(groups[name].status, "passed");
    assert.equal(groups[name].health, "passed");
    assert.equal(groups[name].runId, groups.booking.runId);
    assert.equal(groups[name].baseSha, groups.booking.baseSha);
  }
});
test("deployment scripts can load within the Docker image file layout", t => {
  const root = resolve(".");
  const target = mkdtempSync(
    join(tmpdir(), "cinema-docker-layout-")
  );

  t.after(() => rmSync(target, {
    recursive: true,
    force: true,
  }));

  const dockerfile = readFileSync(
    join(root, "Dockerfile"),
    "utf8"
  );

  const copyCommands = dockerfile
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.startsWith("COPY "));

  assert.ok(copyCommands.length > 0);

  // Reproduce the filesystem layout declared by Dockerfile.
  for (const command of copyCommands) {
    const parts = command.split(/\s+/).slice(1);
    const destination = parts.pop();

    assert.ok(
      !parts.some(part => part.startsWith("--")),
      "Unsupported Docker COPY format"
    );

    for (const source of parts) {
      const output = destination.endsWith("/") || parts.length > 1
        ? join(target, destination, basename(source))
        : join(target, destination);

      mkdirSync(dirname(output), { recursive: true });

      cpSync(join(root, source), output, {
        recursive: true,
      });
    }
  }

  // Reuse installed dependencies without copying node_modules.
  symlinkSync(
    join(root, "node_modules"),
    join(target, "node_modules"),
    "junction"
  );

  const result = spawnSync(process.execPath, [
    "--input-type=module",
    "-e",
    `
      import { checkCloud } from "./scripts/check-cloud.mjs";
      import {
        hasPrivateFrontendVariable
      } from "./scripts/lib/secret-hygiene.mjs";
      import assert from "node:assert/strict";

      assert.equal(typeof checkCloud, "function");

      assert.equal(
        hasPrivateFrontendVariable({
          VITE_SEAT_WS_URL:
            "wss://cinema.onrender.com/ws/seats"
        }),
        false
      );

      assert.equal(
        hasPrivateFrontendVariable({
          VITE_SEAT_WS_URL:
            "wss://cinema.onrender.com/ws/seats?token=fixture"
        }),
        true
      );
    `,
  ], {
    cwd: target,
    encoding: "utf8",
  });

  assert.equal(result.status, 0, result.stderr);
});
