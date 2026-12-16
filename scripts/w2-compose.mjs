// One disposable stack per run. Do not rotate credentials under an existing DB.
import { execFileSync } from "node:child_process";
import { composeEnv } from "./lib/test-env.mjs";

const args = ["compose", "-p", "cinema-w2-test", "-f", "docker-compose.w2-test.yml"];
const env = { ...process.env, ...composeEnv(process.env) };
if (!env.W2_MIGRATE_SCRIPT || !env.W2_SEED_SCRIPT) {
  throw new Error("Set W2_MIGRATE_SCRIPT and W2_SEED_SCRIPT to the test runners first.");
}
if (execFileSync("docker", [...args, "ps", "-aq"], { env, encoding: "utf8" }).trim()) {
  throw new Error("An existing cinema-w2-test project must be stopped and removed before using fresh test keys.");
}
execFileSync("docker", [...args, "up", "--build", "--wait", "--wait-timeout", "180"], {
  stdio: "inherit", env,
});
