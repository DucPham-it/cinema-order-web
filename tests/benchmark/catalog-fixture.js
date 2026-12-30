export const poster = "https://poster.example.test/mock.png?size=large&format=png";
export const movie = {
  id: "08111111-1111-4111-8111-111111111111",
  title: 'Nắng & Mưa <b> "Phim" ' + "d".repeat(85),
  synopsis: "Câu chuyện <b>của phim</b> & tình bạn.",
  posterUrl: poster, ageRating: "T13", durationMinutes: 105, releaseDate: "2026-12-29",
  genreIds: ["a", "b"], status: "now_showing",
};
export const emptyId = "08111111-1111-4111-8111-111111111112";
export const absentId = "08111111-1111-4111-8111-111111111113";
export const failureId = "08111111-1111-4111-8111-111111111114";

export const catalog = {
  async movieById(id) {
    if (id === movie.id) return movie;
    if (id === emptyId) return { id, title: "Phim thiếu chi tiết", posterUrl: "javascript:void(0)" };
    if (id === failureId) throw new Error("Fixture test failure");
  },
  async listGenres({ page, pageSize }) {
    return {
      items: page === 1 ? [{ id: "b", name: "Gia đình" }] : [{ id: "a", name: "Phiêu lưu" }],
      pagination: { page, pageSize, total: 101 },
    };
  },
};
