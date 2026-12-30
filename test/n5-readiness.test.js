import test from "node:test";
import { rootCertificates } from "node:tls";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { composeEnv } from "../scripts/lib/test-env.mjs";
import { checkCloud } from "../scripts/check-cloud.mjs";
import { outcome } from "../scripts/w2-compose-check.mjs";
import { inventory } from "../packages/contracts/registry/inventory.mjs";
import { modules, baselines } from "../packages/contracts/registry/modules.mjs";
import { buildSpecs } from "../packages/contracts/registry/build.mjs";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { mockReportEnv } from "../scripts/lib/w2-evidence.mjs";
import browserConfig from "../playwright.config.js";

test("Mock browser artifacts retain JSON and HTML results without embedding source snippets", () => {
  const reporters = new Map(browserConfig.reporter);
  assert.equal(reporters.get("html").noSnippets, true);
  assert.equal(reporters.get("json").outputFile, "test-results/e2e.json");
});

test("Mock report settings ignore inherited destinations and retain the browser selection", () => {
  const env = mockReportEnv({ PLAYWRIGHT_HTML_REPORT: "other", playwright_html_output_dir: "other",
    PLAYWRIGHT_JSON_OUTPUT_DIR: "other", PLAYWRIGHT_JSON_OUTPUT_NAME: "other", PLAYWRIGHT_JSON_OUTPUT_FILE: "other",
    PW_TEST_HTML_REPORT_OPEN: "always", PLAYWRIGHT_HTML_NO_SNIPPETS: "false", PLAYWRIGHT_CHANNEL: "msedge" });
  assert.deepEqual(env, { PLAYWRIGHT_CHANNEL: "msedge" });
});

test("Repeated mock runs preserve Compose and benchmark evidence", t => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = mkdtempSync(join(root, ".n5-report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const siblings = ["test-results/n5-compose", "test-results/api-perf", "test-results/closeout-booking",
    "test-results/closeout-operations", "playwright-report/compose"];
  for (const path of siblings) {
    mkdirSync(join(dir, path), { recursive: true });
    writeFileSync(join(dir, path, "saved.txt"), "preserve");
  }
  writeFileSync(join(dir, "playwright.config.js"), `
    import config from "../playwright.config.js";
    export default { ...config, testDir: ".", webServer: undefined };
  `);
  writeFileSync(join(dir, "mock.spec.js"), `
    import { test } from "@playwright/test";
    test("fixture", () => {});
  `);
  for (let run = 0; run < 2; run++) {
    execFileSync(process.execPath, [join(root, "node_modules/@playwright/test/cli.js"), "test"], {
      cwd: dir, stdio: "pipe",
      env: mockReportEnv({ ...process.env,
        [run ? "PLAYWRIGHT_HTML_REPORT" : "PLAYWRIGHT_HTML_OUTPUT_DIR"]: join(dir, "playwright-report/compose"),
        PLAYWRIGHT_JSON_OUTPUT_FILE: join(dir, "test-results/api-perf/saved.txt"),
      }),
    });
    const report = JSON.parse(readFileSync(join(dir, "test-results/e2e.json"), "utf8"));
    assert.equal(report.stats.expected, 1);
    assert.equal(resolve(report.config.projects[0].outputDir), join(dir, "test-results/mock"));
    assert.ok(readFileSync(join(dir, "playwright-report/mock/index.html")).length);
    for (const path of siblings)
      assert.equal(readFileSync(join(dir, path, "saved.txt"), "utf8"), "preserve");
  }
});

