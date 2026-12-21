import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { demoModel, validateDemo } from "../scripts/demo-compose.mjs";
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
  ({ source, destination: env.CORE_ORIGIN + source })) };
const id = "11111111-1111-4111-8111-111111111111";
const json = data => Response.json({ success: true, statusCode: 200, data });
const html = text => new Response(text, { headers: { "Content-Type": "text/html; charset=utf-8" } });
function fixture(url, options) {
  assert.equal(options.redirect, "error");
  for (const role of roles) if (url === env[role.toUpperCase() + "_ORIGIN"] + "/health")
    return json({ service: role, database: "ready" });
  if (url === env.WEB_ORIGIN + "/") return html('<div id="root"></div>');
  if (url === env.WEB_ORIGIN + "/api/v1/movies") return json({ items: [{ id, title: "Film" }] });
  if (url === env.WEB_ORIGIN + "/share/movies/" + id)
    return html('<meta property="og:title" content="Film"><meta content="Demo" property="og:description"><a href="' + env.WEB_ORIGIN + '/movies/' + id + '">');
  throw new Error("Unexpected URL");
}

test("HTTP smoke checks identities, proxy and share without retaining response data", async () => {
  assert.deepEqual(await httpSmoke(env, fixture, config),
    { core: 200, payment: 200, notification: 200, spa: 200, catalog: 200, share: 200 });
  for (const [path, response] of [
    ["/health", json({ service: "payment", database: "ready" })],
    ["/health", new Response("", { status: 503 })],
    ["/api/v1/movies", json({ items: [] })],
    ["/share/", html('<div id="root"></div>')],
  ]) await assert.rejects(httpSmoke(env, (url, opts) => url.includes(path) ? response : fixture(url, opts), config));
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
