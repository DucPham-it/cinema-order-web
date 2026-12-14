import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const minimum = 60;
const source = resolve("services/api/src");
const summary = JSON.parse(readFileSync("coverage/api/coverage-summary.json", "utf8"));
const files = readdirSync(source, { recursive: true }).filter(file => file.endsWith(".js"));
let total = 0;
let covered = 0;

for (const file of files) {
  const lines = summary[resolve(source, file)]?.lines;
  if (!lines || !Number.isSafeInteger(lines.total) || !Number.isSafeInteger(lines.covered)
      || lines.covered < 0 || lines.covered > lines.total) {
    throw new Error(`Missing or invalid API line coverage for ${file}`);
  }
  total += lines.total;
  covered += lines.covered;
}

if (!total || summary.total?.lines?.total !== total || summary.total.lines.covered !== covered) {
  throw new Error("Empty or inconsistent API coverage report");
}

// Match the truncation used by the Istanbul JSON and LCOV reporters.
const percent = Math.floor(10000 * covered / total) / 100;
console.log(`API lines: ${covered}/${total} (${percent.toFixed(2)}%) across ${files.length} files`);
if (100 * covered < minimum * total) {
  console.error(`API line coverage below ${minimum}%`);
  process.exitCode = 1;
}
