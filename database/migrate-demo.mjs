import { demoDatabaseUrl, demoRolePasswords, verifyDemoDatabase } from "./demo-database.mjs";
import { reportDatabaseTask, withLocalDatabase } from "./local-database.mjs";
import { migrateLocalSchema } from "./knex-migrations.mjs";

await reportDatabaseTask(async () => {
  const url = demoDatabaseUrl();
  const passwords = demoRolePasswords();
  await withLocalDatabase(url, verifyDemoDatabase, async (db, connection) => {
    await migrateLocalSchema(db, connection);
    for (const [role, password] of passwords) {
      const { rows: [{ command }] } = await connection.query(
        "SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', $1::text, $2::text) AS command", [role, password],
      );
      await connection.query(command);
    }
  });
  console.log("Local demo migration and runtime role setup complete");
}, "Local demo migration failed. Check the isolated database, owner and demo role settings.");
