import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyAuthSnapshot, verifySnapshot } from "../scripts/n5-compose-evidence.mjs";

const sample = readFileSync(new URL("../docs/evidence/w3-n5-compose.json", import.meta.url), "utf8");
const invalid = /Invalid Compose snapshot/;

const catalogRun = "481e81ff-fb2b-443f-854f-8122e18398d2";
const catalogSha = "360e6144329008e928138b933027e0bbc93f851d";
const catalogRaw = readFileSync(new URL("../docs/evidence/w3-n5-catalog-compose.json", import.meta.url), "utf8");

function checkCatalogSnapshot(raw) {
  assert.deepEqual(verifySnapshot(raw), { baseSha: catalogSha, dirty: true, passed: 17 });
  for (const row of Object.values(JSON.parse(raw))) assert.equal(row.runId, catalogRun);
}

test("Catalog integration snapshot matches its documented local run and cannot certify a release", () => {
  checkCatalogSnapshot(catalogRaw);
  assert.throws(() => verifySnapshot(catalogRaw, catalogSha), invalid);
  const release = readFileSync(new URL("../docs/evidence/release.md", import.meta.url), "utf8");
  const section = release.split('id="n5-catalog-acceptance"')[1].split("<a id=")[0];
  for (const reference of [
    catalogRun, "/commit/" + catalogSha, "/commit/f7ec2f221b771939488b53a234589043752afe53",
    "6e5a896998e222ad363f31ab2792784817ebb29d", "](w3-n5-catalog-compose.json)",
  ]) assert.ok(section.includes(reference), "Missing Catalog evidence reference: " + reference);
});

test("a different internally consistent Compose run cannot replace the Catalog snapshot", () => {
  const snapshot = JSON.parse(catalogRaw);
  for (const row of Object.values(snapshot)) row.runId = "11111111-1111-4111-8111-111111111111";
  const replacement = JSON.stringify(snapshot);
  assert.equal(verifySnapshot(replacement).passed, 17);
  assert.throws(() => checkCatalogSnapshot(replacement), assert.AssertionError);
});

test("history is distinct from proof for a specific clean release", () => {
  const data = JSON.parse(sample);
  const { baseSha } = data.booking;
  for (const row of Object.values(data)) row.dirty = true;
  assert.equal(verifySnapshot(JSON.stringify(data)).passed, 17);
  assert.throws(() => verifySnapshot(JSON.stringify(data), baseSha), invalid);
  for (const row of Object.values(data)) row.dirty = false;
  const clean = JSON.stringify(data);
  assert.throws(() => verifySnapshot(clean, "wrong"), invalid);
  assert.deepEqual(verifySnapshot(clean, baseSha), { baseSha, dirty: false, passed: 17 });
});

test("rejects incomplete, mixed and malformed snapshots without reflecting input", () => {
  for (const mutate of [
    s => delete s.booking, s => s.extra = {}, s => s.operations.runId = s.operations.runId.slice(1),
    s => s.booking.baseSha = "a".repeat(40), s => s.booking.dirty = !s.booking.dirty,
    s => s.booking.startedAt = "2099-01-01T00:00:00.000Z", s => s.operations.finishedAt = "invalid",
    s => s.booking.health = "failed", s => s.booking.note = "private-fixture",
    s => Object.values(s).forEach(row => row.baseSha = "short"),
    ...["passed","failed","skipped","flaky","retries"].map(key => s => s.operations.stats[key]++),
  ]) {
    const data = JSON.parse(sample);
    mutate(data);
    assert.throws(() => verifySnapshot(JSON.stringify(data)), { message: "Invalid Compose snapshot" });
  }
  assert.throws(() => verifySnapshot("private-fixture"), { message: "Invalid Compose snapshot" });
});

