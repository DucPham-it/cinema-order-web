import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expect, test, vi } from 'vitest';
import { bundle, checkComparability, median, localAssetPath, reportExitCode, verifyBenchmarkSources } from './web.mjs';
import { posterSource } from '../../packages/movie-benchmark/view.js';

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
  { label: 'working CSS with a charset', heading: 'Phim tại rạp', status: 200, contentType: 'Text/CSS; charset=utf-8' },
  { label: 'the local build and distinct external stylesheet variants', heading: 'Phim tại rạp', status: 200,
    contentType: 'text/css', external: true },
  { label: 'base64 JavaScript response', heading: 'Phim tại rạp', status: 200, file: 'index.js', type: 'Script', contentType: 'text/javascript', base64Encoded: true },
  { label: 'legacy JavaScript MIME type', heading: 'Phim tại rạp', status: 200, file: 'index.mjs', type: 'Other', contentType: 'application/javascript' },
  { label: 'a verified asset over the gzip budget', heading: 'Phim tại rạp', status: 200, contentType: 'text/css', overBudget: true },
  { label: 'matching responses for two URLs of one file', heading: 'Phim tại rạp', status: 200, contentType: 'text/css', duplicate: true },
  { label: 'a same-size body that differs from dist', heading: 'Phim tại rạp', status: 200, contentType: 'text/css', mismatch: true,
    failure: /Served asset does not match dist.*\/index\.css/ },
  { label: 'a matching response followed by a mismatch for the same file', heading: 'Phim tại rạp', status: 200, contentType: 'text/css',
    duplicate: true, mismatch: true, failure: /Served asset does not match dist.*\/index\.css/ },
  { label: 'a body CDP cannot read', heading: 'Phim tại rạp', status: 200, contentType: 'text/css', bodyUnavailable: true,
    failure: /Cannot read initial JS\/CSS response body.*\/index\.css/ },
  { label: 'an unfinished response', heading: 'Phim tại rạp', status: 200, contentType: 'text/css', unfinished: true,
    failure: /Initial JS\/CSS response did not finish.*\/index\.css/ },
  { label: 'home error heading', heading: 'Chưa tải được dữ liệu', status: 200, failure: /heading Phim tại rạp/ },
  { label: '404 CSS with a local copy', heading: 'Phim tại rạp', status: 404, failure: /HTTP 404.*\/index\.css/ },
  { label: 'CSS without an HTTP response', heading: 'Phim tại rạp', failure: /no HTTP response.*\/index\.css/ },
  { label: '200 HTML served for CSS', heading: 'Phim tại rạp', status: 200, contentType: 'text/html; charset=utf-8',
    failure: /Invalid Content-Type.*\/index\.css.*expected text\/css, received text\/html/ },
  { label: '200 HTML served for JavaScript', heading: 'Phim tại rạp', status: 200, file: 'index.js', type: 'Script', contentType: 'text/html',
    failure: /Invalid Content-Type.*\/index\.js.*expected a JavaScript MIME type, received text\/html/ },
  { label: 'missing Content-Type despite a browser MIME guess', heading: 'Phim tại rạp', status: 200,
    failure: /Invalid Content-Type.*\/index\.css.*received \(missing\)/ },
])('measures the bundle with $label', async ({ heading, status, file = 'index.css', type = 'Stylesheet', contentType,
  base64Encoded = false, duplicate, mismatch, bodyUnavailable, unfinished, failure, overBudget = false, external }) => {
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
        if (external) {
          emitAsset('first-cdn-css', 'https://cdn.example.test/font?family=one');
          emitAsset('second-cdn-css', 'https://cdn.example.test/font?family=two');
          emitAsset('repeated-cdn-css', 'https://cdn.example.test/font?family=two');
        }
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
      const assetCount = external ? 3 : 1;
      await expect(result).resolves.toMatchObject({ passed: !overBudget, assetCount, totalGzipBytes: gzipBytes * assetCount });
      expect(send).toHaveBeenCalledWith('Network.getResponseBody', { requestId: 'asset' });
      if (duplicate) expect(send).toHaveBeenCalledWith('Network.getResponseBody', { requestId: 'duplicate' });
      const report = await readFile(reportPath, 'utf8');
      expect(JSON.parse(report)).toMatchObject({ passed: !overBudget });
      expect(report).not.toContain(localBody);
      if (external) expect(report).not.toContain('family=');
    }
    expect(page.locator).toHaveBeenCalledWith('main');
    expect(getByRole).toHaveBeenCalledWith('heading', { level: 1, name: 'Phim tại rạp', exact: true });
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

const movie = {
  id: '11111111-1111-1111-1111-111111111111', title: 'Nắng & Mưa', synopsis: 'Câu chuyện',
  ageRating: 'P', durationMinutes: 95, posterUrl: 'https://image.example.test/poster.jpg',
  releaseDate: '2026-12-20', status: 'now_showing',
};
const origin = 'https://cinema.example.test';
const css = '/benchmark-assets/movie.css';

test.each(['javascript:void(0)', 'http://poster.example.test/a.png', 'https://user@poster.example.test/a.png',
  'https://*.example.test/a.png', 'https://example.test;img-src/a.png', '//poster.example.test/a.png'])(
  'rejects an unsafe poster URL (%s)', (url) => expect(posterSource(url)).toBeNull(),
);

test.each([
  ['matching source', {}, {}, null],
  ['SSR SPA fallback', {}, { movieId: null }, /SSR response HTML/],
  ['SSR client script', {}, { scripts: 1 }, /SSR response HTML/],
  ['SSR wrong synopsis', {}, { synopsis: 'Other' }, /SSR response HTML/],
  ['CSR prerender', { emptyShell: false, movieId: movie.id }, {}, /CSR response HTML/],
  ['CSR embeds inline data', { scripts: 2 }, {}, /CSR response HTML/],
  ['missing shared CSS', {}, { css: '/other.css' }, /same movie stylesheet/],
])('checks benchmark source HTML markers for %s', async (_label, csrPatch, ssrPatch, error) => {
  const response = () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } });
  const evaluate = vi.fn()
    .mockResolvedValueOnce({ emptyShell: true, scripts: 1, externalModules: 1, css, ...csrPatch })
    .mockResolvedValueOnce({ movieId: movie.id, heading: ' Nắng  & Mưa ', synopsis: movie.synopsis, scripts: 0, css, ...ssrPatch });
  const close = vi.fn();
  const browser = { newContext: vi.fn().mockResolvedValue({ newPage: async () => ({ evaluate }), close }) };
  const result = verifyBenchmarkSources(browser, { csr: response(), ssr: response() }, movie);
  if (error) await expect(result).rejects.toThrow(error);
  else await expect(result).resolves.toBe(movie.title);
  expect(browser.newContext).toHaveBeenCalledWith({ javaScriptEnabled: false, offline: true });
  expect(close).toHaveBeenCalled();
});

