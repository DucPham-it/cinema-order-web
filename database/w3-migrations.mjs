import { readFile } from "node:fs/promises";

const migrations = [
  "001_init_schema.sql",
  "002_notification_delivery.sql",
  "003_supabase_roles.sql",
  "004_core_auth_version.sql",
  "005_week3_contract.sql",
  "006_google_auth.sql",
  "007_google_login_challenges.sql",
  "008_booking_showtime_snapshot.sql",
  "009_community_posts.sql",
  "010_payment_create_recovery.sql",
  "011_community_moderation.sql",
];

export async function migrateWeek3(client) {
  await client.query("SELECT pg_advisory_lock(37142503)");
  await client.query(`
    CREATE SCHEMA IF NOT EXISTS cinema_core;
    REVOKE ALL ON SCHEMA cinema_core FROM PUBLIC;
    CREATE TABLE IF NOT EXISTS cinema_core.schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  for (const name of migrations) {
    if ((await client.query("SELECT 1 FROM cinema_core.schema_migrations WHERE name = $1", [name])).rowCount) continue;
    // The SQL files can also be executed standalone in psql; the runner owns the transaction here.
    const sql = (await readFile(new URL(name, import.meta.url), "utf8")).replace(/^(BEGIN|COMMIT);\s*$/gm, "");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      if (name === "003_supabase_roles.sql") {
        await client.query("REVOKE ALL ON cinema_core.schema_migrations FROM cinema_core_app");
      }
      await client.query("INSERT INTO cinema_core.schema_migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
}
