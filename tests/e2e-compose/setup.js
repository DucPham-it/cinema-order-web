import { execFileSync } from "node:child_process";
import { checkStack, testOrigin } from "./readiness.js";

export default async function setup() {
  const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "pipe"] });
  let containers;
  try {
    const ids = docker("compose", "-p", "cinema-w2-test", "-f", "docker-compose.w2-test.yml", "ps", "-aq").trim();
    if (ids) containers = JSON.parse(docker("inspect", ...ids.split(/\s+/)));
  } catch {
    throw new Error("Docker unavailable. Start the isolated W2 test stack before running Compose tests.");
  }
  if (!containers) throw new Error("Missing cinema-w2-test stack. No fallback to demo or mock.");
  checkStack(containers);
  const page = await fetch(testOrigin + "/login", { signal: AbortSignal.timeout(5000), redirect: "error" });
  if (!page.ok || !page.headers.get("content-type")?.includes("text/html")) throw new Error("SPA not ready");
}
