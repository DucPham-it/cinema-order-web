import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSpecs, services } from "../registry/build.mjs";
import { modules } from "../registry/modules.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const baselines = Object.fromEntries(services.map(service => [service,
  JSON.parse(readFileSync(new URL(`../baseline/openapi.${service}.json`, import.meta.url), "utf8")),
]));
const specs = buildSpecs(baselines, modules);
const args = process.argv.slice(2);
const directoryIndex = args.indexOf("--output");
const output = directoryIndex < 0 ? resolve(root, "contracts") : resolve(args[directoryIndex + 1]);
const check = args.includes("--check");
if (!check) mkdirSync(output, { recursive: true });
let drift = false;
for (const service of services) {
  const path = resolve(output, `openapi.${service}.json`);
  const expected = JSON.stringify(specs[service], null, 2) + "\n";
  if (check) {
    if (readFileSync(path, "utf8").replace(/\r\n/g, "\n") !== expected) {
      console.error(`SPEC DRIFT: ${service}; run npm run contracts:generate`);
      drift = true;
    }
  } else writeFileSync(path, expected);
}
if (drift) process.exitCode = 1;
else console.log(`OpenAPI: ${services.length} specs ${check ? "match" : "generated"}; ${modules.length} owner modules registered (remaining operations use W1 baseline).`);
