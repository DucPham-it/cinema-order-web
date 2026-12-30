import { DatabaseTaskError, reportDatabaseTask, testDatabaseUrl, withLocalDatabase } from "./local-database.mjs";
import { seedLocalFixtures } from "./knex-seed.mjs";

await reportDatabaseTask(async () => {
  const url = testDatabaseUrl();
  const password = process.env.TEST_SEED_PASSWORD;
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new DatabaseTaskError("Set TEST_SEED_PASSWORD for local test accounts");
  }
  await withLocalDatabase(url, null, (db, connection) => seedLocalFixtures(db, connection, password));
}, "Local test seed failed. Check the migrations, seed password and fixture keys.");
