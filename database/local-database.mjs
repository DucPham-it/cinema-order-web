import knex from "knex";

export const runtimeRoles = ["cinema_core_app", "cinema_payment_app", "cinema_notification_app"];

export class DatabaseTaskError extends Error {}

export function testDatabaseUrl(env = process.env) {
  const url = new URL(env.DATABASE_URL ?? "", "file:///");
  if (env.NODE_ENV !== "test" || !["postgres:", "postgresql:"].includes(url.protocol)
    || !["db", "localhost", "127.0.0.1"].includes(url.hostname)
    || !/^\/[a-z0-9_]+_test$/.test(url.pathname) || !url.username || url.search || url.hash) {
    throw new DatabaseTaskError("Week 3 runner requires an isolated local test database");
  }
  return url;
}

export async function withLocalDatabase(url, verify, task) {
  const db = knex({
    client: "pg",
    connection: {
      host: url.hostname,
      port: Number(url.port || 5432),
      database: url.pathname.slice(1),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      ssl: false,
      connectionTimeoutMillis: 5000,
    },
    // Knex migration warnings can contain SQL and bound values.
    log: { warn() {} },
  });
  try {
    return await db.transaction(async trx => {
      const connection = await trx.client.acquireConnection();
      await connection.query("SET LOCAL search_path = pg_catalog");
      const { rows: [info] } = await connection.query(`
        SELECT current_database() AS name, session_user AS owner,
          current_setting('server_version_num')::int / 10000 AS version,
          current_user = session_user AND current_setting('is_superuser') = 'on'
            AND datdba = (SELECT oid FROM pg_roles WHERE rolname = session_user)
            AS privileged
        FROM pg_database WHERE datname = current_database()
      `);
      if (info.name !== url.pathname.slice(1) || info.owner !== decodeURIComponent(url.username)
        || info.version !== 17 || !info.privileged) {
        throw new DatabaseTaskError("Use the owner of an isolated PostgreSQL 17 database");
      }
      if (verify) await verify(connection);
      // The old runner takes this same lock for the life of its session. Keep it
      // through commit so it cannot observe a half-adopted ledger.
      await connection.query("SELECT pg_advisory_xact_lock(37142503)");
      return task(trx, connection);
    });
  } finally {
    await db.destroy();
  }
}

export async function reportDatabaseTask(task, failure) {
  try {
    await task();
  } catch (error) {
    console.error(error instanceof DatabaseTaskError ? error.message : failure);
    process.exitCode = 1;
  }
}
