import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const config = { rewrites: ["/api/v1/:path*", "/share/:path*"].map(source =>
  ({ source, destination: env.CORE_ORIGIN + source })).concat({ source: "/(.*)", destination: "/index.html" }) };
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
