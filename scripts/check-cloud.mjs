// Offline validation of one service environment at a time. Never print values.
import { createVercelConfig } from "../apps/web/vercel-config.mjs";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { readConfig } from "../packages/server/config.js";
import { readServiceKey, readServiceSecret } from "../packages/server/service-auth.js";
import { validateCoreSecrets } from "../services/api/src/modules/credentials/crypto.js";
import { readAccessConfig } from "../services/api/src/modules/auth/middleware.js";
import { createNotificationClient } from "../services/api/src/modules/auth/notification-client.js";
import { createPaymentClient } from "../services/api/src/modules/booking/payment-client.js";
import { readMailConfig } from "../services/notification/src/modules/jobs/mail.js";
import { readWebhookConfig } from "../services/payment/src/modules/webhooks/config.js";
import { hasPrivateFrontendVariable } from "./lib/secret-hygiene.mjs";
import { parseSeatWebSocketUrl } from "../apps/web/src/features/seatmap/seat-websocket-url.js";
import { readSeatWebSocketConfig } from "../services/api/src/modules/realtime/seat-websocket.js";

const profiles = ["core", "payment", "notification", "web"];
const placeholder = /^(?:change[-_ ]?me|replace[-_ ]?(?:me|with)|your[-_]|example[-_]|placeholder|local-test-only|<|\$\{)/i;

function publicHost(host) {
  return !placeholder.test(host) && host.includes(".") && !/(?:^|\.)(?:localhost|local|internal|invalid|test|example|example\.com)\.?$/i.test(host)
    && !/^\d+\.\d+\.\d+\.\d+$/.test(host);
}

// The notification client strips a single slash. Core and Payment strip all
// trailing slashes before appending their endpoint. Origins must stay exact.
export function normalizeEndpoint(key, value) {
  if (key === "NOTIFICATION_BASE_URL") return value.replace(/\/$/, "");
  if (key === "CORE_BASE_URL" || key === "PAYMENT_BASE_URL") return value.replace(/\/+$/, "");
  return value;
}

export function checkCloud(profile, env, webConfig) {
  // Opt-in comparison of the two public IDs only. Keep service secrets separate.
  if (profile === "google") {
    const { VITE_GOOGLE_CLIENT_ID: webId, ...other } = env;
    if (hasPrivateFrontendVariable(other)) return ["private VITE variable"];
    const id = env.GOOGLE_CLIENT_ID?.trim();
    return id && !placeholder.test(id) && /^[a-z0-9]+(?:[-_][a-z0-9]+)*\.apps\.googleusercontent\.com$/i.test(id)
      && id === webId?.trim() ? [] : ["GOOGLE_CLIENT_ID / VITE_GOOGLE_CLIENT_ID"];
  }
  if (!profiles.includes(profile)) return ["profile (core, payment, notification, web, google)"];
  const issues = new Set();
  const check = (label, validate) => {
    try { validate(); } catch { issues.add(label); }
  };
  function required(key) {
    const value = env[key]?.trim();
    if (!value || placeholder.test(value)) issues.add(key);
  }
  function endpoint(key, paths) {
    const url = URL.parse(env[key] ?? "");
    if (!url || url.protocol !== "https:" || !publicHost(url.hostname) || url.username || url.password ||
        !paths.some(path => normalizeEndpoint(key, env[key]) === url.origin + path)) issues.add(key);
  }
  function secret(key) {
    required(key);
    if (env[key]?.trim() !== env[key] || env[key]?.length < 32) issues.add(key);
    check(key, () => readServiceSecret(env, key));
  }
  function keyPair(name, privateKey = false) {
    if (env[name] && env[name + "_FILE"]) issues.add(name);
    check(name, () => {
      if (privateKey) return readServiceKey(env, name, true);
      const file = env[name + "_FILE"];
      const pem = env[name] || (file && readFileSync(file, "utf8"));
      // createPublicKey also accepts private material. Check the same bytes we parse.
      if (/PRIVATE KEY/.test(pem) || (file && pem.includes("\\n"))) throw new Error();
      return readServiceKey({ [name]: pem }, name);
    });
  }
  if (hasPrivateFrontendVariable(env)) issues.add("private VITE variable");
  if (profile === "web") {
    if (env.VITE_DATA_SOURCE && env.VITE_DATA_SOURCE !== "api") issues.add("VITE_DATA_SOURCE");
    if (env.VITE_API_BASE_URL && env.VITE_API_BASE_URL !== "/api/v1") issues.add("VITE_API_BASE_URL");
    const seatWsUrl = parseSeatWebSocketUrl(env.VITE_SEAT_WS_URL, { secure: true });
    if (env.VITE_SEAT_WS_URL && (!seatWsUrl || !publicHost(seatWsUrl.hostname))) issues.add("VITE_SEAT_WS_URL");
    check("Vercel page and API rewrites", () => {
      const config = webConfig ?? createVercelConfig(env.CORE_API_ORIGIN);
      const origins = new Set();
      const entries = new Map([
        ["/benchmark/csr/movies/:movieId", "/benchmark-csr.html"],
        ["/((?![sS][hH][aA][rR][eE](?:/|$)).*)", "/index.html"],
      ]);
      const paths = ["/api/v1/:path*", "/benchmark/ssr/:path*", ...entries.keys()];
      if (!Array.isArray(config.rewrites) || config.rewrites.length !== paths.length) throw new Error();
      for (const [index, path] of paths.entries()) {
        const rule = config.rewrites[index];
        if (rule.source !== path || typeof rule.destination !== "string" ||
            Object.keys(rule).some(key => key !== "source" && key !== "destination")) throw new Error();
        if (entries.has(path)) {
          if (rule.destination !== entries.get(path)) throw new Error();
          continue;
        }
        const url = new URL(rule.destination);
        if (url.protocol !== "https:" || !publicHost(url.hostname) || url.username || url.password ||
            url.pathname !== path || rule.destination !== url.origin + path) throw new Error();
        origins.add(url.origin);
      }
      if (origins.size !== 1) throw new Error();
      if (seatWsUrl && !origins.has(seatWsUrl.origin.replace(/^wss:/, "https:"))) issues.add("VITE_SEAT_WS_URL");
    });
    return [...issues];
  }
  if (env.NODE_ENV !== "production") issues.add("NODE_ENV");
  const databaseKey = profile.toUpperCase() + "_DATABASE_URL";
  const urlKey = env[databaseKey] == null ? "DATABASE_URL" : databaseKey;
  if (env.DB_SSL_CA_FILE) {
    check("DB_SSL_CA_FILE", () => {
      const file = env.DB_SSL_CA_FILE;
      if (!statSync(file).isFile() || !readFileSync(file, "utf8").trim()) throw new Error();
    });
  }
  check("database / TLS / port / origin", () => {
    const { database: { url, sslMode } } = readConfig({
      databaseKey, defaultPort: 3000, portKey: profile === "core" ? "API_PORT" : profile.toUpperCase() + "_PORT",
      needsOrigin: profile === "core",
    }, env);
    const user = decodeURIComponent(url.username);
    const role = "cinema_" + profile + "_app";
    const direct = /^db\.[a-z0-9-]+\.supabase\.co$/.test(url.hostname);
    const pool = /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname);
    // openDatabase selects transaction mode only from an explicit URI port.
    if (url.port && url.port !== "5432" && !(pool && url.port === "6543")) issues.add(urlKey);
    if (!url.port && env.PGPORT && env.PGPORT !== "5432") issues.add("PGPORT");
    if (sslMode !== "verify-full" || !url.password || placeholder.test(decodeURIComponent(url.password))
        || !/^\/[\w-]+$/.test(url.pathname) || /_(?:test|local)$/i.test(url.pathname)
        || url.search || url.hash || !(direct && user === role || pool && user.startsWith(role + ".") && /^[a-z0-9-]+$/.test(user.slice(role.length + 1))))
      issues.add(urlKey);
  });
  if (profile === "core") {
    check("SEAT_WS_ENABLED or SEAT_WS_MAX_CONNECTIONS", () => readSeatWebSocketConfig(env, env.WEB_ORIGIN));
    endpoint("WEB_ORIGIN", [""]);
    endpoint("PAYMENT_BASE_URL", ["", "/api/v1"]);
    endpoint("NOTIFICATION_BASE_URL", ["/api/v1"]);
    if (env.COOKIE_SECURE && env.COOKIE_SECURE !== "true") issues.add("COOKIE_SECURE");
    for (const k of ["CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET", "JWT_ACCESS_SECRET"]) required(k);
    check("Core credential, outbox and ticket keys", () => validateCoreSecrets(env));
    check("JWT settings", () => readAccessConfig(env));
    check("Core payment client", () => createPaymentClient({ env, timeoutMs: Number(env.DOWNSTREAM_TIMEOUT_MS || 3000) }));
    check("Core notification client", () => createNotificationClient({ env }));
    keyPair("CORE_SERVICE_PRIVATE_KEY", true);
    keyPair("PAYMENT_SERVICE_PUBLIC_KEY");
  }
  if (profile === "payment") {
    endpoint("CORE_BASE_URL", ["", "/api/v1"]);
    check("webhook endpoint / timeout", () => readWebhookConfig(env));
    keyPair("PAYMENT_SERVICE_PRIVATE_KEY", true);
  }
  if (profile !== "core") keyPair("CORE_SERVICE_PUBLIC_KEY");
  if (profile !== "payment") secret("CORE_TO_NOTIFICATION_API_KEY");
  if (profile !== "notification") {
    // This preflight targets the isolated demo, where both services must opt in.
    if (env.PAYMENT_SIMULATION_ENABLED !== "true") issues.add("PAYMENT_SIMULATION_ENABLED");
    for (const k of ["CORE_TO_PAYMENT_API_KEY", "PAYMENT_TO_CORE_API_KEY", "PAYMENT_WEBHOOK_HMAC_SECRET"]) secret(k);
  }
  if (profile === "notification") {
    endpoint("MAIL_ACTION_ORIGIN", [""]);
    for (const k of ["MAIL_FROM", "RESEND_API_KEY", "MAIL_DEMO_RECIPIENT"]) required(k);
    check("Resend demo settings", () => readMailConfig(env));
    if (!/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(env.MAIL_FROM?.match(/<([^<>]+)>$/)?.[1] ?? env.MAIL_FROM ?? "")
        || /@example\.test/i.test(env.MAIL_FROM)) issues.add("MAIL_FROM");
    if (/@example\.test$/i.test(env.MAIL_DEMO_RECIPIENT)) issues.add("MAIL_DEMO_RECIPIENT");
  }
  return [...issues];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const issues = checkCloud(process.argv[2], process.env);
  if (issues.length) {
    console.error("Missing or invalid configuration: " + issues.join(", "));
    process.exitCode = 1;
  } else console.log("PASS offline demo configuration only. No network, database or mail checks.");
}
