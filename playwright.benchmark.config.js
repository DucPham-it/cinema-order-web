import { defineConfig } from "@playwright/test";

const coreOrigin = "http://127.0.0.1:4094";
const webOrigin = "http://127.0.0.1:4194";

export default defineConfig({
  testDir: "./tests/benchmark",
  outputDir: "./test-results/benchmark",
  forbidOnly: !!process.env.CI,
  use: { baseURL: webOrigin },
  webServer: [
    { command: "node tests/benchmark/serve.js", url: coreOrigin },
    {
      command: "npm --prefix apps/web run preview -- --host 127.0.0.1 --port 4194 --strictPort",
      url: webOrigin,
      env: { CORE_DEV_ORIGIN: coreOrigin },
    },
  ],
});
