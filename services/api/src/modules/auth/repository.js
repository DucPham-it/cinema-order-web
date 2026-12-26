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
  "google_sub",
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
    },

    async insertCustomer(trx, user) {
      const [created] = await table("users", trx)
        .insert(user)
        .onConflict("email")
        .ignore()
        .returning("id");
      return created;
    },

    lockUserByEmail(trx, email) {
      return table("users", trx)
        .where({ email })
        .forUpdate()
        .first("id", "email", "role", "disabled_at", "email_verified_at");
    },

    findEmailTokenByHash(tokenHash) {
      return table("email_tokens")
        .where({ token_hash: tokenHash })
        .first("id", "user_id", "purpose", "used_at");
    },

    lockEmailTokenById(trx, id) {
      return table("email_tokens", trx)
        .where({ id })
        .forUpdate()
        .first("user_id", "purpose", "token_hash", "expires_at", "used_at");
    },

    insertEmailToken(trx, row) {
      return table("email_tokens", trx).insert(row);
    },

    markEmailTokenUsed(trx, id, now) {
      return table("email_tokens", trx)
        .where({ id })
        .whereNull("used_at")
        .where("expires_at", ">", now)
        .update({ used_at: now });
    },

    invalidateOpenEmailTokens(trx, userId, purpose, now) {
      return table("email_tokens", trx)
        .where({ user_id: userId, purpose })
        .whereNull("used_at")
        .update({ used_at: now });
    },

    setEmailVerified(trx, userId, now) {
      return table("users", trx)
        .where({ id: userId })
        .update({ email_verified_at: now });
    },

    updatePassword(trx, userId, passwordHash) {
      return table("users", trx)
        .where({ id: userId })
        .update({
          password_hash: passwordHash,
          auth_version: trx.raw("auth_version + 1"),
        });
    },

    revokeAllRefreshSessions(trx, userId, now) {
      return table("refresh_sessions", trx)
        .where({ user_id: userId })
        .whereNull("revoked_at")
        .update({ revoked_at: now });
    },

    insertOutboxEvent(trx, event) {
      return table("outbox_events", trx).insert(event);
    },

    lockUserByGoogleSub(trx, googleSub) {
      return table("users", trx)
        .where({ google_sub: googleSub })
        .forUpdate()
        .first(...USER_COLUMNS);
    },

    async insertGoogleCustomer(trx, user) {
      const [created] = await table("users", trx)
        .insert(user)
        .onConflict()
        .ignore()
        .returning("id");

      return created;
    },
    deleteExpiredGoogleChallenges(trx) {
      return table("google_login_challenges", trx)
        .where(
          "expires_at",
          "<=",
          trx.raw("clock_timestamp()"),
        )
        .del();
    },

    insertGoogleChallenge(trx, nonce) {
      return table("google_login_challenges", trx)
        .insert({
          nonce_hash: nonce,
          expires_at: trx.raw(
            "clock_timestamp() + interval '5 minutes'",
          ),
        });
    },

    consumeGoogleChallenge(trx, nonce) {
      return table("google_login_challenges", trx)
        .where({ nonce_hash: nonce })
        .where(
          "expires_at",
          ">",
          trx.raw("clock_timestamp()"),
        )
        .del();
    },
  };
}
