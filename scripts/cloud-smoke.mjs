// No network by default. Only emit fixed labels and numeric HTTP statuses.
import { createVercelConfig } from "../apps/web/vercel-config.mjs";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import pg from "pg";
import { parse } from "yaml";
import { checkCloud, normalizeEndpoint } from "./check-cloud.mjs";

const services = ["core", "payment", "notification"];
const file = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

const paymentKeys = ["PAYMENT_SIMULATION_ENABLED", "CORE_TO_PAYMENT_API_KEY",
  "PAYMENT_TO_CORE_API_KEY", "PAYMENT_WEBHOOK_HMAC_SECRET"];
const external = {
  core: [...paymentKeys, "WEB_ORIGIN", "PAYMENT_BASE_URL", "NOTIFICATION_BASE_URL",
    "JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET",
    "CORE_TO_NOTIFICATION_API_KEY", "CORE_SERVICE_PRIVATE_KEY", "PAYMENT_SERVICE_PUBLIC_KEY"],
  payment: [...paymentKeys, "CORE_BASE_URL", "CORE_SERVICE_PUBLIC_KEY", "PAYMENT_SERVICE_PRIVATE_KEY"],
  notification: ["MAIL_DEMO_RECIPIENT", "MAIL_ACTION_ORIGIN", "RESEND_API_KEY",
    "CORE_TO_NOTIFICATION_API_KEY", "CORE_SERVICE_PUBLIC_KEY"],
};

export function blueprint(config = parse(file("render.yaml"))) {
  const commands = ["npm start", "npm run start:payment", "npm run start:notification"];
  return Array.isArray(config?.services) && config.services.length === 3 && services.every((name, index) => {
    const app = config.services.find(s => s?.name === "cinema-" + name);
    if (app?.type !== "web" || app.plan !== "free" || app.buildCommand !== "npm ci --omit=dev" || app.runtime !== "node" || app.healthCheckPath !== "/health" ||
        app.startCommand !== commands[index] || !Array.isArray(app.envVars) ||
        !app.envVars.every(v => typeof v?.key === "string" && v.key.trim())) return false;
    const vars = new Map(app.envVars.map(v => [v.key, v]));
    const manual = v => v?.sync === false && !("value" in v || "fromService" in v || "generateValue" in v);
    if (!["DATABASE_URL", ...external[name]].every(key => manual(vars.get(key)))) return false;
    if (name === "notification" && (vars.get("MAIL_TRANSPORT")?.value !== "resend" ||
        typeof vars.get("MAIL_FROM")?.value !== "string" || !vars.get("MAIL_FROM").value.trim())) return false;
    return vars.size === app.envVars.length && vars.get("NODE_ENV")?.value === "production" &&
      vars.get("DB_SSL_MODE")?.value === "verify-full" &&
      app.envVars.every(v => !/DATABASE_URL|SECRET|KEY|TOKEN|PASSWORD/.test(v.key) ||
        manual(v));
  });
}

export function isolated(profile, rows) {
  const login = "cinema_" + profile + "_app";
  return services.includes(profile) && rows.length === 9 && rows.every(r => r.login === login) &&
    services.every(role => services.every(schema => {
      const row = rows.find(r => r.role_name === "cinema_" + role + "_app" && r.schema_name === "cinema_" + schema);
      return row?.schema_exists === true && row.schema_create === false && row.schema_usage === (role === schema) &&
        row.any_table_dml === (role === schema) && row.all_business_table_dml === (role === schema);
    }));
}

export async function probeRoles(client, profile) {
  await client.query("BEGIN READ ONLY");
  try {
    const { rows } = await client.query(file("database/verify-w3-roles.sql"));
    return isolated(profile, rows);
  } finally {
    await client.query("ROLLBACK");
  }
}

async function database(profile, env) {
  if (!services.includes(profile) || checkCloud(profile, env).length) return false;
  const url = new URL(env[profile.toUpperCase() + "_DATABASE_URL"] ?? env.DATABASE_URL);
  const client = new pg.Client({
    host: url.hostname, port: Number(url.port || 5432), database: url.pathname.slice(1),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true, ca: env.DB_SSL_CA_FILE ? readFileSync(env.DB_SSL_CA_FILE) : undefined },
    connectionTimeoutMillis: 10000, query_timeout: 10000,
  });
  try {
    await client.connect();
    return await probeRoles(client, profile);
  } finally {
    await client.end();
  }
}

