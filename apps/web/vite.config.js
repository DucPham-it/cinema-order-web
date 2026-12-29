import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig(async ({ mode }) => {
  const { CORE_DEV_ORIGIN } = loadEnv(mode, process.cwd(), "CORE_DEV_ORIGIN");
  const target = CORE_DEV_ORIGIN || "http://localhost:3000";
  const plugins = [react(), tailwindcss()];
  const bundleStatsFile = process.env.BUNDLE_STATS_FILE;
  if (bundleStatsFile) {
    const { visualizer } = await import("rollup-plugin-visualizer");
    plugins.push(visualizer({
      filename: bundleStatsFile,
      gzipSize: true,
      brotliSize: true,
    }));
  }
  return {
    plugins,
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }, dedupe: ["zod"] },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api/v1": { target, changeOrigin: true },
        "/share": { target, changeOrigin: true },
      },
    },
  };
});
