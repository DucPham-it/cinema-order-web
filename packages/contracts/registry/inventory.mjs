import { isDeepStrictEqual } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { buildSpecs, services } from "./build.mjs";
import { baselines, modules } from "./modules.mjs";

const snapshot = new URL("../../../docs/evidence/w2-n5-registry.json", import.meta.url);
const verbs = new Set(["get", "post", "delete", "put", "patch", "head", "options", "trace"]);
const id = (service, method, path) => service + " " + method.toUpperCase() + " " + path;

function checkExamples(key, before, after) {
  for (const [type, media] of Object.entries(before?.content ?? {})) {
    const current = after?.content?.[type];
    if (media.example !== undefined && current?.example === undefined && !Object.keys(current?.examples ?? {}).length)
      throw new Error("Missing example: " + key);
    for (const name of Object.keys(media.examples ?? {})) {
      if (!current?.examples?.[name]) throw new Error("Missing named example: " + key + " " + name);
    }
  }
}

export function inventory(source, owners, published, previous = []) {
  const live = new Set();
  for (const { service, routes } of owners) {
    for (const { method, path } of routes) {
      const key = id(service, method, path);
      if (!services.includes(service) || !source[service].paths[path]?.[method.toLowerCase()])
        throw new Error("Unknown baseline operation: " + key);
      if (live.has(key)) throw new Error("Duplicate metadata: " + key);
      live.add(key);
    }
  }
  const operations = [];
  for (const service of services) {
    for (const [path, item] of Object.entries(source[service].paths)) {
      for (const [method, before] of Object.entries(item)) {
        if (!verbs.has(method)) continue;
        const key = id(service, method, path);
        const after = published[service]?.paths[path]?.[method];
        if (!after) throw new Error("Missing operation: " + key);
        for (const field of ["security", "x-service-auth"]) {
          const fallback = field === "security";
          if (!isDeepStrictEqual(before[field] ?? (fallback ? source[service].security : undefined),
              after[field] ?? (fallback ? published[service].security : undefined)))
            throw new Error("Changed " + field + ": " + key);
        }
        checkExamples(key + " request", before.requestBody, after.requestBody);
        for (const [status, response] of Object.entries(before.responses)) {
          checkExamples(key + " response " + status, response, after.responses?.[status]);
        }
        operations.push({ key, module: before.tags?.[0] ?? path.split("/")[1], source: live.has(key) ? "metadata" : "baseline" });
      }
    }
  }
  const current = new Set(operations.map(op => op.key));
  for (const op of previous) {
    if (!current.has(op.key)) throw new Error("Removed operation: " + op.key);
    if (op.source === "metadata" && !live.has(op.key)) throw new Error("Metadata regression: " + op.key);
  }
  const totals = Object.fromEntries(services.map(service => [service, { metadata: 0, baseline: 0 }]));
  const counts = {};
  for (const op of operations) {
    const group = op.key.split(" ")[0] + "/" + op.module;
    counts[group] ??= { metadata: 0, baseline: 0 };
    totals[op.key.split(" ")[0]][op.source]++;
    counts[group][op.source]++;
  }
  return { total: operations.length, metadata: live.size, baseline: operations.length - live.size,
    totals, counts, operations: operations.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const previous = JSON.parse(readFileSync(snapshot, "utf8"));
  const report = inventory(baselines, modules, buildSpecs(baselines, modules), previous.operations);
  const text = JSON.stringify(report, null, 2) + "\n";
  if (process.argv[2] === "--write") writeFileSync(snapshot, text);
  else if (!isDeepStrictEqual(report, previous)) throw new Error("Registry inventory changed. Review and regenerate with --write.");
  console.log(`Metadata: ${report.metadata}/${report.total}. Baseline: ${report.baseline}.`);
  console.table(report.totals);
  console.table(report.counts);
}
