import { demoDatabaseUrl, verifyDemoDatabase } from "./demo-database.mjs";
import { DatabaseTaskError, reportDatabaseTask, withLocalDatabase } from "./local-database.mjs";
import { seedLocalFixtures } from "./knex-seed.mjs";

await reportDatabaseTask(async () => {
  const url = demoDatabaseUrl();
  const password = process.env.DEMO_SEED_PASSWORD;
  if (!password?.trim() || Array.from(password).length < 8 || Buffer.byteLength(password) > 72) {
    throw new DatabaseTaskError("Set DEMO_SEED_PASSWORD for local demo accounts");
  }
  await withLocalDatabase(url, verifyDemoDatabase, (db, connection) => seedLocalFixtures(db, connection, password));
  console.log("Local demo seed complete");
}, "Local demo seed failed. Check the demo migrations, seed password and fixture keys.");
