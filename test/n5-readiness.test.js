import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { composeEnv } from "../scripts/lib/test-env.mjs";
import { checkCloud } from "../scripts/check-cloud.mjs";
import { outcome } from "../scripts/w2-compose-check.mjs";
import { inventory } from "../packages/contracts/registry/inventory.mjs";
import { modules, baselines } from "../packages/contracts/registry/modules.mjs";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import browserConfig from "../playwright.config.js";

test("Mock browser artifacts retain JSON and HTML results without embedding source snippets", () => {
  const reporters = new Map(browserConfig.reporter);
  assert.equal(reporters.get("html").noSnippets, true);
  assert.equal(reporters.get("json").outputFile, "test-results/e2e.json");
});

test("GitHub Actions PR reports keep commit metadata but omit the patch", (t) => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = mkdtempSync(join(root, ".n5-report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // The base must exist locally, even in a shallow Actions checkout.
  const [head, base = head] = execFileSync("git", ["rev-list", "-2", "HEAD"], {
    cwd: root, encoding: "utf8",
  }).trim().split(/\s+/);
  const event = join(dir, "event.json");
  writeFileSync(event, JSON.stringify({ pull_request: { number: 1, title: "Fixture", base: { sha: base } } }));
  writeFileSync(join(dir, "playwright.config.js"), `
    import config from "../playwright.config.js";
    export default { ...config, testDir: ".", webServer: undefined, reporter: [["json"]] };
  `);
  writeFileSync(join(dir, "report.spec.js"), `
    import { test } from "@playwright/test";
    test("metadata only", () => {});
  `);
  const output = execFileSync(process.execPath, [join(root, "node_modules/@playwright/test/cli.js"), "test"], {
    cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, CI: "true", GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "pull_request",
      GITHUB_EVENT_PATH: event, GITHUB_SHA: head, GITHUB_SERVER_URL: "https://github.com",
      GITHUB_REPOSITORY: "example/fixture", GITHUB_RUN_ID: "1" },
  });
  const { config, stats } = JSON.parse(output);
  assert.equal(stats.expected, 1);
  assert.equal(config.metadata.ci.prBaseHash, base);
  assert.equal(config.metadata.gitCommit.hash, head);
  assert.equal(Object.hasOwn(config.metadata, "gitDiff"), false);
  assert.equal(browserConfig.captureGitInfo?.diff, false);
});

const url = "https://cinema.onrender.com/api/v1";
function sample(profile) {
  return {
    ...composeEnv(), PAYMENT_SIMULATION_ENABLED: "true", NODE_ENV: "production", WEB_ORIGIN: "https://cinema.vercel.app",
    DATABASE_URL: "postgresql://cinema_" + profile + "_app:fixture@db.project.supabase.co/postgres",
    CORE_BASE_URL: url, PAYMENT_BASE_URL: url, NOTIFICATION_BASE_URL: url,
    MAIL_ACTION_ORIGIN: "https://cinema.vercel.app", MAIL_FROM: "Cinema <tickets@cinema.org>",
    MAIL_DEMO_RECIPIENT: "demo@cinema.org", RESEND_API_KEY: "fixture",
  };
}

test("cloud profiles accept isolated settings and reject test targets or unsafe TLS", () => {
  for (const profile of ["core", "payment", "notification"]) {
    const env = sample(profile);
    assert.deepEqual(checkCloud(profile, env), []);
    const pool = env.DATABASE_URL.replace("_app:", "_app.project:").replace("db.project.supabase.co", "aws-0-asia.pooler.supabase.com");
    assert.deepEqual(checkCloud(profile, { ...env, DATABASE_URL: pool }), []);
    for (const change of [
      { NODE_ENV: "test" }, { DB_SSL_MODE: "disable" }, { DATABASE_URL: env.DATABASE_URL + "?sslmode=disable" },
      { DATABASE_URL: env.DATABASE_URL.replace("postgres", "http") },
      { DATABASE_URL: env.DATABASE_URL.replace("db.project.supabase.co", "localhost") },
      { DATABASE_URL: env.DATABASE_URL.replace("/postgres", "/cinema_test") },
      { DATABASE_URL: env.DATABASE_URL.replace("_app", "_other") },
    ]) assert.ok(checkCloud(profile, { ...env, ...change }).length);
  }
});

