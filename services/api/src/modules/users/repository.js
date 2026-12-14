const PROFILE_COLUMNS = [
  "id",
  "email",
  "full_name",
  "phone",
  "role",
  "cinema_id",
  "email_verified_at",
  "disabled_at",
  "auth_version",
];

export function createUsersRepository(db) {
  const users = (connection) => connection.withSchema("cinema_core").table("users");

  return {
    findById(id) {
      return users(db)
        .where({ id })
        .first(...PROFILE_COLUMNS);
    },

    async updateProfile(trx, id, { fullName, phone }) {
      const [updated] = await users(trx)
        .where({ id })
        .update({ full_name: fullName, phone })
        .returning(PROFILE_COLUMNS);
      return updated;
    },

    listUsers({ role, cinemaId, page, pageSize }) {
      // Count and page must reflect the same snapshot, even for an empty page.
      return db.transaction(async (trx) => {
        const query = users(trx);
        if (role) query.where({ role });
        if (cinemaId) query.where({ cinema_id: cinemaId });

        const { total } = await query.clone().count({ total: "*" }).first();
        const rows = await query.select(PROFILE_COLUMNS)
          .orderBy("created_at", "desc")
          .orderBy("id", "asc")
          .limit(pageSize)
          .offset((page - 1) * pageSize);
        return { rows, total: Number(total) };
      }, { isolationLevel: "repeatable read", readOnly: true });
    },

    lockCinema(trx, id) {
      return trx.withSchema("cinema_core").table("cinemas")
        .where({ id })
        .forShare()
        .first("id", "status");
    },

    async insertStaff(trx, row) {
      const [created] = await users(trx)
        .insert(row)
        .onConflict("email")
        .ignore()
        .returning(PROFILE_COLUMNS);
      return created;
    },

    lockAdminTargets(trx, actorId, targetId, includeActiveAdmins) {
      // Lock in a stable order so concurrent Admin edits cannot lock each other in reverse.
      const query = users(trx).whereIn("id", [actorId, targetId]);
      if (includeActiveAdmins) {
        query.orWhere(function () {
          this.where({ role: "admin" }).whereNull("disabled_at");
        });
      }
      return query.select(PROFILE_COLUMNS).orderBy("id").forUpdate();
    },

    async updateAccess(trx, id, { role, cinemaId, disabledAt }) {
      const [updated] = await users(trx)
        .where({ id })
        .update({
          role,
          cinema_id: cinemaId,
          disabled_at: disabledAt,
          auth_version: trx.raw("auth_version + 1"),
        })
        .returning(PROFILE_COLUMNS);
      return updated;
    },
  };
}
