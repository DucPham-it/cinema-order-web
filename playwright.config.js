import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const corePort = 4090;
const webHost = "127.0.0.1";
const webPort = 4193;
const coreOrigin = `http://127.0.0.1:${corePort}`;
const webOrigin = `http://${webHost}:${webPort}`;
export const webListenArgs = `--host ${webHost} --port ${webPort} --strictPort`;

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
    baseURL: webOrigin,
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
    { command: "node scripts/mock.mjs", url: coreOrigin + "/api/v1/movies", reuseExistingServer: false,
      env: { MOCK_CORE_PORT: String(corePort), MOCK_ACCOUNT_FORMS: "0" } },
    { command: `npm --prefix apps/web run dev -- ${webListenArgs}`, url: webOrigin, reuseExistingServer: false,
      // Keep local .env OAuth settings out of mock and production-preview runs.
      env: { CORE_DEV_ORIGIN: coreOrigin, VITE_DATA_SOURCE: "mock", VITE_GOOGLE_CLIENT_ID: "" } },
  ],
});
