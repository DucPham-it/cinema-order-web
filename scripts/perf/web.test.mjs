import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expect, test, vi } from 'vitest';
import { bundle, checkSynopsisComparability, median, localAssetPath, verifySsrHeading } from './web.mjs';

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
  { label: 'working CSS with a charset', heading: 'Phim', status: 200, contentType: 'Text/CSS; charset=utf-8' },
  { label: 'base64 JavaScript response', heading: 'Phim', status: 200, file: 'index.js', type: 'Script', contentType: 'text/javascript', base64Encoded: true },
  { label: 'legacy JavaScript MIME type', heading: 'Phim', status: 200, file: 'index.mjs', type: 'Other', contentType: 'application/javascript' },
  { label: 'a verified asset over the gzip budget', heading: 'Phim', status: 200, contentType: 'text/css', overBudget: true },
  { label: 'matching responses for two URLs of one file', heading: 'Phim', status: 200, contentType: 'text/css', duplicate: true },
  { label: 'a same-size body that differs from dist', heading: 'Phim', status: 200, contentType: 'text/css', mismatch: true,
    failure: /Served asset does not match dist.*\/index\.css/ },
  { label: 'a matching response followed by a mismatch for the same file', heading: 'Phim', status: 200, contentType: 'text/css',
    duplicate: true, mismatch: true, failure: /Served asset does not match dist.*\/index\.css/ },
  { label: 'a body CDP cannot read', heading: 'Phim', status: 200, contentType: 'text/css', bodyUnavailable: true,
    failure: /Cannot read initial JS\/CSS response body.*\/index\.css/ },
  { label: 'an unfinished response', heading: 'Phim', status: 200, contentType: 'text/css', unfinished: true,
    failure: /Initial JS\/CSS response did not finish.*\/index\.css/ },
  { label: 'home error heading', heading: 'Chưa tải được dữ liệu', status: 200, failure: /heading Phim/ },
  { label: '404 CSS with a local copy', heading: 'Phim', status: 404, failure: /HTTP 404.*\/index\.css/ },
  { label: 'CSS without an HTTP response', heading: 'Phim', failure: /no HTTP response.*\/index\.css/ },
  { label: '200 HTML served for CSS', heading: 'Phim', status: 200, contentType: 'text/html; charset=utf-8',
    failure: /Invalid Content-Type.*\/index\.css.*expected text\/css, received text\/html/ },
  { label: '200 HTML served for JavaScript', heading: 'Phim', status: 200, file: 'index.js', type: 'Script', contentType: 'text/html',
    failure: /Invalid Content-Type.*\/index\.js.*expected a JavaScript MIME type, received text\/html/ },
  { label: 'missing Content-Type despite a browser MIME guess', heading: 'Phim', status: 200,
    failure: /Invalid Content-Type.*\/index\.css.*received \(missing\)/ },
])('measures the bundle with $label', async ({ heading, status, file = 'index.css', type = 'Stylesheet', contentType,
  base64Encoded = false, duplicate, mismatch, bodyUnavailable, unfinished, failure, overBudget = false }) => {
  const dist = await mkdtemp(resolve(tmpdir(), 'perf-bundle-'));
  try {
    const localBody = overBudget
      ? `/* ${randomBytes(270000).toString('base64')} */`
      : '/* Local build asset: Phim chiếu */';
    await writeFile(resolve(dist, file), localBody);
    const origin = 'http://localhost:8080';
    const detach = vi.fn();
    const send = vi.fn(async (method, { requestId } = {}) => {
      if (method !== 'Network.getResponseBody') return;
      expect(detach).not.toHaveBeenCalled();
      if (bodyUnavailable) throw new Error('Response body was evicted');
      const servedBody = mismatch && requestId === (duplicate ? 'duplicate' : 'asset')
        ? localBody.replace('Local', 'Other') : localBody;
      return { body: base64Encoded ? Buffer.from(servedBody).toString('base64') : servedBody, base64Encoded };
    });
    const session = Object.assign(new EventEmitter(), { send, detach });
    const getByRole = vi.fn((_role, { name }) => ({ waitFor: async () => {
      if (name !== heading) throw new Error(`Timed out waiting for heading ${name}`);
    } }));
    const page = {
      addInitScript: vi.fn(),
      locator: vi.fn(() => ({ getByRole })),
      goto: async () => {
        function emitAsset(requestId, url) {
          session.emit('Network.requestWillBeSent', { requestId, request: { url }, type });
          const headers = contentType ? { 'Content-Type': contentType } : {};
          if (status) {
            session.emit('Network.responseReceived', { requestId, response: { url, status, headers, mimeType: 'text/css' }, type });
            if (!unfinished) session.emit('Network.loadingFinished', { requestId, encodedDataLength: 100 });
          } else {
            session.emit('Network.loadingFailed', { requestId, type, errorText: 'net::ERR_CONNECTION_RESET' });
          }
        }
        emitAsset('asset', `${origin}/${file}`);
        if (duplicate) emitAsset('duplicate', `${origin}/${file}?variant=2`);
        return { status: () => 200 };
      },
      waitForTimeout: vi.fn(),
      evaluate: async () => ({ heading }),
    };
    const context = { newPage: async () => page, newCDPSession: async () => session, close: vi.fn() };
    const chromium = { launch: async () => ({ newContext: async () => context, close: vi.fn() }) };
    const result = bundle({ dist, origin, outputDir: dist, timeoutMs: 1000, idleMs: 0 }, chromium);
    const reportPath = resolve(dist, 'bundle-raw.json');

    if (failure) {
      await expect(result).rejects.toThrow(failure);
      await expect(readFile(reportPath)).rejects.toHaveProperty('code', 'ENOENT');
    } else {
      const gzipBytes = gzipSync(localBody).length;
      if (overBudget) expect(gzipBytes).toBeGreaterThan(250000);
      await expect(result).resolves.toMatchObject({ passed: !overBudget, assetCount: 1, totalGzipBytes: gzipBytes });
      expect(send).toHaveBeenCalledWith('Network.getResponseBody', { requestId: 'asset' });
      if (duplicate) expect(send).toHaveBeenCalledWith('Network.getResponseBody', { requestId: 'duplicate' });
      const report = await readFile(reportPath, 'utf8');
      expect(JSON.parse(report)).toMatchObject({ passed: !overBudget });
      expect(report).not.toContain(localBody);
    }
    expect(page.locator).toHaveBeenCalledWith('main');
    expect(getByRole).toHaveBeenCalledWith('heading', { level: 1, name: 'Phim', exact: true });
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});

test('clears a previous bundle PASS when a new CLI run fails during preflight', async () => {
  const outputDir = await mkdtemp(resolve(tmpdir(), 'perf-bundle-recheck-'));
  try {
    const reportPath = resolve(outputDir, 'bundle-raw.json');
    await writeFile(reportPath, JSON.stringify({ passed: true, totalGzipBytes: 42 }));
    const script = fileURLToPath(new URL('./web.mjs', import.meta.url));
    expect(() => execFileSync(process.execPath, [script, '--mode', 'bundle', '--base-url', 'http://localhost:8080',
      '--manifest', resolve(outputDir, 'missing-manifest.json'), '--output-dir', outputDir], { stdio: 'pipe' }))
      .toThrow(expect.objectContaining({ status: 1 }));
    await expect(readFile(reportPath)).rejects.toHaveProperty('code', 'ENOENT');
    const summary = JSON.parse(await readFile(resolve(outputDir, 'summary.json'), 'utf8'));
    expect(summary).toMatchObject({ completed: false });
    expect(summary).not.toHaveProperty('bundle');
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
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

test('does not warn when every CSR and SSR sample matches the normalized synopsis', () => {
  const sample = { paragraphs: ['Câu chuyện của bộ phim.', 'Nội dung phụ'] };
  const runs = { cold: [sample], warm: [sample] };

  expect(checkSynopsisComparability({ csr: runs, ssr: runs }, '  Câu chuyện\n của bộ phim. ')).toEqual({
    sameSynopsis: true,
    warnings: [],
  });
});

test('identifies cold and warm samples whose synopsis does not match the Core API', () => {
  const correct = { paragraphs: ['Câu chuyện của bộ phim.'] };
  const comparison = {
    csr: { cold: [correct, { paragraphs: [] }], warm: [correct] },
    ssr: { cold: [correct], warm: [correct, { paragraphs: ['Mô tả khác.'] }] },
  };

  expect(checkSynopsisComparability(comparison, 'Câu chuyện của bộ phim.')).toEqual({
    sameSynopsis: false,
    warnings: ['Movie synopsis did not match Core API in CSR cold #2, SSR warm #2. Use these timings for diagnostics only.'],
  });
});

test('warns when the Core API fixture has no synopsis to compare', () => {
  expect(checkSynopsisComparability({}, '  ')).toEqual({
    sameSynopsis: false,
    warnings: ['Core API returned no fixture synopsis to compare. Use these timings for diagnostics only.'],
  });
});
