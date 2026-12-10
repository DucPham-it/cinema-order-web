import { Router } from "express";
import { z } from "zod";
import { AppError, send } from "../../../../../packages/server/http.js";

const uuid = z.string().uuid();
const page = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const searchTerm = z.string().trim().max(100);
const movieFilters = page.extend({
  q: searchTerm.optional(),
  genreId: uuid.optional(),
  status: z.enum(["coming_soon", "now_showing"]).optional(),
});
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const showtimeFilters = page.extend({
  movieId: uuid.optional(),
  cinemaId: uuid.optional(),
  date: z.iso.date().optional(),
  format: z.enum(["2D", "3D", "IMAX"]).optional(),
  fromTime: time.optional(),
  toTime: time.optional(),
}).refine(({ date, fromTime, toTime }) => date || (!fromTime && !toTime), { path: ["date"] })
  .refine(({ fromTime, toTime }) => !fromTime || !toTime || fromTime < toTime, { path: ["toTime"] });
const suggestions = z.object({
  q: searchTerm.min(1),
  pageSize: z.coerce.number().int().min(1).max(20).default(5),
});

export const catalogPaths = [
  "/movies", "/movies/suggestions", "/movies/{movieId}", "/genres", "/cinemas",
  "/cinemas/{cinemaId}/combos", "/showtimes", "/showtimes/{showtimeId}", "/showtimes/{showtimeId}/seats",
];

export const adminCatalogPaths = [
  "/admin/cinemas", "/admin/cinemas/{id}",
  "/admin/auditoriums", "/admin/auditoriums/{id}",
  "/admin/seats", "/admin/seats/{id}",
  "/admin/genres", "/admin/genres/{id}",
  "/admin/movies", "/admin/movies/{id}",
  "/admin/price-rules", "/admin/price-rules/{id}",
  "/admin/combos", "/admin/combos/{id}",
];

function requireResource(resource) {
  if (!resource) throw new AppError(404, "NOT_FOUND", "Không tìm thấy tài nguyên");
  return resource;
}

const cinemaBody = z.object({
  name: z.string().min(1).max(500),
  address: z.string().min(1).max(500),
  status: z.enum(["active", "inactive"]),
});
const auditoriumBody = z.object({
  cinemaId: uuid,
  name: z.string().min(1).max(500),
  status: z.enum(["active", "inactive"]),
});
const seatBody = z.object({
  auditoriumId: uuid,
  rowLabel: z.string().min(1).max(500),
  seatNumber: z.coerce.number().int().min(1).max(2_147_483_647),
  kind: z.enum(["standard", "vip", "couple"]),
  x: z.coerce.number().int().min(0).max(2_147_483_647),
  y: z.coerce.number().int().min(0).max(2_147_483_647),
  isActive: z.boolean(),
  segmentNo: z.coerce.number().int().min(1).max(2_147_483_647),
});
const genreBody = z.object({
  name: z.string().min(1).max(500),
});
const movieBody = z.object({
  title: z.string().min(1).max(500),
  slug: z.string().min(1).max(500),
  synopsis: z.string().min(0).max(10_000),
  posterUrl: z.string().url().nullable(),
  durationMinutes: z.coerce.number().int().min(1).max(2_147_483_647),
  ageRating: z.string().min(1).max(500),
  releaseDate: z.string().date(),
  genreIds: z.array(uuid).default([]),
  status: z.enum(["coming_soon", "now_showing", "archived"]),
  trailerUrl: z.string().url().regex(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/).nullable().optional(),
});
const priceRuleBody = z.object({
  cinemaId: uuid,
  format: z.enum(["2D", "3D", "IMAX"]),
  seatKind: z.enum(["standard", "vip", "couple"]),
  amountVnd: z.coerce.number().int().min(0).max(9_007_199_254_740_991),
  active: z.boolean(),
});
const comboBody = z.object({
  cinemaId: uuid,
  name: z.string().min(1).max(500),
  priceVnd: z.coerce.number().int().min(0).max(9_007_199_254_740_991),
  active: z.boolean(),
});

export function createCatalogRouter(catalog) {
  const router = Router();

  router.get("/movies", async (req, res) => send(res, 200,
    await catalog.listMovies(movieFilters.parse(req.query))));
  router.get("/movies/suggestions", async (req, res) => {
    const { q, pageSize } = suggestions.parse(req.query);
    return send(res, 200, { items: await catalog.suggestMovies(q, pageSize) });
  });
  router.get("/movies/:movieId", async (req, res) => send(res, 200,
    requireResource(await catalog.movieById(uuid.parse(req.params.movieId)))));
  router.get("/genres", async (req, res) => send(res, 200,
    await catalog.listGenres(page.parse(req.query))));
  router.get("/cinemas", async (req, res) => send(res, 200,
    await catalog.listCinemas(page.parse(req.query))));
  router.get("/cinemas/:cinemaId/combos", async (req, res) => send(res, 200,
    requireResource(await catalog.listCombos(uuid.parse(req.params.cinemaId), page.parse(req.query)))));
  router.get("/showtimes", async (req, res) => send(res, 200,
    await catalog.listShowtimes(showtimeFilters.parse(req.query))));
  router.get("/showtimes/:showtimeId", async (req, res) => send(res, 200,
    requireResource(await catalog.showtimeById(uuid.parse(req.params.showtimeId)))));
  router.get("/showtimes/:showtimeId/seats", async (req, res) => {
    const showtime = requireResource(await catalog.showtimeById(uuid.parse(req.params.showtimeId)));
    return send(res, 200, { showtimeId: showtime.id, seats: await catalog.showtimeSeats(showtime) });
  });

  return router;
}

