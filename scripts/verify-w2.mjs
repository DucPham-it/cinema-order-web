// Local evidence only. Permit DB suites only on the isolated loopback test instance.
import { spawnSync, execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { checkResult, coverageFile, enabledTestDatabases, saveEvidence } from "./lib/w2-evidence.mjs";

const npm = process.env.npm_execpath;

// Use the root test selection (including owner suites) instead of guessing
// which test runner a file belongs to from its directory.
const checks = [
  ["coverage:api", [npm, "run", "coverage:api"]],
  ["coverage:check", [npm, "run", "coverage:check"]],
  ["openapi-drift", ["packages/contracts/scripts/generate-openapi.mjs", "--check"]],
  ["openapi-lint", ["node_modules/@redocly/cli/bin/cli.js", "lint"]],
  ["rtl", ["apps/web/node_modules/vitest/vitest.mjs", "run", "--root", "apps/web"]],
  ["frontend-build", ["apps/web/node_modules/vite/bin/vite.js", "build", "apps/web", "--config", "apps/web/vite.config.js"]],
  ["mock-examples", ["scripts/smoke-mock.mjs"]],
  ["secrets", ["scripts/check-secrets.mjs"]],
  ["playwright-mock", ["node_modules/@playwright/test/cli.js", "test"]],
];
const report = {
  runId: randomUUID(),
  startedAt: new Date().toISOString(),
  baseSha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  branch: execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim(),
  revision: "uncommitted W2-N5 working tree on baseSha; this is not a CI run",
  node: process.version,
  browserChannel: ["msedge", "chrome"].includes(process.env.PLAYWRIGHT_CHANNEL)
    ? process.env.PLAYWRIGHT_CHANNEL : process.env.PLAYWRIGHT_CHANNEL ? "custom" : "bundled Chromium",
  scope: "Local tooling, API suites, shared UI and mock browser checks. No cloud deployment or live payment.",
  databaseSuitesEnabled: [],
  checks: [],
};
// A failed or misconfigured run cannot reuse a previous Vitest summary.
try {
  rmSync(coverageFile, { force: true });
  if (!npm) throw new Error("Use npm run verify:w2 to run the same scripts as CI.");
  report.databaseSuitesEnabled = enabledTestDatabases(process.env);
} catch (error) {
  report.checks.push({ name: "preflight", command: "npm run verify:w2", exitCode: 1 });
  report.finishedAt = new Date().toISOString();
  saveEvidence(report);
  throw error;
}
for (const [name, args] of checks) {
  if (name === "coverage:check" && !report.checks.some(c => c.name === "coverage:api" && c.exitCode === 0)) {
    process.stdout.write("Skipping coverage:check because no fresh report was generated.\n");
    report.checks.push({ name, command: "npm run coverage:check", exitCode: null, skipped: true });
    continue;
  }
  process.stdout.write(`Running ${name}\n`);
  const result = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 300000, env: { ...process.env, REDOCLY_TELEMETRY: "off" }, maxBuffer: 4 * 1024 * 1024 });
  const command = args[0] === npm ? `npm run ${name}` : ["node", ...args].join(" ");
  report.checks.push(checkResult(name, command, result));
  process.stdout.write(`${name}: ${result.status === 0 ? "PASS" : "FAIL"}\n`);
}
report.finishedAt = new Date().toISOString();
saveEvidence(report);
if (!report.passed) {
  for (const check of report.checks.filter(c => c.exitCode !== 0 && !c.skipped))
    console.error("Failed: " + check.name + ". Re-run locally: " + check.command);
  process.exitCode = 1;
}
