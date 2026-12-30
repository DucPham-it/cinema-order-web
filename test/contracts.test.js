import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import express from "express";
import request from "supertest";
import { z } from "zod";
import { createShowtimesRouter } from "../services/api/src/modules/showtimes/routes.js";
import { createShowtimesService } from "../services/api/src/modules/showtimes/service.js";
import { catalogPreview, generate, parseOptions, previewDirectory } from "../packages/contracts/scripts/generate-openapi.mjs";
import { catalogModule } from "../packages/contracts/schemas/catalog.metadata.js";
import { inventory } from "../packages/contracts/registry/inventory.mjs";
import { buildSpecs, services } from "../packages/contracts/registry/build.mjs";
import { baselines, modules } from "../packages/contracts/registry/modules.mjs";

test("Auth, Users and Notification metadata are live, including the service issuer", () => {
  const routes = modules.flatMap(module => module.routes.map(route => route.path));
  for (const path of ["/auth/login", "/me", "/internal/notifications"]) assert.ok(routes.includes(path), path);
  const spec = JSON.parse(readFileSync("contracts/openapi.notification.json", "utf8"));
  const op = spec.paths["/internal/notifications"].post;
  assert.match(op["x-service-auth"], /cinema-services/);
  assert.match(op["x-service-auth"], /notifications:send/);
});

test("registry preserves matching documentation without replacing owner validation or security", () => {
  const previous = {
    operationId: "list", description: "List", security: [{ bearerAuth: [] }],
    "x-permissions": "staff", "x-error-codes": { 409: ["CONFLICT"] },
    parameters: [
      { in: "query", name: "page", example: 2 },
      { in: "header", name: "X-Example", example: "valid" },
      { in: "query", name: "Removed", example: true },
    ],
    responses: { 200: { headers: { "X-Count": { schema: { type: "integer" } } } }, 409: { description: "Conflict" } },
  };
  const baseline = { core: { openapi: "3.1.0", paths: { "/items": { get: previous } } } };
  const route = { path: "/items", method: "get", operation: { security: [] }, retainBaselineErrors: true,
    parameters: { query: { page: z.int().min(1).optional() }, header: { "x-example": z.string() } },
    responses: { 200: { description: "OK" } } };
  const generate = () => buildSpecs(baseline, [{ service: "core", routes: [route] }]).core.paths["/items"].get;
  const op = generate();
  for (const key of ["operationId", "description", "x-permissions", "x-error-codes"]) assert.deepEqual(op[key], previous[key]);
  assert.deepEqual(op.responses[200].headers, previous.responses[200].headers);
  assert.deepEqual(op.parameters.map(p => p.example), [2, "valid"]);
  assert.equal(op.parameters[0].schema.minimum, 1);
  assert.equal(op.parameters[0].required, false);
  assert.deepEqual(op.security, []);
  route.operation = { operationId: "ownerList", "x-error-codes": { 409: ["OWNER_CODE"] } };
  assert.deepEqual(generate().security, previous.security);
  assert.equal(generate().operationId, "ownerList");
  assert.deepEqual(generate()["x-error-codes"][409], ["OWNER_CODE"]);
});

test("registry converts Zod metadata and rejects duplicate operations", () => {
  const baseline = { core: { openapi: "3.1.0", paths: {} } };
  const module = { service: "core", routes: [{ method: "post", path: "/example/{id}",
    parameters: { path: { id: z.uuid() }, query: { q: z.string().optional() } },
    body: z.object({ value: z.string().min(1) }), responses: { 201: { description: "Created", schema: z.object({ ok: z.boolean() }) } },
  }] };
  const operation = buildSpecs(baseline, [module]).core.paths["/example/{id}"].post;
  assert.equal(operation.parameters[0].required, true);
  assert.equal(operation.parameters[1].required, false);
  assert.equal(operation.requestBody.content["application/json"].schema.properties.value.minLength, 1);
  assert.equal(operation.responses[201].content["application/json"].schema.properties.ok.type, "boolean");
  assert.deepEqual(baseline.core.paths, {});
  assert.throws(() => buildSpecs(baseline, [module, module]), /Duplicate route/);
  assert.throws(() => buildSpecs(baseline, [{ ...module, service: "unknown" }]), /Unknown service/);
  const booleanModule = { service: "core", routes: [{ method: "post", path: "/boolean-fixture", body: z.boolean(), bodyExample: false, responses: { 204: { description: "No content" } } }] };
  assert.equal(buildSpecs(baseline, [booleanModule]).core.paths["/boolean-fixture"].post.requestBody.content["application/json"].example, false);
});