test("refuses shadowed groups, metadata and counters, including escaped keys", () => {
  const raw = JSON.stringify(JSON.parse(sample));
  for (const value of [
    '{"booking":{"status":"failed"},' + raw.slice(1),
    raw.replace('"dirty":', '"dirty":false, "dirty":'),
    raw.replace('"failed":0', '"failed":5, "fa\\u0069led" : 0'),
    raw.replace('"passed":3', '"passed":2, "passed":3'),
  ]) {
    assert.notEqual(value, raw);
    assert.throws(() => verifySnapshot(value), { message: "Invalid Compose snapshot" });
  }
  assert.equal(verifySnapshot(raw.replace('"booking":', '"boo\\u006bing":')).passed, 17);
});

test("rejects future evidence in history and release beyond five minutes of clock skew", t => {
  const data = JSON.parse(sample);
  const now = Date.parse("2026-12-24T12:00:00.000Z");
  t.mock.method(Date, "now", () => now);
  for (const row of Object.values(data)) {
    row.dirty = false;
    row.startedAt = new Date(now - 1000).toISOString();
    row.finishedAt = new Date(now + 300000).toISOString();
  }
  for (const sha of [undefined, data.booking.baseSha]) {
    assert.equal(verifySnapshot(JSON.stringify(data), sha).passed, 17);
    const later = structuredClone(data);
    later.operations.finishedAt = new Date(now + 300001).toISOString();
    assert.throws(() => verifySnapshot(JSON.stringify(later), sha), invalid);
    later.operations.startedAt = later.operations.finishedAt = "2099-01-01T00:00:00.000Z";
    assert.throws(() => verifySnapshot(JSON.stringify(later), sha), invalid);
  }
});

const auth = readFileSync(new URL("../docs/evidence/w3-n5-auth-ui.json", import.meta.url), "utf8");
const authSha = "7e00f0881a23a437c10d17fd70beb3f49656955f";

test("PR #62 Auth evidence matches its clean source and stays separate from release", () => {
  assert.deepEqual(verifyAuthSnapshot(auth, authSha), { baseSha: authSha, dirty: false, passed: 5 });
  assert.throws(() => verifySnapshot(auth), invalid);
  assert.throws(() => verifyAuthSnapshot(auth), invalid);
  assert.throws(() => verifyAuthSnapshot(auth, "b".repeat(40)), invalid);
  const workflow = readFileSync(new URL("../.github/workflows/verify.yml", import.meta.url), "utf8");
  assert.match(workflow, /^\s*node --test .*test\/n5-release\.test\.js/m);
  assert.match(workflow, /^\s*python3 scripts\/check-artifacts\.py .*docs\/evidence\/w3-n5-auth-ui\.json/m);
});

test("Auth evidence rejects incomplete, mixed, dirty or malformed runs", () => {
  const future = new Date(Date.now() + 3600000).toISOString();
  for (const mutate of [
    s => delete s["auth-staff"],
    s => s.booking = s["auth-staff"],
    s => s["auth-customer"].runId = "00000000-0000-4000-8000-000000000000",
    s => Object.values(s).forEach(row => row.runId = "0".repeat(36)),
    s => s["auth-staff"].baseSha = "f".repeat(40),
    s => Object.values(s).forEach(row => row.dirty = true),
    s => s["auth-staff"].stats.passed = 3,
    s => s["auth-customer"].stats.retries = 1,
    s => s["auth-customer"].health = "failed",
    s => s["auth-staff"].startedAt = "bad date",
    s => s["auth-staff"].finishedAt = "2020-01-01T00:00:00.000Z",
    s => s["auth-customer"].finishedAt = future,
  ]) {
    const snapshot = JSON.parse(auth);
    mutate(snapshot);
    assert.throws(() => verifyAuthSnapshot(JSON.stringify(snapshot), authSha), invalid);
  }
  const duplicate = auth.replace('"dirty":', '"dir\\u0074y":true,"dirty":');
  assert.throws(() => verifyAuthSnapshot(duplicate, authSha), invalid);
});

