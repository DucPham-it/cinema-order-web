import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [react()], test: {
  environment: "jsdom", setupFiles: ["./src/test/setup.js"],
  include: ["src/**/*.test.{js,jsx}"], restoreMocks: true,
  reporters: ["default", "junit"], outputFile: { junit: "test-results/vitest.xml" },
} });
