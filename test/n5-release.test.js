import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifySnapshot } from "../scripts/n5-compose-evidence.mjs";

const sample = readFileSync(new URL("../docs/evidence/w3-n5-compose.json", import.meta.url), "utf8");
const invalid = /Invalid Compose snapshot/;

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
