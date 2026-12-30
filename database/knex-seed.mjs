import bcrypt from "bcrypt";
import { seedCapturedPayments } from "../services/payment/src/modules/payments/seed.js";
import { seedBookingAndTickets } from "../services/api/src/modules/booking/seed.js";
import { loadSql, withoutTransaction } from "./local-sql.mjs";
import { requireMigrations } from "./knex-migrations.mjs";

export async function seedLocalFixtures(db, connection, password) {
  await requireMigrations(connection);
  const seedSource = {
    getSeeds: async () => ["local-fixtures"],
    getSeed: async () => ({
      async seed(trx) {
        const starter = await loadSql("seed.sql");
        const block = (marker) => {
          const start = starter.indexOf(`-- ${marker} BEGIN`);
          const end = starter.indexOf(`-- ${marker} END`, start + 1);
          if (start < 0 || end < start) throw new Error(`Missing fixture block ${marker}`);
          return starter.slice(start, end);
        };
        const passwordHash = await bcrypt.hash(password, 10);
        const native = await trx.client.acquireConnection();
        // Send fixture SQL directly so literal question marks are preserved.
        await native.query("SET LOCAL search_path = cinema_core, extensions, pg_catalog");
        await native.query(block("CATALOG VENUES"));
        await native.query(block("CATALOG SCHEDULE"));
        await native.query("SELECT set_config('cinema_seed.user_password_hash', $1, true)", [passwordHash]);
        for (const file of ["seed-users.sql", "seed-auth.sql", "seed-notification.sql"]) {
          await native.query(withoutTransaction(await loadSql(file)));
        }
        const bookingSeed = await seedBookingAndTickets(trx);
        await seedCapturedPayments(trx, bookingSeed);
      },
    }),
  };
  return db.seed.run({ seedSource });
}
