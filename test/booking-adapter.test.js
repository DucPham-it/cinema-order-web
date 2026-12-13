import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { bookingModule } from "../packages/contracts/registry/booking.mjs";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";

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
