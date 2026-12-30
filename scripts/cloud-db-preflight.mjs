// Only the explicit "inspect" command connects. Never print connection or driver details.
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";
import pg from "pg";

const services = ["core", "payment", "notification"];
const roles = services.map(s => "cinema_" + s + "_app");
function requireValid(ok) {
  if (!ok) throw new Error("Invalid DB preflight");
}

function target(ref, profile, env) {
  const inspect = profile === "inspect";
  const key = inspect ? "CLOUD_DB_PREFLIGHT_URL" : "DATABASE_URL";
  requireValid(typeof ref === "string" && /^[a-z0-9]{20}$/.test(ref) && env.DB_SSL_MODE === "verify-full" &&
    env.NODE_ENV === "production" && Object.keys(env).every(k =>
      ["NODE_ENV", "DB_SSL_MODE", "DB_SSL_CA_FILE", key].includes(k)));
  const raw = env[key];
  const url = URL.parse(raw);
  requireValid(url && ["postgres:", "postgresql:"].includes(url.protocol) &&
    url.pathname === "/postgres" && !/[?#\s]/.test(raw) && raw.endsWith("/postgres") &&
    /^[^/]+\/\/[^/@]+@[^/@]+\/postgres$/.test(raw));
  const pool = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pooler\.supabase\.com$/.test(url.hostname);
  const user = decodeURIComponent(url.username);
  const role = inspect ? "postgres" : "cinema_" + profile + "_app";
  requireValid(pool ? user === role + "." + ref : url.hostname === "db." + ref + ".supabase.co" && user === role);
  // The runtime driver falls back to PGPORT when the URI omits its port.
  requireValid(url.port || !process.env.PGPORT || process.env.PGPORT === "5432");
  const port = Number(url.port || 5432);
  const password = decodeURIComponent(url.password);
  requireValid((port === 5432 || (!inspect && pool && port === 6543)) &&
    password.trim() && !/\p{Cc}/u.test(password) &&
    !/^(?:<|replace|example|change[-_ ]?me|your[-_]|local-test-only|placeholder|\$\{)/i.test(password.trim()));
  const ca = env.DB_SSL_CA_FILE ? readFileSync(env.DB_SSL_CA_FILE, "utf8") : undefined;
  if (ca !== undefined) requireValid(!ca.includes("PRIVATE KEY") && new X509Certificate(ca).ca);
  return { host: url.hostname, port, user, password, database: "postgres",
    ssl: { rejectUnauthorized: true, ca }, connectionTimeoutMillis: 10000, query_timeout: 10000 };
}

export function checkProfiles(ref, profiles) {
  const passwords = services.map(name => target(ref, name, profiles[name]).password);
  requireValid(new Set(passwords).size === services.length);
}

// Catalog metadata only. Existing objects require an owner review, never automatic DDL.
const inventory = `
  SELECT current_database() = 'postgres' AS expected_db,
         current_setting('server_version_num')::int / 10000 AS major,
         current_setting('transaction_read_only') = 'on' AS readonly,
         (SELECT count(*)::int FROM pg_catalog.pg_namespace WHERE nspname = ANY($1)) AS schemas,
         (SELECT count(*)::int FROM pg_catalog.pg_roles WHERE rolname = ANY($2)) AS roles,
         (SELECT count(*)::int FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n
            ON n.oid = c.relnamespace WHERE n.nspname = ANY($1)
            AND c.relname = 'schema_migrations') AS histories`;

export async function inspect(ref, env, Client = pg.Client) {
  const config = target(ref, "inspect", env);
  const client = new Client(config);
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    try {
      const { rows: [row] } = await client.query(inventory, [services.map(s => "cinema_" + s), roles]);
      requireValid(row.expected_db === true && row.major === 17 && row.readonly === true);
      return row.schemas === 0 && row.roles === 0 && row.histories === 0 ? "empty" : "review";
    } finally {
      await client.query("ROLLBACK");
    }
  } finally {
    await client.end();
  }
}

// DB profiles use one assignment per line. parseEnv alone keeps only the last value.
function load(path) {
  const env = Object.create(null);
  for (const line of readFileSync(path, "utf8").split(/\r\n?|\n/)) {
    if (/^\s*(?:#|$)/.test(line)) continue;
    const entries = Object.entries(parseEnv(line));
    requireValid(entries.length === 1);
    const [[key, value]] = entries;
    requireValid(!Object.hasOwn(env, key));
    env[key] = value;
  }
  return env;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , command, ref, ...paths] = process.argv;
  try {
    if (command === "profiles" && paths.length === 3) {
      checkProfiles(ref, Object.fromEntries(services.map((s, i) => [s, load(paths[i])])));
      console.log("PASS offline DB profiles only");
    } else if (command === "inspect" && paths.length === 1) {
      requireValid(!process.env.PGOPTIONS && !process.env.PGSSLMODE && !process.env.PGSERVICE &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== "0");
      const state = await inspect(ref, load(paths[0]));
      if (state === "review") {
        console.log("STOP existing cinema objects or roles: review with N2");
        process.exitCode = 2;
      } else console.log("PASS PostgreSQL 17 read-only inventory: no cinema schemas or roles");
    } else requireValid(false);
  } catch {
    console.error("FAIL DB preflight: check arguments, profile, TLS and database access");
    process.exitCode = 1;
  }
}
