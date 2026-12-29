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
    rewrites: [
      { source: "/api/v1/:path*", destination: origin + "/api/v1/:path*" },
      { source: "/share/:path*", destination: origin + "/share/:path*" },
      { source: "/(.*)", destination: "/index.html" },
    ],
  };
}