test("service registries isolate paths and preserve input/output defaults and sibling methods", () => {
  const dto = z.object({ count: z.number().default(1) });
  const baseline = { openapi: "3.1.0", paths: { "/items": { get: { operationId: "list" } } } };
  const modules = ["core", "payment"].map(service => ({ service, routes: [{
    method: "post", path: "/items", operation: { operationId: service + "Create" },
    body: dto, responses: { 201: { description: "Created", schema: dto } },
  }] }));
  const specs = buildSpecs({ core: baseline, payment: structuredClone(baseline) }, modules);
  for (const service of ["core", "payment"]) {
    const { get, post } = specs[service].paths["/items"];
    assert.equal(get.operationId, "list");
    assert.equal(post.operationId, service + "Create");
    assert.deepEqual(post.requestBody.content["application/json"].schema.required ?? [], []);
    assert.deepEqual(post.responses[201].content["application/json"].schema.required, ["count"]);
  }
});

test("only unused shared defaults are removed from internal service specs", () => {
  const baseline = Object.fromEntries(["core", "payment", "notification"].map(service => [
    service, JSON.parse(readFileSync(`packages/contracts/baseline/openapi.${service}.json`, "utf8")),
  ]));
  const expected = structuredClone(baseline);
  for (const service of ["payment", "notification"]) {
    const { schemas, securitySchemes } = expected[service].components;
    delete schemas.Pagination;
    for (const name of ["refreshCookie", "holdToken", "bookingCode", "webhookSignature"])
      delete securitySchemes[name];
  }
  assert.deepEqual(buildSpecs(baseline, []), expected);
  assert.ok(baseline.payment.components.schemas.Pagination);
  assert.ok(baseline.notification.components.securitySchemes.holdToken);
});

test("shared defaults survive indirect references and registered security requirements", () => {
  const payment = JSON.parse(readFileSync("packages/contracts/baseline/openapi.payment.json", "utf8"));
  payment.security = [{ refreshCookie: [] }];
  payment.components.schemas.Page = { properties: { page: { $ref: "#/components/schemas/Pagination" } } };
  payment.components.securitySchemes.alias = { $ref: "#/components/securitySchemes/bookingCode" };
  const route = { method: "get", path: "/test", operation: {
    security: [{ holdToken: [], webhookSignature: [] }],
  }, responses: { 204: { description: "Empty" } } };
  const result = buildSpecs({ payment }, [{ service: "payment", routes: [route] }]);
  assert.deepEqual(result.payment.components, payment.components);
});

test("Showtime is removed only after the last live reference disappears", () => {
  const core = structuredClone(baselines.core);
  const ref = "#/components/schemas/Showtime";
  assert.ok(core.components.schemas.Showtime);
  const owners = [{ service: "core", routes: [] }];
  assert.ok(buildSpecs({ core }, owners).core.components.schemas.Showtime);
  core.paths = {};
  assert.equal(buildSpecs({ core }, owners).core.components.schemas.Showtime, undefined);
  core.components.schemas.Schedule = { type: "array", items: { $ref: ref } };
  assert.deepEqual(buildSpecs({ core }, owners).core.components.schemas.Showtime, core.components.schemas.Showtime);
});

const previewArgs = ["--catalog-preview"];
test("ShowtimeDetail is retained for live references but not after Catalog publishes inline schemas", () => {
  const core = structuredClone(baselines.core);
  const ref = "#/components/schemas/ShowtimeDetail";
  const detail = core.components.schemas.ShowtimeDetail;
  assert.ok(detail);
  assert.equal(buildSpecs(baselines, modules).core.components.schemas.ShowtimeDetail, undefined);
  core.components.schemas.ScheduleDetails = { type: "array", items: { $ref: ref } };
  assert.deepEqual(buildSpecs({ ...baselines, core }, modules).core.components.schemas.ShowtimeDetail, detail);
});

test("default registry publishes all 49 Catalog operations and matches the reviewed preview", () => {
  const catalog = catalogModule(baselines.core);
  const snapshot = JSON.parse(readFileSync("packages/contracts/fixtures/registry-snapshot.json", "utf8"));
  const published = buildSpecs(baselines, modules);
  const report = inventory(baselines, modules, published, snapshot.operations);
  assert.equal(report.baseline, 0);
  assert.equal(report.metadata, 104);
  assert.deepEqual(report, snapshot);
  const key = route => route.method.toUpperCase() + " " + route.path;
  const keys = new Set(catalog.routes.map(key));
  assert.equal(keys.size, 49);
  const owner = modules.find(m => m.service === "core" && m.routes.some(r => r.path === "/movies"));
  assert.ok(owner);
  const registeredKeys = owner.routes.map(key);
  assert.deepEqual(new Set(registeredKeys), keys);
  assert.deepEqual(published, catalogPreview(catalog).specs);
  const committed = readFileSync("contracts/openapi.core.json", "utf8").replace(/\r\n/g, "\n");
  assert.ok(JSON.stringify(published.core, null, 2) + "\n" === committed, "Core spec drift");
});

