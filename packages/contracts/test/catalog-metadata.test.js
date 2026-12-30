import { expect, test } from "vitest";
import { buildSpecs } from "../registry/build.mjs";
import { inventory } from "../registry/inventory.mjs";
import { baselines, modules } from "../registry/modules.mjs";
import { catalogModule } from "../schemas/catalog.metadata.js";
import {
  auditoriumFilters, cinemaFilters, comboBody, movieBody, priceRuleBody, showtimeFilters, suggestions,
} from "../schemas/catalog.js";

test("Catalog metadata replaces all 49 remaining operations and keeps the published examples and authorization", () => {
  const catalog = catalogModule(baselines.core);
  expect(catalog.routes).toHaveLength(49);
  const registered = modules.some(({ service, routes }) =>
    service === "core" && routes.some(({ method, path }) => method === "get" && path === "/movies"));
  const owners = registered ? modules : [...modules, catalog];
  const specs = buildSpecs(baselines, owners);
  const report = inventory(baselines, owners, specs);
  expect(report).toMatchObject({ total: report.total, metadata: report.total, baseline: 0 });
  expect(report.total).toBeGreaterThanOrEqual(87);

  for (const { method, path, body, bodyExample, responses } of catalog.routes) {
    const original = baselines.core.paths[path][method];
    const generated = specs.core.paths[path][method];
    expect(generated.operationId).toBe(original.operationId);
    expect(generated["x-permissions"]).toEqual(original["x-permissions"]);
    const parameters = (operation) => (operation.parameters ?? [])
      .map(({ in: location, name, required }) => [location, name, Boolean(required)]).sort();
    expect(parameters(generated)).toEqual(parameters(original));
    expect(Object.keys(generated.responses)).toEqual(Object.keys(original.responses));
    if (body) expect(body.safeParse(bodyExample).success, `${method} ${path} body`).toBe(true);
    for (const response of Object.values(responses)) {
      expect(response.schema.safeParse(response.example).success, `${method} ${path} response`).toBe(true);
    }
  }
});

test("shared Catalog validation preserves seed UUIDs and rejects invalid filters and movie rewrites", () => {
  const cinemaId = "86A5CB0F-7B02-6FA4-2651-4E6509781B2B";
  expect(cinemaFilters.parse({ cinemaId, page: "2" })).toEqual({ cinemaId: cinemaId.toLowerCase(), page: 2, pageSize: 20 });
  expect(auditoriumFilters.safeParse({ auditoriumId: "invalid" }).success).toBe(false);
  expect(suggestions.safeParse({ q: "   " }).success).toBe(false);
  expect(showtimeFilters.safeParse({ fromTime: "08:00" }).success).toBe(false);
  expect(showtimeFilters.safeParse({ date: "2026-12-24", fromTime: "18:00", toTime: "08:00" }).success).toBe(false);
  const movie = baselines.core.paths["/admin/movies"].post.requestBody.content["application/json"].example;
  expect(movieBody.safeParse({ ...movie, genreIds: undefined }).success).toBe(false);
});

test("price inputs accept numeric zero and reject values that coerce to zero", () => {
  const priceRule = baselines.core.paths["/admin/price-rules"].post.requestBody.content["application/json"].example;
  const combo = baselines.core.paths["/admin/combos"].post.requestBody.content["application/json"].example;
  for (const [schema, key, example] of [
    [priceRuleBody, "amountVnd", priceRule],
    [comboBody, "priceVnd", combo],
  ]) {
    expect(schema.safeParse({ ...example, [key]: 0 }).success).toBe(true);
    for (const value of [null, "", false, "0"]) {
      expect(schema.safeParse({ ...example, [key]: value }).success, `${key}: ${String(value)}`).toBe(false);
    }
  }
});
