import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { test } from "node:test";
import { Client } from "pg";
import { seedEnv } from "../scripts/lib/test-env.mjs";
import { testDatabaseUrl, withLocalDatabase, runtimeRoles } from "../database/local-database.mjs";
import { migrateLocalSchema, migrations, schemaFingerprint } from "../database/knex-migrations.mjs";
import { loadSql, withoutTransaction } from "../database/local-sql.mjs";
import legacySchemas from "../database/legacy-schemas.json" with { type: "json" };

const runners = ["migrate-test", "seed-test", "migrate-demo", "seed-demo"];
const exec = promisify(execFile);

test("isolated migration and seed entry points reject unsafe settings without exposing credentials", () => {
  for (const script of runners) {
    for (const [NODE_ENV, target] of [
      ["production", "localhost/cinema_w2_test"],
      ["test", "project.supabase.co/cinema_w2_test"],
      ["development", "project.supabase.co/cinema_demo"],
      ["test", "127.0.0.1/cinema_demo"],
      ["test", "127.0.0.1/cinema_w2_test?host=project.supabase.co"],
      ["development", "127.0.0.1/cinema_demo?host=project.supabase.co"],
    ]) {
      const password = randomUUID();
      const result = spawnSync(process.execPath, [`database/${script}.mjs`], {
        env: { ...process.env, NODE_ENV, DATABASE_URL: `postgresql://demo_owner:${password}@${target}` },
        encoding: "utf8",
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /isolated|Local demo .* failed/);
      assert.equal((result.stderr + result.stdout).includes(password), false);
    }
  }
});

test("SQL adapter removes wrapper boundaries and retains transaction words and question marks inside literals", () => {
  const sql = "SELECT '?', $$\nBEGIN;\nCOMMIT;\n$$;\nSELECT '{}'::jsonb ? 'key';";
  assert.equal(withoutTransaction(`-- header\r\nBEGIN;\r\n${sql}\r\nCOMMIT;\r\n`), "-- header\r\n" + sql + "\r\n");
});

async function connect(url) {
  const client = new Client({ connectionString: url.href, connectionTimeoutMillis: 5000 });
  await client.connect();
  await client.query("SET search_path = pg_catalog");
  return client;
}

// Fixture for the previous pg runner, including its session lock and per-file ledger.
async function initializeLegacy(client) {
  await client.query(`
    CREATE SCHEMA cinema_core;
    REVOKE ALL ON SCHEMA cinema_core FROM PUBLIC;
    CREATE TABLE cinema_core.schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

async function applyLegacy(client, name) {
  const sql = (await loadSql(name)).replace(/^(BEGIN|COMMIT);\s*$/gm, "");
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

const fixtureTables = [
  "cinema_core.users", "cinema_core.movies", "cinema_core.seats", "cinema_core.showtimes",
  "cinema_core.bookings", "cinema_payment.payments", "cinema_core.tickets", "cinema_notification.notification_jobs",
];

async function fixtureIds(client) {
  const ids = {};
  for (const table of fixtureTables) {
    const { rows } = await client.query(`SELECT id FROM ${table} ORDER BY id`);
    ids[table] = rows.map(row => row.id);
  }
  return ids;
}

const extraMovie = "00000000-0000-4000-8000-000000000123";
async function insertExtraMovie(client) {
  await client.query(`
    INSERT INTO cinema_core.movies (id, title, slug, synopsis, duration_minutes, age_rating, release_date, status)
    VALUES ($1, 'Nonfixture', 'nonfixture', 'Retained data', 90, 'P', '2025-01-01', 'archived')
  `, [extraMovie]);
}

const testTarget = process.env.KNEX_TEST_DATABASE_URL;
test("PostgreSQL 17 Knex migration and seed compatibility", {
  skip: !testTarget && "set KNEX_TEST_DATABASE_URL to an isolated PostgreSQL 17 owner URL",
  timeout: 60000,
}, async t => {
  const base = testDatabaseUrl({ NODE_ENV: "test", DATABASE_URL: testTarget });
  // Verify the dedicated test target before creating any databases on its cluster.
  await withLocalDatabase(base, null, async () => {});
  const admin = await connect(base);
  t.after(() => admin.end());

  async function database(t) {
    const name = `knex_${randomUUID().replaceAll("-", "")}_test`;
    await admin.query(`CREATE DATABASE ${name} TEMPLATE template0`);
    const url = new URL(base);
    url.pathname = name;
    const client = await connect(url);
    t.after(async () => {
      await client.end();
      await admin.query(`DROP DATABASE ${name}`);
    });
    return { client, url };
  }

  const migrate = url => withLocalDatabase(url, null, migrateLocalSchema);
  const fixtureEnv = seedEnv();
  const run = (script, url, settings = {}) => exec(process.execPath, [`database/${script}.mjs`], {
    env: { ...process.env, ...fixtureEnv, NODE_ENV: "test", DATABASE_URL: url.href, ...settings },
  });

  await t.test("matches each legacy schema, adopts a complete history, and preserves a business row", async t => {
    const { client, url } = await database(t);
    await initializeLegacy(client);
    const fingerprints = [await schemaFingerprint(client)];
    for (const name of migrations) {
      await applyLegacy(client, name);
      fingerprints.push(await schemaFingerprint(client));
    }
    assert.deepEqual(fingerprints, legacySchemas);
    await insertExtraMovie(client);
    const before = await client.query("SELECT * FROM cinema_core.schema_migrations ORDER BY name");
    assert.deepEqual(await migrate(url), { adopted: migrations, applied: [] });
    assert.deepEqual(await migrate(url), { adopted: [], applied: [] });
    assert.equal(await schemaFingerprint(client), fingerprints.at(-1));
    assert.deepEqual((await client.query("SELECT * FROM cinema_core.schema_migrations ORDER BY name")).rows, before.rows);
    assert.equal((await client.query("SELECT FROM cinema_core.movies WHERE id = $1", [extraMovie])).rowCount, 1);
  });

  await t.test("fresh CLI migration and seed are repeatable, preserve fixture IDs and rollback seed failures", async t => {
    const { client, url } = await database(t);
    await run("migrate-test", url);
    assert.equal(await schemaFingerprint(client), legacySchemas.at(-1));
    assert.deepEqual(await migrate(url), { adopted: [], applied: [] });
    await insertExtraMovie(client);

    // Fail at the last seed module, after catalog, accounts, bookings and tickets.
    await client.query("ALTER TABLE cinema_payment.payments ADD CONSTRAINT reject_seeds CHECK (false)");
    await assert.rejects(run("seed-test", url), error => {
      assert.match(error.stderr, /Local test seed failed/);
      for (const secret of Object.values(fixtureEnv)) assert.equal(error.stderr.includes(secret), false);
      return true;
    });
    const rolledBack = await fixtureIds(client);
    for (const table of fixtureTables) assert.deepEqual(rolledBack[table], table === "cinema_core.movies" ? [extraMovie] : []);
    await client.query("ALTER TABLE cinema_payment.payments DROP CONSTRAINT reject_seeds");

    await run("seed-test", url);
    const ids = await fixtureIds(client);
    assert.equal(ids["cinema_core.users"].length, 7);
    assert.equal(ids["cinema_core.movies"].length, 6);
    assert.equal(ids["cinema_core.bookings"].length, 8);
    assert.equal(ids["cinema_core.tickets"].length, 5);
    assert.equal(ids["cinema_payment.payments"].length, 3);
    assert.ok(ids["cinema_core.movies"].includes(extraMovie));
    assert.ok(ids["cinema_core.seats"].length > 0 && ids["cinema_core.showtimes"].length > 0);
    await run("seed-test", url);
    assert.deepEqual(await fixtureIds(client), ids);

    for (const [index, role] of runtimeRoles.entries()) {
      await client.query(`SET ROLE ${role}`);
      try {
        const { rows } = await client.query(`
          SELECT has_schema_privilege(current_user, schema, 'USAGE') AS usage,
            has_schema_privilege(current_user, schema, 'CREATE') AS ddl
          FROM unnest(ARRAY['cinema_core','cinema_payment','cinema_notification','cinema_migration']) AS schema
        `);
        assert.deepEqual(rows, [0, 1, 2, 3].map(i => ({ usage: i === index, ddl: false })));
        for (const ledger of ["cinema_core.schema_migrations", "cinema_migration.knex_migrations",
          "cinema_migration.knex_migrations_lock"]) {
          await assert.rejects(client.query(`SELECT * FROM ${ledger}`), { code: "42501" });
          await assert.rejects(client.query(`DELETE FROM ${ledger}`), { code: "42501" });
        }
      } finally {
        await client.query("RESET ROLE");
      }
    }
  });

  await t.test("waits for the legacy runner and only runs pending migrations under concurrent Knex invocations", async t => {
    const { client, url } = await database(t);
    await client.query("SELECT pg_advisory_lock(37142503)");
    await initializeLegacy(client);
    for (const name of migrations.slice(0, 7)) await applyLegacy(client, name);
    const concurrent = Promise.all([migrate(url), migrate(url)]);
    try {
      await applyLegacy(client, migrations[7]);
    } finally {
      await client.query("SELECT pg_advisory_unlock(37142503)");
    }
    const results = await concurrent;
    assert.ok(results.some(result => result.adopted.length === 0 && result.applied.length === 0));
    assert.deepEqual(results.find(result => result.adopted.length), {
      adopted: migrations.slice(0, 8), applied: migrations.slice(8),
    });
    assert.equal(await schemaFingerprint(client), legacySchemas.at(-1));
  });

  await t.test("rejects missing, invalid, and schema-inconsistent legacy history", async t => {
    const { client, url } = await database(t);
    await client.query("CREATE SCHEMA cinema_core");
    await assert.rejects(migrate(url), /inconsistent/);
    await client.query("DROP SCHEMA cinema_core");
    await initializeLegacy(client);
    await applyLegacy(client, migrations[0]);
    await client.query("INSERT INTO cinema_core.schema_migrations (name) VALUES ($1)", [migrations[2]]);
    await assert.rejects(migrate(url), /inconsistent/);
    await client.query("DELETE FROM cinema_core.schema_migrations WHERE name = $1", [migrations[2]]);
    await client.query("ALTER TABLE cinema_core.movies ADD COLUMN unexpected text");
    await assert.rejects(migrate(url), /inconsistent/);
    assert.equal((await client.query("SELECT to_regnamespace('cinema_migration') AS schema")).rows[0].schema, null);
  });

  await t.test("rolls back SQL, data, and both histories after a migration fails and can retry", async t => {
    const { client, url } = await database(t);
    await initializeLegacy(client);
    for (const name of migrations.slice(0, 7)) await applyLegacy(client, name);
    await insertExtraMovie(client);
    const before = await schemaFingerprint(client);
    await client.query(`
      CREATE FUNCTION public.fail_snapshot_index() RETURNS event_trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF EXISTS (SELECT FROM pg_event_trigger_ddl_commands() WHERE schema_name = 'cinema_core') THEN
          UPDATE cinema_core.movies SET title = 'Uncommitted migration data';
          RAISE EXCEPTION 'Injected migration failure';
        END IF;
      END $$;
      CREATE EVENT TRIGGER fail_snapshot_index ON ddl_command_end WHEN TAG IN ('CREATE INDEX')
        EXECUTE FUNCTION public.fail_snapshot_index();
    `);
    await assert.rejects(migrate(url), /009_community_posts\.sql failed/);
    assert.equal(await schemaFingerprint(client), before);
    assert.equal((await client.query("SELECT to_regnamespace('cinema_migration') AS schema")).rows[0].schema, null);
    assert.equal((await client.query("SELECT count(*)::int AS count FROM cinema_core.schema_migrations")).rows[0].count, 7);
    const { rows } = await client.query("SELECT title FROM cinema_core.movies WHERE id = $1", [extraMovie]);
    assert.deepEqual(rows, [{ title: "Nonfixture" }]);
    await client.query("DROP EVENT TRIGGER fail_snapshot_index");
    assert.deepEqual(await migrate(url), { adopted: migrations.slice(0, 7), applied: migrations.slice(7) });
  });

  await t.test("enables community RLS policies idempotently and grants cinema_core_app full DML access", async t => {
    const { client, url } = await database(t);
    await run("migrate-test", url);
    await run("seed-test", url);

    // Re-running the standalone RLS SQL when policies already exist must succeed idempotently.
    await client.query(await loadSql("012_community_rls_policies.sql"));

    const { rows: tables } = await client.query(`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'cinema_core'
        AND c.relname IN ('posts', 'post_comments', 'post_reactions')
      ORDER BY c.relname
    `);
    assert.deepEqual(tables, [
      { relname: "post_comments", relrowsecurity: true },
      { relname: "post_reactions", relrowsecurity: true },
      { relname: "posts", relrowsecurity: true },
    ]);

    const { rows: policies } = await client.query(`
      SELECT tablename, policyname, cmd, roles::text[] AS roles
      FROM pg_policies
      WHERE schemaname = 'cinema_core'
        AND tablename IN ('posts', 'post_comments', 'post_reactions')
      ORDER BY tablename, policyname
    `);
    assert.deepEqual(policies, [
      { tablename: "post_comments", policyname: "community_comments_core_access", cmd: "ALL", roles: ["cinema_core_app"] },
      { tablename: "post_reactions", policyname: "community_reactions_core_access", cmd: "ALL", roles: ["cinema_core_app"] },
      { tablename: "posts", policyname: "community_posts_core_access", cmd: "ALL", roles: ["cinema_core_app"] },
    ]);

    const { rows: [user] } = await client.query("SELECT id FROM cinema_core.users ORDER BY id LIMIT 1");
    await client.query("SET ROLE cinema_core_app");
    try {
      const { rows: [post] } = await client.query(
        "INSERT INTO cinema_core.posts (author_id, content) VALUES ($1, 'RLS smoke') RETURNING id",
        [user.id],
      );
      const { rows: [comment] } = await client.query(
        "INSERT INTO cinema_core.post_comments (post_id, author_id, content) VALUES ($1, $2, 'Reply') RETURNING id",
        [post.id, user.id],
      );
      await client.query(
        "INSERT INTO cinema_core.post_reactions (post_id, user_id, type) VALUES ($1, $2, 'like')",
        [post.id, user.id],
      );
      assert.equal((await client.query("SELECT id FROM cinema_core.posts WHERE id = $1", [post.id])).rowCount, 1);
      assert.equal((await client.query("SELECT id FROM cinema_core.post_comments WHERE id = $1", [comment.id])).rowCount, 1);
      await client.query("DELETE FROM cinema_core.post_reactions WHERE post_id = $1 AND user_id = $2", [post.id, user.id]);
      await client.query("DELETE FROM cinema_core.post_comments WHERE id = $1", [comment.id]);
      await client.query("DELETE FROM cinema_core.posts WHERE id = $1", [post.id]);
    } finally {
      await client.query("RESET ROLE");
    }

    // Schema fingerprint must detect missing or altered RLS policy role, USING, or WITH CHECK.
    const expectedFingerprint = legacySchemas.at(-1);
    assert.equal(await schemaFingerprint(client), expectedFingerprint);

    for (const driftSql of [
      "ALTER POLICY community_posts_core_access ON cinema_core.posts TO PUBLIC",
      "ALTER POLICY community_posts_core_access ON cinema_core.posts USING (false)",
      "ALTER POLICY community_posts_core_access ON cinema_core.posts WITH CHECK (false)",
      "DROP POLICY community_posts_core_access ON cinema_core.posts",
    ]) {
      await client.query(driftSql);
      assert.notEqual(await schemaFingerprint(client), expectedFingerprint, `expected fingerprint drift for: ${driftSql}`);
      await client.query(await loadSql("012_community_rls_policies.sql"));
      assert.equal(await schemaFingerprint(client), expectedFingerprint);
    }
  });
});
