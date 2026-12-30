// Run migration and seed sequentially against the isolated test database.
import { existsSync, realpathSync, statSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { spawnSync } from "node:child_process";

const root = realpathSync(process.cwd());
const scripts = ["TEST_DB_MIGRATION_SCRIPT", "TEST_DB_SEED_SCRIPT"].map(key => {
  const value = process.env[key];
  const candidate = value && resolve(root, value);
  const path = candidate && existsSync(candidate) ? realpathSync(candidate) : candidate;
  const location = path && relative(root, path);
  if (!value || isAbsolute(value) || !location || location.startsWith("..") || isAbsolute(location) || !existsSync(path) || !statSync(path).isFile() || !/\.[cm]?js$/.test(path)) {
    throw new Error(`${key}: missing test database runner; provide an existing project-relative Node runner. Starter SQL is never loaded automatically.`);
  }
  return path;
});
// Only the internal Compose service or CI's fixed loopback PostgreSQL port.
let url;
try { url = new URL(process.env.DATABASE_URL); }
catch { throw new Error("DATABASE_URL: expected isolated test PostgreSQL URL"); }
const compose = url.hostname === "db" && (!url.port || url.port === "5432");
const localCI = process.env.CI === "true" && url.hostname === "127.0.0.1" && url.port === "55432";
if (!["postgres:", "postgresql:"].includes(url.protocol) || !(compose || localCI)
    || url.search || url.hash || url.pathname !== "/cinema_w2_test") throw new Error("Refusing non-test database");
const runnerEnv = { ...process.env };
if (relative(root, scripts[1]).replaceAll("\\", "/") === "database/seed-test.mjs") {
  const password = runnerEnv.TEST_SEED_PASSWORD ?? "";
  if (password.length < 8 || Buffer.byteLength(password) > 72) throw new Error("Invalid TEST_SEED_PASSWORD for test seed");
  const { createCredentialCrypto } = await import("../services/api/src/modules/credentials/crypto.js");
  createCredentialCrypto(runnerEnv);
}
for (const key of ["DATABASE_URL", "CORE_DATABASE_URL", "PAYMENT_DATABASE_URL", "NOTIFICATION_DATABASE_URL", "TEST_DATABASE_URL", "NOTIFICATION_TEST_DATABASE_URL"]) runnerEnv[key] = url.href;
for (const path of scripts) {
  const result = spawnSync(process.execPath, [path], { stdio: "inherit", env: runnerEnv });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