test("W3-N5 traceability separates AC, pull requests and test results", () => {
  const rows = readFileSync(new URL("../docs/notes/requirement-traceability.md", import.meta.url), "utf8")
    .split(/\r?\n/).filter(row => row.startsWith("| [W3-N5]"));
  assert.equal(rows.length, 1);
  const columns = rows[0].split("|").map(cell => cell.trim());
  assert.equal(columns.length, 9);
  const [, , , , ac, prs, results] = columns;
  assert.ok(ac.includes("ac-evidence.md#w3-n5-evidence"));
  assert.doesNotMatch(ac, /\/pull\/|release\.md/);
  for (const number of [53, 58, 59, 62, 64]) assert.ok(prs.includes("/pull/" + number + ")"));
  assert.doesNotMatch(prs, /release\.md|\/actions\/runs\//);
  const release = readFileSync(new URL("../docs/evidence/release.md", import.meta.url), "utf8");
  assert.ok(results.includes("../evidence/release.md#n5-catalog-acceptance"));
  assert.ok(release.includes('id="n5-catalog-acceptance"'));
  for (const section of ["verification", "core", "preview"]) {
    const id = "n5-role-" + section;
    assert.ok(results.includes("../evidence/release.md#" + id));
    assert.ok(release.includes('id="' + id + '"'));
  }
});

test("Catalog evidence links the integration run to its source PRs in the correct columns", () => {
  const read = file => readFileSync(new URL("../docs/" + file, import.meta.url), "utf8");
  const anchor = "n5-catalog-ui-93";
  const release = read("evidence/release.md");
  assert.equal(release.split('id="' + anchor + '"').length, 2);
  const section = release.split('id="' + anchor + '"')[1].split(/\n## /)[1];
  for (const text of ["N5_SANDBOX_DB=1", "N5_CATALOG_UI=1", "scripts/n5-catalog-ui.mjs",
    "pageSize=12", "pageSize=100", "44/44"]) assert.ok(section.includes(text), text);

  const evidence = read("notes/ac-evidence.md").split(/\r?\n/);
  const trace = read("notes/requirement-traceability.md").split(/\r?\n/);
  const sources = [[89, "7fadc7f"], [92, "199c18b"], [93, "97ecd10"]];
  function check(row, column, expected) {
    const cells = row.split("|");
    for (const [pr, sha] of expected) {
      assert.ok(cells[column].includes("/pull/" + pr + ")"), "Missing source PR " + pr);
      assert.ok(cells[column].includes(sha), "Missing source SHA " + sha);
    }
    assert.ok(cells[column + 1].includes("../evidence/release.md#" + anchor));
  }
  check(trace.find(row => row.startsWith("| [W3-N5]")), 5, sources);
  for (const number of ["01", "02", "03", "05", "07", "09", "12", "13", "15", "16", "18", "19", "20", "21", "24", "25"]) {
    const rows = evidence.filter(row => row.startsWith("| [W3-N5-AC" + number + "]"));
    assert.equal(rows.length, 1);
    check(rows[0], 4, ["01", "18", "24"].includes(number) ? sources : [sources[2]]);
    if (!["18", "19"].includes(number)) assert.ok(rows[0].split("|")[4].includes("fc4e7da"));
  }
});

test("preview builds before serving the same isolated output with mock settings", async () => {
  const { default: preview } = await import("../playwright.n5-preview.config.js");
  const [mock, web] = preview.webServer;
  assert.equal(web.reuseExistingServer, false);
  assert.equal(mock.reuseExistingServer, false);
  const stages = web.command.split(/\s*&&\s*/);
  assert.equal(stages.length, 2);
  assert.match(stages[0], /run build -- --outDir test-results\/n5-preview$/);
  assert.match(stages[1], /run preview -- --outDir test-results\/n5-preview .*--strictPort/);
  assert.equal(web.url, preview.use.baseURL);
  assert.ok(stages[1].endsWith(`--port ${new URL(web.url).port} --strictPort`));
  assert.equal(web.env.CORE_DEV_ORIGIN, new URL(mock.url).origin);
  assert.equal(web.env.VITE_API_BASE_URL, "/api/v1");
  assert.equal(web.env.VITE_DATA_SOURCE, "mock");
  assert.equal(web.env.VITE_GOOGLE_CLIENT_ID, "");
  assert.equal(web.env.NODE_ENV, "production");
});
