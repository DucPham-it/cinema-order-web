import { chromium } from "playwright";
import { gzipSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const url = "https://cinema-order-web.vercel.app";
const browser = await chromium.launch();

try {
  const page = await browser.newPage({
    viewport: { width: 1365, height: 768 },
    locale: "vi-VN",
  });

  const responses = [];
  const failures = [];

  page.on("response", response => {
    const type = response.request().resourceType();
    if (["script", "stylesheet"].includes(type)) {
      responses.push(response);
    }
  });

  page.on("requestfailed", request => {
    if (["script", "stylesheet"].includes(request.resourceType())) {
      failures.push(request.url());
    }
  });

  const moviesPromise = page.waitForResponse(
    r => new URL(r.url()).pathname === "/api/v1/movies"
      && r.status() === 200,
    { timeout: 60000 }
  );

  await page.goto(url, {
    waitUntil: "load",
    timeout: 60000,
  });

  const movies = await (await moviesPromise).json();
  const titles = movies.data.items.map(m => m.title);

  if (!titles.length) {
    throw new Error("Movie list is empty");
  }

  await page.waitForFunction(
    titles => titles.some(t =>
      document.body.innerText.includes(t)
    ),
    titles,
    { timeout: 30000 }
  );

  await page.waitForTimeout(5000);

  if (failures.length) {
    throw new Error("Failed assets: " + failures.join(", "));
  }

  const assets = new Map();

  for (const response of responses) {
    if (response.status() >= 300 && response.status() < 400) continue;

    if (!response.ok()) {
      throw new Error(`${response.status()} ${response.url()}`);
    }

    const body = await response.body();

    assets.set(response.url(), {
      url: response.url(),
      type: response.request().resourceType(),
      rawBytes: body.length,
      gzipBytes: gzipSync(body).length,
    });
  }

  const files = [...assets.values()];

  const js = files.filter(f => f.type === "script")
    .reduce((sum, f) => sum + f.gzipBytes, 0);

  const css = files.filter(f => f.type === "stylesheet")
    .reduce((sum, f) => sum + f.gzipBytes, 0);

  const total = js + css;

  const result = {
    measuredAt: new Date().toISOString(),
    url,
    assetCount: files.length,
    javascriptGzipBytes: js,
    cssGzipBytes: css,
    totalGzipBytes: total,
    thresholdBytes: 250000,
    passed: total <= 250000,
    files,
  };

  console.table({
    JavaScript: { gzipKB: (js / 1000).toFixed(3) },
    CSS: { gzipKB: (css / 1000).toFixed(3) },
    Total: { gzipKB: (total / 1000).toFixed(3) },
  });

  console.log(result.passed ? "PASS" : "FAIL");

  mkdirSync("perf-results/final/bundle", { recursive: true });

  writeFileSync(
    "perf-results/final/bundle/bundle-raw.json",
    JSON.stringify(result, null, 2)
  );
} finally {
  await browser.close();
}