// The shipped Swagger page uses parser-blocking classic scripts. Do not run remote code.
function orderedClassicScript(script) {
  const type = script.getAttribute("type");
  const language = script.getAttribute("language");
  const classic = type === null ? !language || /^javascript$/i.test(language)
    : type === "" || /^[\t\n\f\r ]*(?:application|text)\/javascript[\t\n\f\r ]*$/i.test(type);
  return classic &&
    !script.closest("noscript") &&
    !["async", "defer", "nomodule", "for", "event"].some(attr => script.hasAttribute(attr));
}

const swaggerAssets = [
  ["Bundle", "swagger-ui-bundle.js", "SwaggerUIBundle"],
  ["Preset", "swagger-ui-standalone-preset.js", "SwaggerUIStandalonePreset"],
  ["Init", "swagger-ui-init.js", "SwaggerUIBundle("],
];

function validSuccessResponses(spec, operation, expected) {
  const codes = responses => Object.keys(responses).filter(k => /^2\d\d$/.test(k)).sort();
  const actual = operation?.responses;
  if (!actual || Array.isArray(actual) || typeof actual !== "object") return false;
  const required = codes(expected.responses);
  if (!required.length || required.join() !== codes(actual).join()) return false;
  return required.every(code => {
    let response = actual[code];
    if (response && Object.hasOwn(response, "$ref")) {
      const ref = response.$ref;
      const match = typeof ref === "string" && /^#\/components\/responses\/([\w.-]+)$/.exec(ref);
      if (!match || !Object.hasOwn(spec.components?.responses ?? {}, match[1])) return false;
      response = spec.components.responses[match[1]];
    }
    return typeof response?.description === "string" && !!response.description.trim();
  });
}

export function checkOrigins(env, config = createVercelConfig(env.CORE_API_ORIGIN)) {
  const targets = ["CORE", "PAYMENT", "NOTIFICATION", "WEB"].map(key => {
    const value = env[key + "_ORIGIN"];
    const url = URL.parse(value ?? "");
    const suffix = key === "WEB" ? ".vercel.app" : ".onrender.com";
    if (!url || url.protocol !== "https:" || !url.hostname.endsWith(suffix) ||
        !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(url.hostname.slice(0, -suffix.length)) || url.origin !== value ||
        url.port || url.hostname.startsWith("replace-")) throw new Error("Invalid demo origin");
    return value;
  });
  const [core, payment, notification, web] = targets;
  // Compare only public settings when supplied. Never combine service secrets.
  const allowed = {
    CORE_BASE_URL: [core, core + "/api/v1"],
    PAYMENT_BASE_URL: [payment, payment + "/api/v1"],
    NOTIFICATION_BASE_URL: [notification + "/api/v1"],
    MAIL_ACTION_ORIGIN: [web],
  };
  for (const [name, values] of Object.entries(allowed)) {
    if (env[name] !== undefined && !values.includes(normalizeEndpoint(name, env[name]))) {
      throw new Error("Inconsistent service endpoint");
    }
  }
  // This probe exercises Vercel's same-origin proxy, just like the demo SPA.
  if (env.VITE_API_BASE_URL && env.VITE_API_BASE_URL !== "/api/v1") throw new Error("Expected API proxy");
  if (new Set(targets).size !== 4 || checkCloud("web", env, config).length ||
      config.rewrites[0]?.source !== "/api/v1/:path*" || config.rewrites[1]?.source !== "/share/:path*" ||
      config.rewrites.slice(0, 2).some(r => new URL(r.destination).origin !== core))
    throw new Error("Unexpected rewrites");
  return targets;
}

