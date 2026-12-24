import pg from "pg";
import { demoDatabaseUrl, verifyDemoDatabase } from "./demo-database.mjs";
import { seedWeek3 } from "./w3-seed.mjs";

try {
  const url = demoDatabaseUrl();
  const password = process.env.DEMO_SEED_PASSWORD;
  if (!password?.trim() || Array.from(password).length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error("Set DEMO_SEED_PASSWORD for local demo accounts");
  }
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    await verifyDemoDatabase(client);
    const { rows: [{ migrated }] } = await client.query(
      "SELECT EXISTS (SELECT 1 FROM cinema_core.schema_migrations WHERE name = $1) AS migrated", ["005_week3_contract.sql"],
    );
    if (!migrated) throw new Error("Run the demo migrations before seeding");
  } finally {
    await client.end();
  }
  await seedWeek3(url, password);
  console.log("Local demo seed complete");
} catch {
  console.error("Local demo seed failed. Check the demo migration, seed password and fixture keys.");
  process.exitCode = 1;
}
