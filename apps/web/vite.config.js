import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

function movieRouting() {
  function configure(server) {
    server.middlewares.use((req, res, next) => {
      if (/^\/share(?:[/?]|$)/i.test(req.url)) {
        res.statusCode = 404;
        res.end("Not Found");
        return;
      }
      if (/^\/benchmark\/csr\/movies\/[^/?]+\/?(?:\?|$)/.test(req.url)) {
        req.url = "/benchmark-csr.html";
        res.setHeader("Cache-Control", "no-store");
      }
      next();
    });
  }
  return { name: "movie-routing", configureServer: configure, configurePreviewServer: configure };
}

export default defineConfig(async ({ mode }) => {
  const { CORE_DEV_ORIGIN } = loadEnv(mode, process.cwd(), "CORE_DEV_ORIGIN");
  const target = CORE_DEV_ORIGIN || "http://localhost:3000";
  const plugins = [movieRouting(), react(), tailwindcss()];
  const bundleStatsFile = process.env.BUNDLE_STATS_FILE;
  if (bundleStatsFile) {
    const { visualizer } = await import("rollup-plugin-visualizer");
    plugins.push(visualizer({
      filename: bundleStatsFile,
      gzipSize: true,
      brotliSize: true,
    }));
  }
  const proxy = {
    "/api/v1": { target, changeOrigin: true },
    "/benchmark/ssr/": { target, changeOrigin: true },
  };
  return {
    plugins,
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }, dedupe: ["zod", "react", "react-dom"] },
    build: {
      rollupOptions: {
        input: ["./index.html", "./benchmark-csr.html"].map((path) => fileURLToPath(new URL(path, import.meta.url))),
      },
    },
    preview: { proxy },
    server: {
      port: 5173,
      strictPort: true,
      fs: { allow: [searchForWorkspaceRoot(process.cwd()), fileURLToPath(new URL("../../packages", import.meta.url))] },
      proxy,
    },
  };
});
