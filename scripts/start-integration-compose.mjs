// One disposable stack per run. Do not rotate credentials under an existing DB.
import { execFileSync } from "node:child_process";
import { composeEnv } from "./lib/test-env.mjs";
import { composeArgs, composeProject } from "../tests/e2e-compose/readiness.js";

const env = { ...process.env, ...composeEnv(process.env) };
if (!env.TEST_DB_MIGRATION_SCRIPT || !env.TEST_DB_SEED_SCRIPT) {
  throw new Error("Set TEST_DB_MIGRATION_SCRIPT and TEST_DB_SEED_SCRIPT to the test runners first.");
}
if (execFileSync("docker", [...composeArgs, "ps", "-aq"], { env, encoding: "utf8" }).trim()) {
  throw new Error("Remove the existing " + composeProject + " project before using fresh test keys.");
}
execFileSync("docker", [...composeArgs, "up", "--build", "--wait", "--wait-timeout", "180"], {
  stdio: "inherit", env,
});
