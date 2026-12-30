import { DatabaseTaskError, reportDatabaseTask, testDatabaseUrl, withLocalDatabase } from "./local-database.mjs";
import { seedWeek3 } from "./w3-seed.mjs";

await reportDatabaseTask(async () => {
  const url = testDatabaseUrl();
  const password = process.env.W3_SEED_PASSWORD;
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new DatabaseTaskError("Set W3_SEED_PASSWORD for local test accounts");
  }
  await withLocalDatabase(url, null, (db, connection) => seedWeek3(db, connection, password));
}, "Local test seed failed. Check the migrations, seed password and fixture keys.");