test("GitHub Actions PR reports keep commit metadata but omit the patch", (t) => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = mkdtempSync(join(root, ".n5-report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // The base must exist locally, even in a shallow Actions checkout.
  const [head, base = head] = execFileSync("git", ["rev-list", "-2", "HEAD"], {
    cwd: root, encoding: "utf8",
  }).trim().split(/\s+/);
  const artifact = join(dir, "existing-report.json");
  writeFileSync(artifact, "preserve");
  const event = join(dir, "event.json");
  writeFileSync(event, JSON.stringify({ pull_request: { number: 1, title: "Fixture", base: { sha: base } } }));
  writeFileSync(join(dir, "playwright.config.js"), `
    import config from "../playwright.config.js";
    export default { ...config, testDir: ".", outputDir: "./isolated-results", webServer: undefined, reporter: [["json"]] };
  `);
  writeFileSync(join(dir, "report.spec.js"), `
    import { test } from "@playwright/test";
    test("metadata only", () => {});
  `);
  const output = execFileSync(process.execPath, [join(root, "node_modules/@playwright/test/cli.js"), "test"], {
    cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { ...mockReportEnv({ ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: artifact }),
      CI: "true", GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "pull_request",
      GITHUB_EVENT_PATH: event, GITHUB_SHA: head, GITHUB_SERVER_URL: "https://github.com",
      GITHUB_REPOSITORY: "example/fixture", GITHUB_RUN_ID: "1" },
  });
  const { config, stats } = JSON.parse(output);
  assert.equal(stats.expected, 1);
  assert.ok(config.projects.length > 0);
  for (const project of config.projects)
    assert.equal(resolve(project.outputDir), join(dir, "isolated-results"));
  assert.equal(readFileSync(artifact, "utf8"), "preserve");
  assert.equal(config.metadata.ci.prBaseHash, base);
  assert.equal(config.metadata.gitCommit.hash, head);
  assert.equal(Object.hasOwn(config.metadata, "gitDiff"), false);
  assert.equal(browserConfig.captureGitInfo?.diff, false);
});

test("CI mock reports survive a failed request test and retry without publishing credentials", t => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = mkdtempSync(join(root, ".n5-report-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "playwright.config.js"), `
    import config from "../playwright.config.js";
    if (config.use.trace !== "off" || config.use.screenshot !== "off") throw new Error("Unsafe CI capture");
    export default { ...config, testDir: ".", webServer: undefined, outputDir: "./test-results" };
  `);
  // Exercise Playwright's actual failure artifacts without installing a browser in the unit job.
  writeFileSync(join(dir, "retry.spec.js"), `
    import { test, expect } from "@playwright/test";
    import { createServer } from "node:http";
    test("retry after mock request", async ({ request }, info) => {
      const server = createServer((req, res) => res.end("ok"));
      await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
      try {
        // A neighbouring fixture must not leak via Playwright's generated error-context.md.
        const fixture = { holdToken: "synthetic-only" };
        const marker = "mock-" + "x".repeat(22);
        const response = await request.post("http://127.0.0.1:" + server.address().port, {
          headers: { Authorization: "Bearer " + marker }, data: { ...fixture, password: marker },
        });
        expect(response.ok()).toBe(true);
        await info.attach("request-status", { body: "200", contentType: "text/plain" });
        expect(info.retry).toBe(1);
      } finally {
        server.close();
      }
    });
  `);
  const cli = join(root, "node_modules/@playwright/test/cli.js");
  const run = spawnSync(process.execPath, [cli, "test"], {
    cwd: dir, encoding: "utf8", timeout: 60000,
    env: { ...process.env, CI: "true", GITHUB_ACTIONS: "true", PLAYWRIGHT_HTML_OPEN: "never",
      PLAYWRIGHT_HTML_OUTPUT_DIR: join(dir, "playwright-report"),
      PLAYWRIGHT_JSON_OUTPUT_FILE: join(dir, "test-results/e2e.json") },
  });
  assert.equal(run.status, 0, "the controlled failure should pass on retry");
  const report = JSON.parse(readFileSync(join(dir, "test-results/e2e.json"), "utf8"));
  assert.equal(report.stats.flaky, 1);
  const [failed, passed] = report.suites[0].specs[0].tests[0].results;
  assert.equal(failed.status, "failed");
  assert.match(failed.error.stack, /retry\.spec\.js/);
  assert.equal(passed.status, "passed");
  assert.ok(failed.attachments.some(a => a.name === "request-status"));
  assert.ok(readFileSync(join(dir, "playwright-report/index.html")).length);
  const scan = spawnSync(process.platform === "win32" ? "python" : "python3",
    [join(root, "scripts/check-artifacts.py"), "playwright-report", "test-results"],
    { cwd: dir, encoding: "utf8" });
  assert.equal(scan.status, 0, scan.stderr || scan.stdout);
  for (const result of report.suites[0].specs[0].tests[0].results)
    assert.ok(!result.attachments.some(a => ["trace", "screenshot", "error-context"].includes(a.name)));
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

test("offline service profiles normalize only the trailing slashes supported by each client", () => {
  const core = sample("core");
  const payment = sample("payment");
  assert.deepEqual(checkCloud("payment", { ...payment, CORE_BASE_URL: url + "/" }), []);
  assert.deepEqual(checkCloud("core", { ...core, PAYMENT_BASE_URL: url + "//", NOTIFICATION_BASE_URL: url + "/" }), []);
  assert.ok(checkCloud("core", { ...core, NOTIFICATION_BASE_URL: url + "//" }).includes("NOTIFICATION_BASE_URL"));
});

test("origin-only settings reject paths, empty query marks and trailing slashes", () => {
  for (const [profile, key] of [["core", "WEB_ORIGIN"], ["notification", "MAIL_ACTION_ORIGIN"]]) {
    const env = sample(profile);
    for (const suffix of ["/", "?", "#", "/login"]) {
      assert.ok(checkCloud(profile, { ...env, [key]: env[key] + suffix }).includes(key));
    }
  }
});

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

test("Supabase ports match direct, session and transaction connections", () => {
  for (const profile of ["core", "payment", "notification"]) {
    const env = sample(profile);
    const key = profile.toUpperCase() + "_DATABASE_URL";
    const direct = env.DATABASE_URL;
    const pool = direct.replace("_app:", "_app.project:").replace("db.project.supabase.co", "aws-0-asia.pooler.supabase.com");
    const withPort = (uri, port) => uri.replace("/postgres", ":" + port + "/postgres");
    for (const uri of [direct, pool]) {
      assert.deepEqual(checkCloud(profile, { ...env, DATABASE_URL: withPort(uri, 5432) }), []);
      for (const port of [0, 5433, 65535]) {
        assert.deepEqual(checkCloud(profile, { ...env, DATABASE_URL: withPort(uri, port) }), ["DATABASE_URL"]);
        assert.deepEqual(checkCloud(profile, { ...env, [key]: withPort(uri, port) }), [key]);
      }
    }
    assert.deepEqual(checkCloud(profile, { ...env, DATABASE_URL: withPort(direct, 6543) }), ["DATABASE_URL"]);
    assert.deepEqual(checkCloud(profile, { ...env, DATABASE_URL: withPort(direct, 5433), [key]: withPort(pool, 6543) }), []);
    assert.deepEqual(checkCloud(profile, { ...env, PGPORT: "5433" }), ["PGPORT"]);
    assert.deepEqual(checkCloud(profile, { ...env, PGPORT: "5433", DATABASE_URL: withPort(pool, 5432) }), []);
  }
});

test("optional CA file must be readable and nonempty for each backend", t => {
  const dir = mkdtempSync(join(tmpdir(), "n5-ca-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ca = join(dir, "demo ca.pem");
  const empty = join(dir, "empty.pem");
  writeFileSync(ca, rootCertificates[0]);
  writeFileSync(empty, "  \n");
  for (const profile of ["core", "payment", "notification"]) {
    const env = sample(profile);
    assert.deepEqual(checkCloud(profile, { ...env, DB_SSL_CA_FILE: ca }), []);
    for (const file of [join(dir, "missing.pem"), dir, empty]) {
      assert.deepEqual(checkCloud(profile, { ...env, DB_SSL_CA_FILE: file }), ["DB_SSL_CA_FILE"]);
    }
  }
});

test("preflight CLI reports only the CA variable for a missing file", () => {
  const cli = fileURLToPath(new URL("../scripts/check-cloud.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "core"], {
    env: { ...sample("core"), DB_SSL_CA_FILE: join(tmpdir(), "n5-missing-private-path", "ca.pem") },
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr.trim(), "Missing or invalid configuration: DB_SSL_CA_FILE");
});

test("opt-in Google preflight compares public IDs without logging values", () => {
  const id = "123456-test.apps.googleusercontent.com";
  const pair = { GOOGLE_CLIENT_ID: id, VITE_GOOGLE_CLIENT_ID: id };
  assert.deepEqual(checkCloud("google", pair), []);
  assert.deepEqual(checkCloud("google", { ...pair, VITE_GOOGLE_CLIENT_SECRET: "sensitive" }),
    ["private VITE variable"]);
  for (const invalid of ["---", "_", "-abc", "abc-", "a..b", "abc/def", "a b"]) {
    const value = invalid + ".apps.googleusercontent.com";
    assert.deepEqual(checkCloud("google", { GOOGLE_CLIENT_ID: value, VITE_GOOGLE_CLIENT_ID: value }),
      ["GOOGLE_CLIENT_ID / VITE_GOOGLE_CLIENT_ID"]);
  }
  for (const env of [{}, { GOOGLE_CLIENT_ID: id }, { VITE_GOOGLE_CLIENT_ID: id },
    { ...pair, GOOGLE_CLIENT_ID: "9" + id },
    { GOOGLE_CLIENT_ID: "replace-me", VITE_GOOGLE_CLIENT_ID: "replace-me" }]) {
    assert.deepEqual(checkCloud("google", env), ["GOOGLE_CLIENT_ID / VITE_GOOGLE_CLIENT_ID"]);
  }
  const cli = fileURLToPath(new URL("../scripts/check-cloud.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [cli, "google"], {
    env: { ...pair, VITE_GOOGLE_CLIENT_ID: "sensitive" }, encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr.trim(), "Missing or invalid configuration: GOOGLE_CLIENT_ID / VITE_GOOGLE_CLIENT_ID");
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
  const rewrites = webRewrites();
  assert.deepEqual(checkCloud("web", { VITE_API_BASE_URL: "/api/v1" }, { rewrites }), []);
  assert.ok(checkCloud("web", {}, { rewrites: rewrites.map(r => ({
    ...r, destination: r.destination.replace("cinema.", "replace-with-core."),
  })) }).length);
  for (const env of [{ VITE_DATA_SOURCE: "mock" }, { VITE_API_KEY: "private" }, { VITE_API_BASE_URL: "http://localhost" }])
    assert.ok(checkCloud("web", env, { rewrites }).length);
});

function webRewrites() {
  return [
    ...["/api/v1/:path*", "/share/:path*", "/benchmark/ssr/:path*"].map(source =>
      ({ source, destination: "https://cinema.onrender.com" + source })),
    { source: "/benchmark/csr/movies/:movieId", destination: "/benchmark-csr.html" },
    { source: "/(.*)", destination: "/index.html" },
  ];
}

test("offline demo checks reject a shadowed proxy, duplicate route or direct API override", () => {
  const [api, share, ssr, csr, spa] = webRewrites();
  const config = { rewrites: [api, share, ssr, csr, spa] };
  assert.deepEqual(checkCloud("web", {}, config), []);
  const condition = [{ type: "header", key: "x-demo" }];
  for (const rewrites of [
    [spa, api, share, ssr, csr], [api, spa, share, ssr, csr], [share, api, ssr, csr, spa],
    [api, share, share, csr, spa], [api, share], [api, share, ssr, spa, spa],
    [api, share, ssr, csr, { ...spa, source: "/admin/(.*)" }],
    [api, share, ssr, { ...csr, destination: "/index.html" }, spa],
    [api, share, ssr, csr, { ...spa, destination: "/missing.html" }],
    [{ ...api, has: condition }, share, ssr, csr, spa], [api, { ...share, missing: condition }, ssr, csr, spa],
    [api, share, ssr, csr, { ...spa, has: condition }],
  ])
    assert.ok(checkCloud("web", {}, { rewrites }).includes("Vercel page and API rewrites"));
  assert.deepEqual(checkCloud("web", { VITE_API_BASE_URL: "https://cinema.onrender.com/api/v1" }, config),
    ["VITE_API_BASE_URL"]);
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
  const rewrites = webRewrites();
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
      ({ id: file, file, tests: [{ expectedStatus: "passed", results: [{ status: "passed" }] }] })) }] };
  assert.equal(outcome("operations", complete, 0).status, "passed");
  assert.equal(outcome("operations", complete, 1).status, "failed");
  const inconsistent = structuredClone(complete);
  inconsistent.suites[0].specs[0].tests[0].status = "flaky";
  assert.equal(outcome("operations", inconsistent, 0).status, "failed");
  complete.suites[0].specs[0].tests[0].results.unshift({ status: "failed" });
  assert.equal(outcome("operations", complete, 0).stats.retries, 1);
  assert.equal(outcome("operations", complete, 0).status, "failed");
});
