import { createElement as h } from "react";

export const stylesheet = "/benchmark-assets/movie.css";
export const brand = "Starlight Cinema";
export const missing = "Chưa có thông tin";
export const messages = {
  loading: "Đang tải thông tin phim…",
  invalid: "Mã phim không hợp lệ",
  missing: "Không tìm thấy phim",
  unavailable: "Chưa tải được thông tin phim",
};
export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const statusLabels = new Map([
  ["now_showing", "Đang chiếu"],
  ["coming_soon", "Sắp chiếu"],
]);

export function posterSource(raw) {
  if (typeof raw !== "string" || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || !/^[a-z\d.-]+$/i.test(url.hostname)) return null;
  return url.href;
}

// Resolve genre names in the order published by the movie API.
export async function movieGenreNames(ids, readPage) {
  const names = new Map();
  const wanted = new Set(ids);
  const pageSize = 100;
  for (let page = 1; wanted.size; page++) {
    const { items, pagination } = await readPage({ page, pageSize });
    for (const { id, name } of items) {
      if (wanted.delete(id)) names.set(id, name);
    }
    if (page * pageSize >= pagination.total) break;
  }
  return (ids ?? []).map((id) => names.get(id)).filter(Boolean).join(", ");
}

export function movieFacts(movie, genres) {
  return [
    ["Thể loại", genres],
    ["Đạo diễn", movie.director],
    ["Diễn viên", movie.actors],
    ["Khởi chiếu", movie.releaseDate?.split("-").reverse().join("/")],
    ["Quốc gia", movie.country],
    ["Trạng thái", statusLabels.get(movie.status)],
  ];
}

export function MovieBenchmark({ movie, genres, message }) {
  const poster = posterSource(movie?.posterUrl);
  return h("main", { className: "container" },
    h("p", { className: "brand" }, brand),
    movie ? h("article", { className: "film-detail", "data-benchmark-movie": movie.id },
      poster
        ? h("img", { className: "film-cover", src: poster, alt: `Poster phim ${movie.title}`,
          width: 336, height: 504, loading: "lazy", decoding: "async", referrerPolicy: "no-referrer" })
        : h("div", { className: "film-cover placeholder" }, "Chưa có poster"),
      h("div", { className: "film-copy" },
        h("h1", null, movie.title),
        h("div", { className: "film-tags" },
          h("span", null, movie.ageRating || missing),
          h("span", null, movie.durationMinutes ? `${movie.durationMinutes} phút` : missing)),
        h("h2", null, "Mô tả"),
        h("dl", null, movieFacts(movie, genres).map(([label, value]) =>
          h("div", { key: label }, h("dt", null, label), h("dd", null, value || missing)))),
        h("h2", null, "Nội dung phim"),
        h("p", { "data-benchmark-synopsis": "" }, movie.synopsis?.trim() || missing)))
      : h("p", { role: message === messages.loading ? "status" : "alert" }, message));
}