function matchedSamples() {
  const data = {
    id: movie.id, title: movie.title, synopsis: movie.synopsis, tags: ['P', '95 phút'],
    facts: [
      ['Thể loại', 'Tâm lý'], ['Đạo diễn', 'Chưa có thông tin'], ['Diễn viên', 'Chưa có thông tin'],
      ['Khởi chiếu', '20/12/2026'], ['Quốc gia', 'Chưa có thông tin'], ['Trạng thái', 'Đang chiếu'],
    ],
    poster: { url: movie.posterUrl, loaded: true },
    css: origin + css,
  };
  const sample = {
    movie: data, cacheControl: 'no-store',
    visualAssets: [
      { url: data.css, status: 200, contentType: 'text/css', finished: true },
      { url: movie.posterUrl, status: 200, contentType: 'image/jpeg', finished: true },
    ],
  };
  const samples = (movieApiRequests) => [{ ...structuredClone(sample), movieApiRequests }];
  return { csr: { cold: samples(1), warm: samples(1) }, ssr: { cold: samples(0), warm: samples(0) } };
}

test('accepts matching cold and warm movie content, resources and rendering behavior', () => {
  expect(checkComparability(matchedSamples(), movie, origin)).toEqual({ valid: true, warnings: [] });
});

test('accepts ten warm stylesheet revalidations without Content-Type alongside their cold responses', () => {
  const result = matchedSamples();
  for (const kind of ['csr', 'ssr']) {
    const [cold] = result[kind].cold;
    const [warm] = result[kind].warm;
    cold.visualAssets[0].contentType = 'text/css; charset=utf-8';
    warm.visualAssets[0] = { url: origin + css, status: 304, finished: true };
    result[kind].cold = Array.from({ length: 5 }, () => structuredClone(cold));
    result[kind].warm = Array.from({ length: 5 }, () => structuredClone(warm));
  }
  expect(checkComparability(result, movie, origin)).toEqual({ valid: true, warnings: [] });
});

