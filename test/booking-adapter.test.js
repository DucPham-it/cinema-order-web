import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { bookingModule } from "../packages/contracts/registry/booking.mjs";
import { modules } from "../packages/contracts/registry/modules.mjs";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";
import { bookingTicketRoutes } from "../packages/contracts/schemas/booking-tickets.js";
import { checkExamples, checkLinks } from "../scripts/lib/mock-examples.mjs";

test("the active Core registry publishes all N3 operations with owner inputs and guest headers", () => {
  const core = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const baseline = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const routes = modules.filter(module => module.service === "core").flatMap(module => module.routes);
  assert.ok(bookingTicketRoutes.length > 0);
  for (const { method, path, operationId, request, responses } of bookingTicketRoutes) {
    const matches = routes.filter(route => route.method === method && route.path === path);
    assert.equal(matches.length, 1, method + " " + path);
    const op = core.paths[path][method];
    assert.equal(op.operationId, operationId);
    assert.deepEqual(op.security, baseline.paths[path][method].security);
    if (request.body) {
      assert.equal(matches[0].body, request.body);
      request.body.parse(op.requestBody.content["application/json"].example);
    }
    for (const [name, schema] of Object.entries(request.headers?.shape ?? {})) {
      const param = op.parameters.find(p => p.in === "header" && p.name.toLowerCase() === name.toLowerCase());
      assert.ok(param, path + " " + name);
      assert.equal(param.required, !schema.isOptional());
    }
    for (const [status, dto] of Object.entries(responses)) {
      const json = op.responses[status].content["application/json"];
      assert.equal(json.example.statusCode, Number(status));
      dto.parse(json.example.data);
    }
  }
});

test("Booking keeps the generated Ticket and prunes only unused DTOs", () => {
  const core = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const registered = [bookingModule(bookingTicketRoutes, core)];
  const { schemas } = buildSpecs({ core }, registered).core.components;
  assert.ok(schemas.Ticket.properties.qrToken);
  for (const name of ["Hold", "BookingDetail"]) assert.equal(schemas[name], undefined, name);
  core.paths["/other"] = { get: { responses: { 200: { description: "Other consumer",
    content: { "application/json": { schema: { $ref: "#/components/schemas/BookingDetail" } } } } } } };
  const kept = buildSpecs({ core }, registered).core.components.schemas;
  assert.ok(kept.BookingDetail && kept.Ticket && kept.BookedSeat);
  assert.equal(kept.GuestBookingDetail, undefined);
});

test("the Booking handoff preserves valid parameter examples including mixed-case headers", () => {
  const core = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const built = buildSpecs({ core }, [bookingModule(bookingTicketRoutes, core)]).core;
  const path = "/showtimes/{showtimeId}/holds";
  for (const param of core.paths[path].post.parameters) {
    const generated = built.paths[path].post.parameters.find(p =>
      p.in === param.in && p.name.toLowerCase() === param.name.toLowerCase());
    assert.deepEqual(generated.example, param.example, param.name);
  }
  assert.equal(checkExamples(built).parameters, checkExamples(core).parameters);
  checkLinks(built);
});

test("booking registry preserves guest credentials, envelope, payload and errors", () => {
  const core = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const path = "/holds/{holdId}";
  const original = core.paths[path].patch;
  const route = { method: "patch", path, operationId: "updateHold",
    request: { params: z.object({ holdId: z.uuid() }), headers: z.object({ "x-test": z.string().optional() }),
      body: z.object({ expectedVersion: z.number().int() }) },
    responses: { 200: z.object({ id: z.uuid() }) } };
  const built = buildSpecs({ core }, [bookingModule([route], core)]).core.paths[path].patch;
  assert.equal(built.operationId, "updateHold");
  assert.equal(built.parameters[0].required, true);
  assert.equal(built.parameters[1].required, false);
  assert.deepEqual(built.security, original.security);
  assert.deepEqual(built.responses[409], original.responses[409]);
  assert.equal(built.requestBody.content["application/json"].schema.properties.expectedVersion.type, "integer");
  assert.equal(built.responses[200].content["application/json"].schema.properties.data.properties.id.format, "uuid");
  assert.throws(() => bookingModule([{ ...route, path: "/unknown" }], core), /Missing booking contract/);
});

test("booking descriptions fall back to the baseline unless the owner supplies a nonblank description", () => {
  const core = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const path = "/holds/{holdId}";
  const baseline = core.paths[path].patch.description;
  assert.ok(baseline?.trim());
  for (const description of [undefined, null, "", "   ", "Owner description"]) {
    const route = { method: "patch", path, operationId: "updateHold", description,
      responses: { 200: z.object({ id: z.uuid() }) } };
    const built = buildSpecs({ core }, [bookingModule([route], core)]).core.paths[path].patch;
    assert.equal(built.description, description === "Owner description" ? description : baseline);
    assert.equal(core.paths[path].patch.description, baseline);
  }
});

test("booking adapter preserves optional baseline metadata when absent or empty", () => {
  const core = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const path = "/holds/{holdId}";
  const original = structuredClone(core.paths[path].patch);
  for (const metadata of [{}, { summary: " ", tags: [], permissions: "", errorCodes: {} },
    { summary: null, tags: null, permissions: null, errorCodes: null }]) {
    const route = { method: "patch", path, operationId: "updateHold", ...metadata,
      responses: { 200: z.object({ id: z.uuid() }) } };
    const operation = buildSpecs({ core }, [bookingModule([route], core)]).core.paths[path].patch;
    for (const field of ["summary", "description", "tags", "x-permissions", "x-error-codes", "security"]) {
      assert.deepEqual(operation[field], original[field], field);
    }
  }
  assert.deepEqual(core.paths[path].patch, original);
});

test("booking adapter uses owner metadata without losing unspecified error statuses", () => {
  const core = JSON.parse(readFileSync("packages/contracts/baseline/openapi.core.json", "utf8"));
  const path = "/holds/{holdId}";
  const route = { method: "patch", path, operationId: "updateHold", summary: "Owner summary", tags: ["holds"],
    permissions: "Owner scope", errorCodes: { 422: ["INVALID_INPUT"] },
    responses: { 200: z.object({ id: z.uuid() }) } };
  const operation = buildSpecs({ core }, [bookingModule([route], core)]).core.paths[path].patch;
  assert.equal(operation.summary, route.summary);
  assert.deepEqual(operation.tags, route.tags);
  assert.equal(operation["x-permissions"], route.permissions);
  assert.deepEqual(operation["x-error-codes"], { ...core.paths[path].patch["x-error-codes"], ...route.errorCodes });
});
