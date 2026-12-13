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

    findRefreshSessionByHash(tokenHash) {
      return table("refresh_sessions")
        .where({token_hash: tokenHash})
        .select("id",
                "user_id",
                "family_id",
                "expires_at",
                "used_at",
                "revoked_at"
        )
        .first();
    },

    lockRefreshSessionById(trx, id) {
        return table("refresh_sessions", trx)
                .where({id})
                .forUpdate()
                .select(
                "id",
                "user_id",
                "family_id",
                "expires_at",
                "used_at",
                "revoked_at"
                )
                .first();

    },

    markRefreshSessionUsed(trx, id, usedAt) {
        return table("refresh_sessions", trx)
               .update({used_at: usedAt})
               .where({id})
               .whereNull("used_at")
               .whereNull("revoked_at");
    },

    revokeRefreshFamily(trx, familyId, revokedAt) {
        return table("refresh_sessions", trx)
               .where({family_id: familyId})
               .whereNull("revoked_at")
               .update({revoked_at: revokedAt});
    }
  };
}