// Compare against the published pre-migration contract, independently of the
// preview (which uses the same Zod metadata as the default registry).
function catalogConstraints(spec, schema) {
  if (schema.$ref) return catalogConstraints(spec, spec.components.schemas[schema.$ref.split("/").pop()]);
  const nullable = schema.nullable === true || [schema.type].flat().includes("null")
    || (schema.anyOf ?? schema.oneOf ?? []).some(option => option.type === "null");
  return {
    nullable,
    const: schema.const,
    required: [...(schema.required ?? [])].sort(),
    enum: schema.enum && [...schema.enum].sort(),
    uniqueItems: schema.uniqueItems ?? false,
    additionalProperties: schema.additionalProperties ?? true,
    properties: Object.fromEntries(Object.entries(schema.properties ?? {}).map(([key, child]) =>
      [key, catalogConstraints(spec, child)])),
    items: schema.items && catalogConstraints(spec, schema.items),
  };
}

test("Catalog operations preserve published constraints with the Showtimes room and movie release date additions", () => {
  const before = baselines.core;
  const after = buildSpecs(baselines, modules).core;
  const room = catalogConstraints(before, before.components.schemas.ShowtimeDetail.properties.auditoriumName);
  const routes = catalogModule(before).routes;
  assert.equal(routes.length, 49);
  for (const { method, path } of routes) {
    const key = method + " " + path;
    const old = before.paths[path][method];
    const current = after.paths[path][method];
    const json = item => item.content["application/json"].schema;
    const project = (spec, op) => ({
      parameters: Object.fromEntries((op.parameters ?? []).map(p =>
        [p.in + "." + p.name, { required: !!p.required, schema: catalogConstraints(spec, p.schema) }])),
      body: op.requestBody && { required: !!op.requestBody.required, schema: catalogConstraints(spec, json(op.requestBody)) },
      responses: Object.fromEntries(Object.entries(op.responses).map(([status, response]) =>
        [status, response.content ? catalogConstraints(spec, json(response)) : undefined])),
    });
    const expected = project(before, old);
    // #60 and #98 add the room name to the Operations list and three writes.
    if (["get /operations/showtimes", "post /operations/showtimes",
      "put /operations/showtimes/{showtimeId}", "put /operations/showtimes/{showtimeId}/status"].includes(key)) {
      const data = expected.responses[method === "post" ? 201 : 200].properties.data;
      const showtime = method === "get" ? data.properties.items.items : data;
      showtime.properties.auditoriumName = room;
      showtime.required.push("auditoriumName");
      showtime.required.sort();
    }
    if (key === "get /movies/{movieId}") {
      const admin = project(before, before.paths["/admin/movies/{id}"].get);
      const movie = expected.responses[200].properties.data;
      movie.properties.releaseDate = admin.responses[200].properties.data.properties.releaseDate;
      movie.required.push("releaseDate");
      movie.required.sort();
    }
    // N2 returns { id, deleted: true } on successful deletion.
    if (method === "delete") expected.responses[200].properties.data.properties.deleted.const = true;
    assert.deepEqual(project(after, current), expected, key);
  }
});

test("movie requests and responses allow empty or distinct genreIds and reject duplicates", () => {
  const core = buildSpecs(baselines, modules).core;
  const ajv = addFormats(new Ajv({ strict: false }));
  const id = randomUUID();
  let count = 0;
  for (const path of ["/movies/{movieId}", "/admin/movies", "/admin/movies/{id}"]) {
    for (const method of ["get", "post", "put"]) {
      const op = core.paths[path][method];
      if (!op) continue;
      for (const item of [op.requestBody, op.responses[200] ?? op.responses[201]].filter(Boolean)) {
        const { schema, example } = item.content["application/json"];
        const validate = ajv.compile(schema);
        const payload = structuredClone(example);
        const movie = payload.data?.items?.[0] ?? payload.data ?? payload;
        if (path === "/movies/{movieId}") {
          assert.equal(validate({ ...payload, data: { ...movie, releaseDate: undefined } }), false);
          assert.equal(validate({ ...payload, data: { ...movie, releaseDate: "2026-02-30" } }), false);
        }
        for (const genreIds of [[], [id, randomUUID()]]) {
          movie.genreIds = genreIds;
          assert.ok(validate(payload), ajv.errorsText(validate.errors));
        }
        if (item === op.requestBody) {
          assert.equal(validate({ ...payload, unexpected: true }), false);
          assert.equal(validate.errors[0].keyword, "additionalProperties");
        }
        movie.genreIds = [id, id];
        assert.equal(validate(payload), false, method + " " + path);
        assert.equal(validate.errors[0].keyword, "uniqueItems");
        count++;
      }
    }
  }
  assert.equal(count, 7);
});

