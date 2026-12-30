import { MovieCommentsSection } from "../community/MovieCommentsSection.jsx";
import {
  catalogLabel,
  genreLabel,
  useLanguage,
} from "../../lib/i18n.js";
import { Schedule } from "./schedule.jsx";
import details from "./cinestar-details.json";
import { BookingTimeline } from "../../components/booking-timeline.jsx";
import { useState } from "react";
import { Link, useLoaderData } from "react-router";
import {
  readCatalog,
  usePublicGenres,
} from "./catalog-data.js";

export async function loadMovie({
  request,
  params: { movieId },
}) {
  return {
    movie: await readCatalog(
      "/movies/" + encodeURIComponent(movieId),
      { signal: request.signal }
    ),
  };
}

function Trailer({ title, url }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  const id =
    /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/
      .exec(url ?? "")?.[1];

  if (!id) return null;

  return (
    <section aria-label="Trailer">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? t("Đóng trailer") : t("Xem trailer")}
      </button>

      {open && (
        <>
          <iframe
            className="trailer"
            title={`Trailer ${title}`}
            data-no-translate=""
            allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${id}`}
          />

          <p>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {t("Mở trên YouTube")}
            </a>
          </p>
        </>
      )}
    </section>
  );
}

function MoviePoster({ title, url }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);

  return url && !failed ? (
    <img
      className="film-cover"
      src={url}
      alt={t("Poster phim {title}", { title })}
      onError={() => setFailed(true)}
    />
  ) : (
    <div
      className="film-cover film-cover-placeholder"
      role="img"
      aria-label={t(
        "Chưa có poster cho phim {title}",
        { title }
      )}
    >
      {t("Chưa có poster")}
    </div>
  );
}

export function MoviePage() {
  const { t } = useLanguage();
  const { movie } = useLoaderData();

  const info = details[movie.id] ?? {};
  const posterUrl = movie.posterUrl?.trim();

  const genreIds = !Object.hasOwn(movie, "genreIds")
    ? null
    : Array.isArray(movie.genreIds)
      ? movie.genreIds
      : [];

  const shouldLoadGenres = Boolean(genreIds?.length);
  const genres = usePublicGenres(shouldLoadGenres);
  const missing = t("Chưa có thông tin");

  // Preserve movie order. Only older responses
  // without genreIds use static metadata.
  const apiGenres = genreIds
    ?.map(
      id =>
        genres.data?.find(genre => genre.id === id)?.name
    )
    .filter(Boolean)
    .map(name => genreLabel(name, t))
    .join(", ");

  const genreNames =
    genreIds === null
      ? info.genres
          ?.split(",")
          .map(name => genreLabel(name.trim(), t))
          .join(", ")
      : shouldLoadGenres && genres.isError
        ? t("Chưa tải được thể loại")
        : shouldLoadGenres &&
            !genres.isFetchedAfterMount &&
            genres.isFetching
          ? t("Đang tải thể loại…")
          : apiGenres || missing;

  const facts = [
    ["Thể loại", genreNames],
    ["Đạo diễn", info.director],
    ["Diễn viên", info.actors],
    [
      "Khởi chiếu",
      info.release?.split("-").reverse().join("/"),
    ],
    ...(!info.format ? [["Định dạng"]] : []),
    ...(!info.country ? [["Quốc gia"]] : []),
    ...(!info.language ? [["Ngôn ngữ"]] : []),
  ];

  return (
    <>
      <Link to="/">
        {t("← Danh sách phim")}
      </Link>

      <article className="film-detail">
        <MoviePoster
          key={JSON.stringify([movie.id, posterUrl])}
          title={movie.title}
          url={posterUrl}
        />

        <div className="film-copy">
          <h1 data-no-translate="">
            {movie.title}
          </h1>

          <p className="film-tags">
            {[
              info.format,
              movie.ageRating,
              movie.durationMinutes &&
                t("{minutes} phút", {
                  minutes: movie.durationMinutes,
                }),
              t(catalogLabel(info.country)),
              t(catalogLabel(info.language)),
            ]
              .filter(Boolean)
              .map(tag => (
                <span key={tag}>{tag}</span>
              ))}
          </p>

          <h2>{t("Mô tả")}</h2>

          <dl>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd data-no-translate="">
                  {value || missing}
                </dd>
              </div>
            ))}
          </dl>

          {movie.synopsis && (
            <>
              <h2>{t("Nội dung phim")}</h2>
              <p data-no-translate="">
                {movie.synopsis}
              </p>
            </>
          )}

          <Trailer
            key={movie.id}
            title={movie.title}
            url={movie.trailerUrl}
          />
        </div>
      </article>

      <BookingTimeline />

      <h2>{t("Suất chiếu mở bán")}</h2>

      <Schedule
        key={`schedule-${movie.id}`}
        movieId={movie.id}
      />

      <MovieCommentsSection
        key={`comments-${movie.id}`}
        movieId={movie.id}
      />
    </>
  );
}
