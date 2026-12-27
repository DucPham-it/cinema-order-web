import { defineConfig } from "@playwright/test";
import mock, { webListenArgs } from "./playwright.config.js";

const [mockServer, webServer] = mock.webServer;

// Use the built SPA with the same mock HTTP fixtures as the development suite.
// Keep this report separate from CI smoke and Compose evidence.
export default defineConfig({
  ...mock,
  testMatch: /n5-(responsive|catalog|operations-routes|session|acceptance)\.spec\.js$/,
  workers: 2,
  retries: 0,
  outputDir: "test-results/n5-preview",
  reporter: [["list"], ["json", { outputFile: "test-results/n5-preview.json" }]],
  webServer: [
    mockServer,
    {
      ...webServer,
      // A failed build must never fall back to an existing dist.
      command: "npm --prefix apps/web run build -- --outDir test-results/n5-preview && " +
        `npm --prefix apps/web run preview -- --outDir test-results/n5-preview ${webListenArgs}`,
      timeout: 180_000,
      env: {
        ...webServer.env,
        NODE_ENV: "production",
        VITE_API_BASE_URL: "/api/v1",
      },
    },
  ],
});
