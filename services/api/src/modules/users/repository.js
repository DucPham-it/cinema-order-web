export function createUsersRepository(db) {
  return {
    findById(id) {
      return db
        .withSchema("cinema_core")
        .table("users")
        .where({ id })
        .first(
          "id",
          "email",
          "full_name",
          "phone",
          "role",
          "cinema_id",
          "email_verified_at",
          "disabled_at",
          "auth_version",
        );
    },
  };
}