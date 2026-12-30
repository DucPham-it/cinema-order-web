import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { checkResult, coverageFile, enabledTestDatabases, localRevision, saveEvidence } from "../scripts/lib/verification-report.mjs";

function exerciseRevision(t, source) {
  // A parent hook or worktree may supply an index, object store, or custom hooks.
  const env = Object.fromEntries(Object.entries(source).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_CONFIG_NOSYSTEM = "1";
  const cwd = mkdtempSync(join(tmpdir(), "verification-revision-"));
  env.GIT_CONFIG_GLOBAL = join(cwd, ".git", "fixture-global-config");
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "fixture");
  const commit = () => git("-c", "user.name=Fixture", "-c", "user.email=test@example.org",
    "-c", "commit.gpgsign=false", "commit", "--allow-empty", "-qm", "fixture");
  commit();
  const clean = localRevision(cwd, env);
  assert.equal(clean.branch, "fixture");
  assert.equal(clean.baseSha, git("rev-parse", "HEAD"));
  assert.equal(clean.dirty, false);
  const file = "private-fixture.txt";
  writeFileSync(join(cwd, file), "initial");
  const changed = localRevision(cwd, env);
  assert.equal(changed.dirty, true);
  assert.notEqual(changed.revision, clean.revision);
  assert.ok(!JSON.stringify(changed).includes(file));
  git("add", file);
  assert.deepEqual(localRevision(cwd, env), changed);
  commit();
  assert.equal(localRevision(cwd, env).dirty, false);
  writeFileSync(join(cwd, file), "updated");
  assert.equal(localRevision(cwd, env).dirty, true);
}

test("Local evidence identifies clean, untracked, staged and modified inputs without exposing paths", t => {
  exerciseRevision(t, process.env);
});

