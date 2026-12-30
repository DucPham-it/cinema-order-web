import { createHash } from "node:crypto";
import { DatabaseTaskError, runtimeRoles } from "./local-database.mjs";
import { loadSql, migrationSql } from "./local-sql.mjs";
import legacySchemas from "./legacy-schemas.json" with { type: "json" };

export const migrations = [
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
  "012_community_rls_policies.sql",
];

const schemaName = "cinema_migration";
const history = "cinema_migration.knex_migrations";
const lock = "cinema_migration.knex_migrations_lock";
const legacy = "cinema_core.schema_migrations";
const ledgers = [history, lock, legacy];

export async function schemaFingerprint(connection) {
  const { rows: [{ snapshot }] } = await connection.query(await loadSql("legacy-schema.sql"));
  return createHash("sha256").update(snapshot).digest("hex");
}

async function ensurePrivateLedgers(connection) {
  const { rows: [{ exposed }] } = await connection.query(`
    SELECT EXISTS (
      SELECT FROM pg_roles r WHERE r.rolname = ANY($1::text[]) AND (
        r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
        OR EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
        OR has_database_privilege(r.oid, current_database(), 'CREATE')
        OR has_schema_privilege(r.oid, 'cinema_migration', 'USAGE, CREATE')
        OR EXISTS (
          SELECT FROM pg_sequence s JOIN pg_class c ON c.oid = s.seqrelid
          WHERE c.relnamespace = 'cinema_migration'::regnamespace
            AND has_sequence_privilege(r.oid, s.seqrelid, 'USAGE, SELECT, UPDATE')
        )
        OR EXISTS (
          SELECT FROM pg_namespace n WHERE n.nspname IN ('cinema_core', 'cinema_payment', 'cinema_notification')
            AND has_schema_privilege(r.oid, n.oid, 'CREATE')
        )
        OR EXISTS (
          SELECT FROM unnest($2::text[]) AS ledger(name)
          WHERE has_table_privilege(r.oid, to_regclass(ledger.name),
            'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
             OR has_any_column_privilege(r.oid, to_regclass(ledger.name), 'SELECT, INSERT, UPDATE, REFERENCES')
        )
      )
    ) AS exposed
  `, [runtimeRoles, ledgers]);
  if (exposed) throw new DatabaseTaskError("Runtime database roles must be isolated from migration metadata and DDL");
}

function historyError() {
  return new DatabaseTaskError("Local migration history or schema is inconsistent. Verify the schema and ledger before retrying.");
}

async function readHistory(connection) {
  const { rows: [state] } = await connection.query(`
    SELECT to_regclass($1) IS NOT NULL AS legacy,
      to_regclass($2) IS NOT NULL AS history, to_regclass($3) IS NOT NULL AS lock,
      to_regnamespace('cinema_migration') IS NOT NULL AS metadata,
      EXISTS (SELECT FROM pg_namespace
        WHERE nspname IN ('cinema_core', 'cinema_payment', 'cinema_notification', 'extensions')) AS managed
  `, [legacy, history, lock]);

  if (state.metadata !== state.history || state.history !== state.lock
    || (state.managed && !state.legacy) || (state.history && !state.legacy)) throw historyError();

  const applied = state.legacy
    ? (await connection.query(`SELECT name FROM ${legacy} ORDER BY name COLLATE "C"`)).rows.map(row => row.name)
    : [];
  if (applied.some((name, index) => name !== migrations[index])) throw historyError();
  if (state.history) {
    const { rows } = await connection.query(`SELECT name FROM ${history} ORDER BY id`);
    const { rows: locks } = await connection.query(`SELECT is_locked FROM ${lock}`);
    if (rows.length !== applied.length || rows.some((row, index) => row.name !== applied[index])
      || locks.length !== 1 || locks[0].is_locked !== 0) throw historyError();
  }
  return { ...state, applied };
}

export async function migrateLocalSchema(db, connection) {
  const state = await readHistory(connection);
  if (!state.history) {
    if (state.legacy && await schemaFingerprint(connection) !== legacySchemas[state.applied.length]) {
      throw historyError();
    }
    await connection.query(`
      CREATE SCHEMA cinema_migration;
      REVOKE ALL ON SCHEMA cinema_migration FROM PUBLIC;
    `);
  }
  if (!state.legacy) {
    await connection.query(`
      CREATE SCHEMA cinema_core;
      REVOKE ALL ON SCHEMA cinema_core FROM PUBLIC;
      CREATE TABLE cinema_core.schema_migrations (
        name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);
  }

  const adopted = new Set(state.history ? [] : state.applied);
  const migrationSource = {
    getMigrations: async () => migrations,
    getMigrationName: name => name,
    getMigration(name) {
      return {
        async up(trx) {
          if (adopted.has(name)) return;
          const native = await trx.client.acquireConnection();
          try {
            await native.query(await migrationSql(name));
            await native.query("SET LOCAL search_path = pg_catalog");
            if (name === "003_supabase_roles.sql") {
              await native.query(`REVOKE ALL ON ${legacy} FROM cinema_core_app`);
            }
            await native.query(`INSERT INTO ${legacy} (name) VALUES ($1)`, [name]);
          } catch {
            throw new DatabaseTaskError(`Migration ${name} failed. Its changes were rolled back.`);
          }
        },
        async down() {
          throw new DatabaseTaskError("Historical SQL migrations are forward-only");
        },
      };
    },
  };

  const [, completed] = await db.migrate.latest({ schemaName, migrationSource });
  await ensurePrivateLedgers(connection);
  return { adopted: [...adopted], applied: completed.filter(name => !adopted.has(name)) };
}

export async function requireMigrations(connection) {
  const state = await readHistory(connection);
  if (!state.history || state.applied.length !== migrations.length) {
    throw new DatabaseTaskError("Run the local Knex migrations before seeding");
  }
  await ensurePrivateLedgers(connection);
}