test("offline errors contain labels only and reject unsafe mail, service and SPA settings", () => {
  const core = sample("core");
  assert.ok(checkCloud("core", { ...core, DOWNSTREAM_TIMEOUT_MS: "0" }).length);
  for (const key of ["CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET", "JWT_ACCESS_SECRET",
    "CORE_SERVICE_PRIVATE_KEY", "PAYMENT_BASE_URL", "NOTIFICATION_BASE_URL", "WEB_ORIGIN"]) {
    const errors = checkCloud("core", { ...core, [key]: "replace-me-sensitive" });
    assert.ok(errors.length);
    assert.ok(!errors.join(" ").includes("sensitive"));
  }
  assert.ok(checkCloud("payment", { ...sample("payment"), CORE_BASE_URL: url + "/invalid" }).length);
  assert.ok(checkCloud("notification", { ...sample("notification"), MAIL_TRANSPORT: "smtp" }).length);
  const rewrites = ["/api/v1/:path*", "/share/:path*"].map(source =>
    ({ source, destination: "https://cinema.onrender.com" + source }));
  assert.deepEqual(checkCloud("web", { VITE_API_BASE_URL: "/api/v1" }, { rewrites }), []);
  assert.ok(checkCloud("web", {}, { rewrites: rewrites.map(r => ({
    ...r, destination: r.destination.replace("cinema.", "replace-with-core."),
  })) }).length);
  for (const env of [{ VITE_DATA_SOURCE: "mock" }, { VITE_API_KEY: "private" }, { VITE_API_BASE_URL: "http://localhost" }])
    assert.ok(checkCloud("web", env, { rewrites }).length);
});

test("frontend upload requires both secret hygiene and artifact scan success", () => {
  const { jobs } = parse(readFileSync(".github/workflows/verify.yml", "utf8"));
  const steps = jobs.foundation.steps;
  const upload = steps.find(step => step.with?.path?.includes("apps/web/dist"));
  assert.ok(upload.uses.startsWith("actions/upload-artifact@"));
  const checks = [steps.find(step => step.run === "npm run check:secrets"),
    steps.find(step => step.run?.includes("check-artifacts.py apps/web/test-results apps/web/dist"))];
  for (const step of checks) {
    assert.ok(step.id && steps.indexOf(step) < steps.indexOf(upload));
  }
  assert.notEqual(checks[0].id, checks[1].id);
  assert.equal(upload.if, checks.map(step => "steps." + step.id + ".outcome == 'success'").join(" && "));
});

test("Render demo requires an explicit simulation opt-in on both services", () => {
  const { services } = parse(readFileSync("render.yaml", "utf8"));
  const key = "PAYMENT_SIMULATION_ENABLED";
  for (const profile of ["core", "payment"]) {
    const env = sample(profile);
    for (const value of [undefined, "false", "TRUE", "true "])
      assert.deepEqual(checkCloud(profile, { ...env, [key]: value }), [key]);
    const service = services.find(s => s.name === "cinema-" + profile);
    assert.deepEqual(service.envVars.filter(v => v.key === key), [{ key, sync: false }]);
  }
  assert.deepEqual(checkCloud("notification", { ...sample("notification"), [key]: undefined }), []);
});

