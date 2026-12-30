export function createVercelConfig(origin) {
  if (!origin) throw new Error("Missing CORE_API_ORIGIN");
  const url = URL.canParse(origin) && new URL(origin);
  if (!url || url.protocol !== "https:" || url.origin !== origin) {
    throw new Error("CORE_API_ORIGIN must be an HTTPS origin without a path or trailing slash");
  }

  return {
    framework: "vite",
    installCommand: "npm ci",
    buildCommand: "npm run build",
    outputDirectory: "dist",
    images: {
      sizes: [256, 384, 640, 960],
      qualities: [75],
      remotePatterns: [{
        protocol: "https",
        hostname: "api-website.cinestar.com.vn",
        port: "",
        pathname: "^/media/wysiwyg/Posters/[A-Za-z0-9_/-]+\\.(?:[jJ][pP][eE]?[gG]|[pP][nN][gG]|[wW][eE][bB][pP])$",
        search: "",
      }],
      localPatterns: [],
      formats: ["image/webp"],
      minimumCacheTTL: 86400,
      dangerouslyAllowSVG: false,
    },
    headers: [
      { source: "/benchmark/csr/movies/:movieId", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ],
    rewrites: [
      { source: "/api/v1/:path*", destination: origin + "/api/v1/:path*" },
      { source: "/share/:path*", destination: origin + "/share/:path*" },
      { source: "/benchmark/ssr/:path*", destination: origin + "/benchmark/ssr/:path*" },
      { source: "/benchmark/csr/movies/:movieId", destination: "/benchmark-csr.html" },
      { source: "/(.*)", destination: "/index.html" },
    ],
  };
}