test.each([
  ['an incorrect MIME type on a 304', { contentType: 'text/html' }],
  ['a misleading MIME prefix', { contentType: 'text/css-invalid' }],
  ['an unfinished 304', { finished: false }],
  ['a failed 304', { error: 'net::ERR_ABORTED' }],
  ['a 404 stylesheet', { status: 404, contentType: 'text/css' }],
  ['a 500 stylesheet', { status: 500, contentType: 'text/css' }],
  ['a different stylesheet URL', { url: origin + '/different.css' }],
  ['a 200 stylesheet without MIME', { status: 200 }],
])('rejects %s in a warm run', (_case, changes) => {
  const result = matchedSamples();
  result.csr.warm[0].visualAssets[0] = { url: origin + css, status: 304, finished: true, ...changes };
  expect(checkComparability(result, movie, origin)).toEqual({
    valid: false,
    warnings: ['CSR warm #1: poster, stylesheet or font resources differ or failed to load'],
  });
});

test.each([
  { url: origin + '/different.css' },
  { status: 304 },
  { contentType: 'text/html' },
  { finished: false },
])('does not borrow a valid cold response from another run or renderer when the paired CSS has %j', (changes) => {
  const result = matchedSamples();
  const wrongCold = structuredClone(result.csr.cold[0]);
  const warm = structuredClone(result.csr.warm[0]);
  Object.assign(wrongCold.visualAssets[0], changes);
  warm.visualAssets[0] = { url: origin + css, status: 304, finished: true };
  result.csr.cold.push(wrongCold);
  result.csr.warm.push(warm);
  expect(checkComparability(result, movie, origin)).toEqual({
    valid: false,
    warnings: [
      'CSR cold #2: poster, stylesheet or font resources differ or failed to load',
      'CSR warm #2: poster, stylesheet or font resources differ or failed to load',
    ],
  });
});

test('warns when individual samples diverge in content, resources, rendering behavior or cache policy', () => {
  const result = matchedSamples();
  result.csr.cold[0].movie.synopsis = 'Other';
  result.csr.cold[0].movie.facts[3][1] = 'Other';
  result.csr.warm[0].movie.poster.loaded = false;
  result.ssr.cold[0].movieApiRequests = 1;
  result.ssr.warm[0].cacheControl = 'max-age=60';
  expect(checkComparability(result, movie, origin)).toMatchObject({
    valid: false,
    warnings: [
      'CSR cold #1: movie content or layout differs from the API or paired pages',
      'CSR warm #1: movie content or layout differs from the API or paired pages',
      'CSR warm #1: poster, stylesheet or font resources differ or failed to load',
      'SSR cold #1: unexpected movie API request count (1)',
      'SSR warm #1: benchmark document did not send Cache-Control: no-store',
    ],
  });
});

test.each(['compare', 'all'])('uses comparability to determine the %s exit code', (mode) => {
  const report = { mode, completed: true, compare: { comparability: { valid: true } } };
  if (mode === 'all') {
    report.lighthouse = { passed: true };
    report.bundle = { passed: true };
  }
  expect(reportExitCode(report, false)).toBe(0);
  expect(reportExitCode(report, true)).toBe(0);
  report.compare.comparability.valid = false;
  expect(reportExitCode(report, false)).toBe(0);
  expect(reportExitCode(report, true)).toBe(2);
  expect(reportExitCode({ ...report, completed: false }, true)).toBe(1);
});

test.each(['lighthouse', 'bundle'])('keeps the %s strict threshold behavior', (mode) => {
  const report = { mode, completed: true, [mode]: { passed: false } };
  expect(reportExitCode(report, false)).toBe(0);
  expect(reportExitCode(report, true)).toBe(2);
});
