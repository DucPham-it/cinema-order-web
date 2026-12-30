import { genreLabel, useLanguage } from "../../lib/i18n.js";
import { useCallback, useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useSubmit } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { readCatalog, usePublicGenres } from "./catalog-data.js";
import { QuickBookForm } from "./quick-book.jsx";
import { posterImage } from "./poster-image.js";
import popcorn from "./popcorn.png";

const movieTabs = [
  ["now_showing", "Phim đang chiếu"],
  ["coming_soon", "Phim sắp chiếu"],
];

function HeroCarousel({ movies }) {
  const { t } = useLanguage();
  const slides = movies.slice(0, 4);
  const posterKeys = slides.map(movie => JSON.stringify([movie.id, movie.posterUrl]));
  const [index, setIndex] = useState(0);
  const [focusWithin, setFocusWithin] = useState(false);
  const [loaded, setLoaded] = useState(() => new Set());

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
  const nextIndex = loaded.has(posterKeys[safeIndex]) ? (safeIndex + 1) % slides.length : -1;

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
              const posterKey = posterKeys[idx];
              const posterUrl = movie.posterUrl?.trim();
              return (
                <article
                  key={movie.id}
                  className={`film-frame${posterUrl ? " film-frame-portrait" : ""}${active ? " active" : ""}`}
                  aria-hidden={!active}
                >
                  <BannerArt
                    key={posterKey}
                    url={posterUrl}
                    active={active}
                    requested={active || idx === nextIndex || loaded.has(posterKey)}
                    loaded={loaded.has(posterKey)}
                    onLoad={() => setLoaded(previous => new Set(previous).add(posterKey))}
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

function usePoster(url, hero = false) {
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const image = posterImage(url, { hero, original });
  return {
    image,
    failed: !url || failed,
    onError: () => image.srcSet ? setOriginal(true) : setFailed(true),
  };
}

function BannerArt({ url, active, requested, loaded, onLoad }) {
  const { image, failed, onError } = usePoster(url, true);
  if (failed) {
    return (
      <div className="banner-art">
        <div className="banner-art-fallback" />
      </div>
    );
  }

  const fetchPriority = active ? "high" : "low";
  return <div className="banner-art banner-art-portrait">
    {requested && <>
      <img className="banner-poster-img" alt="" fetchPriority={fetchPriority}
        onLoad={onLoad} onError={onError} {...image} />
      {loaded && <img className="banner-poster-bg" alt="" aria-hidden="true" fetchPriority={fetchPriority} {...image} />}
    </>}
  </div>;
}

function MoviePoster({ movie }) {
  const { image, failed, onError } = usePoster(movie.posterUrl?.trim());
  const [nearViewport, setNearViewport] = useState(typeof IntersectionObserver === "undefined");
  const observe = useCallback(node => {
    if (!node || failed || nearViewport) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setNearViewport(true);
    }, { rootMargin: "300px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [failed, nearViewport]);

  return <div className="movie-poster-wrap" ref={observe}>
    {failed ? (
      <div className="movie-poster-fallback" aria-hidden="true">
        <span data-no-translate="">{movie.title}</span>
      </div>
    ) : nearViewport && (
      <img alt="" loading="lazy" decoding="async" width="160" height="230" onError={onError} {...image} />
    )}
    {movie.ageRating && <span className="movie-badge" data-no-translate="">{movie.ageRating}</span>}
  </div>;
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
    queryFn: ({ signal }) => readCatalog("/movies/suggestions", { signal, params: { q: term, pageSize: 5 } }),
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
                  <MoviePoster key={movie.posterUrl} movie={movie} />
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
