import { reportDatabaseTask, testDatabaseUrl, withLocalDatabase } from "./local-database.mjs";
import { migrateLocalSchema } from "./knex-migrations.mjs";

await reportDatabaseTask(async () => {
  await withLocalDatabase(testDatabaseUrl(), null, migrateLocalSchema);
}, "Local test migration failed. Check the database owner, connectivity and migration metadata.");
