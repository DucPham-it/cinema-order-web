#!/usr/bin/env node
/** W2-N1-AC17: read-only web performance runner (not the N2 API benchmark). */
import { readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, relative, sep, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';

const execFileAsync = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const defaultManifest = 'database/perf-fixture/manifest.json';
const homeHeading = 'Phim';
// https://mimesniff.spec.whatwg.org/#javascript-mime-type-essence-match
const javascriptMimeTypes = new Set([
  'application/ecmascript', 'application/javascript', 'application/x-ecmascript', 'application/x-javascript',
  'text/ecmascript', 'text/javascript', 'text/javascript1.0', 'text/javascript1.1', 'text/javascript1.2',
  'text/javascript1.3', 'text/javascript1.4', 'text/javascript1.5', 'text/jscript', 'text/livescript',
  'text/x-ecmascript', 'text/x-javascript',
]);
const help = `W2-N1-AC17 - web performance (production build + real backend)
Usage: node scripts/perf/web.mjs --base-url URL [options]
  --mode all|lighthouse|compare|bundle   (default all)
  --base-url URL   One origin proxying /, /api/v1 and /share
  --manifest PATH  (default ${defaultManifest})
  --dist PATH      (default apps/web/dist)
  --output-dir DIR (default perf-results/web)
  --runs N         (default 3; use 1 for a smoke test only)
  --chrome-path PATH (same Chrome executable for Lighthouse and Playwright)
  --timeout-ms N   (default 30000)
  --idle-ms N      (default 1000; settle after heading)
  --strict         Exit 2 if Lighthouse/bundle goal is missed
  --help
Dependencies (temporary, no package.json changes):
  npm install --no-save --package-lock=false playwright@1.57.0 lighthouse@12.8.2
  npx playwright install chromium
The home Lighthouse goal is median >=80; initial JS+CSS <=250000 gzip bytes.
`;

function optionsFrom(args) {
  const o = { mode: 'all', manifest: defaultManifest, dist: 'apps/web/dist',
    outputDir: 'perf-results/web', runs: 3, timeoutMs: 30000, idleMs: 1000, strict: false };
  const fields = { '--mode': 'mode', '--base-url': 'baseUrl', '--manifest': 'manifest',
    '--dist': 'dist', '--output-dir': 'outputDir', '--runs': 'runs',
    '--chrome-path': 'chromePath', '--timeout-ms': 'timeoutMs', '--idle-ms': 'idleMs' };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') { o.help = true; continue; }
    if (arg === '--strict') { o.strict = true; continue; }
    const key = fields[arg];
    if (!key || i === args.length - 1 || args[i + 1].startsWith('--')) throw new Error(`Invalid argument ${arg}`);
    o[key] = args[++i];
  }
  if (o.help) return o;
  if (!['all', 'lighthouse', 'compare', 'bundle'].includes(o.mode)) throw new Error('Invalid --mode');
  if (!o.baseUrl) throw new Error('Missing --base-url');
  const url = new URL(o.baseUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('--base-url must be an HTTP(S) origin without path, credentials, query or fragment');
  }
  o.origin = url.origin;
  for (const key of ['runs', 'timeoutMs', 'idleMs']) {
    o[key] = Number(o[key]);
    if (!Number.isSafeInteger(o[key]) || o[key] < (key === 'idleMs' ? 0 : 1) || o[key] > (key === 'runs' ? 20 : 600000)) {
      throw new Error(`Invalid --${key}`);
    }
  }
  o.manifest = resolve(o.manifest);
  o.dist = resolve(o.dist);
  o.outputDir = resolve(o.outputDir);
  o.chromePath ||= process.env.CHROME_PATH || null;
  return o;
}

