import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";
import { checkStack, composeArgs, composeProject } from "../tests/e2e-compose/readiness.js";

const baseline = {
  // Each group starts on its own disposable stack with the normal Core login limit.
  "auth-customer": { "auth-customer.spec.js": 3 },
  "auth-staff": { "auth-staff.spec.js": 2 },
  operations: { "admin-catalog.spec.js": 1, "ticket-check-in.spec.js": 1 },
  booking: { "booking-flow.spec.js": 6, "booking-payment.spec.js": 3, "smoke.spec.js": 1 },
};

// AC06 consumes the paid Guest seat. Keep its fresh stack separate from the four-group summary.
const groups = { ...baseline, "admin-cancel": { "admin-cancellation.spec.js": 1 } };

export function checkResults(group, report) {
  assert.ok(Object.hasOwn(groups, group), "Unknown Compose group");
  const expected = groups[group];
  const count = Object.values(expected).reduce((a, b) => a + b, 0);
  const { expected: passed, unexpected, skipped, flaky } = report.stats;
  assert.ok(passed === count && unexpected === 0 && skipped === 0 && flaky === 0 && report.errors.length === 0,
    `${group}: expected ${count} passes, got ${passed} expected, ${unexpected} unexpected, ${skipped} skipped, ${flaky} flaky`);
  const actual = {};
  const ids = new Set();
  function visit(suite) {
    for (const spec of suite.specs) {
      assert.ok(typeof spec.id === "string" && spec.id.trim() && !ids.has(spec.id), "Missing or duplicate Compose spec ID");
      ids.add(spec.id);
      assert.equal(spec.tests.length, 1, "Expected one test per Compose spec");
      // Playwright locations can be relative to testDir or the repository root.
      // Keep other directories intact so a same-named spec cannot count by mistake.
      const file = spec.file.replaceAll("\\", "/").replace(/^\.\//, "").replace(/^tests\/e2e-compose\//, "");
      for (const test of spec.tests) {
        assert.equal(test.expectedStatus, "passed", spec.title);
        assert.deepEqual(test.results.map(result => result.status), ["passed"], spec.title);
        actual[file] = (actual[file] ?? 0) + 1;
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  report.suites.forEach(visit);
  assert.deepEqual(actual, expected, "Unexpected Compose spec counts");
  return count;
}

// Run inside the verified test API container. No credential leaves the process tree.
const prepareTicket = `
  import assert from "node:assert/strict";
  import pg from "pg";
  import { deterministicUuid, pgMd5Uuid } from "./services/api/src/modules/booking/seed.js";
  import { createCredentialCrypto } from "./services/api/src/modules/credentials/crypto.js";
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    const ticket = deterministicUuid("cinema-booking-seed:ticket:free-customer");
    const show = pgMd5Uuid("cinema-demo:show:2");
    const result = await db.query(
      "SELECT t.ticket_public_code FROM cinema_core.tickets t JOIN cinema_core.bookings b ON b.id=t.booking_id " +
      "WHERE t.id=$1 AND t.status='valid' AND b.showtime_id=$2 FOR UPDATE", [ticket, show]);
    assert.equal(result.rowCount, 1, "Expected an unused ticket");
    const code = createCredentialCrypto().deriveTicketQrToken(result.rows[0].ticket_public_code);
    assert.equal(code.length, 8);
    // Keep the earlier screening out of the check-in window and preserve both durations.
    for (const [id, minutes] of [[pgMd5Uuid("cinema-demo:show:1"), -180], [show, 15]]) {
      const updated = await db.query(
        "UPDATE cinema_core.showtimes SET starts_at=now()+$1::int*interval '1 minute', " +
        "ends_at=now()+$1::int*interval '1 minute'+(ends_at-starts_at) WHERE id=$2", [minutes, id]);
      assert.equal(updated.rowCount, 1);
    }
    await db.query("COMMIT");
    process.stdout.write(code);
  } finally {
    await db.end();
  }
`;

export async function checkMailpit(containers, request = fetch) {
  const matches = containers.filter(c => c.Config.Labels["com.docker.compose.service"] === "mailpit");
  assert.equal(matches.length, 1, "Expected one Mailpit service");
  const [mail] = matches;
  assert.equal(mail.Config.Labels["com.docker.compose.project"], composeProject);
  assert.equal(mail.State.Status, "running");
  assert.deepEqual(mail.NetworkSettings.Ports["8025/tcp"], [{ HostIp: "127.0.0.1", HostPort: "8026" }]);
  const response = await request("http://127.0.0.1:8026/api/v1/messages?limit=1", {
    signal: AbortSignal.timeout(5000), redirect: "error",
  });
  assert.ok(response.ok && Array.isArray((await response.json()).messages), "Mailpit API not ready");
}

async function execute(group, ready) {
  assert.ok(Object.hasOwn(groups, group), "Choose auth-customer, auth-staff, operations, booking or admin-cancel");
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(E2E_BOOKING_|E2E_OPERATIONS_ENABLED|E2E_CHECK_IN_CODE|E2E_ADMIN_CANCEL|PLAYWRIGHT_JSON_)/i.test(key)) delete env[key];
  }
  function docker(args, input) {
    const result = spawnSync("docker", args, { input, encoding: "utf8", env, timeout: 30000 });
    // Avoid logging inspect output, fixture values or connection details.
    assert.ok(result.status === 0, "Docker or fixture setup failed. Check the fresh test stack.");
    return result.stdout.trim();
  }
  const ids = docker([...composeArgs, "ps", "-aq"]);
  assert.ok(ids, "Start a fresh W2 test stack first");
  const containers = JSON.parse(docker(["inspect", ...ids.split(/\s+/)]));
  checkStack(containers);
  if (group.startsWith("auth-")) await checkMailpit(containers);
  ready();
  const service = name => containers.find(c => c.Config.Labels["com.docker.compose.service"] === name);
  const api = service("api").Id;
  const password = service("initialize").Config.Env.find(v => v.startsWith("TEST_SEED_PASSWORD="));
  assert.ok(password, "Missing disposable seed password");
  env.TEST_SEED_PASSWORD = password.slice("TEST_SEED_PASSWORD=".length);
  assert.ok(env.TEST_SEED_PASSWORD.length >= 8, "Invalid disposable seed password");

  if (group === "operations") {
    env.E2E_CHECK_IN_CODE = docker(["exec", "-i", api, "node", "--input-type=module", "-"], prepareTicket);
    assert.ok(env.E2E_CHECK_IN_CODE.length === 8, "Invalid check-in fixture");
    env.E2E_OPERATIONS_ENABLED = "1";
  } else if (group === "booking" || group === "auth-customer" || group === "admin-cancel") {
    // Auth also exercises customer isolation against a dedicated free screening.
    const settings = docker(["exec", "-e", "TEST_SEED_PASSWORD", api, "node", "scripts/seed-booking-e2e-fixtures.mjs"]);
    for (const line of settings.split(/\r?\n/)) {
      const match = /^(E2E_BOOKING_[A-Z_]+)=(.+)$/.exec(line);
      assert.ok(match, "Unexpected booking fixture output");
      env[match[1]] = match[2];
    }
  }
  if (group === "admin-cancel") env.E2E_ADMIN_CANCEL = "1";
  if (group === "auth-customer") {
    assert.ok(env.E2E_BOOKING_CUSTOMER_EMAIL && env.E2E_BOOKING_OTHER_EMAIL &&
      env.E2E_BOOKING_CUSTOMER_EMAIL !== env.E2E_BOOKING_OTHER_EMAIL && env.E2E_BOOKING_FREE_SHOWTIME_ID,
      "Incomplete Auth fixtures");
  }
  const result = spawnSync(process.execPath, [
    "node_modules/@playwright/test/cli.js", "test", "--config", "playwright.compose.config.js",
    ...Object.keys(groups[group]), "--reporter=json", "--forbid-only", "--output", "test-results/closeout-" + group,
  ], { env, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  let report;
  try { report = JSON.parse(result.stdout); } catch { /* Never echo raw Playwright output. */ }
  return outcome(group, report, result.status);
}

export function outcome(group, report, exitCode) {
  const stats = report
    ? { passed: 0, failed: 0, skipped: 0, flaky: 0, retries: 0 }
    : { passed: null, failed: null, skipped: null, flaky: null, retries: null };
  // Playwright "expected" includes expected failures. Count each test once.
  function visit(suite) {
    for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
      const results = test.results ?? [];
      stats.retries += Math.max(0, results.length - 1);
      const final = results.at(-1)?.status;
      if (test.status === "flaky") stats.flaky++;
      else if (final === "passed") stats.passed++;
      else if (final === "skipped" || (!results.length && test.status === "skipped")) stats.skipped++;
      else stats.failed++;
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  if (report) visit(report);
  const valid = Number.isInteger(exitCode) && exitCode === 0 && report;
  if (valid) {
    try {
      assert.equal(stats.passed, checkResults(group, report));
      return { stats, status: "passed" };
    } catch { /* Invalid counts are a failed run, even if Playwright exited zero. */ }
  }
  return { stats, status: "failed" };
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const checkout = () => ({ baseSha: git("rev-parse", "HEAD"), dirty: Boolean(git("status", "--porcelain")) });
const scope = "local disposable Compose";

function runDirectory(runId) {
  assert.match(runId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/, "Expected a fresh UUID");
  return "test-results/compose-e2e/" + runId;
}

function isCanonicalTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

export function collectEvidence(runId, current = checkout(), read = readFileSync) {
  return collectGroups(baseline, runId, current, read);
}

// Auth-only evidence cannot satisfy the four-group release summary.
export function collectAuthEvidence(runId, current, read) {
  assert.match(runId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, "Expected UUID v4");
  return collectGroups({
    "auth-staff": baseline["auth-staff"],
    "auth-customer": baseline["auth-customer"],
  }, runId, current, read);
}

function collectGroups(required, runId, current, read) {
  const directory = runDirectory(runId);
  const summary = {};
  for (const [group, files] of Object.entries(required)) {
    // Parser diagnostics and assertion diffs can include untrusted evidence contents.
    const invalid = new Error("Invalid Compose evidence for " + group);
    let item;
    try {
      item = JSON.parse(read(directory + "/" + group + ".json", "utf8"));
    } catch {
      throw invalid;
    }
    const { startedAt, finishedAt } = item ?? {};
    if (![startedAt, finishedAt].every(isCanonicalTimestamp) || Date.parse(startedAt) > Date.parse(finishedAt)) throw invalid;
    const passed = Object.values(files).reduce((total, n) => total + n, 0);
    // Reject stale, incomplete or non-allowlisted evidence without printing its contents.
    const expected = { runId, group, scope, startedAt, finishedAt, ...current, health: "passed", status: "passed",
      stats: { passed, failed: 0, skipped: 0, flaky: 0, retries: 0 } };
    if (!isDeepStrictEqual(item, expected)) throw invalid;
    summary[group] = expected;
  }
  return summary;
}

async function run(group, runId) {
  assert.ok(Object.hasOwn(groups, group), "Choose auth-customer, auth-staff, operations, booking or admin-cancel");
  const directory = runId === undefined ? "test-results/compose-e2e" : runDirectory(runId);
  const file = directory + "/" + group + ".json";
  mkdirSync(directory, { recursive: true });
  const evidence = {
    runId, group, scope, startedAt: new Date().toISOString(), ...checkout(),
    health: "not verified", status: "running",
  };
  const save = () => {
    const temp = file + "." + process.pid + ".tmp";
    writeFileSync(temp, JSON.stringify(evidence, null, 2) + "\n", { mode: 0o600 });
    renameSync(temp, file);
  };
  if (runId) writeFileSync(file, JSON.stringify(evidence), { flag: "wx", mode: 0o600 });
  else save();
  let result;
  try {
    result = await execute(group, () => { evidence.health = "passed"; });
  } finally {
    const summary = result ?? outcome(group, null, null);
    Object.assign(evidence, summary, { finishedAt: new Date().toISOString() });
    save();
  }
  assert.equal(result.status, "passed", "Incomplete Compose checks. See " + file);
  console.log(group + ": " + result.stats.passed + " passed, 0 failed, 0 skipped, 0 flaky");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , group, runId] = process.argv;
  if (group === "summary") {
    const directory = runDirectory(runId);
    const summary = collectEvidence(runId);
    writeFileSync(directory + "/summary.json", JSON.stringify(summary, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    console.log("Verified four Compose groups in " + directory);
  } else await run(group, runId);
}
