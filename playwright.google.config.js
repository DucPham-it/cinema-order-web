import { defineConfig } from "@playwright/test";
import mock from "./playwright.config.js";

const [, web] = mock.webServer;

export default defineConfig({
  ...mock,
  testDir: "./tests/e2e-google",
  outputDir: "test-results/google-button",
  reporter: "list",
  retries: 0,
  webServer: [{ ...web, env: { ...web.env, VITE_GOOGLE_CLIENT_ID: "layout-test" } }],
});
