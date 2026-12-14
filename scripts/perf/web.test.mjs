import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { median, localAssetPath } from './web.mjs';

test('median sorts odd and even samples without mutating input', () => {
  const values = [90, 40, 80];
  expect(median(values)).toBe(80);
  expect(values).toEqual([90, 40, 80]);
  expect(median([30, 10, 40, 20])).toBe(25);
});

test('median rejects empty or incomplete measurements', () => {
  expect(() => median([])).toThrow(/incomplete/);
  expect(() => median([20, null, 10])).toThrow(/incomplete/);
});

test('localAssetPath stays inside dist and decodes Vite asset paths', () => {
  const dist = resolve('/tmp/web-build');
  expect(localAssetPath(dist, '/assets/index-a%20b.js')).toBe(resolve(dist, 'assets/index-a b.js'));
  expect(() => localAssetPath(dist, '/../../etc/passwd')).toThrow(/Unsafe/);
});
