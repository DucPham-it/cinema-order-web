import test from "node:test";
import assert from "node:assert/strict";
import { checkResults } from "../scripts/w2-compose-check.mjs";
import { checkStack } from "../tests/e2e-compose/readiness.js";

function stack() {
  return ["db", "initialize", "api", "payment", "notification", "web"].map(name => ({
    Config: {
      Labels: { "com.docker.compose.service": name, "com.docker.compose.project": "cinema-w2-test" },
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
    suites: [{ specs: files.map(file => ({
      file, tests: [{ expectedStatus: "passed", results: [{ status: "passed" }] }],
    })) }],
  });
  const operations = () => makeReport(["n2-admin.spec.js", "n2-operations.spec.js"]);
  const booking = makeReport([
    ...Array(6).fill("booking-flow.spec.js"),
    ...Array(3).fill("n1-booking-payment.spec.js"),
    "smoke.spec.js",
  ]);
  assert.equal(checkResults("operations", operations()), 2);
  assert.equal(checkResults("booking", booking), 10);
  for (const key of ["unexpected", "flaky", "skipped"]) {
    const report = operations();
    report.stats[key] = 1;
    assert.throws(() => checkResults("operations", report));
  }
  assert.throws(() => checkResults("operations", makeReport(["n2-admin.spec.js"])));
  assert.throws(() => checkResults("operations", makeReport(["n2-admin.spec.js", "n2-admin.spec.js"])));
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
    suites: ["n2-admin.spec.js", "n2-operations.spec.js"].map(name => ({
      title: name, file: prefix + name, line: 0, column: 0,
      specs: [{
        title: "passes", file: prefix + name, line: 4, column: 1, ok: true,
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
  report.suites[1].specs[0].file = "n2-admin.spec.js";
  assert.throws(() => checkResults("operations", report), /Unexpected Compose spec counts/);
});
