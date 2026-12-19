// Contract examples only: no business authentication, validation, or DB transactions.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { checkExamples, checkLinks, checkOperationLinks } from "./lib/mock-examples.mjs";

const child = spawn(process.execPath, ["scripts/mock.mjs"], { stdio: ["ignore", "pipe", "pipe"] });
let output = "";
child.stdout.on("data", chunk => { output += chunk; });
child.stderr.on("data", chunk => { output += chunk; });
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error(`Mock exited: ${output}`);
    if (output.includes("4010") && output.includes("4011") && output.includes("4012")) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `Mock startup timeout: ${output}`);
  let count = 0;
  for (const [service, port] of Object.entries({ core: 4010, payment: 4011, notification: 4012 })) {
    const spec = JSON.parse(readFileSync(`contracts/openapi.${service}.json`, "utf8"));
    console.log(service, checkExamples(spec));
    if (service === "core") {
      checkLinks(spec);
      checkOperationLinks(spec);
    }
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        for (const [status, response] of Object.entries(operation.responses ?? {})) {
          const example = response.content?.["application/json"]?.example;
          if (!example) continue;
          const concrete = path.replace(/\{([^}]+)\}/g, (_, name) => encodeURIComponent(
            operation.parameters?.find(p => p.in === "path" && p.name === name)?.example ?? "00000000-0000-4000-8000-000000000001"));
          const body = operation.requestBody?.content?.["application/json"]?.example;
          const result = await fetch(`http://127.0.0.1:${port}/api/v1${concrete}?__status=${status}`, {
            method: method.toUpperCase(), signal: AbortSignal.timeout(5000),
            ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
          });
          assert.equal(result.status, Number(status), `${method} ${path}`);
          assert.deepEqual(await result.json(), example);
          count++;
        }
      }
    }
  }
  const cors = await fetch("http://127.0.0.1:4010/api/v1/holds/mock", {
    method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "Content-Type, X-Hold-Token, X-Guest-Session, Idempotency-Key" },
  });
  assert.equal(cors.status, 204);
  assert.equal(cors.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.match(cors.headers.get("access-control-allow-methods"), /\bPATCH\b/);
  const allowed = cors.headers.get("access-control-allow-headers")?.toLowerCase().split(",").map(h => h.trim());
  for (const name of ["content-type", "x-hold-token", "x-guest-session", "idempotency-key"])
    assert.ok(allowed?.includes(name), "Missing preflight header: " + name);
  console.log(`PASS ${count} mock response examples across 3 services; PATCH/CORS preflight. Not API business evidence.`);
} finally {
  child.kill();
}
