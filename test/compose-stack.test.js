import test from "node:test";
import assert from "node:assert/strict";
import { checkMailpit, checkResults, collectEvidence } from "../scripts/compose-e2e-check.mjs";
import { checkStack } from "../tests/e2e-compose/readiness.js";

function stack() {
  return ["db", "initialize", "api", "payment", "notification", "web"].map(name => ({
    Config: {
      Labels: { "com.docker.compose.service": name, "com.docker.compose.project": "cinema-integration-test" },
      Env: name === "db" ? ["POSTGRES_DB=cinema_w2_test"] : ["NODE_ENV=test", "DATABASE_URL=postgresql://db:5432/cinema_w2_test"],
    },
    HostConfig: { Tmpfs: { "/var/lib/postgresql/data": "" } },
    Mounts: [],
    State: name === "initialize" ? { Status: "exited", ExitCode: 0 } : { Status: "running", Health: { Status: "healthy" } },
    NetworkSettings: { Ports: { "80/tcp": [{ HostIp: "127.0.0.1", HostPort: "4180" }] } },
  }));
}

test("Compose preflight needs an isolated stack with successful initialization and healthy services", () => {
  checkStack(stack());
  assert.throws(() => checkStack([]));
  const failed = stack();
  failed[1].State.ExitCode = 1;
  assert.throws(() => checkStack(failed), /Migration/);
  for (const index of [0, 2, 3, 4]) {
    const unhealthy = stack();
    unhealthy[index].State.Health.Status = "starting";
    assert.throws(() => checkStack(unhealthy));
  }
});

test("Compose preflight rejects demo, external or persistent DB and exposed web ports", () => {
  for (const url of ["postgresql://db:5432/cinema_local", "postgresql://example.test:5432/cinema_w2_test", "postgresql://db:5432/cinema_w2_test?host=external"]) {
    const unsafe = stack();
    unsafe[2].Config.Env.push("CORE_DATABASE_URL=" + url);
    assert.throws(() => checkStack(unsafe), /isolated/);
  }
  const persistent = stack();
  persistent[0].HostConfig.Tmpfs = {};
  assert.throws(() => checkStack(persistent), /disposable/);
  const exposed = stack();
  exposed[5].NetworkSettings.Ports["80/tcp"][0].HostIp = "0.0.0.0";
  assert.throws(() => checkStack(exposed));
});

test("Compose closeout requires exactly the expected passing specs without retries", () => {
  const makeReport = (files) => ({
    stats: { expected: files.length, unexpected: 0, skipped: 0, flaky: 0 },
    errors: [],
    suites: [{ specs: files.map((file, i) => ({
      id: String(i), file, tests: [{ expectedStatus: "passed", results: [{ status: "passed" }] }],
    })) }],
  });
  assert.equal(checkResults("admin-cancel", makeReport(["admin-cancellation.spec.js"])), 1);
  assert.throws(() => checkResults("admin-cancel", makeReport(["booking-flow.spec.js"])));
  assert.throws(() => checkResults("admin-cancel", makeReport([])));
  for (const [group, count] of [["auth-customer", 3], ["auth-staff", 2]]) {
    const files = Array(count).fill(group + ".spec.js");
    assert.equal(checkResults(group, makeReport(files)), count);
    assert.throws(() => checkResults(group, makeReport(files.slice(1))));
    assert.throws(() => checkResults(group, makeReport([...files.slice(1), "smoke.spec.js"])));
    const retried = makeReport(files);
    retried.suites[0].specs[0].tests[0].results.unshift({ status: "failed" });
    assert.throws(() => checkResults(group, retried));
  }
  const operations = () => makeReport(["admin-catalog.spec.js", "ticket-check-in.spec.js"]);
  const booking = makeReport([
    ...Array(6).fill("booking-flow.spec.js"),
    ...Array(3).fill("booking-payment.spec.js"),
    "smoke.spec.js",
  ]);
  assert.equal(checkResults("operations", operations()), 2);
  assert.equal(checkResults("booking", booking), 10);
  for (const key of ["unexpected", "flaky", "skipped"]) {
    const report = operations();
    report.stats[key] = 1;
    assert.throws(() => checkResults("operations", report));
  }
  assert.throws(() => checkResults("operations", makeReport(["admin-catalog.spec.js"])));
  assert.throws(() => checkResults("operations", makeReport(["admin-catalog.spec.js", "admin-catalog.spec.js"])));
  const retry = operations();
  retry.suites[0].specs[0].tests[0].results.unshift({ status: "failed" });
  assert.throws(() => checkResults("operations", retry));
  const failed = operations();
  failed.suites[0].specs[0].tests[0].expectedStatus = "failed";
  assert.throws(() => checkResults("operations", failed));
  assert.throws(() => checkResults("operations", { ...operations(), errors: [{}] }));
});

// Keep the file suite and spec locations from Playwright's JSON reporter.
function operationsReport(prefix) {
  return {
    stats: { expected: 2, unexpected: 0, skipped: 0, flaky: 0 },
    errors: [],
    suites: ["admin-catalog.spec.js", "ticket-check-in.spec.js"].map(name => ({
      title: name, file: prefix + name, line: 0, column: 0,
      specs: [{
        id: name, title: "passes", file: prefix + name, line: 4, column: 1, ok: true,
        tests: [{ expectedStatus: "passed", status: "expected", results: [{ retry: 0, status: "passed" }] }],
      }],
    })),
  };
}

for (const prefix of ["tests/e2e-compose/", "tests\\e2e-compose\\", "./tests/e2e-compose/"]) {
  test("Compose counts Playwright specs relative to the repository under " + prefix, () => {
    assert.equal(checkResults("operations", operationsReport(prefix)), 2);
  });
}

