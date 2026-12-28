import { Router } from "express";
import {
  auditoriumBody, auditoriumFilters, cinemaBody, cinemaFilters, comboBody, genreBody,
  movieBody, movieFilters, page, priceRuleBody, seatBody, showtimeFilters, suggestions, uuid,
} from "../../../../../packages/contracts/schemas/catalog.js";
import { AppError, send } from "../../../../../packages/server/http.js";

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
    await catalog.listAuditoriumsAdmin(cinemaFilters.parse(req.query))));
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
    await catalog.listSeatsAdmin(auditoriumFilters.parse(req.query))));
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
    await catalog.listPriceRulesAdmin(cinemaFilters.parse(req.query))));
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
    await catalog.listCombosAdmin(cinemaFilters.parse(req.query))));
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
    const language = req.query.lang === "en" ? "en" : "vi";
    const linkLabel = language === "en" ? "View movie and showtimes" : "Xem phim và lịch chiếu";
    const title = escapeHtml(movie.title);
    const synopsis = escapeHtml(movie.synopsis);
    const href = escapeHtml(`${webOrigin ?? "http://localhost:5173"}/movies/${movie.id}`);

    return res.type("html").send(`<!doctype html>
<html lang="${language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${synopsis}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${synopsis}">
</head><body><main><h1>${title}</h1><p>${synopsis}</p><a href="${href}">${linkLabel}</a></main></body></html>`);
  });
  return router;
}
