// Optional browser evidence runner; install Playwright separately, not in app dependencies.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

mkdirSync("test-results/verification", { recursive: true });

const { chromium } = await import(pathToFileURL(resolve(
  process.env.STARTER_PLAYWRIGHT_MODULE ?? "node_modules/.starter-tools/node_modules/playwright/index.mjs",
)));
const env = { ...process.env, ...parseEnv(readFileSync(".env.example", "utf8")),
  PORT: "3300", LOG_LEVEL: "silent", CORE_DEV_ORIGIN: "http://127.0.0.1:3300" };
const url = new URL(env.CORE_DATABASE_URL);
url.port = process.env.STARTER_DB_PORT ?? "15432";
env.CORE_DATABASE_URL = url.href;
const children = [];
function start(args, cwd) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
  child.output = "";
  child.stdout.on("data", chunk => { child.output += chunk; });
  child.stderr.on("data", chunk => { child.output += chunk; });
  children.push(child);
  return child;
}
async function ready(child, endpoint) {
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error(child.output);
    try { if ((await fetch(endpoint)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`Not ready: ${endpoint}\n${child.output}`);
}
const report = { sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  startedAt: new Date().toISOString(), node: process.version, databasePort: url.port,
  scope: "W1 catalog browser smoke; Core + seed, injected 503 fixture only for generic error", checks: [] };
let browser;
try {
  await ready(start(["services/api/src/server.js"]), "http://127.0.0.1:3300/health");
  await ready(start(["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5175"], "apps/web"), "http://127.0.0.1:5175");
  browser = await chromium.launch({ headless: true,
    ...(process.env.STARTER_BROWSER_PATH ? { executablePath: process.env.STARTER_BROWSER_PATH } : { channel: "msedge" }) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  report.browser = browser.version();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const origin = "http://127.0.0.1:5175";
  async function capture(name, assertion, source) {
    await assertion();
    await page.screenshot({ path: `test-results/verification/starter-ui-${name}.png`, fullPage: true });
    report.checks.push({ name, url: page.url(), source, result: "Pass", screenshot: `starter-ui-${name}.png` });
  }
  await page.goto(origin);
  await capture("home", () => page.getByRole("link", { name: "Up", exact: true }).waitFor(), "Core + fresh seed");
  await page.getByRole("searchbox").fill("Up");
  await page.getByRole("button", { name: "Tìm phim", exact: true }).click();
  await page.waitForURL(/q=/);
  await page.getByRole("link", { name: "Up", exact: true }).waitFor();
  assert.equal(await page.locator(".movie-grid li").count(), 1);
  report.checks.push({ name: "search", result: "Pass", query: "Up", count: 1, source: "Core + fresh seed" });
  await page.getByRole("link", { name: "Up", exact: true }).click();
  await page.waitForURL(/\/movies\//);
  const detailUrl = page.url();
  assert.equal((await page.reload()).status(), 200);
  assert.equal(page.url(), detailUrl);
  await capture("detail-reloaded", async () => {
    await page.getByRole("heading", { name: "Up", exact: true }).waitFor();
    await page.getByRole("button", { name: "Xem trailer" }).waitFor();
    await page.getByText("Chưa có suất chiếu mở bán.", { exact: true }).waitFor();
  }, "Core + fresh seed; direct detail URL reloaded, movie1 started");
  await page.goto(origin);
  await page.getByRole("link", { name: "Incredibles 2", exact: true }).click();
  await capture("on-sale", async () => {
    await page.locator(".showtimes li").first().waitFor();
    await page.getByRole("button", { name: "Xem trailer" }).waitFor();
  }, "Core + fresh seed; movie2 on_sale, official trailer");
  await page.goto(`${origin}/?q=khong-co-phim-smoke-test`);
  await capture("empty", () => page.getByText("Không có phim phù hợp.", { exact: true }).waitFor(), "Core real empty search");
  await page.goto(`${origin}/movies/00000000-0000-4000-8000-000000000000`);
  await capture("not-found", () => page.getByRole("heading", { name: "Không tìm thấy trang" }).waitFor(), "Core real API 404");
  await page.route("**/api/v1/movies?*", route => route.fulfill({ status: 503, contentType: "application/json",
    body: JSON.stringify({ success: false, statusCode: 503, message: "W1 injected fixture", error: { code: "DATABASE_UNAVAILABLE", details: [] }, requestId: "starter-ui-fixture" }) }));
  await page.goto(origin);
  await capture("error", () => page.getByRole("heading", { name: "Chưa tải được dữ liệu" }).waitFor(), "Playwright injected 503 fixture; no DB outage induced");
  report.pageErrors = errors;
  assert.deepEqual(errors, []);
  report.result = "Pass";
} catch (error) {
  report.result = "Fail";
  report.error = error.message;
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await Promise.all(children.map(child => new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", resolve);
    child.kill();
  })));
  report.finishedAt = new Date().toISOString();
  writeFileSync("test-results/verification/starter-ui.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}