test("Compose rejects unexpected directories and duplicate specs across path formats", () => {
  for (const prefix of ["other/", "tests/e2e-compose/nested/", "../"]) {
    assert.throws(() => checkResults("operations", operationsReport(prefix)));
  }
  const report = operationsReport("tests/e2e-compose/");
  report.suites[1].specs[0].file = "admin-catalog.spec.js";
  assert.throws(() => checkResults("operations", report), /Unexpected Compose spec counts/);
});

test("Compose rejects missing and repeated IDs even with correct Auth counts", () => {
  const report = operationsReport("");
  const [first, second] = report.suites.map(s => s.specs[0]);
  first.file = second.file = "auth-staff.spec.js";
  assert.equal(checkResults("auth-staff", report), 2);
  for (const id of [first.id, undefined, "  "]) {
    second.id = id;
    assert.throws(() => checkResults("auth-staff", report), /spec ID/);
  }
  report.suites.pop();
  first.tests.push(first.tests[0]);
  assert.throws(() => checkResults("auth-staff", report), /one test/);
});

test("Auth requires a running local Mailpit in the test project before contacting its API", async () => {
  const mail = stack().at(-1);
  mail.Config.Labels["com.docker.compose.service"] = "mailpit";
  mail.NetworkSettings.Ports = { "8025/tcp": [{ HostIp: "127.0.0.1", HostPort: "8026" }] };
  let calls = 0;
  const request = async (url, options) => {
    calls++;
    assert.equal(url, "http://127.0.0.1:8026/api/v1/messages?limit=1");
    assert.equal(options.redirect, "error");
    return Response.json({ messages: [] });
  };
  await checkMailpit([mail], request);
  await assert.rejects(checkMailpit([], request));
  await assert.rejects(checkMailpit([mail, mail], request));
  for (const mutate of [
    c => { c.Config.Labels["com.docker.compose.project"] = "demo"; },
    c => { c.State.Status = "exited"; },
    c => { c.NetworkSettings.Ports["8025/tcp"][0].HostIp = "0.0.0.0"; },
    c => { c.NetworkSettings.Ports["8025/tcp"][0].HostPort = "8027"; },
  ]) {
    const copy = structuredClone(mail);
    mutate(copy);
    await assert.rejects(checkMailpit([copy], request));
  }
  assert.equal(calls, 1);
  for (const response of [Response.json({}), new Response(null, { status: 503 }), new Response("html")])
    await assert.rejects(checkMailpit([mail], async () => response));
  await assert.rejects(checkMailpit([mail], async () => { throw new Error("offline"); }), /offline/);
});

test("Compose summary accepts only all four groups of one run and checkout", () => {
  const runId = "01234567-89ab-4def-8123-456789abcdef";
  const current = { baseSha: "a".repeat(40), dirty: true };
  const data = {};
  for (const [group, passed] of Object.entries({ "auth-staff": 2, "auth-customer": 3, operations: 2, booking: 10 })) {
    data[group] = { runId, group, scope: "local disposable Compose", ...current,
      startedAt: "2026-12-23T10:00:00.000Z", finishedAt: "2026-12-23T10:01:00.000Z",
      health: "passed", status: "passed", stats: { passed, failed: 0, skipped: 0, flaky: 0, retries: 0 } };
  }
  function collect(items) {
    return collectEvidence(runId, current, path => {
      assert.ok(path.startsWith("test-results/compose-e2e/" + runId + "/"));
      return JSON.stringify(items[path.split("/").at(-1).split(".")[0]]);
    });
  }
  assert.deepEqual(collect({ ...data, auth: { status: "failed" } }), data);
  assert.throws(() => collectEvidence("../other", current));
  for (const key of Object.keys(data)) assert.throws(() => collect({ ...data, [key]: undefined }));
  for (const patch of [
    { group: "operations" }, { runId: "older" }, { baseSha: "b".repeat(40) }, { dirty: false },
    { health: "not verified" }, { status: "running" }, { status: "failed" }, { extra: "private" },
    { finishedAt: "2026-12-22T10:00:00.000Z" }, { startedAt: "invalid" },
    { startedAt: "2026-12-23T10:00:00Z" }, { finishedAt: "2026-12-23T10:01:00+00:00" },
    { startedAt: [data.booking.startedAt] },
    ...Object.keys(data.booking.stats).map(k => ({ stats: { ...data.booking.stats, [k]: 1 } })),
  ]) assert.throws(() => collect({ ...data, booking: { ...data.booking, ...patch } }));
});

test("Compose rejects malformed evidence without exposing input or parser diagnostics", () => {
  const runId = "01234567-89ab-4def-8123-456789abcdef";
  const marker = "private-fixture";
  const canonical = "2026-12-23T10:00:00.000Z";
  for (const raw of [
    marker + "{",
    "null",
    JSON.stringify({ startedAt: "2026-12-23T10:00:00Z", finishedAt: canonical }),
    JSON.stringify({ startedAt: canonical, finishedAt: "2026-12-23T10:00:00+00:00" }),
    JSON.stringify({ startedAt: [canonical], finishedAt: canonical }),
    JSON.stringify({ startedAt: canonical, finishedAt: { toString: marker } }),
  ]) {
    assert.throws(() => collectEvidence(runId, {}, () => raw), error =>
      error.message === "Invalid Compose evidence for auth-customer" &&
      !error.stack.includes(marker) && !error.stack.includes("2026-12-23") &&
      !("cause" in error) && !("actual" in error));
  }
});
