import { MovieCommentsSection } from "../community/MovieCommentsSection.jsx";
import { catalogLabel, genreLabel, useLanguage } from "../../lib/i18n.js";
import { Schedule } from "./schedule.jsx";
import details from "./cinestar-details.json";
import { BookingTimeline } from "../../components/booking-timeline.jsx";
import { useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useSubmit } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { QuickBookForm } from "./quick-book.jsx";
import popcorn from "./popcorn.png";

async function read(path, { signal, params } = {}) {
  try {
    const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
    return data.data;
  } catch (error) {
    if (error.response?.status === 404) throw new Response(null, { status: 404 });
    throw error;
  }
}

const movieTabs = [
  ["now_showing", "Phim đang chiếu"],
  ["coming_soon", "Phim sắp chiếu"],
];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function loadMovies({ request }) {
  const query = new URL(request.url).searchParams;
  const q = (query.get("q") ?? "").trim().slice(0, 100);
  const requestedPage = Number(query.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const status = query.get("status") === "coming_soon" ? "coming_soon" : "now_showing";
  const requestedGenre = query.get("genreId") ?? "";
  const genreId = uuid.test(requestedGenre) ? requestedGenre : "";
  const { signal } = request;
  const listing = read("/movies", { signal, params: { q, page, status, genreId: genreId || undefined } });
  const featured = q ? null : status === "now_showing" && !genreId && page === 1 ? listing
    : read("/movies", { signal, params: { status: "now_showing", page: 1 } }).catch(() => null);
  const [data, featuredData] = await Promise.all([listing, featured]);
  return { ...data, q, status, genreId, featured: featuredData?.items ?? [] };
}

export async function loadMovie({ request, params: { movieId } }) {
  return { movie: await read("/movies/" + encodeURIComponent(movieId), { signal: request.signal }) };
}

function HeroCarousel({ movies }) {
  const { t } = useLanguage();
  const slides = movies.slice(0, 4);
  const [index, setIndex] = useState(0);
  const [focusWithin, setFocusWithin] = useState(false);

  useEffect(() => {
    if (focusWithin || slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setIndex(prev => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(id);
  }, [slides.length, focusWithin]);

  if (!slides.length) return null;
  const safeIndex = index % slides.length;

  return (
    <>
      <div className="now-showing-title">
        <h2>{t("Phim đang chiếu").toUpperCase()}</h2>
      </div>
      <section className="hero-carousel" aria-roledescription={t("Băng chuyền")} aria-label={t("Phim nổi bật đang chiếu")}
        onFocus={() => setFocusWithin(true)}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
        }}
      >
        <div className="hero-slide-viewport">
          <div className="film-track" style={{ "--position": safeIndex }}>
            {slides.map((movie, idx) => {
              const active = idx === safeIndex;
              return (
                <article
                  key={movie.id}
                  className={`film-frame${active ? " active" : ""}`}
                  aria-hidden={!active}
                >
                  <BannerArt
                    key={JSON.stringify([movie.id, movie.posterUrl])}
                    movie={movie}
                  />
                  <div className="banner-shade" />
                  <div className="banner-content">
                    <div className="film-meta">
                      {movie.ageRating && <span className="chip" data-no-translate="">{movie.ageRating}</span>}
                      {movie.durationMinutes && <span>{t("{minutes} phút", { minutes: movie.durationMinutes })}</span>}
                    </div>
                    <h3 data-no-translate="">{movie.title}</h3>
                    <div className="banner-actions">
                      <Link className="btn-primary" to={`/book/${movie.id}`} tabIndex={active ? 0 : -1}>
                        {t("Đặt vé ngay →")}
                      </Link>
                      <Link className="btn-secondary-hero" to={`/movies/${movie.id}`} tabIndex={active ? 0 : -1}>
                        {t("Chi tiết phim")}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        {slides.length > 1 && (
          <div className="hero-navigation">
            <button
              type="button"
              className="hero-control"
              aria-label={t("Phim trước")}
              onClick={() => setIndex((safeIndex - 1 + slides.length) % slides.length)}
            >
              ‹
            </button>
            <div className="hero-dots">
              {slides.map((movie, idx) => (
                <button
                  key={movie.id}
                  type="button"
                  className={idx === safeIndex ? "active" : undefined}
                  aria-label={movie.title}
                  data-no-translate=""
                  aria-pressed={idx === safeIndex}
                  onClick={() => setIndex(idx)}
                />
              ))}
            </div>
            <button
              type="button"
              className="hero-control"
              aria-label={t("Phim tiếp theo")}
              onClick={() => setIndex((safeIndex + 1) % slides.length)}
            >
              ›
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function usePublicGenres(enabled = true) {
  return useQuery({
    queryKey: ["public-genres"],
    queryFn: ({ signal }) => fetchAllItems("/genres", { signal, skipAuth: true }),
    enabled,
    // Refresh on navigation even if another session just renamed a genre.
    staleTime: 0,
  });
}

function BannerArt({ movie }) {
  const posterUrl = movie.posterUrl?.trim();
  const [posterFailed, setPosterFailed] = useState(false);

  if (!posterUrl || posterFailed) {
    return (
      <div className="banner-art">
        <div className="banner-art-fallback" />
      </div>
    );
  }

  return (
    <div className="banner-art banner-art-portrait">
      <img
        className="banner-poster-bg"
        src={posterUrl}
        alt=""
        aria-hidden="true"
      />

      <img
        className="banner-poster-img"
        src={posterUrl}
        alt=""
        onError={() => setPosterFailed(true)}
      />
    </div>
  );
}

function MovieSearch({ initial, status, genreId }) {
  const { t } = useLanguage();
  const [text, setText] = useState(initial);
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const submit = useSubmit();
  const genres = usePublicGenres();
  const loading = genres.isPending || (!genres.isFetchedAfterMount && genres.isFetching);
  const unavailable = loading || genres.isError;
  const options = unavailable ? [] : genres.data ?? [];
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const enabled = open && !!term && term === text.trim();
  const suggestions = useQuery({
    queryKey: ["movie-suggestions", term], enabled,
    queryFn: ({ signal }) => read("/movies/suggestions", { signal, params: { q: term, pageSize: 5 } }),
  });
  return <Form className="search" aria-label={t("Tìm phim")} onSubmit={() => setOpen(false)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key === "Escape" && open) {
        event.preventDefault();
        setOpen(false);
        event.currentTarget.elements.q.focus();
      }
    }}>
    {status === "coming_soon" && <input type="hidden" name="status" value={status} />}
    <div className="movie-search-box">
      <input name="q" type="search" aria-label={t("Tên phim")} autoComplete="off" value={text} maxLength={100}
        placeholder={t("Tìm tên phim...")} onChange={event => { setText(event.target.value); setOpen(true); }} />
      <button type="submit" aria-label={t("Tìm phim")}><span aria-hidden="true">⌕</span></button>
      {enabled && <div className="suggestions">
        <p role="status">{suggestions.isPending ? t("Đang tìm gợi ý…") : suggestions.isError
          ? t("Chưa tải được gợi ý. Bạn vẫn có thể tìm phim.") : suggestions.data.items.length ? t("Gợi ý phim") : t("Không có gợi ý.")}</p>
        <ul>{suggestions.data?.items.map(item => <li key={item.id}><Link to={"/movies/" + item.id} data-no-translate="">{item.title}</Link></li>)}</ul>
      </div>}
    </div>
    {/* Disabled controls are omitted from form submissions. */}
    {unavailable && genreId && <input type="hidden" name="genreId" value={genreId} />}
    <select name="genreId" aria-label={t("Thể loại phim")} value={unavailable ? "" : genreId} disabled={unavailable}
      onChange={event => { setOpen(false); void submit(event.currentTarget.form); }}>
      <option value="">{loading ? t("Đang tải thể loại…") : genres.isError ? t("Chưa tải được thể loại") : t("Tất cả thể loại")}</option>
      {!unavailable && genreId && !options.some(genre => genre.id === genreId) &&
        <option value={genreId}>{t("Thể loại không có trong danh sách")}</option>}
      {options.map(genre => <option key={genre.id} value={genre.id} data-no-translate="">{genreLabel(genre.name, t)}</option>)}
    </select>
  </Form>;
}

function resultsHref({ q, page, status, genreId }) {
  const query = new URLSearchParams();
  if (page > 1) query.set("page", page);
  if (q) query.set("q", q);
  if (status === "coming_soon") query.set("status", status);
  if (genreId) query.set("genreId", genreId);
  return query.size ? `/?${query}` : "/";
}

export function MoviesPage() {
  const { t } = useLanguage();
  const { items, pagination, q, status, genreId, featured } = useLoaderData();
  const navigation = useNavigation();
  const pages = Math.ceil(pagination.total / pagination.pageSize);

  return (
    <>
      {featured.length > 0 && <HeroCarousel movies={featured} />}
      {featured.length > 0 && (
        <div className="quickbook-wrap">
          <QuickBookForm />
        </div>
      )}

      <div className="container movies-section" id="movies">
        <div className="movies-section-head">
          <h1><img src={popcorn} width="56" height="56" alt="" />{t("Phim tại rạp")}</h1>
          <nav className="movie-tabs" aria-label={t("Trạng thái phim")}>
            {movieTabs.map(([value, label]) => (
              <Link key={value} to={resultsHref({ q, status: value, genreId })}
                aria-current={status === value ? "true" : undefined}>{t(label)}</Link>
            ))}
          </nav>
        </div>

        <MovieSearch key={JSON.stringify([q, status])} initial={q} status={status} genreId={genreId} />

        <section aria-label={t("Kết quả tìm phim")} aria-busy={navigation.state !== "idle"}>
          {items.length ? (
            <ul className="movie-grid">
              {items.map(movie => (
                <li key={movie.id}>
                  <h2><Link data-no-translate="" to={`/movies/${movie.id}`}>{movie.title}</Link></h2>
                  <div className="movie-poster-wrap">
                    {movie.posterUrl ? (
                      <img src={movie.posterUrl} alt="" loading="lazy" width="160" height="230" />
                    ) : (
                      <div className="movie-poster-fallback" aria-hidden="true">
                        <span data-no-translate="">{movie.title}</span>
                      </div>
                    )}
                    {movie.ageRating && <span className="movie-badge" data-no-translate="">{movie.ageRating}</span>}
                  </div>
                  <div className="movie-card-body">
                    {(movie.durationMinutes || movie.ageRating) && (
                      <p className="movie-card-meta">
                        {movie.durationMinutes ? t("{minutes} phút", { minutes: movie.durationMinutes }) : null}
                        {movie.durationMinutes && movie.ageRating ? " · " : null}
                        {movie.ageRating && <span data-no-translate="">{movie.ageRating}</span>}
                      </p>
                    )}
                    <Link className={status === "coming_soon" ? "btn-secondary-starlight movie-card-cta" : "btn-primary movie-card-cta"}
                      to={status === "coming_soon"
                      ? `/movies/${movie.id}` : `/book/${movie.id}`}>
                      {status === "coming_soon" ? t("Chi tiết phim") : t("Đặt vé ngay")}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="muted" style={{ textAlign: "center", paddingBlock: "2rem" }}>{t("Không có phim phù hợp.")}</p>}
        </section>

        {pages > 1 && (
          <nav className="pager" aria-label={t("Phân trang")}>
            {pagination.page > 1 && <Link to={resultsHref({ q, status, genreId, page: pagination.page - 1 })}>{t("Trang trước")}</Link>}
            <span>{t("Trang {page}/{last}", { page: pagination.page, last: pages })}</span>
            {pagination.page < pages && <Link to={resultsHref({ q, status, genreId, page: pagination.page + 1 })}>{t("Trang sau")}</Link>}
          </nav>
        )}
      </div>

      <section className="ticket-band">
        <div className="ticket-band-inner">
          <div>
            <h2>{t("Tra cứu vé đã đặt")}</h2>
            <p>{t("Kiểm tra thông tin đơn và vé điện tử bằng mã đặt chỗ.")}</p>
          </div>
          <Link className="btn-gold" to="/lookup">{t("Tra cứu vé →")}</Link>
        </div>
      </section>
    </>
  );
}

function Trailer({ title, url }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const id = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(url ?? "")?.[1];
  if (!id) return null;

  return (
    <section aria-label="Trailer">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? t("Đóng trailer") : t("Xem trailer")}
      </button>
      {open && (
        <>
          <iframe className="trailer" title={`Trailer ${title}`} data-no-translate="" allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${id}`} />
          <p><a href={url} target="_blank" rel="noreferrer">{t("Mở trên YouTube")}</a></p>
        </>
      )}
    </section>
  );
}

function MoviePoster({ title, url }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  return url && !failed
    ? <img className="film-cover" src={url} alt={t("Poster phim {title}", { title })} onError={() => setFailed(true)} />
    : <div className="film-cover film-cover-placeholder" role="img" aria-label={t("Chưa có poster cho phim {title}", { title })}>
      {t("Chưa có poster")}
    </div>;
}

export function MoviePage() {
  const { t, language } = useLanguage();
  const { movie } = useLoaderData();
  const info = details[movie.id] ?? {};
  const posterUrl = movie.posterUrl?.trim();
  const genreIds = !Object.hasOwn(movie, "genreIds") ? null
    : Array.isArray(movie.genreIds) ? movie.genreIds : [];
  const shouldLoadGenres = Boolean(genreIds?.length);
  const genres = usePublicGenres(shouldLoadGenres);
  const missing = t("Chưa có thông tin");
  // Preserve movie order. Only older responses without genreIds use static metadata.
  const apiGenres = genreIds?.map(id => genres.data?.find(genre => genre.id === id)?.name)
    .filter(Boolean).map(name => genreLabel(name, t)).join(", ");
  const genreNames = genreIds === null ? info.genres?.split(",").map(name => genreLabel(name.trim(), t)).join(", ")
    : shouldLoadGenres && genres.isError ? t("Chưa tải được thể loại")
    : shouldLoadGenres && !genres.isFetchedAfterMount && genres.isFetching ? t("Đang tải thể loại…")
    : apiGenres || missing;
  const facts = [
    ["Thể loại", genreNames], ["Đạo diễn", info.director], ["Diễn viên", info.actors],
    ["Khởi chiếu", info.release?.split("-").reverse().join("/")],
    ...(!info.format ? [["Định dạng"]] : []),
    ...(!info.country ? [["Quốc gia"]] : []),
    ...(!info.language ? [["Ngôn ngữ"]] : []),
  ];
  return (
    <>
      <Link to="/">{t("← Danh sách phim")}</Link>
      <article className="film-detail">
        <MoviePoster key={JSON.stringify([movie.id, posterUrl])} title={movie.title} url={posterUrl} />
        <div className="film-copy">
          <h1 data-no-translate="">{movie.title}</h1>
          <p className="film-tags">{[info.format, movie.ageRating, movie.durationMinutes && t("{minutes} phút", { minutes: movie.durationMinutes }), t(catalogLabel(info.country)), t(catalogLabel(info.language))]
            .filter(Boolean).map(tag => <span key={tag}>{tag}</span>)}</p>
          <h2>{t("Mô tả")}</h2>
          <dl>{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd data-no-translate="">{value || missing}</dd></div>)}</dl>
          {movie.synopsis && <><h2>{t("Nội dung phim")}</h2><p data-no-translate="">{movie.synopsis}</p></>}
          <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />
        </div>
      </article>
      <BookingTimeline />
      <h2>{t("Suất chiếu mở bán")}</h2>
      <Schedule key={`schedule-${movie.id}`} movieId={movie.id} />
      <MovieCommentsSection key={`comments-${movie.id}`} movieId={movie.id} />
      <a href={`/share/movies/${movie.id}${language === "en" ? "?lang=en" : ""}`}>{t("Trang chia sẻ phim")}</a>
    </>
  );
}
