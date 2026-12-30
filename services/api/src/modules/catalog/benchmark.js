import { Router } from "express";
import helmet from "helmet";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { uuid } from "../../../../../packages/contracts/schemas/catalog.js";
import { createIpLimiter } from "../../middleware/http-security.js";
import {
  brand, messages, MovieBenchmark, movieGenreNames, posterSource, stylesheet,
} from "../../../../../packages/movie-benchmark/view.js";

function sendPage(req, res, next, status, props) {
  const { movie } = props;
  const poster = posterSource(movie?.posterUrl);
  const title = movie ? `${movie.title} | ${brand}` : brand;
  const description = movie?.synopsis || "Trang chi tiết phim thử nghiệm của Starlight Cinema.";
  const html = renderToStaticMarkup(h("html", { lang: "vi" },
    h("head", null,
      h("meta", { charSet: "utf-8" }),
      h("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }),
      h("meta", { name: "robots", content: "noindex" }),
      h("meta", { name: "description", content: description }),
      h("title", null, title),
      h("link", { rel: "stylesheet", href: stylesheet })),
    h("body", null, h("div", { id: "benchmark-root" }, h(MovieBenchmark, props)))));

  // Keep Helmet defaults for this page, permitting only the shared font CSS
  // origin and this movie's validated HTTPS poster origin.
  return helmet.contentSecurityPolicy({
    directives: {
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", ...(poster ? [new URL(poster).origin] : [])],
    },
  })(req, res, (error) => {
    if (error) return next(error);
    return res.status(status).type("html").send("<!doctype html>" + html);
  });
}

export function createMovieBenchmarkRouter(catalog) {
  const router = Router();
  // One source check plus up to three SSR requests per benchmark trial.
  const benchmarkLimiter = createIpLimiter(60_000, 120);
  router.get("/benchmark/ssr/movies/:movieId", benchmarkLimiter, async (req, res, next) => {
    const parsed = uuid.safeParse(req.params.movieId);
    if (!parsed.success) return sendPage(req, res, next, 422, { message: messages.invalid });

    let movie;
    let genres;
    try {
      movie = await catalog.movieById(parsed.data);
      if (movie) genres = await movieGenreNames(movie.genreIds, (query) => catalog.listGenres(query));
    } catch (error) {
      req.log?.error({ errorType: error.name, errorCode: error.code }, "Movie benchmark catalog read failed");
      return sendPage(req, res, next, 500, { message: messages.unavailable });
    }
    if (!movie) return sendPage(req, res, next, 404, { message: messages.missing });
    return sendPage(req, res, next, 200, { movie, genres });
  });
  return router;
}
