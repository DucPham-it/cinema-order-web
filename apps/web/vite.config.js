import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { visualizer } from "rollup-plugin-visualizer";

export default defineConfig(({ mode }) => {
  const { CORE_DEV_ORIGIN } = loadEnv(mode, process.cwd(), "CORE_DEV_ORIGIN");
  const target = CORE_DEV_ORIGIN || "http://localhost:3000";
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(process.env.BUNDLE_STATS_FILE
        ? [
            visualizer({
              filename: process.env.BUNDLE_STATS_FILE,
              gzipSize: true,
              brotliSize: true,
            }),
          ]
        : []),
    ],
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
