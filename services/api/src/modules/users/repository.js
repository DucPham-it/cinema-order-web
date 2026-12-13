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
  };
}