test("reviewed inventory blocks a single Catalog fallback or duplicate registration", () => {
  const snapshot = JSON.parse(readFileSync("packages/contracts/fixtures/registry-snapshot.json", "utf8"));
  const incomplete = modules.map(owner => owner.service !== "core" ? owner : {
    ...owner, routes: owner.routes.filter(r => !(r.path === "/movies" && r.method === "get")),
  });
  const published = buildSpecs(baselines, incomplete);
  assert.ok(published.core.paths["/movies"].get, "baseline masks the missing registration");
  assert.throws(() => inventory(baselines, incomplete, published, snapshot.operations),
    /Metadata regression: core GET \/movies$/);
  const duplicate = [...modules, catalogModule(baselines.core)];
  assert.throws(() => buildSpecs(baselines, duplicate), /Duplicate route/);
  assert.throws(() => inventory(baselines, duplicate, published), /Duplicate metadata/);
});

// Exercise the HTTP serializer, not Catalog's enriched response examples.
// Stub only the signed-in actor and persistence. Each request starts from a draft.
function showtimesFixture() {
  const id = randomUUID();
  const cinemaId = randomUUID();
  const startsAt = new Date(Date.now() + 86_400_000);
  const body = { movieId: randomUUID(), auditoriumId: randomUUID(), startsAt: startsAt.toISOString(), format: "2D" };
  const current = { id: randomUUID(), auditoriumName: "Phòng xanh" };
  const target = { id: body.auditoriumId, auditoriumName: "Phòng đỏ" };
  const draft = { ...body, id, auditoriumId: current.id, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000), status: "draft" };
  const repository = {
    withTransaction: run => run(repository),
    withLockedShowtime: (_, run) => run(draft, repository),
    getShowtimeAdmin: () => ({ ...draft, cinemaId, auditoriumName: current.auditoriumName, movieTitle: "Movie", cinemaName: "Cinema" }),
    getAuditorium(auditoriumId) {
      const room = [current, target].find(item => item.id === auditoriumId);
      return room && { ...room, cinemaId, cinemaStatus: "active", auditoriumStatus: "active" };
    },
    getMovie: () => ({ durationMinutes: 120, status: "now_showing" }),
    getCurrentTime: () => new Date(),
    findOverlappingShowtime: () => null,
    insertShowtime() {},
    updateShowtime() {},
    transitionShowtime() {},
  };
  const app = express();
  app.use(express.json(), (req, res, next) => {
    req.user = { role: "admin" };
    next();
  });
  app.use(createShowtimesRouter(createShowtimesService(repository), repository));
  return { app, id, body, current, target };
}

for (const [method, path, status] of [
  ["post", "/operations/showtimes", 201],
  ["put", "/operations/showtimes/{showtimeId}", 200],
  ["put", "/operations/showtimes/{showtimeId}/status", 200],
]) {
  test(`Showtimes HTTP contract: ${method.toUpperCase()} ${path} returns ${status} matching OpenAPI`, async () => {
    const { app, id, body, current, target } = showtimesFixture();
    const statusOnly = path.endsWith("/status");
    const expectedRoom = statusOnly ? current : target;
    const response = await request(app)[method](path.replace("{showtimeId}", id))
      .send(statusOnly ? { status: "on_sale" } : body)
      .expect(status).expect("Content-Type", /json/);
    const core = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
    const media = core.paths[path][method].responses[status].content["application/json"];
    const ajv = addFormats(new Ajv({ strict: false, allErrors: true }));
    const validate = ajv.compile({ ...media.schema, components: core.components });
    assert.ok(validate(response.body), ajv.errorsText(validate.errors, { dataVar: "response" }));
    assert.equal(response.body.data.auditoriumId, expectedRoom.id);
    assert.equal(response.body.data.auditoriumName, expectedRoom.auditoriumName);
    assert.equal(response.body.data.status, statusOnly ? "on_sale" : "draft");
  });
}

test("OpenAPI CLI rejects typos, ambiguous flags and unsafe preview overrides", () => {
  for (const args of [
    ["--catalog-prevew", "--check"], ["--catalog-preview=true"], ["--check=false"],
    ["--check", "--check"], [...previewArgs, ...previewArgs],
    ["--output"], ["--output", " "], ["--output", "--check"],
    ["--output", "a", "--output=b"], ["--output", "contracts", ...previewArgs],
    [...previewArgs, "--output=contracts"], ["extra"], ["--"],
  ]) assert.throws(() => parseOptions(args), undefined, args.join(" "));
});

