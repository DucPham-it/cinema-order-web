// Orchestration only. N2 owns migration/seed implementation and acceptance.
import { existsSync, realpathSync, statSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { spawnSync } from "node:child_process";

const root = realpathSync(process.cwd());
const scripts = ["W2_MIGRATE_SCRIPT", "W2_SEED_SCRIPT"].map(key => {
  const value = process.env[key];
  const candidate = value && resolve(root, value);
  const path = candidate && existsSync(candidate) ? realpathSync(candidate) : candidate;
  const location = path && relative(root, path);
  if (!value || !location || location.startsWith("..") || isAbsolute(location) || !existsSync(path) || !statSync(path).isFile() || !/\.[cm]?js$/.test(path)) {
    throw new Error(`${key}: pending N2 handoff; provide an existing project-relative Node runner. Starter SQL is never loaded automatically.`);
  }
  return path;
});
// Dedicated Compose DB only; refuse accidental cloud/demo URLs even if passed manually.
let url;
try { url = new URL(process.env.DATABASE_URL); }
catch { throw new Error("DATABASE_URL: expected isolated test PostgreSQL URL"); }
if (!["postgres:", "postgresql:"].includes(url.protocol) || url.hostname !== "db" || url.pathname !== "/cinema_w2_test") throw new Error("Refusing non-test database");
const runnerEnv = { ...process.env };
for (const key of ["DATABASE_URL", "CORE_DATABASE_URL", "PAYMENT_DATABASE_URL", "NOTIFICATION_DATABASE_URL", "TEST_DATABASE_URL"]) runnerEnv[key] = url.href;
for (const path of scripts) {
  const result = spawnSync(process.execPath, [path], { stdio: "inherit", env: runnerEnv });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
