import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const check = fileURLToPath(new URL("../scripts/check-api-coverage.mjs", import.meta.url));

function run(t, covered, change = () => {}) {
  const cwd = mkdtempSync(join(tmpdir(), "n5-coverage-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const src = join(cwd, "services/api/src");
  mkdirSync(join(src, "nested"), { recursive: true });
  mkdirSync(join(cwd, "coverage/api"), { recursive: true });
  const app = join(src, "app.js");
  const unused = join(src, "nested/unused.js");
  writeFileSync(app, "");
  writeFileSync(unused, "");
  const report = {
    total: { lines: { total: 100, covered } },
    [app]: { lines: { total: 80, covered } },
    [unused]: { lines: { total: 20, covered: 0 } },
  };
  change(report, unused);
  writeFileSync(join(cwd, "coverage/api/coverage-summary.json"), JSON.stringify(report));
  return spawnSync(process.execPath, [check], { cwd, encoding: "utf8" });
}

test("API coverage accepts exactly 60% including an unimported file", t => {
  const result = run(t, 60);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /60\/100/);
});

test("API coverage rejects less than 60%", t => {
  const result = run(t, 59);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /below 60%/);
});

test("API coverage rejects missing source files even when reported totals match", t => {
  const result = run(t, 60, (report, unused) => {
    delete report[unused];
    report.total.lines.total = 80;
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing or invalid API line coverage.*unused.js/);
});

test("API coverage rejects a report without measurable lines", t => {
  const result = run(t, 0, report => {
    for (const entry of Object.values(report)) entry.lines.total = 0;
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Empty or inconsistent/);
});
