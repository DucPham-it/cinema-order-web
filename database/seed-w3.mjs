import { readFile } from "node:fs/promises";
import bcrypt from "bcrypt";
import knex from "knex";
import { seedBookingAndTickets } from "../services/api/src/modules/booking/seed.js";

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

const load = (name) => readFile(new URL(name, import.meta.url), "utf8");
const starter = await load("seed.sql");
const block = (marker) => {
  const start = starter.indexOf(`-- ${marker} BEGIN`);
  const end = starter.indexOf(`-- ${marker} END`, start + 1);
  if (start < 0 || end < start) throw new Error(`Missing fixture block ${marker}`);
  return starter.slice(start, end);
};
const db = knex({ client: "pg", connection: url.href });
try {
  const passwordHash = await bcrypt.hash(password, 10);
  await db.transaction(async (trx) => {
    const connection = await trx.client.acquireConnection();
    try {
      // Send fixture SQL directly so literal question marks are preserved.
      await connection.query("SET LOCAL search_path = cinema_core, extensions, pg_catalog");
      await connection.query(block("CATALOG VENUES"));
      await connection.query(block("CATALOG SCHEDULE"));
      await connection.query("SELECT set_config('cinema_seed.user_password_hash', $1, true)", [passwordHash]);
      for (const file of ["seed-users.sql", "seed-auth.sql", "seed-notification.sql"]) {
        await connection.query((await load(file)).replace(/^(BEGIN|COMMIT);\s*$/gm, ""));
      }
      const { paymentAttempts } = await seedBookingAndTickets(trx);
      // Seed captured payments before the Core refund worker can claim a cancellation.
      // Reseeding must never reset an already refunded payment to succeeded.
      const captured = paymentAttempts.filter(attempt => attempt.status === "succeeded");
      await trx.withSchema("cinema_payment").table("payments").insert(captured.map(attempt => ({
        id: attempt.external_payment_id,
        booking_ref: attempt.booking_id,
        attempt_ref: attempt.id,
        amount_vnd: attempt.amount_vnd,
        currency: "VND",
        status: attempt.status,
        created_at: attempt.created_at,
        outcome_at: attempt.created_at,
        expires_at: new Date(Date.parse(attempt.created_at) + 300_000),
      }))).onConflict("id").ignore();
    } finally {
      await trx.client.releaseConnection(connection);
    }
  });
} finally {
  await db.destroy();
}
