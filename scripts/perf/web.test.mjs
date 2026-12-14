import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { median, localAssetPath } from './web.mjs';

test('median sorts odd and even samples without mutating input', () => {
  const values = [90, 40, 80];
  assert.equal(median(values), 80);
  assert.deepEqual(values, [90, 40, 80]);
  assert.equal(median([30, 10, 40, 20]), 25);
});

test('median rejects empty or incomplete measurements', () => {
  assert.throws(() => median([]), /incomplete/);
  assert.throws(() => median([20, null, 10]), /incomplete/);
});

test('localAssetPath stays inside dist and decodes Vite asset paths', () => {
  const dist = resolve('/tmp/web-build');
  assert.equal(localAssetPath(dist, '/assets/index-a%20b.js'), resolve(dist, 'assets/index-a b.js'));
  assert.throws(() => localAssetPath(dist, '/../../etc/passwd'), /Unsafe/);
});