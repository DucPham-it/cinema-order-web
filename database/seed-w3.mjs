import { seedWeek3 } from "./w3-seed.mjs";

const url = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV !== "test" || !url.pathname.endsWith("_test")
    || !["postgres:", "postgresql:"].includes(url.protocol)
    || !["db", "127.0.0.1", "localhost"].includes(url.hostname)) {
  throw new Error("Week 3 seed requires an isolated test database");
}
const password = process.env.W3_SEED_PASSWORD;
if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
  throw new Error("Set W3_SEED_PASSWORD for local test accounts");
}


await seedWeek3(url, password);
