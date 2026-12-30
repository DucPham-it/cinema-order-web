import { DatabaseTaskError } from "./local-database.mjs";

const runtimeRoles = {
  cinema_core_app: "CORE_DB_PASSWORD",
  cinema_payment_app: "PAYMENT_DB_PASSWORD",
  cinema_notification_app: "NOTIFICATION_DB_PASSWORD",
};

export function demoDatabaseUrl(env = process.env) {
  const url = new URL(env.DATABASE_URL ?? "", "file:///");
  if (env.NODE_ENV !== "development" || !["postgres:", "postgresql:"].includes(url.protocol)
    || !["db", "localhost", "127.0.0.1"].includes(url.hostname)
    || url.username !== "demo_owner" || url.pathname !== "/cinema_demo" || !url.password || url.search || url.hash) {
    throw new DatabaseTaskError("Demo runner requires the isolated local cinema_demo database and demo_owner");
  }
  return url;
}

export async function verifyDemoDatabase(client) {
  const { rows: [database] } = await client.query(`
    SELECT current_database() AS name, session_user AS owner, current_setting('is_superuser') = 'on' AS superuser,
      current_setting('server_version_num')::int / 10000 AS version,
      EXISTS (SELECT 1 FROM pg_database WHERE NOT datistemplate
        AND datname NOT IN ('cinema_demo', 'postgres')) AS shared
  `);
  if (database.name !== "cinema_demo" || database.owner !== "demo_owner" || !database.superuser
    || database.version !== 17 || database.shared) {
    throw new DatabaseTaskError("Demo runner requires a dedicated PostgreSQL 17 cluster");
  }
}

export function demoRolePasswords(env = process.env) {
  const entries = Object.entries(runtimeRoles).map(([role, key]) => [role, env[key]]);
  const passwords = entries.map(([, password]) => password);
  if (passwords.some(password => !password?.trim() || Array.from(password).length < 8 || /[\u0000-\u001f\u007f]/.test(password))
    || new Set(passwords).size !== passwords.length) {
    throw new DatabaseTaskError("Set three distinct demo runtime role passwords");
  }
  return entries;
}