test("Catalog preview checks every route and rejects stale registered metadata", () => {
  const catalog = catalogModule(baselines.core);
  const { routes } = catalog;
  const { owners } = catalogPreview(catalog);
  const candidate = { ...catalog, routes: [...routes].reverse() };
  assert.ok(catalogPreview(candidate, owners).owners.includes(candidate));
  const change = fields => ({ ...catalog, routes: [{ ...routes[0], ...fields }, ...routes.slice(1)] });
  for (const invalid of [
    { ...catalog, service: "payment" }, { ...catalog, routes: routes.slice(1) },
    { ...catalog, routes: [...routes.slice(1), routes[1]] },
    change({ path: "/missing-catalog-route" }), change({ method: "trace" }),
    change({ operation: { ...routes[0].operation, summary: "Changed handoff" } }),
  ]) assert.throws(() => catalogPreview(invalid, owners));
  for (const [field, value] of [["operationId", "wrongId"], ["x-permissions", ["wrong"]]]) {
    const changed = change({ operation: { ...routes[0].operation, [field]: value } });
    assert.throws(() => catalogPreview(changed), new RegExp(field));
  }
  const partial = { ...catalog, routes: routes.filter(route => route.path === "/movies") };
  assert.throws(() => catalogPreview(catalog, [...modules, partial]), /conflicting/);
});

function checkRoomExample(actual, expected) {
  assert.deepEqual(actual, expected);
  assert.ok(actual.data.items.length > 0);
  for (const row of actual.data.items) assert.match(row.auditoriumName, /\S/);
}

test("Catalog examples reject missing, blank, changed and swapped rooms", () => {
  const expected = { data: { items: [{ auditoriumName: "A" }, { auditoriumName: "B" }] } };
  for (const name of [undefined, "", " ", "C"]) {
    const changed = structuredClone(expected);
    if (name === undefined) delete changed.data.items[1].auditoriumName;
    else changed.data.items[1].auditoriumName = name;
    assert.throws(() => checkRoomExample(changed, expected), assert.AssertionError);
    if (name !== "C") assert.throws(() => checkRoomExample(changed, changed), assert.AssertionError);
  }
  const swapped = structuredClone(expected);
  swapped.data.items.reverse();
  assert.throws(() => checkRoomExample(swapped, expected), assert.AssertionError);
});

test("Catalog preview retains required room names and the showtime list example", () => {
  const catalog = catalogModule(baselines.core);
  const path = "/operations/showtimes";
  const route = catalog.routes.find(r => r.path === path && r.method === "get");
  // The generator may share example objects with the input module.
  const expected = structuredClone(route.responses[200].example);
  const { specs } = catalogPreview(catalog);
  const media = specs.core.paths[path].get.responses[200].content["application/json"];
  const item = media.schema.properties.data.properties.items.items;
  assert.ok(item.required.includes("auditoriumName"));
  assert.equal(item.properties.auditoriumName.type, "string");
  assert.ok(item.properties.auditoriumName.minLength >= 1);
  checkRoomExample(media.example, expected);
});

test("Catalog preview rejects changed parameter signatures and HTTP statuses", () => {
  const catalog = catalogModule(baselines.core);
  const movies = catalog.routes.find(route => route.path === "/movies" && route.method === "get");
  const check = fields => catalogPreview({
    ...catalog, routes: catalog.routes.map(route => route === movies ? { ...movies, ...fields } : route),
  });
  const params = baselines.core.paths["/movies"].get.parameters;
  const withParams = parameters => check({ parameters: {}, operation: { ...movies.operation, parameters } });
  // Before registration, reordering alone preserves the parameter signature.
  const pending = modules.filter(owner => !owner.routes.some(route => route.path === "/movies"));
  const snapshot = inventory(baselines, pending, baselines);
  const reordered = { ...movies, parameters: {}, operation: { ...movies.operation, parameters: [...params].reverse() } };
  assert.doesNotThrow(() => catalogPreview({
    ...catalog, routes: catalog.routes.map(route => route === movies ? reordered : route),
  }, pending, baselines, snapshot));
  assert.throws(() => withParams([]), /changed parameters/);
  for (const change of [{ name: "wrong" }, { in: "header" }, { required: true }]) {
    assert.throws(() => withParams([{ ...params[0], ...change }, ...params.slice(1)]), /changed parameters/);
  }
  assert.throws(() => check({ responses: { ...movies.responses, 202: { description: "Unexpected" } } }),
    /changed response statuses/);
  assert.throws(() => check({ retainBaselineErrors: false }), /changed response statuses|Missing example/);
});

