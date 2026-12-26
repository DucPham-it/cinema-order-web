import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { buildSpecs, services } from "../registry/build.mjs";
import { inventory } from "../registry/inventory.mjs";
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

export function catalogPreview(catalog, registered = modules) {
  if (catalog?.service !== "core" || !Array.isArray(catalog.routes) || catalog.routes.length !== 49)
    throw new Error("Expected 49 Core routes from Catalog");
  const key = route => route.method.toLowerCase() + " " + route.path;
  const keys = new Set(catalog.routes.map(key));
  if (keys.size !== 49) throw new Error("Duplicate Catalog route");

  // Only a complete, equivalent registration may be replaced by the candidate.
  const overlap = registered.filter(owner => owner.service === "core" &&
    owner.routes.some(route => keys.has(key(route))));
  if (overlap.length && (overlap.length !== 1 || overlap[0].routes.length !== keys.size ||
      overlap[0].routes.some(route => !keys.has(key(route)))))
    throw new Error("Partial or conflicting Catalog registration");

  const owners = overlap.length ? registered.map(owner => owner === overlap[0] ? catalog : owner) : [...registered, catalog];
  const specs = buildSpecs(baselines, owners);
  const report = inventory(baselines, owners, specs);
  if (report.total === 0 || report.metadata !== report.total || report.baseline !== 0)
    throw new Error("Incomplete Catalog preview");
  if (overlap.length && !isDeepStrictEqual(specs, buildSpecs(baselines, registered)))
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
