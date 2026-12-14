import test from "node:test";
import assert from "node:assert/strict";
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