test("Catalog preview rejects inconsistent snapshots even when total stays unchanged", () => {
  const catalog = catalogModule(baselines.core);
  const reviewed = inventory(baselines, modules, baselines);
  for (const corrupt of [
    s => { s.operations[1] = s.operations[0]; },
    s => { s.operations[1].module = "wrong"; },
    s => { s.operations.pop(); },
    s => { s.totals.core.metadata++; },
  ]) {
    const snapshot = structuredClone(reviewed);
    corrupt(snapshot);
    assert.throws(() => catalogPreview(catalog, modules, baselines, snapshot), /snapshot/);
  }
});

test("Catalog preview covers both registries and requires the complete Google pair in Auth", () => {
  const catalog = catalogModule(baselines.core);
  const source = structuredClone(baselines);
  const google = ["/auth/google", "/auth/google/challenge"];
  const owners = modules.map(owner => ({
    ...owner, routes: owner.routes.filter(route => !google.includes(route.path)),
  }));
  for (const path of google) delete source.core.paths[path];
  const auth = owners.find(owner => owner.routes.some(route => route.path === "/auth/login"));
  const login = auth.routes.find(route => route.path === "/auth/login");
  const original = inventory(source, owners, source);
  const run = snapshot => catalogPreview(catalog, owners, source, snapshot).report;
  assert.equal(run(original).metadata, original.total);

  // Rebuild the OAuth pair from login fixtures to exercise both inventory sizes.
  for (const path of google) {
    source.core.paths[path] = structuredClone(source.core.paths["/auth/login"]);
    const operationId = path.endsWith("/challenge") ? "post_auth_google_challenge" : "post_auth_google";
    source.core.paths[path].post.operationId = operationId;
    auth.routes.push({ ...login, path, operation: { ...login.operation, operationId } });
  }
  const extended = inventory(source, owners, source);
  assert.equal(run(extended).metadata, extended.total);
  assert.throws(() => run(original), /Incomplete Catalog preview/);
  const challenge = auth.routes.pop();
  assert.throws(() => run(extended), /Google OAuth/);
  const users = owners.find(owner => owner.routes.some(route => route.path === "/me"));
  users.routes.push(challenge);
  assert.throws(() => run(extended), /Google OAuth/);
  users.routes.pop();
  auth.routes.push(challenge);
  const moved = [login, ...auth.routes.filter(route => google.includes(route.path))];
  const misplaced = owners.map(owner => {
    if (owner === auth) return { ...owner, routes: owner.routes.filter(route => !moved.includes(route)) };
    if (owner === users) return { ...owner, routes: [...owner.routes, ...moved] };
    return owner;
  });
  assert.throws(() => catalogPreview(catalog, misplaced, source, extended), /Google OAuth/);
  const originalId = challenge.operation.operationId;
  challenge.operation.operationId = "renamed_challenge";
  assert.throws(() => run(extended), /Changed operationId/);
  challenge.operation.operationId = source.core.paths["/auth/login"].post.operationId;
  // Even matching metadata and baseline cannot reuse another operation's ID.
  source.core.paths[challenge.path].post.operationId = challenge.operation.operationId;
  assert.throws(() => run(extended), /duplicate operationId/);
  source.core.paths[challenge.path].post.operationId = originalId;
  challenge.operation.operationId = originalId;
  const lost = users.routes.pop();
  delete source.core.paths[lost.path][lost.method.toLowerCase()];
  assert.throws(() => run(extended), /Removed operation/);
});

test("preview detects drift and missing files for all services without touching published or browser output", async t => {
  const project = mkdtempSync(join(tmpdir(), "catalog-preview-"));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const catalog = catalogModule(baselines.core);
  const run = (...args) => generate([...previewArgs, ...args], project, () => catalog);
  await generate([], project);
  const names = services.map(service => "openapi." + service + ".json");
  const published = () => names.map(name => readFileSync(join(project, "contracts", name), "utf8"));
  const original = published();
  const { total } = inventory(baselines, modules, baselines);
  assert.ok((await run()).includes(`Catalog preview: ${total}/${total} operations with metadata`));
  assert.match(await run("--check"), /3 specs match/);
  for (const name of names) {
    const path = join(project, previewDirectory, name);
    const content = readFileSync(path, "utf8");
    writeFileSync(path, content + " ");
    await assert.rejects(run("--check"), /SPEC DRIFT: .*--catalog-preview/);
    rmSync(path);
    await assert.rejects(run("--check"), /ENOENT/);
    writeFileSync(path, content);
  }
  await run("--check");
  assert.deepEqual(published(), original);
  for (const folder of ["test-results", "playwright-report"])
    assert.equal(existsSync(join(project, folder)), false);
});

