import { reportDatabaseTask, testDatabaseUrl, withLocalDatabase } from "./local-database.mjs";
import { migrateWeek3 } from "./w3-migrations.mjs";

await reportDatabaseTask(async () => {
  await withLocalDatabase(testDatabaseUrl(), null, migrateWeek3);
}, "Local test migration failed. Check the database owner, connectivity and migration metadata.");
