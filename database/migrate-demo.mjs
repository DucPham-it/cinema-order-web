import pg from "pg";
import { demoDatabaseUrl, demoRolePasswords, verifyDemoDatabase } from "./demo-database.mjs";
import { migrateWeek3 } from "./w3-migrations.mjs";

try {
  const url = demoDatabaseUrl();
  const passwords = demoRolePasswords();
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    await verifyDemoDatabase(client);
    await migrateWeek3(client);
    await client.query("BEGIN");
    try {
      for (const [role, password] of passwords) {
        const { rows: [{ command }] } = await client.query(
          "SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', $1::text, $2::text) AS command", [role, password],
        );
        await client.query(command);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    await client.end();
  }
  console.log("Local demo migration and runtime role setup complete");
} catch {
  console.error("Local demo migration failed. Check the isolated database, owner and demo role settings.");
  process.exitCode = 1;
}
