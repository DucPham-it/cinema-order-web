import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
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
  { label: 'JavaScript MIME type', heading: 'Phim', status: 200, file: 'index.js', type: 'Script', contentType: 'text/javascript' },
  { label: 'legacy JavaScript MIME type', heading: 'Phim', status: 200, file: 'index.mjs', type: 'Other', contentType: 'application/javascript' },
  { label: 'home error heading', heading: 'Chưa tải được dữ liệu', status: 200, failure: /heading Phim/ },
  { label: '404 CSS with a local copy', heading: 'Phim', status: 404, failure: /HTTP 404.*\/index\.css/ },
  { label: 'CSS without an HTTP response', heading: 'Phim', failure: /no HTTP response.*\/index\.css/ },
  { label: '200 HTML served for CSS', heading: 'Phim', status: 200, contentType: 'text/html; charset=utf-8',
    failure: /Invalid Content-Type.*\/index\.css.*expected text\/css, received text\/html/ },
  { label: '200 HTML served for JavaScript', heading: 'Phim', status: 200, file: 'index.js', type: 'Script', contentType: 'text/html',
    failure: /Invalid Content-Type.*\/index\.js.*expected a JavaScript MIME type, received text\/html/ },
  { label: 'missing Content-Type despite a browser MIME guess', heading: 'Phim', status: 200,
    failure: /Invalid Content-Type.*\/index\.css.*received \(missing\)/ },
])('measures the bundle with $label', async ({ heading, status, file = 'index.css', type = 'Stylesheet', contentType, failure }) => {
  const dist = await mkdtemp(resolve(tmpdir(), 'perf-bundle-'));
  try {
    await writeFile(resolve(dist, file), '/* Local build asset */');
    const origin = 'http://localhost:8080';
    const session = Object.assign(new EventEmitter(), { send: vi.fn(), detach: vi.fn() });
    const getByRole = vi.fn((_role, { name }) => ({ waitFor: async () => {
      if (name !== heading) throw new Error(`Timed out waiting for heading ${name}`);
    } }));
    const page = {
      addInitScript: vi.fn(),
      locator: vi.fn(() => ({ getByRole })),
      goto: async () => {
        const requestId = 'asset';
        const url = `${origin}/${file}`;
        session.emit('Network.requestWillBeSent', { requestId, request: { url }, type });
        const headers = contentType ? { 'Content-Type': contentType } : {};
        if (status) session.emit('Network.responseReceived', { requestId, response: { url, status, headers, mimeType: 'text/css' }, type });
        else session.emit('Network.loadingFailed', { requestId, type, errorText: 'net::ERR_CONNECTION_RESET' });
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
      await expect(result).resolves.toMatchObject({ passed: true, assetCount: 1 });
      expect(JSON.parse(await readFile(reportPath, 'utf8'))).toMatchObject({ passed: true });
    }
    expect(page.locator).toHaveBeenCalledWith('main');
    expect(getByRole).toHaveBeenCalledWith('heading', { level: 1, name: 'Phim', exact: true });
  } finally {
    await rm(dist, { recursive: true, force: true });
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
