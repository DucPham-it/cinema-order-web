const USER_COLUMNS = [
  "id",
  "email",
  "password_hash",
  "full_name",
  "phone",
  "role",
  "cinema_id",
  "email_verified_at",
  "disabled_at",
  "auth_version",
];

export function createAuthRepository(db) {
  const table = (name, connection = db) =>
    connection
      .withSchema("cinema_core")
      .table(name);

  return {
    transaction(work) {
      return db.transaction(work);
    },

    findUserByEmail(email) {
      return table("users")
        .where({ email })
        .first(...USER_COLUMNS);
    },

    lockUserById(trx, id) {
      return table("users", trx)
        .where({ id })
        .forUpdate()
        .first(...USER_COLUMNS);
    },

    async currentTime(trx) {
      const result = await trx.raw(
        "SELECT clock_timestamp() AS now",
      );

      return new Date(result.rows[0].now);
    },

    insertRefreshSession(trx, session) {
      return table("refresh_sessions", trx)
        .insert(session);
    },
  };
}