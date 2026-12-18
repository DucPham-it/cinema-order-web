import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { z } from "zod";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";
import { modules } from "../packages/contracts/registry/modules.mjs";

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

test("generator is deterministic and drift check fails on an edited spec", () => {
  const directory = mkdtempSync(join(tmpdir(), "cinema-contracts-"));
  const run = (...args) => spawnSync(process.execPath, ["packages/contracts/scripts/generate-openapi.mjs", "--output", directory, ...args], { encoding: "utf8" });
  try {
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
