import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Client } from "pg";

const url = process.env.TEST_DATABASE_URL;
if (process.env.CI !== "true" || url !== "postgresql://cinema_test:local-test-only@127.0.0.1:55432/cinema_w2_test") {
  throw new Error("Benchmark requires the initialized CI test database");
}
const db = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
await db.connect();
try {
  await db.query(readFileSync("database/perf-fixture/seed.sql", "utf8"));
} finally {
  await db.end();
}
const output = execFileSync(process.execPath, ["scripts/perf/api.mjs"], {
  encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 180000, maxBuffer: 8 * 1024 * 1024,
});
const report = JSON.parse(output);
mkdirSync("test-results/api-perf", { recursive: true });
writeFileSync("test-results/api-perf/results.json", output);
for (const name of ["list", "seats"]) {
  const { medianMs, p95Ms } = report[name].warmSummary;
  if (![medianMs, p95Ms].every(Number.isFinite)) throw new Error("Missing benchmark metrics for " + name);
  const line = `API ${name} (warm) median ${medianMs} ms, p95 ${p95Ms} ms`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + "\n\n");
}
