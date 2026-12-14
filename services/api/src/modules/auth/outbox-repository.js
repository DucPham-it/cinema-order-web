export function createAuthOutboxRepository(db) {
  const events = (connection = db) => connection.withSchema("cinema_core")
    .table("outbox_events")
    .where({ kind: "notification.send" })
    .whereRaw("payload->>'template' IN (?, ?)", ["verify_email", "reset_password"]);

  return {
    async recover() {
      await events().select("dedup_key", "last_error_code").limit(0);
      return events().where({ status: "processing" }).update({ status: "pending" });
    },

    claim(now, terminalCode) {
      return db.transaction(async (trx) => {
        const job = await events(trx).where({ status: "pending" })
          .where("next_attempt_at", "<=", new Date(now))
          .orderBy(["next_attempt_at", "id"])
          .forUpdate()
          .first();
        if (!job) return null;

        const code = terminalCode(job, now);
        if (code) {
          await events(trx).where({ id: job.id }).update({
            status: "failed",
            last_error_code: code,
            payload: trx.raw("payload - 'envelope'"),
          });
          return { job, code };
        }

        job.attempts += 1;
        await events(trx).where({ id: job.id }).update({
          status: "processing",
          attempts: job.attempts,
        });
        return { job };
      });
    },

    async hasActiveEmailToken(id, purpose) {
      const token = await db.withSchema("cinema_core").table("email_tokens")
        .where({ id, purpose })
        .whereNull("used_at")
        .where("expires_at", ">", db.raw("clock_timestamp()"))
        .first("id");
      return Boolean(token);
    },

    async finish(job, patch) {
      const terminal = patch.status === "sent" || patch.status === "failed";
      const updated = await events().where({ id: job.id, status: "processing", attempts: job.attempts })
        .update({ ...patch, ...(terminal && { payload: db.raw("payload - 'envelope'") }) });
      if (updated !== 1) throw new Error("Auth outbox job no longer claimed");
    },
  };
}
