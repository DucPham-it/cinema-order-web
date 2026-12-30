import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { buildSpecs, services } from "../registry/build.mjs";
import { inventory } from "../registry/inventory.mjs";
import { authModule } from "../schemas/auth.metadata.js";
import { baselines, modules } from "../registry/modules.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
export const previewDirectory = "packages/contracts/dist/catalog-preview";

export function parseOptions(args) {
  const { values, tokens } = parseArgs({
    args, tokens: true, strict: true, allowPositionals: false,
    options: { check: { type: "boolean" }, output: { type: "string" }, "catalog-preview": { type: "boolean" } },
  });
  if (tokens.length !== Object.keys(values).length) throw new Error("Duplicate or invalid arguments");
  if (values.output !== undefined) {
    if (!values.output.trim()) throw new Error("Expected an output directory");
    if (values["catalog-preview"]) throw new Error("Catalog preview has a fixed isolated output directory");
  }
  return { check: !!values.check, preview: !!values["catalog-preview"], output: values.output };
}

function registrySnapshot() {
  return JSON.parse(readFileSync(resolve(root, "packages/contracts/fixtures/registry-snapshot.json"), "utf8"));
}

function checkAuthOwner(source, registered, key) {
  const google = ["/auth/google", "/auth/google/challenge"];
  if (!google.some(path => source.core.paths[path]?.post)) return;

  // Identify the whole Auth handoff, even if login and Google move together.
  const expected = new Set(authModule.routes.filter(route => !google.includes(route.path)).map(key));
  for (const path of google) expected.add("core POST " + path);
  const matches = registered.some(owner => owner.service === "core" &&
    isDeepStrictEqual(new Set(owner.routes.map(key)), expected));
  if (!matches) throw new Error("Incomplete Google OAuth registration in Core Auth");
}

function checkOperationIds(source, specs, operations) {
  const seen = new Set();
  for (const { key } of operations) {
    const [service, verb, path] = key.split(" ");
    const method = verb.toLowerCase();
    const id = specs[service].paths[path][method].operationId;
    if (typeof id !== "string" || !id.trim() || seen.has(service + " " + id))
      throw new Error("Missing or duplicate operationId: " + key);
    seen.add(service + " " + id);
    if (id !== source[service].paths[path][method].operationId)
      throw new Error("Changed operationId: " + key);
  }
}

function parameters(operation) {
  return (operation.parameters ?? []).map(p =>
    JSON.stringify([p.in, p.name, p.required ?? false])).sort();
}

export function catalogPreview(catalog, registered = modules, source = baselines, snapshot = registrySnapshot()) {
  if (catalog?.service !== "core" || !Array.isArray(catalog.routes) || catalog.routes.length !== 49)
    throw new Error("Expected 49 Core routes from Catalog");
  const key = route => "core " + route.method.toUpperCase() + " " + route.path;
  const keys = new Set(catalog.routes.map(key));
  if (keys.size !== 49) throw new Error("Duplicate Catalog route");

  // Only a complete, equivalent registration may be replaced by the candidate.
  const overlap = registered.filter(owner => owner.service === "core" &&
    owner.routes.some(route => keys.has(key(route))));
  if (overlap.length && (overlap.length !== 1 || overlap[0].routes.length !== keys.size ||
      overlap[0].routes.some(route => !keys.has(key(route)))))
    throw new Error("Partial or conflicting Catalog registration");

  const owners = overlap.length ? registered.map(owner => owner === overlap[0] ? catalog : owner) : [...registered, catalog];
  // Until registration, the reviewed baseline identifies the exact Catalog handoff.
  const pending = snapshot.operations.filter(op => op.source === "baseline");
  if (pending.some(op => !keys.has(op.key)))
    throw new Error("Catalog does not cover the reviewed baseline");

  checkAuthOwner(source, registered, key);
  const specs = buildSpecs(source, owners);
  const report = inventory(source, owners, specs, snapshot.operations);
  if (report.total === 0 || report.total !== snapshot.total || report.metadata !== report.total || report.baseline !== 0)
    throw new Error("Incomplete Catalog preview");
  // A candidate can also be tested against an equivalent, already registered owner.
  const reviewed = pending.length ? registered.filter(owner => owner !== overlap[0]) : registered;
  if (!isDeepStrictEqual(inventory(source, reviewed, source), snapshot))
    throw new Error("Registry snapshot does not match the reviewed operations");
  checkOperationIds(source, specs, report.operations);
  for (const { path, method } of catalog.routes) {
    const before = source.core.paths[path][method.toLowerCase()];
    const after = specs.core.paths[path][method.toLowerCase()];
    if (!isDeepStrictEqual(before["x-permissions"], after["x-permissions"]))
      throw new Error(`Catalog changed x-permissions: ${method} ${path}`);
    if (!isDeepStrictEqual(parameters(before), parameters(after)))
      throw new Error(`Catalog changed parameters: ${method} ${path}`);
    if (!isDeepStrictEqual(Object.keys(before.responses).sort(), Object.keys(after.responses).sort()))
      throw new Error(`Catalog changed response statuses: ${method} ${path}`);
  }
  if (overlap.length && !isDeepStrictEqual(specs, buildSpecs(source, registered)))
    throw new Error("Registered Catalog differs from candidate");
  return { specs, owners, report };
}

async function loadCatalog() {
  const { catalogModule } = await import("../schemas/catalog.metadata.js");
  return catalogModule(baselines.core);
}

export async function generate(args, project = root, load = loadCatalog) {
  const { preview, check, output } = parseOptions(args);
  const directory = preview ? resolve(project, previewDirectory)
    : output === undefined ? resolve(project, "contracts") : resolve(output);
  const { specs, owners, report } = preview ? catalogPreview(await load())
    : { specs: buildSpecs(baselines, modules), owners: modules };
  if (!check) mkdirSync(directory, { recursive: true });
  const drift = [];
  for (const service of services) {
    const path = resolve(directory, `openapi.${service}.json`);
    const expected = JSON.stringify(specs[service], null, 2) + "\n";
    if (!check) writeFileSync(path, expected);
    else if (readFileSync(path, "utf8").replace(/\r\n/g, "\n") !== expected)
      drift.push("SPEC DRIFT: " + service);
  }
  if (drift.length) throw new Error(drift.join("\n") + "; run npm run contracts:generate" +
    (preview ? " -- --catalog-preview" : ""));
  return (preview ? `Catalog preview: ${report.metadata}/${report.total} operations with metadata. ` : "") +
    `OpenAPI: ${services.length} specs ${check ? "match" : "generated"}; ${owners.length} owner modules registered.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(await generate(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
