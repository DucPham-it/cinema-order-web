import { defineConfig, devices } from "@playwright/test";
import { testOrigin } from "./tests/e2e-compose/readiness.js";

export default defineConfig({
  testDir: "./tests/e2e-compose",
  globalSetup: "./tests/e2e-compose/setup.js",
  workers: 1,
  forbidOnly: !!process.env.CI,
  outputDir: "test-results/compose/artifacts",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report/compose" }],
    ["json", { outputFile: "test-results/compose/results.json" }]],
  use: {
    ...devices["Desktop Chrome"], baseURL: testOrigin, serviceWorkers: "block",
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
    screenshot: process.env.CI ? "off" : "only-on-failure",
    trace: process.env.CI ? "off" : "retain-on-failure",
  },
});
