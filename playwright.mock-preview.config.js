import { defineConfig } from "@playwright/test";
import mock, { webListenArgs } from "./playwright.config.js";

const [mockServer, webServer] = mock.webServer;

// Use the built SPA with the same mock HTTP fixtures as the development suite.
// Keep this report separate from CI smoke and Compose evidence.
export default defineConfig({
  ...mock,
  testMatch: /(?:responsive-layout|catalog|operations-routing|session-recovery|form-accessibility)\.spec\.js$/,
  workers: 2,
  retries: 0,
  outputDir: "test-results/mock-preview",
  reporter: [["list"], ["json", { outputFile: "test-results/mock-preview.json" }]],
  webServer: [
    mockServer,
    {
      ...webServer,
      // A failed build must never fall back to an existing dist.
      command: "npm --prefix apps/web run build -- --outDir test-results/mock-preview && " +
        `npm --prefix apps/web run preview -- --outDir test-results/mock-preview ${webListenArgs}`,
      timeout: 180_000,
      env: {
        ...webServer.env,
        NODE_ENV: "production",
        VITE_API_BASE_URL: "/api/v1",
      },
    },
  ],
});
