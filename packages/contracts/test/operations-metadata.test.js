import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { buildSpecs } from "../registry/build.mjs";
import { operationsModule } from "../schemas/operations.metadata.js";

test("registering N2 Operations preserves public operation IDs, permissions, parameter examples and errors", () => {
  const baselines = Object.fromEntries(["core", "payment", "notification"].map((service) => [
    service, JSON.parse(readFileSync(new URL(`../baseline/openapi.${service}.json`, import.meta.url), "utf8")),
  ]));
  const { core } = buildSpecs(baselines, [operationsModule]);

  for (const { path, method } of operationsModule.routes) {
    const baseline = baselines.core.paths[path][method];
    const operation = core.paths[path][method];

    expect(operation.operationId).toBe(baseline.operationId);
    expect(operation["x-permissions"]).toBe(baseline["x-permissions"]);
    expect(operation["x-error-codes"]).toEqual(baseline["x-error-codes"]);
    expect(operation.tags).toEqual(baseline.tags);
    expect(operation.security).toEqual(baseline.security);
    const parameters = (entry) => (entry.parameters ?? []).map(({ name, in: location, required, example }) => ({
      name, location, required, example,
    }));
    expect(parameters(operation)).toEqual(parameters(baseline));
    for (const [status, response] of Object.entries(baseline.responses)) {
      if (/^[45]/.test(status)) expect(operation.responses[status]).toEqual(response);
    }
  }
});
