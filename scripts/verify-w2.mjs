// Reproducible local evidence; never deploys or accesses a demo/cloud database.
import { spawnSync, execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";

const checks = [
  ["unit-tooling", ["--test", ...readdirSync("test").filter(name => name.endsWith(".test.js")).sort().map(name => `test/${name}`)]],
  ["api-vitest", ["node_modules/vitest/vitest.mjs", "run", "services/api/test"]],
  ["openapi-drift", ["packages/contracts/scripts/generate-openapi.mjs", "--check"]],
  ["openapi-lint", ["node_modules/@redocly/cli/bin/cli.js", "lint"]],
  ["rtl", ["apps/web/node_modules/vitest/vitest.mjs", "run", "--root", "apps/web"]],
  ["frontend-build", ["apps/web/node_modules/vite/bin/vite.js", "build", "apps/web", "--config", "apps/web/vite.config.js"]],
  ["mock-examples", ["scripts/smoke-mock.mjs"]],
  ["secrets", ["scripts/check-secrets.mjs"]],
  ["playwright-mock", ["node_modules/@playwright/test/cli.js", "test"]],
];
const report = {
  startedAt: new Date().toISOString(),
  baseSha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  branch: execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim(),
  revision: "uncommitted W2-N5 working tree on baseSha; this is not a CI run",
  node: process.version,
  browserChannel: process.env.PLAYWRIGHT_CHANNEL ?? "bundled Chromium",
  scope: "N5 local tooling/shared UI/mock. Not real Auth/Booking/check-in, DB/cloud/performance acceptance.",
  checks: [],
};
for (const [name, args] of checks) {
  process.stdout.write(`Running ${name}\n`);
  const result = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 120000, env: { ...process.env, REDOCLY_TELEMETRY: "off" }, maxBuffer: 4 * 1024 * 1024 });
  report.checks.push({ name, command: ["node", ...args].join(" "), exitCode: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "", ...(result.error ? { error: result.error.message } : {}) });
  process.stdout.write(`${name}: ${result.status === 0 ? "PASS" : "FAIL"}\n`);
}
report.finishedAt = new Date().toISOString();
writeFileSync("docs/evidence/w2-n5-checks.json", JSON.stringify(report, null, 2) + "\n");
if (report.checks.some(check => check.exitCode !== 0)) process.exitCode = 1;