export async function httpSmoke(env, request = fetch, config = createVercelConfig(env.CORE_API_ORIGIN)) {
  const targets = checkOrigins(env, config);
  const [core, , , web] = targets;
  const statuses = {};
  async function get(label, url, kind = "envelope") {
    const html = kind === "html";
    const r = await request(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
    statuses[label] = r.status;
    const mime = r.headers.get("content-type")?.split(";")[0].trim();
    if (kind === "script") {
      if (r.status !== 200 || !["application/javascript", "text/javascript"].includes(mime))
        throw new Error("Invalid Swagger asset");
      return r.text();
    }
    if (r.status !== 200 || mime !== (html ? "text/html" : "application/json")) throw new Error("HTTP check failed");
    if (html) return r.text();
    const body = await r.json();
    if (kind === "spec") return body;
    if (body.success !== true || body.statusCode !== 200) throw new Error("Invalid envelope");
    return body.data;
  }
  for (const [index, service] of services.entries()) {
    const health = await get(service, targets[index] + "/health");
    if (health.service !== service || health.database !== "ready") throw new Error("Health failed");
  }
  // Only Core and Payment currently publish docs. Runtime paths can be a subset of the registry.
  const { JSDOM, VirtualConsole } = createRequire(new URL("../apps/web/package.json", import.meta.url))("jsdom");
  for (const [service, origin, path, method] of [
    ["core", core, "/movies", "get"],
    ["payment", targets[1], "/internal/payments", "post"],
  ]) {
    const docs = origin + "/docs/";
    const page = await get(service + "Docs", docs, "html");
    const { window } = new JSDOM(page, { url: docs, virtualConsole: new VirtualConsole() });
    try {
      const scripts = Array.from(window.document.scripts);
      // With scripting disabled JSDOM may move content out of head > noscript.
      // Reject that ambiguous markup instead of enabling execution of remote scripts.
      const root = window.document.querySelector("#swagger-ui");
      if (!root || root.closest("noscript") || window.document.head.querySelector("noscript"))
        throw new Error("Missing Swagger UI");
      let previous = -1;
      for (const [label, filename, marker] of swaggerAssets) {
        // Fetch only known paths at the validated service origin, never arbitrary script URLs.
        const asset = docs + filename;
        const index = scripts.findIndex(script => script.src === asset);
        if (index <= previous) throw new Error("Missing Swagger UI asset");
        if (!orderedClassicScript(scripts[index]) || scripts.some((s, i) => i !== index && s.src === asset))
          throw new Error("Invalid Swagger script");
        previous = index;
        const source = await get(service + label, asset, "script");
        if (!source.includes(marker)) throw new Error("Invalid Swagger asset");
      }
    } finally {
      window.close();
    }
    const spec = await get(service + "Spec", origin + "/openapi.json", "spec");
    const expected = JSON.parse(file("contracts/openapi." + service + ".json"));
    const operation = spec?.paths?.[path]?.[method];
    if (spec?.openapi !== expected.openapi || !/^3\.1\.\d+$/.test(spec.openapi) ||
        spec.info?.title !== expected.info.title || spec.info.version !== expected.info.version ||
        operation?.operationId !== expected.paths[path][method].operationId ||
        !validSuccessResponses(spec, operation, expected.paths[path][method]))
      throw new Error("Unexpected service contract");
  }
  if (!(await get("spa", web + "/", "html")).includes('id="root"')) throw new Error("Missing SPA");
  const catalog = await get("catalog", web + "/api/v1/movies");
  // The public list omits synopsis. Check the demo movie's metadata on its share page.
  const id = Array.isArray(catalog.items) && catalog.items[0]?.id;
  if (typeof id !== "string" ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) throw new Error("Missing demo movie");
  const share = await get("share", web + "/share/movies/" + id, "html");
  const { window } = new JSDOM(share, { virtualConsole: new VirtualConsole() });
  try {
    const metadata = key => window.document.head.querySelector('meta[property="og:' + key + '"]')?.content.trim();
    if (!metadata("title") || !metadata("description") ||
        !window.document.querySelector('a[href="' + web + '/movies/' + id + '"]'))
      throw new Error("Invalid share page");
  } finally {
    window.close();
  }
  return statuses;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] ?? "blueprint";
  const report = {
    at: new Date().toISOString(), passed: false,
    check: ["blueprint", "origins", "http", ...services].includes(mode) ? mode : "unknown",
  };
  try {
    report.baseSha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    report.dirty = !!execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim();
    if (mode === "blueprint") report.passed = blueprint();
    else if (mode === "origins") {
      checkOrigins(process.env);
      report.passed = blueprint();
    } else if (mode === "http") {
      report.statuses = await httpSmoke(process.env);
      report.passed = true;
    } else if (services.includes(mode)) report.passed = await database(mode, process.env);
  } catch { /* Driver and HTTP errors may contain private data. */ }
  console.log(JSON.stringify(report));
  if (!report.passed) process.exitCode = 1;
}
