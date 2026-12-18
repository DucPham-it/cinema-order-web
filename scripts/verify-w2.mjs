// Reproducible local evidence; never deploys or accesses a demo/cloud database.
import { spawnSync, execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Use npm run verify:w2 to run the same scripts as CI.");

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
  startedAt: new Date().toISOString(),
  baseSha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  branch: execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim(),
  revision: "uncommitted W2-N5 working tree on baseSha; this is not a CI run",
  node: process.version,
  browserChannel: process.env.PLAYWRIGHT_CHANNEL ?? "bundled Chromium",
  scope: "N5 local tooling/shared UI/mock. Not real Auth/Booking/check-in, DB/cloud/performance acceptance.",
  checks: [],
};
const clean = value => stripVTControlCharacters(value ?? "")
  .replaceAll(process.cwd(), ".").replaceAll(process.cwd().replaceAll("\\", "/"), ".");
for (const [name, args] of checks) {
  if (name === "coverage:check" && !report.checks.some(c => c.name === "coverage:api" && c.exitCode === 0)) {
    process.stdout.write("Skipping coverage:check because no fresh report was generated.\n");
    continue;
  }
  process.stdout.write(`Running ${name}\n`);
  const result = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 300000, env: { ...process.env, REDOCLY_TELEMETRY: "off" }, maxBuffer: 4 * 1024 * 1024 });
  const command = args[0] === npm ? `npm run ${name}` : ["node", ...args].join(" ");
  report.checks.push({ name, command, exitCode: result.status, stdout: clean(result.stdout), stderr: clean(result.stderr), ...(result.error ? { error: clean(result.error.message) } : {}) });
  process.stdout.write(`${name}: ${result.status === 0 ? "PASS" : "FAIL"}\n`);
}
report.finishedAt = new Date().toISOString();
writeFileSync("docs/evidence/w2-n5-checks.json", JSON.stringify(report, null, 2) + "\n");
if (report.checks.some(check => check.exitCode !== 0)) process.exitCode = 1;