test("Git fixture leaves the caller's index, worktree and object store alone", t => {
  const dir = mkdtempSync(join(tmpdir(), "verification-parent-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const index = join(dir, "index");
  writeFileSync(index, "preserve");
  exerciseRevision(t, { ...process.env, GIT_INDEX_FILE: index });
  exerciseRevision(t, { ...process.env, GIT_DIR: join(dir, ".git"), GIT_WORK_TREE: dir,
    GIT_OBJECT_DIRECTORY: join(dir, "objects"), GIT_COMMON_DIR: dir, GIT_INDEX_FILE: index });
  assert.deepEqual(readdirSync(dir), ["index"]);
  assert.equal(readFileSync(index, "utf8"), "preserve");
});

const check = fileURLToPath(new URL("../scripts/check-api-coverage.mjs", import.meta.url));

function run(t, covered, change = () => {}) {
  const cwd = mkdtempSync(join(tmpdir(), "api-coverage-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const src = join(cwd, "services/api/src");
  mkdirSync(join(src, "nested"), { recursive: true });
  mkdirSync(join(cwd, "coverage/api"), { recursive: true });
  const app = join(src, "app.js");
  const unused = join(src, "nested/unused.js");
  writeFileSync(app, "");
  writeFileSync(unused, "");
  const report = {
    total: { lines: { total: 100, covered } },
    [app]: { lines: { total: 80, covered } },
    [unused]: { lines: { total: 20, covered: 0 } },
  };
  change(report, unused);
  writeFileSync(join(cwd, "coverage/api/coverage-summary.json"), JSON.stringify(report));
  return spawnSync(process.execPath, [check], { cwd, encoding: "utf8" });
}

test("API coverage accepts exactly 60% including an unimported file", t => {
  const result = run(t, 60);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /60\/100/);
});

test("API coverage rejects less than 60%", t => {
  const result = run(t, 59);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /below 60%/);
});

test("API coverage rejects missing source files even when reported totals match", t => {
  const result = run(t, 60, (report, unused) => {
    delete report[unused];
    report.total.lines.total = 80;
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing or invalid API line coverage.*unused.js/);
});

test("API coverage rejects a report without measurable lines", t => {
  const result = run(t, 0, report => {
    for (const entry of Object.values(report)) entry.lines.total = 0;
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Empty or inconsistent/);
});

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "verification-reports-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, coverageFile);
  const dir = join(root, "coverage/api");
  mkdirSync(dir, { recursive: true });
  const generate = covered => {
    const lines = { total: 100, covered, pct: 99, debug: "private-marker" };
    writeFileSync(file, JSON.stringify({ total: { lines }, [join(root, "services/api/src/app.js")]: { lines } }));
  };
  const save = (id, databaseSuitesEnabled = [], api = 0, gate = 0, other = 0) => {
    const report = {
      runId: id, startedAt: "start", finishedAt: "finish", baseSha: "cc5accf123",
      databaseSuitesEnabled, checks: [
        { name: "coverage:api", exitCode: api }, { name: "coverage:check", exitCode: gate },
        { name: "rtl", exitCode: other },
      ],
    };
    saveEvidence(report, root, root);
    const read = name => JSON.parse(readFileSync(join(root, "verification-" + name + ".json"), "utf8"));
    const checks = read("checks"), coverage = read("api-coverage");
    for (const key of ["runId", "baseSha", "startedAt", "finishedAt", "databaseSuitesEnabled"])
      assert.deepEqual(coverage[key], checks[key]);
    assert.equal(checks.runId, id);
    assert.deepEqual(checks.coverage, coverage.summary?.total.lines ?? null);
    return { checks, coverage };
  };
  return { file, generate, save };
}

test("changing DB mode replaces both summaries with the same run and normalized V8 counters", t => {
  const { generate, save } = fixture(t);
  generate(80);
  const db = save("pg", ["TEST_DATABASE_URL", "NOTIFICATION_TEST_DATABASE_URL"]);
  assert.equal(db.checks.coverage.pct, 80);
  assert.equal(db.checks.databaseSuitesEnabled.length, 2);
  generate(63);
  const local = save("mock");
  assert.equal(local.checks.passed, true);
  assert.equal(local.coverage.summary["services/api/src/app.js"].lines.pct, 63);
  assert.deepEqual(local.coverage.databaseSuitesEnabled, []);
  assert.doesNotMatch(JSON.stringify(local), /private-marker|verification-reports-/);
});

test("failed API or threshold check invalidates old coverage even when old V8 data is readable", t => {
  const { generate, save } = fixture(t);
  generate(80);
  save("old");
  for (const [api, gate] of [[1, null], [null, null], [0, 1]]) {
    const { checks, coverage } = save("failed", [], api, gate);
    assert.equal(checks.passed, false);
    assert.equal(checks.coverage, null);
    assert.equal(coverage.status, "unavailable");
    assert.equal(coverage.summary, null);
  }
});

test("missing, corrupt and inconsistent summaries fail closed even with zero exit codes", t => {
  const { file, save } = fixture(t);
  for (const input of [null, "{", '{"total":{"lines":{"total":100,"covered":99}}}']) {
    if (input) writeFileSync(file, input);
    const { checks, coverage } = save("invalid");
    assert.equal(checks.passed, false);
    assert.equal(checks.checks[1].exitCode, 1);
    assert.equal(coverage.summary, null);
  }
});

test("separate RTL failure keeps fresh coverage but marks the overall run failed", t => {
  const { generate, save } = fixture(t);
  generate(70);
  const { checks, coverage } = save("rtl", [], 0, 0, 1);
  assert.equal(checks.passed, false);
  assert.equal(coverage.status, "verified");
  assert.equal(checks.coverage.pct, 70);
});

test("evidence excludes arbitrary stdout, stderr and errors, retaining only known counters", () => {
  const sample = [
    "TEST_SEED_PASSWORD=private-marker", "Authorization: Bearer private-marker",
    "postgresql://test:private-marker@localhost/test", '{"accessToken":"private-marker"}',
    "CORE_SERVICE_PRIVATE_KEY=private-marker\nprivate-marker",
    "C:\\Users\\private-marker\\file", "CORE_OUTBOX_KEY=private-marker",
  ].join("\n");
  const result = checkResult("coverage:api", "npm run coverage:api", {
    status: null, stdout: sample + "\n# pass 34\n Tests  537 passed | 66 skipped (603)\n",
    stderr: sample, error: Object.assign(new Error(sample), { code: "ETIMEDOUT" }),
  });
  assert.deepEqual(result.metrics, { node_pass: 34, total: 603, passed: 537, failed: 0, skipped: 66 });
  assert.equal(result.error, "timeout");
  assert.doesNotMatch(JSON.stringify(result), /private-marker|PASSWORD|postgresql|PRIVATE KEY/);
});

test("Verification validates each Payment DB and requires the paired integration targets", () => {
  const base = "postgresql://127.0.0.1:55432/";
  const env = {
    PAYMENT_TEST_DATABASE_URL: base + "cinema_payment_test",
    CORE_PAYMENT_TEST_DATABASE_URL: base + "cinema_w3_core_test",
    PAYMENT_WEBHOOK_TEST_DATABASE_URL: base + "cinema_w3_payment_test",
  };
  assert.deepEqual(enabledTestDatabases(env), Object.keys(env));
  for (const key of Object.keys(env)) {
    for (const value of [base + "cinema_w2_test", env[key] + "?host=other", env[key].replace("55432", "5432")])
      assert.throws(() => enabledTestDatabases({ ...env, [key]: value }), /disposable/);
    if (["CORE_PAYMENT_TEST_DATABASE_URL", "PAYMENT_WEBHOOK_TEST_DATABASE_URL"].includes(key)) assert.throws(() => enabledTestDatabases({ [key]: env[key] }), /both Core and Payment integration/);
  }
});

test("a failed DB preflight replaces stale PASS reports without exposing the URL", t => {
  const root = mkdtempSync(join(tmpdir(), "verification-preflight-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "test-results/verification");
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(root, "coverage/api"), { recursive: true });
  writeFileSync(join(root, coverageFile), "{}");
  const report = name => join(dir, "verification-" + name + ".json");
  for (const name of ["checks", "api-coverage"])
    writeFileSync(report(name), JSON.stringify({ runId: "old", passed: true, status: "verified" }));
  const verify = fileURLToPath(new URL("../scripts/verify-local.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [verify], { cwd: root, encoding: "utf8", env: {
    ...process.env, npm_execpath: "unused", TEST_DATABASE_URL: "invalid-private-marker",
    GIT_DIR: execFileSync("git", ["rev-parse", "--absolute-git-dir"], { encoding: "utf8" }).trim(),
  } });
  assert.equal(result.status, 1);
  const checks = JSON.parse(readFileSync(report("checks")));
  const coverage = JSON.parse(readFileSync(report("api-coverage")));
  assert.notEqual(checks.runId, "old");
  assert.equal(checks.runId, coverage.runId);
  assert.equal(checks.passed, false);
  assert.equal(checks.checks[0].name, "preflight");
  assert.equal(coverage.status, "unavailable");
  assert.equal(coverage.summary, null);
  assert.throws(() => readFileSync(join(root, coverageFile)), { code: "ENOENT" });
  assert.doesNotMatch(JSON.stringify([checks, coverage, result.stderr, result.stdout]), /private-marker/);
});

test("mock evidence separates distinct responses from HTTP request counts", () => {
  const result = checkResult("mock-examples", "npm run test:mock", {
    status: 0, stdout: "PASS 2 mock response examples across 3 services (6 HTTP requests);",
  });
  assert.deepEqual(result.metrics, { responses: 2, httpRequests: 6 });
});
