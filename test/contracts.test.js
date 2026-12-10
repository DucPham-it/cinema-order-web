import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { z } from "zod";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";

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
