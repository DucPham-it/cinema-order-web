import assert from "node:assert/strict";

export const testOrigin = "http://localhost:4180";
export const composeProject = process.env.INTEGRATION_COMPOSE_PROJECT || "cinema-integration-test";
assert.match(composeProject, /^cinema-integration-test(?:-[0-9]+-[0-9]+-(?:auth-staff|auth-customer|operations|booking|admin-cancel))?$/);
export const composeArgs = ["compose", "-p", composeProject, "-f", "compose.integration.yaml"];

export function checkStack(containers) {
  function service(name) {
    const matches = containers.filter(c => c.Config.Labels["com.docker.compose.service"] === name);
    assert.equal(matches.length, 1, "Expected one integration container for " + name);
    const container = matches[0];
    assert.equal(container.Config.Labels["com.docker.compose.project"], composeProject);
    return container;
  }
  const db = service("db");
  assert.ok(db.Config.Env.includes("POSTGRES_DB=cinema_w2_test"), "Wrong database");
  const dataDir = "/var/lib/postgresql/data";
  assert.ok(Object.hasOwn(db.HostConfig.Tmpfs ?? {}, dataDir)
    || db.Mounts.some(m => m.Type === "tmpfs" && m.Destination === dataDir), "Expected disposable DB");
  assert.equal(db.State.Health?.Status, "healthy");
  for (const name of ["initialize", "api", "payment", "notification"]) {
    const container = service(name);
    const env = container.Config.Env;
    assert.ok(env.includes("NODE_ENV=test"), "Not a test service: " + name);
    const urls = env.filter(entry => /^(?:[A-Z_]+_)?DATABASE_URL=/.test(entry));
    assert.ok(urls.some(entry => entry.startsWith("DATABASE_URL=")), "Missing DB configuration");
    for (const entry of urls) {
      let url;
      try { url = new URL(entry.slice(entry.indexOf("=") + 1)); }
      catch { throw new Error("Invalid test database URL"); }
      assert.ok(url.protocol === "postgresql:" && url.host === "db:5432" && url.pathname === "/cinema_w2_test"
        && !url.search && !url.hash, "Only the isolated Compose DB is allowed");
    }
    if (name === "initialize") {
      assert.equal(container.State.Status, "exited");
      assert.equal(container.State.ExitCode, 0, "Migration or seed failed");
    } else assert.equal(container.State.Health?.Status, "healthy", name + " is not ready");
  }
  const web = service("web");
  assert.equal(web.State.Status, "running");
  assert.deepEqual(web.NetworkSettings.Ports["80/tcp"], [{ HostIp: "127.0.0.1", HostPort: "4180" }]);
}