export function median(values) {
  const sorted = values.filter(Number.isFinite).toSorted((a, b) => a - b);
  if (sorted.length !== values.length || !sorted.length) throw new Error('Cannot compute median from incomplete measurements');
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function metricMedian(records, key) {
  const values = records.map((record) => record[key]);
  return values.every(Number.isFinite) ? median(values) : null;
}
function summarize(records, keys) {
  return Object.fromEntries(keys.map((key) => [key, metricMedian(records, key)]));
}
async function jsonWrite(file, value) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2) + '\n');
}
function gitSha() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); }
  catch { return null; }
}
async function packageVersion(name) {
  try { return JSON.parse(await readFile(join(root, 'node_modules', name, 'package.json'), 'utf8')).version; }
  catch { return null; }
}
async function loadManifest(path) {
  const m = JSON.parse(await readFile(path, 'utf8'));
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(m.movieId || '')) {
    throw new Error('manifest.movieId is required (UUID)');
  }
  return m;
}
async function fetchOk(url) {
  const response = await fetch(url, { headers: { 'Cache-Control': 'no-store' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Preflight HTTP ${response.status}: ${new URL(url).pathname}`);
  return response;
}
async function movieFixture(o, m) {
  const response = await fetchOk(`${o.origin}/api/v1/movies/${encodeURIComponent(m.movieId)}`);
  const body = await response.json();
  const movie = body.data;
  if (!movie?.title?.trim() || movie.id?.toLowerCase() !== m.movieId.toLowerCase()) {
    throw new Error('Movie API does not match the benchmark manifest');
  }
  return movie;
}
function normalizeHeading(text) {
  return text.replace(/\s+/g, ' ').trim();
}
export async function verifySsrHeading(browser, response, expectedTitle) {
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'text/html') throw new Error('SSR is not HTML');
  const html = await response.text();
  const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
  try {
    const page = await context.newPage();
    // Parse the original response in a detached document. The page scripts never run.
    const heading = await page.evaluate((source) => {
      const document = new DOMParser().parseFromString(source, 'text/html');
      return document.body.querySelector('main h1:not(noscript h1)')?.textContent ?? '';
    }, html);
    const normalized = normalizeHeading(heading);
    if (!normalized || normalized !== normalizeHeading(expectedTitle)) {
      throw new Error('SSR response HTML is missing the fixture movie title in its main h1');
    }
    return normalized;
  } finally {
    await context.close();
  }
}
async function warmBackend(o, m) {
  for (const url of [`${o.origin}/api/v1/movies/${encodeURIComponent(m.movieId)}`,
    `${o.origin}/api/v1/showtimes?movieId=${encodeURIComponent(m.movieId)}`,
    `${o.origin}/share/movies/${encodeURIComponent(m.movieId)}`]) {
    await (await fetchOk(url)).arrayBuffer();
  }
}
async function getPlaywright() {
  try { return (await import('playwright')).chromium; }
  catch (e) { throw new Error(`Missing Playwright. Install as shown in --help. (${e.code || e.message})`); }
}
async function openBrowser(chromium, o) {
  return chromium.launch({ headless: true, ...(o.chromePath ? { executablePath: o.chromePath } : {}) });
}
function attachNetwork(session) {
  const entries = new Map();
  session.on('Network.requestWillBeSent', ({ requestId, request, type }) => {
    entries.set(requestId, { url: request.url, type, cache: false, transferredBytes: 0 });
  });
  session.on('Network.responseReceived', ({ requestId, response, type }) => {
    const e = entries.get(requestId) || { transferredBytes: 0 };
    const contentType = Object.entries(response.headers).find(([name]) => name.toLowerCase() === 'content-type')?.[1];
    Object.assign(e, { url: response.url, type, mimeType: response.mimeType, contentType, status: response.status,
      cache: Boolean(e.cache || response.fromDiskCache || response.fromServiceWorker) });
    entries.set(requestId, e);
  });
  session.on('Network.requestServedFromCache', ({ requestId }) => {
    const e = entries.get(requestId); if (e) e.cache = true;
  });
  session.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const e = entries.get(requestId);
    if (e) Object.assign(e, { transferredBytes: encodedDataLength, finished: true });
  });
  session.on('Network.loadingFailed', ({ requestId, type, errorText }) => {
    const e = entries.get(requestId);
    if (e) Object.assign(e, { type, error: errorText });
  });
  return entries;
}
function installObservers(page, expectedTitle) {
  return page.addInitScript((title) => {
    window.__webPerf = { headingMs: null, lcpMs: null };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__webPerf.lcpMs = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { /* unavailable metric, reported as null */ }
    const normalize = (s) => s.replace(/\s+/g, ' ').trim();
    const check = () => {
      const h1 = document.querySelector('h1');
      if (!h1 || !normalize(h1.textContent || '')) return;
      if (title && normalize(h1.textContent) !== normalize(title)) return;
      if (getComputedStyle(h1).visibility === 'hidden' || getComputedStyle(h1).display === 'none') return;
      window.__webPerf.headingMs ??= performance.now();
      observer.disconnect();
    };
    const observer = new MutationObserver(check);
    observer.observe(document, { childList: true, subtree: true, characterData: true });
    document.addEventListener('DOMContentLoaded', check, { once: true });
  }, expectedTitle);
}
async function capture(context, page, navigate, expectedTitle, o, measureAssets) {
  const session = await context.newCDPSession(page);
  const entries = attachNetwork(session);
  await session.send('Network.enable');
  try {
    const response = await navigate();
    if (!response || response.status() !== 200) throw new Error(`Page navigation failed: HTTP ${response?.status() ?? 'none'}`);
    await page.locator('main').getByRole('heading', { level: 1, name: normalizeHeading(expectedTitle), exact: true })
      .waitFor({ state: 'visible', timeout: o.timeoutMs });
    await page.waitForTimeout(o.idleMs);
    const metrics = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const perf = window.__webPerf || {};
      return {
        ttfbMs: n ? n.responseStart - n.requestStart : null,
        domContentLoadedMs: n?.domContentLoadedEventEnd ?? null,
        fcpMs: fcp?.startTime ?? null,
        lcpMs: perf.lcpMs ?? null,
        headingMs: perf.headingMs ?? null,
        heading: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() || null,
        paragraphs: [...document.querySelectorAll('main p')].map((p) => p.textContent?.replace(/\s+/g, ' ').trim()).filter(Boolean),
        hasPoster: Boolean(document.querySelector('main img')),
        hasShowtimes: [...document.querySelectorAll('h2')].some((e) => /suất chiếu/i.test(e.textContent || '')),
      };
    });
    const network = [...entries.values()];
    const requests = network.filter((e) => Number.isFinite(e.status));
    const assets = [...entries]
      .filter(([, { url, type }]) => type === 'Script' || type === 'Stylesheet' || /\.(?:js|mjs|css)$/i.test(new URL(url).pathname))
      .map(([requestId, { url, type, mimeType, contentType, status, error, finished }]) => {
        const parsed = new URL(url);
        return { requestId, finished, url: parsed.origin + parsed.pathname, type, mimeType, contentType, status, error };
      });
    return {
      status: response.status(), ...metrics,
      transferredBytes: Math.round(requests.reduce((sum, e) => sum + (e.transferredBytes || 0), 0)),
      cachedRequests: requests.filter((e) => e.cache).length,
      requestCount: requests.length,
      ...(measureAssets
        ? { files: await measureAssets(session, assets, o) }
        : { assets: assets.map(({ url, type, mimeType, contentType, status, error }) =>
          ({ url, type, mimeType, contentType, status, error })) }),
    };
  } finally { await session.detach(); }
}
export function checkSynopsisComparability(comparison, expectedSynopsis) {
  const synopsis = normalizeHeading(expectedSynopsis ?? '');
  if (!synopsis) {
    return {
      sameSynopsis: false,
      warnings: ['Core API returned no fixture synopsis to compare. Use these timings for diagnostics only.'],
    };
  }

  const mismatches = [];
  for (const kind of ['csr', 'ssr']) {
    for (const cache of ['cold', 'warm']) {
      comparison[kind][cache].forEach(({ paragraphs }, index) => {
        if (!paragraphs.includes(synopsis)) mismatches.push(`${kind.toUpperCase()} ${cache} #${index + 1}`);
      });
    }
  }
  return {
    sameSynopsis: mismatches.length === 0,
    warnings: mismatches.length
      ? [`Movie synopsis did not match Core API in ${mismatches.join(', ')}. Use these timings for diagnostics only.`]
      : [],
  };
}
async function compare(o, m, movie, chromium, report) {
  const browser = await openBrowser(chromium, o);
  report.browserVersion = browser.version();
  const paths = { csr: `/movies/${m.movieId}`, ssr: `/share/movies/${m.movieId}` };
  const result = {};
  try {
    const ssrResponse = await fetchOk(`${o.origin}${paths.ssr}`);
    const ssrSourceHeading = await verifySsrHeading(browser, ssrResponse, movie.title);
    for (const [kind, path] of Object.entries(paths)) {
      const cold = [], warm = [];
      for (let i = 0; i < o.runs; i++) {
        await warmBackend(o, m); // Node requests never share the browser's HTTP cache.
        const context = await browser.newContext({ viewport: { width: 1365, height: 768 },
          deviceScaleFactor: 1, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', serviceWorkers: 'block' });
        try {
          const page = await context.newPage();
          await installObservers(page, movie.title);
          const url = `${o.origin}${path}`;
          cold.push(await capture(context, page, () => page.goto(url, { waitUntil: 'load', timeout: o.timeoutMs }), movie.title, o));
          warm.push(await capture(context, page, () => page.reload({ waitUntil: 'load', timeout: o.timeoutMs }), movie.title, o));
          console.log(`${kind.toUpperCase()} trial ${i + 1}/${o.runs}: cold ${cold.at(-1).ttfbMs?.toFixed(1)}ms TTFB, warm ${warm.at(-1).ttfbMs?.toFixed(1)}ms`);
        } finally { await context.close(); }
      }
      result[kind] = { url: `${o.origin}${path}`, cold, warm,
        medianCold: summarize(cold, ['ttfbMs', 'fcpMs', 'lcpMs', 'domContentLoadedMs', 'headingMs', 'transferredBytes']),
        medianWarm: summarize(warm, ['ttfbMs', 'fcpMs', 'lcpMs', 'domContentLoadedMs', 'headingMs', 'transferredBytes']) };
    }
    const a = result.csr.cold[0], b = result.ssr.cold[0];
    result.comparability = { sameMovieId: m.movieId, ssrSourceHeading,
      sameTitle: a.heading === ssrSourceHeading && b.heading === ssrSourceHeading,
      ...checkSynopsisComparability(result, movie.synopsis),
      note: 'The real SSR share page is simpler than the interactive CSR movie page; poster/showtimes presence can differ. This does not prove SSR is universally faster.',
      csrHasPoster: a.hasPoster, ssrHasPoster: b.hasPoster,
      csrHasShowtimes: a.hasShowtimes, ssrHasShowtimes: b.hasShowtimes };
    if (!result.comparability.sameTitle) throw new Error('CSR/SSR did not render the fixture movie title');
    for (const warning of result.comparability.warnings) console.warn(`Warning: ${warning}`);
    await jsonWrite(join(o.outputDir, 'compare-raw.json'), result);
    return result;
  } finally { await browser.close(); }
}
export function localAssetPath(dist, pathname) {
  const p = resolve(dist, `.${decodeURIComponent(pathname)}`);
  if (p === dist || !p.startsWith(dist + sep)) throw new Error(`Unsafe asset path: ${pathname}`);
  return p;
}
async function measureBundleAssets(session, assets, o) {
  if (!assets.length) throw new Error('No JS/CSS assets observed. Verify the actual Vite production build is being served.');
  const verifiedFiles = new Map();
  for (const { requestId, finished, url, type, contentType, status, error } of assets) {
    if (error || !Number.isInteger(status) || status < 200 || status >= 300) {
      const reason = Number.isInteger(status) ? `HTTP ${status}` : 'no HTTP response';
      throw new Error(`Initial JS/CSS request failed (${reason}${error ? `, ${error}` : ''}): ${url}`);
    }
    const parsed = new URL(url);
    const isStylesheet = type === 'Stylesheet' || (type !== 'Script' && /\.css$/i.test(parsed.pathname));
    const mime = contentType?.split(';')[0].trim().toLowerCase();
    if (isStylesheet ? mime !== 'text/css' : !javascriptMimeTypes.has(mime)) {
      const expected = isStylesheet ? 'text/css' : 'a JavaScript MIME type';
      throw new Error(`Invalid Content-Type for ${url}: expected ${expected}, received ${mime || '(missing)'}`);
    }
    if (parsed.origin !== o.origin) throw new Error(`External initial JS/CSS cannot be sized from dist: ${url}`);
    if (!finished) throw new Error(`Initial JS/CSS response did not finish: ${url}`);

    const file = localAssetPath(o.dist, parsed.pathname);
    const path = relative(o.dist, file).replaceAll(sep, '/');
    let bytes = verifiedFiles.get(path);
    if (!bytes) {
      bytes = await readFile(file).catch(() => null);
      if (!bytes) throw new Error(`Built asset missing: ${path}. N5 build and deployed origin must match.`);
    }
    const response = await session.send('Network.getResponseBody', { requestId }).catch((cause) => {
      throw new Error(`Cannot read initial JS/CSS response body: ${url}`, { cause });
    });
    const servedBytes = Buffer.from(response.body, response.base64Encoded ? 'base64' : 'utf8');
    if (!servedBytes.equals(bytes)) throw new Error(`Served asset does not match dist: ${url} (${path})`);
    verifiedFiles.set(path, bytes);
  }
  return [...verifiedFiles].map(([path, bytes]) =>
    ({ path, rawBytes: bytes.length, gzipBytes: gzipSync(bytes).length }));
}
export async function bundle(o, chromium) {
  if (!(await stat(o.dist).catch(() => null))?.isDirectory()) throw new Error(`Missing Vite production build: ${o.dist}`);
  const browser = await openBrowser(chromium, o);
  try {
    const context = await browser.newContext({ viewport: { width: 1365, height: 768 },
      deviceScaleFactor: 1, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      await installObservers(page, homeHeading);
      const { files, transferredBytes } = await capture(context, page,
        () => page.goto(`${o.origin}/`, { waitUntil: 'load', timeout: o.timeoutMs }), homeHeading, o, measureBundleAssets);
      const totalGzipBytes = files.reduce((s, f) => s + f.gzipBytes, 0);
      const result = { test: 'PERF-BUNDLE-01', url: `${o.origin}/`, method: 'initial cold-home JS/CSS response bodies verified against dist via CDP, gzipSync default level',
        files, totalGzipBytes, thresholdBytes: 250000, passed: totalGzipBytes <= 250000,
        browserTransferredBytes: transferredBytes, assetCount: files.length };
      await jsonWrite(join(o.outputDir, 'bundle-raw.json'), result);
      console.log(`Bundle: ${totalGzipBytes} / 250000 gzip bytes (${result.passed ? 'PASS' : 'FAIL'})`);
      return result;
    } finally { await context.close(); }
  } finally { await browser.close(); }
}
async function lighthouse(o, chromium) {
  const cli = join(root, 'node_modules', 'lighthouse', 'cli', 'index.js');
  if (!existsSync(cli)) throw new Error('Missing Lighthouse CLI; install as shown in --help.');
  const browserPath = o.chromePath || chromium.executablePath();
  const runs = [];
  for (let i = 0; i < o.runs; i++) {
    const path = join(o.outputDir, 'lighthouse', `home-${i + 1}.json`);
    await mkdir(dirname(path), { recursive: true });
    await fetchOk(`${o.origin}/`); // warm the server, not the new Lighthouse browser profile.
    const args = [cli, `${o.origin}/`, '--output=json', `--output-path=${path}`,
      '--preset=desktop', '--only-categories=performance', '--throttling-method=simulate',
      '--quiet', '--chrome-flags=--headless=new'];
    try {
      await execFileAsync(process.execPath, args, { timeout: 240000, maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, CHROME_PATH: browserPath } });
    } catch (error) { throw new Error(`Lighthouse run ${i + 1} failed: ${String(error.stderr || error.message).slice(0, 600)}`); }
    const lhr = JSON.parse(await readFile(path, 'utf8'));
    const score = lhr.categories?.performance?.score;
    if (!Number.isFinite(score)) throw new Error(`Lighthouse run ${i + 1}: performance score missing`);
    runs.push({ rawFile: relative(o.outputDir, path).replaceAll(sep, '/'), lighthouseVersion: lhr.lighthouseVersion,
      chromeUserAgent: lhr.environment?.hostUserAgent ?? null, score: Math.round(score * 100),
      fcpMs: lhr.audits?.['first-contentful-paint']?.numericValue ?? null,
      lcpMs: lhr.audits?.['largest-contentful-paint']?.numericValue ?? null,
      ttfbMs: lhr.audits?.['server-response-time']?.numericValue ?? null,
      cls: lhr.audits?.['cumulative-layout-shift']?.numericValue ?? null,
      transferredBytes: lhr.audits?.['total-byte-weight']?.numericValue ?? null });
    console.log(`Lighthouse ${i + 1}/${o.runs}: ${runs.at(-1).score}/100`);
  }
  const medianScore = median(runs.map((r) => r.score));
  const result = { test: 'PERF-HOME-01', url: `${o.origin}/`, runs,
    median: summarize(runs, ['score', 'fcpMs', 'lcpMs', 'ttfbMs', 'cls', 'transferredBytes']),
    medianScore, thresholdScore: 80, passed: medianScore >= 80,
    browserPath, preset: 'desktop', throttlingMethod: 'simulate', coldBrowser: true };
  await jsonWrite(join(o.outputDir, 'lighthouse-summary.json'), result);
  return result;
}

async function main() {
  let o;
  try { o = optionsFrom(process.argv.slice(2)); }
  catch (e) { console.error(e.message + '\n\n' + help); process.exitCode = 1; return; }
  if (o.help) { console.log(help); return; }
  const report = { task: 'W2-N1-AC17', date: new Date().toISOString(),
    projectCommit: gitSha(), environment: { os: os.platform(), arch: os.arch(),
      cpu: os.cpus()[0]?.model, cpus: os.cpus().length, ramBytes: os.totalmem(),
      node: process.version, chromePath: o.chromePath, viewport: '1365x768',
      timezone: 'Asia/Ho_Chi_Minh', browserCache: 'cold: new context; warm: reload same context',
      playwrightVersion: await packageVersion('playwright'), lighthouseVersion: await packageVersion('lighthouse') },
    origin: o.origin, manifestFile: relative(root, o.manifest),
    dist: relative(root, o.dist), runs: o.runs, mode: o.mode,
    note: 'Only 3-run results under unchanged topology/fixture/build are comparable between baseline and final.' };
  try {
    if (['all', 'bundle'].includes(o.mode)) {
      await rm(join(o.outputDir, 'bundle-raw.json'), { force: true });
    }
    const m = await loadManifest(o.manifest);
    report.fixture = { fixtureVersion: m.fixtureVersion, anchorDate: m.anchorDate, timezone: m.timezone,
      counts: m.counts, movieId: m.movieId, cinemaId: m.cinemaId, showtimeId: m.showtimeId, date: m.date };
    await mkdir(o.outputDir, { recursive: true });
    const chromium = await getPlaywright();
    if (['all', 'lighthouse'].includes(o.mode)) report.lighthouse = await lighthouse(o, chromium);
    if (['all', 'compare'].includes(o.mode)) {
      const movie = await movieFixture(o, m);
      report.compare = await compare(o, m, movie, chromium, report.environment);
    }
    if (['all', 'bundle'].includes(o.mode)) report.bundle = await bundle(o, chromium);
    report.completed = true;
    if (o.strict && (report.lighthouse?.passed === false || report.bundle?.passed === false)) process.exitCode = 2;
  } catch (error) {
    report.completed = false;
    report.error = error.message;
    process.exitCode = 1;
    console.error('Measurement failed:', error.message);
  } finally {
    await jsonWrite(join(o.outputDir, 'summary.json'), report);
    console.log(`Raw report: ${join(o.outputDir, 'summary.json')}`);
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
