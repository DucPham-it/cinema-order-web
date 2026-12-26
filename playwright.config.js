import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "test-results/mock",
  fullyParallel: true,
  // PR patches can contain credential fixtures that would block artifact publication.
  captureGitInfo: { commit: true, diff: false },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  // Keep mock credentials in test source out of the published HTML report.
  reporter: [
    ...(process.env.CI ? [[fileURLToPath(new URL("./scripts/ci-browser-reporter.js", import.meta.url))]] : []),
    ["list"], ["html", { outputFolder: "playwright-report/mock", open: "never", noSnippets: true }], ["json", { outputFile: "test-results/e2e.json" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:4173",
    // Chromium mock and production-preview tests must not wait for external font servers.
    launchOptions: {
      args: ["--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND"],
    },
    // Even a successful retry leaves the first attempt's network and page data in the reports.
    trace: process.env.CI ? "off" : "retain-on-failure",
    screenshot: process.env.CI ? "off" : "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"],
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  } }],
  webServer: [
    { command: "node scripts/mock.mjs", url: "http://127.0.0.1:4010/api/v1/movies", reuseExistingServer: false },
    { command: "npm --prefix apps/web run dev -- --host 127.0.0.1 --port 4173", url: "http://127.0.0.1:4173", reuseExistingServer: false,
      env: { CORE_DEV_ORIGIN: "http://127.0.0.1:4010", VITE_DATA_SOURCE: "mock" } },
  ],
});
