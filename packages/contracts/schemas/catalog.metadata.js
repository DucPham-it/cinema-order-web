import { z } from "zod";
import { isoDateTimeSchema } from "./booking-tickets.js";
import {
  auditoriumBody, auditoriumFilters, cinemaBody, cinemaFilters, comboBody, genreBody,
  movieBody, movieFilters, operationsShowtimeFilters, page, priceRuleBody, seatBody,
  showtimeBody, showtimeFilters, showtimeStatusBody, suggestions, uuid,
} from "./catalog.js";
import { successResponse } from "./responses.js";

const json = "application/json";
const pagination = z.strictObject({
  page: z.int().min(1).max(1_000_000), pageSize: z.int().min(1).max(100), total: z.int().nonnegative(),
});
const paginated = (item) => z.strictObject({ items: z.array(item), pagination });
const deleted = z.strictObject({ id: uuid, deleted: z.literal(true) });
const identified = (body) => z.strictObject({ id: uuid, ...body.shape });
const cinema = identified(cinemaBody);
const genre = identified(genreBody);
const movie = identified(movieBody.required({ trailerUrl: true }));
const combo = identified(comboBody);
const publicStatus = movieFilters.shape.status.unwrap();
const publicMovie = movie.extend({ status: publicStatus });
const showtime = z.strictObject({
  ...showtimeBody.shape,
  id: uuid, cinemaId: uuid, startsAt: isoDateTimeSchema, endsAt: isoDateTimeSchema,
  status: operationsShowtimeFilters.shape.status.unwrap(),
});
const operationsShowtime = showtime.extend({ auditoriumName: z.string().min(1).max(500) });
const publicShowtimeDetail = showtime.extend({ auditoriumName: z.string().min(1).max(500).optional() });
const showtimeSeat = z.strictObject({
  id: uuid, label: z.string().min(1).max(500),
  ...seatBody.pick({ rowLabel: true, seatNumber: true, segmentNo: true, kind: true, x: true, y: true }).shape,
  status: z.enum(["available", "held", "sold"]), priceVnd: priceRuleBody.shape.amountVnd.nullable(),
});

// Keep the published examples and error responses while sharing validation with Core.
export function catalogModule(baseline) {
  function route(method, path, result, { query, param, body, responseExample } = {}) {
    const previous = baseline.paths[path][method];
    const status = method === "post" ? 201 : 200;
    return {
      method, path,
      operation: { summary: previous.summary, tags: previous.tags },
      parameters: {
        ...(query && { query: query.shape }),
        ...(param && { path: { [param]: uuid } }),
      },
      ...(body && { body, bodyExample: previous.requestBody.content[json].example }),
      retainBaselineErrors: true,
      responses: {
        [status]: successResponse(status, result, responseExample ?? previous.responses[status].content[json].example.data),
      },
    };
  }

  function admin(name, body, query, result = identified(body)) {
    const path = `/admin/${name}`;
    const item = `${path}/{id}`;
    const byId = { param: "id" };
    return [
      route("get", path, paginated(result), { query }),
      route("post", path, result, { body }),
      route("get", item, result, byId),
      route("put", item, result, { ...byId, body }),
      route("delete", item, deleted, byId),
    ];
  }

  const byShowtime = { param: "showtimeId" };
  const withAuditoriumName = (example) => Array.isArray(example?.items)
    ? { ...example, items: example.items.map((item) => ({ ...item, auditoriumName: item.auditoriumName ?? "Phòng 1" })) }
    : { ...example, auditoriumName: example.auditoriumName ?? "Phòng 1" };
  const operationsExample = (path, method) => withAuditoriumName(
    baseline.paths[path][method].responses[method === "post" ? 201 : 200].content[json].example.data,
  );
  return {
    service: "core",
    routes: [
      route("get", "/movies", paginated(publicMovie.pick({ id: true, title: true, posterUrl: true, status: true })), { query: movieFilters }),
      route("get", "/movies/suggestions", z.strictObject({ items: z.array(movie.pick({ id: true, title: true })) }), { query: suggestions }),
      route("get", "/movies/{movieId}", publicMovie, {
        param: "movieId",
        responseExample: {
          ...baseline.paths["/movies/{movieId}"].get.responses[200].content[json].example.data,
          releaseDate: "2026-12-20",
        },
      }),
      route("get", "/genres", paginated(genre), { query: page }),
      route("get", "/cinemas", paginated(cinema.omit({ status: true })), { query: page }),
      route("get", "/cinemas/{cinemaId}/combos", paginated(combo.omit({ cinemaId: true, active: true })), { param: "cinemaId", query: page }),
      route("get", "/showtimes", paginated(showtime), { query: showtimeFilters }),
      route("get", "/showtimes/{showtimeId}", publicShowtimeDetail, byShowtime),
      route("get", "/showtimes/{showtimeId}/seats", z.strictObject({ showtimeId: uuid, seats: z.array(showtimeSeat) }), byShowtime),
      route("get", "/operations/showtimes", paginated(operationsShowtime), {
        query: operationsShowtimeFilters,
        responseExample: operationsExample("/operations/showtimes", "get"),
      }),
      route("post", "/operations/showtimes", operationsShowtime, {
        body: showtimeBody,
        responseExample: operationsExample("/operations/showtimes", "post"),
      }),
      route("put", "/operations/showtimes/{showtimeId}", operationsShowtime, {
        ...byShowtime, body: showtimeBody,
        responseExample: operationsExample("/operations/showtimes/{showtimeId}", "put"),
      }),
      route("delete", "/operations/showtimes/{showtimeId}", deleted, byShowtime),
      route("put", "/operations/showtimes/{showtimeId}/status", operationsShowtime, {
        ...byShowtime, body: showtimeStatusBody,
        responseExample: operationsExample("/operations/showtimes/{showtimeId}/status", "put"),
      }),
      ...admin("cinemas", cinemaBody, page, cinema),
      ...admin("auditoriums", auditoriumBody, cinemaFilters),
      ...admin("seats", seatBody, auditoriumFilters),
      ...admin("genres", genreBody, page, genre),
      ...admin("movies", movieBody, page, movie),
      ...admin("price-rules", priceRuleBody, cinemaFilters),
      ...admin("combos", comboBody, cinemaFilters, combo),
    ],
  };
}