test("public key inputs reject private PEMs inline and in files without exposing data", t => {
  const dir = mkdtempSync(join(tmpdir(), "n5-public-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const profile of ["core", "payment", "notification"]) {
    const env = sample(profile);
    const prefix = profile === "core" ? "PAYMENT_SERVICE_" : "CORE_SERVICE_";
    const name = prefix + "PUBLIC_KEY";
    const privatePem = env[prefix + "PRIVATE_KEY"];
    const path = join(dir, profile);
    const fromFile = { ...env, [name]: undefined, [name + "_FILE"]: path };
    assert.deepEqual(checkCloud(profile, { ...env, [name]: privatePem }), [name]);
    assert.deepEqual(checkCloud(profile, fromFile), [name]);
    const escaped = env[name].replaceAll("\n", "\\n");
    assert.deepEqual(checkCloud(profile, { ...env, [name]: escaped }), []);
    writeFileSync(path, escaped, { mode: 0o600 });
    assert.deepEqual(checkCloud(profile, fromFile), [name]);
    writeFileSync(path, env[name]);
    assert.deepEqual(checkCloud(profile, fromFile), []);
    assert.deepEqual(checkCloud(profile, { ...fromFile, [name]: env[name] }), [name]);
    writeFileSync(path, privatePem);
    assert.deepEqual(checkCloud(profile, fromFile), [name]);
  }
});

test("web preflight rejects private VITE aliases with valid rewrites", () => {
  const rewrites = ["/api/v1/:path*", "/share/:path*"].map(source =>
    ({ source, destination: "https://cinema.onrender.com" + source }));
  for (const key of ["VITE_SMTP_PASS", "VITE_DB_URL", "VITE_AUTH_TOKEN", "vite_db_pass"])
    assert.deepEqual(checkCloud("web", { [key]: "fixture" }, { rewrites }), ["private VITE variable"]);
});

const published = buildSpecs(baselines, modules);
const previous = JSON.parse(readFileSync("docs/evidence/w2-n5-registry.json", "utf8"));
test("published metadata matches the reviewed inventory", () => {
  assert.deepEqual(inventory(baselines, modules, published, previous.operations), previous);
});

test("reject duplicated, misplaced and regressed metadata", () => {
  assert.throws(() => buildSpecs(baselines, [...modules, modules[0]]), /Duplicate route/);
  assert.throws(() => inventory(baselines, [{ ...modules[0], service: "payment" }], published), /Unknown baseline/);
  assert.throws(() => inventory(baselines, modules.slice(1), published, previous.operations), /Metadata regression/);
});

test("reject missing operations, lost examples and weakened security on handoff", () => {
  const path = "/internal/payment-events";
  for (const [mutate, error] of [
    [item => { delete item.post; }, /Missing operation/],
    [item => { item.post.security = []; }, /Changed security/],
    [item => { delete item.post.requestBody.content["application/json"].examples; }, /named example/],
    [item => { delete item.post.responses[200].content["application/json"].example; }, /Missing example/],
  ]) {
    const copy = structuredClone(published);
    mutate(copy.core.paths[path]);
    assert.throws(() => inventory(baselines, modules, copy), error);
  }
});

test("Compose evidence counts actual final results even for expected failures", () => {
  const tests = ["failed", "passed"].map(status => ({ expectedStatus: status, results: [{ status }] }));
  const report = { stats: { expected: 2, unexpected: 0, skipped: 0, flaky: 0 }, errors: [],
    suites: [{ specs: [], suites: [{ specs: [{ tests }] }] }] };
  for (const status of ["failed", "timedOut", "interrupted"]) {
    tests[0].results[0].status = status;
    assert.deepEqual(outcome("operations", report, 0), {
      status: "failed", stats: { passed: 1, failed: 1, skipped: 0, flaky: 0, retries: 0 },
    });
  }
  tests[0].status = "flaky";
  tests[0].expectedStatus = "passed";
  tests[0].results.push({ status: "passed" });
  report.stats = { ...report.stats, expected: 1, flaky: 1 };
  assert.deepEqual(outcome("operations", report, 0).stats,
    { passed: 1, failed: 0, skipped: 0, flaky: 1, retries: 1 });
});

test("Compose evidence never copies titles, attachments or failure details", () => {
  const report = { stats: { expected: 1, skipped: 1, flaky: 0, unexpected: 0 },
    suites: [{ specs: [{ title: "sensitive", tests: [{ results: [{ status: "failed", error: "sensitive" }] },
      { status: "skipped", results: [] }] }] }],
    errors: ["sensitive"] };
  const summary = outcome("operations", report, 0);
  assert.equal(summary.status, "failed");
  assert.equal(summary.stats.skipped, 1);
  assert.equal(JSON.stringify(summary).includes("sensitive"), false);
  assert.equal(outcome("booking", null, null).status, "failed");
  const complete = { stats: { expected: 2, unexpected: 0, skipped: 0, flaky: 0 }, errors: [],
    suites: [{ specs: ["n2-admin.spec.js", "n2-operations.spec.js"].map(file =>
      ({ file, tests: [{ expectedStatus: "passed", results: [{ status: "passed" }] }] })) }] };
  assert.equal(outcome("operations", complete, 0).status, "passed");
  assert.equal(outcome("operations", complete, 1).status, "failed");
  const inconsistent = structuredClone(complete);
  inconsistent.suites[0].specs[0].tests[0].status = "flaky";
  assert.equal(outcome("operations", inconsistent, 0).status, "failed");
  complete.suites[0].specs[0].tests[0].results.unshift({ status: "failed" });
  assert.equal(outcome("operations", complete, 0).stats.retries, 1);
  assert.equal(outcome("operations", complete, 0).status, "failed");
});
