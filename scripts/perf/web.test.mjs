import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { median, localAssetPath, verifySsrHeading } from './web.mjs';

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

test.each([
  { markup: '<h1>  Mặt Trời &amp; Mưa\n</h1>', heading: '  Mặt Trời & Mưa\n', matches: true },
  { markup: '', heading: '', matches: false },
  { markup: '<h1>Một phim khác</h1>', heading: 'Một phim khác', matches: false },
])('validates the source h1 against the fixture title ($matches, "$heading")', async ({ markup, heading, matches }) => {
  const html = `<title>Mặt Trời &amp; Mưa</title><body><main>${markup}</main></body>`;
  const response = new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  const evaluate = vi.fn().mockResolvedValue(heading);
  const close = vi.fn();
  const browser = { newContext: vi.fn().mockResolvedValue({ newPage: async () => ({ evaluate }), close }) };
  const result = verifySsrHeading(browser, response, 'Mặt Trời & Mưa');

  if (matches) await expect(result).resolves.toBe('Mặt Trời & Mưa');
  else await expect(result).rejects.toThrow(/SSR response HTML is missing/);
  expect(browser.newContext).toHaveBeenCalledWith({ javaScriptEnabled: false, offline: true });
  expect(evaluate).toHaveBeenCalledWith(expect.any(Function), html);
  expect(close).toHaveBeenCalledOnce();
});