export function createCatalogAdminRouter(catalog) {
  const router = Router();

  /* cinemas */
  router.get("/admin/cinemas", async (req, res) => send(res, 200,
    await catalog.listCinemasAdmin(page.parse(req.query))));
  router.post("/admin/cinemas", async (req, res) => {
    const data = await catalog.createCinema(cinemaBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/cinemas/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getCinemaAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/cinemas/:id", async (req, res) => {
    const data = await catalog.updateCinema(uuid.parse(req.params.id), cinemaBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/cinemas/:id", async (req, res) => {
    const deleted = await catalog.deleteCinema(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* auditoriums */
  router.get("/admin/auditoriums", async (req, res) => send(res, 200,
    await catalog.listAuditoriumsAdmin(page.parse(req.query))));
  router.post("/admin/auditoriums", async (req, res) => {
    const data = await catalog.createAuditorium(auditoriumBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/auditoriums/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getAuditoriumAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/auditoriums/:id", async (req, res) => {
    const data = await catalog.updateAuditorium(uuid.parse(req.params.id), auditoriumBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/auditoriums/:id", async (req, res) => {
    const deleted = await catalog.deleteAuditorium(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* seats */
  router.get("/admin/seats", async (req, res) => send(res, 200,
    await catalog.listSeatsAdmin(page.parse(req.query))));
  router.post("/admin/seats", async (req, res) => {
    const data = await catalog.createSeat(seatBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/seats/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getSeatAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/seats/:id", async (req, res) => {
    const data = await catalog.updateSeat(uuid.parse(req.params.id), seatBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/seats/:id", async (req, res) => {
    const deleted = await catalog.deleteSeat(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* genres */
  router.get("/admin/genres", async (req, res) => send(res, 200,
    await catalog.listGenresAdmin(page.parse(req.query))));
  router.post("/admin/genres", async (req, res) => {
    const data = await catalog.createGenre(genreBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/genres/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getGenreAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/genres/:id", async (req, res) => {
    const data = await catalog.updateGenre(uuid.parse(req.params.id), genreBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/genres/:id", async (req, res) => {
    const deleted = await catalog.deleteGenre(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* movies */
  router.get("/admin/movies", async (req, res) => send(res, 200,
    await catalog.listMoviesAdmin(page.parse(req.query))));
  router.post("/admin/movies", async (req, res) => {
    const data = await catalog.createMovie(movieBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/movies/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getMovieAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/movies/:id", async (req, res) => {
    const data = await catalog.updateMovie(uuid.parse(req.params.id), movieBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/movies/:id", async (req, res) => {
    const deleted = await catalog.deleteMovie(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* price rules */
  router.get("/admin/price-rules", async (req, res) => send(res, 200,
    await catalog.listPriceRulesAdmin(page.parse(req.query))));
  router.post("/admin/price-rules", async (req, res) => {
    const data = await catalog.createPriceRule(priceRuleBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/price-rules/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getPriceRuleAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/price-rules/:id", async (req, res) => {
    const data = await catalog.updatePriceRule(uuid.parse(req.params.id), priceRuleBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/price-rules/:id", async (req, res) => {
    const deleted = await catalog.deletePriceRule(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  /* combos */
  router.get("/admin/combos", async (req, res) => send(res, 200,
    await catalog.listCombosAdmin(page.parse(req.query))));
  router.post("/admin/combos", async (req, res) => {
    const data = await catalog.createCombo(comboBody.parse(req.body));
    return send(res, 201, data, "OK");
  });
  router.get("/admin/combos/:id", async (req, res) => send(res, 200,
    requireResource(await catalog.getComboAdmin(uuid.parse(req.params.id)))));
  router.put("/admin/combos/:id", async (req, res) => {
    const data = await catalog.updateCombo(uuid.parse(req.params.id), comboBody.parse(req.body));
    return send(res, 200, requireResource(data));
  });
  router.delete("/admin/combos/:id", async (req, res) => {
    const deleted = await catalog.deleteCombo(uuid.parse(req.params.id));
    requireResource(deleted);
    return send(res, 200, { id: req.params.id, deleted: true });
  });

  return router;
}

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (character) => entities[character]);
}

export function createShareRouter(catalog, webOrigin) {
  const router = Router();
  router.get("/share/movies/:movieId", async (req, res) => {
    const movie = requireResource(await catalog.movieById(uuid.parse(req.params.movieId)));
    const title = escapeHtml(movie.title);
    const synopsis = escapeHtml(movie.synopsis);
    const href = escapeHtml(`${webOrigin ?? "http://localhost:5173"}/movies/${movie.id}`);

    return res.type("html").send(`<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${synopsis}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${synopsis}">
</head><body><main><h1>${title}</h1><p>${synopsis}</p><a href="${href}">Xem phim và lịch chiếu</a></main></body></html>`);
  });
  return router;
}
