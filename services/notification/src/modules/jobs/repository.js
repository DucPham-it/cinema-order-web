const jobs = (db) => db.withSchema("cinema_notification").table("notification_jobs");

// Startup only, after the previous process has stopped and before listen().
export async function recoverNotificationJobs(db) {
  await jobs(db).select("last_error_code").limit(0);
  return jobs(db).where({ status: "processing" }).update({ status: "pending" });
}

export function createNotificationRepository(db) {
  return {
    transaction(work) {
      return db.transaction(work);
    },

    async insertAndLock(trx, { key, template, recipient, metadata, time }) {
      await jobs(trx).insert({
        idempotency_key: key,
        template,
        recipient,
        data: metadata,
        status: "pending",
        attempts: 0,
        created_at: time,
        next_attempt_at: time,
      }).onConflict("idempotency_key").ignore();

      const row = await jobs(trx).where({ idempotency_key: key }).forUpdate().first();
      if (!row) throw new Error("Notification job is missing");
      return row;
    },

    async claim(trx, row) {
      const [claimed] = await jobs(trx).where({ id: row.id })
        .update({ status: "processing", attempts: row.attempts + 1 })
        .returning("*");
      return claimed;
    },

    markExhausted(trx, row) {
      return jobs(trx).where({ id: row.id }).update({
        status: "failed",
        last_error_code: row.last_error_code ?? "DELIVERY_RETRY_EXHAUSTED",
      });
    },

    async finish(row, patch) {
      const updated = await jobs(db)
        .where({ id: row.id, status: "processing", attempts: row.attempts })
        .update(patch);
      if (updated !== 1) throw new Error("Notification result could not be recorded");
    },
  };
}