test("generator is deterministic and drift check fails on an edited spec", () => {
  const directory = mkdtempSync(join(tmpdir(), "cinema-contracts-"));
  const run = (...args) => spawnSync(process.execPath, ["packages/contracts/scripts/generate-openapi.mjs", "--output", directory, ...args], { encoding: "utf8" });
  try {
    assert.equal(run().status, 0);
    assert.equal(run("--check").status, 0);
    const notification = join(directory, "openapi.notification.json");
    const original = readFileSync(notification, "utf8");
    assert.equal(run().status, 0);
    assert.equal(readFileSync(notification, "utf8"), original);
    for (const content of [JSON.stringify({ ...JSON.parse(original), paths: {} }), "{", null]) {
      if (content === null) rmSync(notification);
      else writeFileSync(notification, content);
      const result = run("--check");
      assert.equal(result.status, 1);
      assert.match(result.stderr, content === null ? /ENOENT.*openapi\.notification\.json/ : /SPEC DRIFT: notification/);
      assert.doesNotMatch(result.stderr, /SPEC DRIFT: (core|payment)/);
    }
    assert.equal(run().status, 0);
    assert.equal(run("--check").status, 0);
    const path = join(directory, "openapi.core.json");
    const first = readFileSync(path, "utf8");
    assert.equal(run().status, 0);
    assert.equal(readFileSync(path, "utf8"), first);
    writeFileSync(path, first.replace('"openapi": "3.1.0"', '"openapi": "3.0.0"'));
    const failure = run("--check");
    assert.equal(failure.status, 1);
    assert.match(failure.stderr, /SPEC DRIFT: core/);
    writeFileSync(path, first);
    const payment = join(directory, "openapi.payment.json");
    const edited = JSON.parse(readFileSync(payment, "utf8"));
    delete edited.paths["/internal/payments/{paymentId}/refunds"];
    writeFileSync(payment, JSON.stringify(edited, null, 2) + "\n");
    const paymentFailure = run("--check");
    assert.equal(paymentFailure.status, 1);
    assert.match(paymentFailure.stderr, /SPEC DRIFT: payment/);
    assert.doesNotMatch(paymentFailure.stderr, /SPEC DRIFT: core/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("Redocly fails nonzero for an unresolved schema reference", () => {
  const directory = mkdtempSync(join(tmpdir(), "cinema-lint-"));
  try {
    const path = join(directory, "invalid.json");
    writeFileSync(path, JSON.stringify({ openapi: "3.1.0", info: { title: "Invalid fixture", version: "1" }, paths: {
      "/fixture": { get: { operationId: "fixture", summary: "Fixture", responses: { 200: { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/Missing" } } } } } } },
    } }));
    const result = spawnSync(process.execPath, ["node_modules/@redocly/cli/bin/cli.js", "lint", path, "--config", "redocly.yaml"], { encoding: "utf8", env: { ...process.env, REDOCLY_TELEMETRY: "off" } });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout + result.stderr, /resolve|Missing/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("published operations keep owner permissions, parameters, errors and check-in examples", () => {
  const paths = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8")).paths;
  const routes = modules.flatMap(m => m.routes);
  for (const [method, path, status] of [
    ["get", "/operations/showtimes/{showtimeId}/attendees", 200],
    ["post", "/ticket-check-ins", 201],
    ["get", "/operations/reports/sales", 200],
  ]) {
    const owner = routes.find(r => r.method === method && r.path === path);
    const op = paths[path][method];
    assert.equal(op.operationId, owner.operation.operationId);
    assert.deepEqual(op.security, [{ bearerAuth: [] }]);
    assert.equal(op["x-permissions"], owner.operation["x-permissions"]);
    assert.ok(op.responses[status].content["application/json"].example);
    for (const code of [401, 403, 404, 422, 429]) assert.ok(op.responses[code]);
    for (const p of op.parameters ?? []) assert.notEqual(p.example, undefined, p.name);
  }
  const checkIn = paths["/ticket-check-ins"].post;
  assert.ok(checkIn["x-error-codes"][409].includes("TICKET_ALREADY_USED"));
  const input = checkIn.requestBody.content["application/json"];
  const raw = input.schema.properties.qrToken;
  assert.deepEqual([raw.minLength, raw.maxLength], [8, 64]);
  assert.equal(raw.pattern, undefined);
  assert.match(input.example.qrToken, /[a-z].*\s-\s/);
  assert.equal(paths["/operations/showtimes/{showtimeId}/attendees"].get.parameters[0].name, "showtimeId");
  const query = paths["/operations/reports/sales"].get.parameters;
  for (const name of ["fromDate", "toDate"]) assert.ok(query.some(p => p.name === name && p.required));
  assert.equal(query.length, 7);
});

test("Ticket responses and Notification retain canonical QR schemas after Operations registration", () => {
  for (const service of ["core", "notification"]) {
    const { paths, components } = JSON.parse(readFileSync("contracts/openapi." + service + ".json", "utf8"));
    const tokens = [];
    function visit(value) {
      if (!value || typeof value !== "object") return;
      if (value.$ref === "#/components/schemas/Ticket") return visit(components.schemas.Ticket);
      if (value.properties?.qrToken) tokens.push(value.properties.qrToken);
      for (const child of Object.values(value)) visit(child);
    }
    visit(service === "core" ? paths["/bookings/lookup"].post.responses[200] : paths["/internal/notifications"].post.requestBody);
    assert.ok(tokens.length, service);
    for (const token of tokens) {
      const schema = token.anyOf?.find(s => s.type === "string") ?? token;
      assert.deepEqual([schema.minLength, schema.maxLength], [8, 8]);
      assert.match("K7M9Q3XA", new RegExp(schema.pattern));
      assert.doesNotMatch("k7m9q3xa", new RegExp(schema.pattern));
    }
  }
});

test("Booking retains public header spelling and a referenced nullable Ticket schema", () => {
  const { paths, components } = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const headers = paths["/showtimes/{showtimeId}/holds"].post.parameters.filter(p => p.in === "header");
  for (const name of ["Idempotency-Key", "X-Guest-Session"])
    assert.equal(headers.filter(p => p.name === name).length, 1);
  const created = paths["/bookings"].post.responses[201].content["application/json"].schema;
  assert.equal(created.properties.data.properties.tickets.items.$ref, "#/components/schemas/Ticket");
  assert.deepEqual(components.schemas.Ticket.properties.qrToken.type, ["string", "null"]);
});

test("Payment routes use service schemas in the correct service and retain HTTP contracts", () => {
  const published = buildSpecs(baselines, modules);
  const root = "/internal/payments";
  for (const [service, path, status] of [
    ["payment", root, 201],
    ["payment", root + "/{paymentId}/simulations", 202],
    ["payment", root + "/{paymentId}/refunds", 202],
    ["core", "/internal/payment-events", 200],
  ]) {
    const routes = modules.filter(m => m.service === service).flatMap(m => m.routes)
      .filter(r => r.path === path && r.method === "post");
    assert.equal(routes.length, 1, path);
    const op = published[service].paths[path].post;
    const original = baselines[service].paths[path].post;
    for (const other of Object.keys(published).filter(key => key !== service))
      assert.equal(published[other].paths[path], undefined);
    for (const key of ["operationId", "security", "x-service-auth", "x-permissions", "x-error-codes"])
      assert.deepEqual(op[key], original[key], path + " " + key);
    assert.deepEqual(Object.keys(op.responses), Object.keys(original.responses));
    for (const [code, response] of Object.entries(original.responses))
      if (Number(code) >= 400) assert.deepEqual(op.responses[code], response);
    const { $schema, ...input } = z.toJSONSchema(routes[0].body, { io: "input", target: "draft-2020-12" });
    assert.deepEqual(op.requestBody.content["application/json"].schema, input);
    const success = op.responses[status].content["application/json"];
    assert.ok(routes[0].responses[status].schema.safeParse(success.example).success);
    assert.equal(success.schema.properties.statusCode.const, status);
    if (path.includes("{paymentId}")) {
      const param = op.parameters.find(p => p.name === "paymentId");
      assert.deepEqual([param.in, param.required, param.schema.format], ["path", true, "uuid"]);
    }
  }
});

test("published Payment and Core preserve named scenarios and webhook authentication", () => {
  for (const [service, path, names] of [
    ["core", "/internal/payment-events", ["payment.succeeded", "payment.failed", "refund.succeeded", "refund.failed"]],
    ["payment", "/internal/payments/{paymentId}/simulations", ["succeeded", "failed"]],
  ]) {
    const spec = JSON.parse(readFileSync("contracts/openapi." + service + ".json", "utf8"));
    const op = spec.paths[path].post;
    const media = op.requestBody.content["application/json"];
    assert.ok(!("example" in media));
    assert.deepEqual(Object.keys(media.examples).sort(), names.sort());
    assert.deepEqual(media.examples, baselines[service].paths[path].post.requestBody.content["application/json"].examples);
    if (service === "core") {
      const timestamp = op.parameters.find(p => p.name === "X-Webhook-Timestamp");
      assert.deepEqual([timestamp.in, timestamp.required, timestamp.schema.type, timestamp.schema.minimum],
        ["header", true, "integer", 0]);
      assert.ok(timestamp.description);
      assert.equal(spec.components.securitySchemes.webhookSignature.name, "X-Webhook-Signature");
      assert.deepEqual(op.security, [{ serviceKey: [], bearerAuth: [], webhookSignature: [] }]);
    }
  }
});
