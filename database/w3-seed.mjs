import { readFile } from "node:fs/promises";
import bcrypt from "bcrypt";
import knex from "knex";
import { seedCapturedPayments } from "../services/payment/src/modules/payments/seed.js";
import { seedBookingAndTickets } from "../services/api/src/modules/booking/seed.js";

export async function seedWeek3(url, password) {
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
        const bookingSeed = await seedBookingAndTickets(trx);
        await seedCapturedPayments(trx, bookingSeed);
      } finally {
        await trx.client.releaseConnection(connection);
      }
    });
  } finally {
    await db.destroy();
  }
}
