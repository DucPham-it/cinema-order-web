import pg from "pg";
import { migrateWeek3 } from "./w3-migrations.mjs";

const url = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV !== "test" || !url.pathname.endsWith("_test")
    || !["postgres:", "postgresql:"].includes(url.protocol)
    || !["db", "127.0.0.1", "localhost"].includes(url.hostname)) {
  throw new Error("Week 3 runner requires an isolated test database");
}
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  await migrateWeek3(client);
} finally {
  await client.end();
}
