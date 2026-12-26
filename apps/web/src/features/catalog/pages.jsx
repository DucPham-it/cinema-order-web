import { useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useNavigate, useSubmit } from "react-router";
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

const filterNames = ["cinemaId", "date", "format", "fromTime", "toTime"];

export async function loadMovie({ request, params: { movieId } }) {
  const { searchParams } = new URL(request.url);
  const filters = Object.fromEntries(filterNames.filter(key => searchParams.get(key)).map(key => [key, searchParams.get(key)]));
  const page = Number(searchParams.get("page")) || 1;
  const { signal } = request;
  const [movie, showtimes, cinemas] = await Promise.all([
    read("/movies/" + encodeURIComponent(movieId), { signal }),
    read("/showtimes", { signal, params: { movieId, ...filters, page } }),
    fetchAllItems("/cinemas", { signal, skipAuth: true, timeout: 20_000 }),
  ]);
  return { movie, showtimes, cinemas, filters };
}

function HeroCarousel({ movies }) {
  const slides = movies.slice(0, 4);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setIndex(prev => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(id);
  }, [slides.length]);

  if (!slides.length) return null;
  const safeIndex = index % slides.length;

  return (
    <>
      <div className="now-showing-title">
        <h2>NOW SHOWING</h2>
      </div>
      <section className="hero-carousel" aria-roledescription="carousel" aria-label="Phim nổi bật đang chiếu">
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
                  <div className="banner-art">
                    {movie.posterUrl ? (
                      <img className="banner-art-img" src={movie.posterUrl} alt="" />
                    ) : (
                      <div className="banner-art-fallback" />
                    )}
                  </div>
                  <div className="banner-shade" />
                  <div className="banner-content">
                    <div className="film-meta">
                      {movie.ageRating && <span className="chip" data-no-translate="">{movie.ageRating}</span>}
                      {movie.durationMinutes && <span>{movie.durationMinutes} phút</span>}
                    </div>
                    <h3 data-no-translate="">{movie.title}</h3>
                    <div className="banner-actions">
                      <Link className="btn-primary" to={`/book/${movie.id}`} tabIndex={active ? 0 : -1}>
                        Đặt vé ngay →
                      </Link>
                      <Link className="btn-secondary-hero" to={`/movies/${movie.id}`} tabIndex={active ? 0 : -1}>
                        Chi tiết phim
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
              aria-label="Phim trước"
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
              aria-label="Phim tiếp theo"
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

function MovieSearch({ initial, status, genreId }) {
  const [text, setText] = useState(initial);
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const submit = useSubmit();
  const genres = useQuery({
    queryKey: ["public-genres"],
    queryFn: ({ signal }) => fetchAllItems("/genres", { signal, skipAuth: true }),
  });
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const enabled = open && !!term && term === text.trim();
  const suggestions = useQuery({
    queryKey: ["movie-suggestions", term], enabled,
    queryFn: ({ signal }) => read("/movies/suggestions", { signal, params: { q: term, pageSize: 5 } }),
  });
  return <Form className="search" aria-label="Tìm phim" onSubmit={() => setOpen(false)}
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
      <input name="q" type="search" aria-label="Tên phim" autoComplete="off" value={text} maxLength={100}
        placeholder="Tìm tên phim..." onChange={event => { setText(event.target.value); setOpen(true); }} />
      <button type="submit" aria-label="Tìm phim"><span aria-hidden="true">⌕</span></button>
      {enabled && <div className="suggestions">
        <p role="status">{suggestions.isPending ? "Đang tìm gợi ý…" : suggestions.isError
          ? "Chưa tải được gợi ý. Bạn vẫn có thể tìm phim." : suggestions.data.items.length ? "Gợi ý phim" : "Không có gợi ý."}</p>
        <ul>{suggestions.data?.items.map(item => <li key={item.id}><Link to={"/movies/" + item.id} data-no-translate="">{item.title}</Link></li>)}</ul>
      </div>}
    </div>
    <select name="genreId" aria-label="Thể loại phim" value={genreId} disabled={genres.isPending || genres.isError}
      onChange={event => { setOpen(false); void submit(event.currentTarget.form); }}>
      <option value="">{genres.isPending ? "Đang tải thể loại…" : genres.isError ? "Chưa tải được thể loại" : "Tất cả thể loại"}</option>
      {genreId && !genres.data?.some(genre => genre.id === genreId) &&
        <option value={genreId}>Thể loại không có trong danh sách</option>}
      {genres.data?.map(genre => <option key={genre.id} value={genre.id} data-no-translate="">{genre.name}</option>)}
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
          <h1><img src={popcorn} width="56" height="56" alt="" />Phim tại rạp</h1>
          <nav className="movie-tabs" aria-label="Trạng thái phim">
            {movieTabs.map(([value, label]) => (
              <Link key={value} to={resultsHref({ q, status: value, genreId })}
                aria-current={status === value ? "true" : undefined}>{label}</Link>
            ))}
          </nav>
        </div>

        <MovieSearch key={q} initial={q} status={status} genreId={genreId} />

        <section aria-label="Kết quả tìm phim" aria-busy={navigation.state !== "idle"}>
          {items.length ? (
            <ul className="movie-grid">
              {items.map(movie => (
                <li key={movie.id}>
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
                    <h2><Link data-no-translate="" to={`/movies/${movie.id}`}>{movie.title}</Link></h2>
                    {(movie.durationMinutes || movie.ageRating) && (
                      <p className="movie-card-meta">
                        {movie.durationMinutes ? `${movie.durationMinutes} phút` : null}
                        {movie.durationMinutes && movie.ageRating ? " · " : null}
                        {movie.ageRating && <span data-no-translate="">{movie.ageRating}</span>}
                      </p>
                    )}
                    <Link className={status === "coming_soon" ? "btn-secondary-starlight movie-card-cta" : "btn-primary movie-card-cta"}
                      to={status === "coming_soon"
                      ? `/movies/${movie.id}` : `/book/${movie.id}`}>
                      {status === "coming_soon" ? "Chi tiết phim" : "Đặt vé ngay"}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="muted" style={{ textAlign: "center", paddingBlock: "2rem" }}>Không có phim phù hợp.</p>}
        </section>

        {pages > 1 && (
          <nav className="pager" aria-label="Phân trang">
            {pagination.page > 1 && <Link to={resultsHref({ q, status, genreId, page: pagination.page - 1 })}>Trang trước</Link>}
            <span>Trang {pagination.page}/{pages}</span>
            {pagination.page < pages && <Link to={resultsHref({ q, status, genreId, page: pagination.page + 1 })}>Trang sau</Link>}
          </nav>
        )}
      </div>

      <section className="ticket-band">
        <div className="ticket-band-inner">
          <div>
            <h2>Tra cứu vé đã đặt</h2>
            <p>Kiểm tra thông tin đơn và vé điện tử bằng mã đặt chỗ.</p>
          </div>
          <Link className="btn-gold" to="/lookup">Tra cứu vé →</Link>
        </div>
      </section>
    </>
  );
}

const showtimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});

function Trailer({ title, url }) {
  const [open, setOpen] = useState(false);
  const id = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(url ?? "")?.[1];
  if (!id) return null;

  return (
    <section aria-label="Trailer" style={{ marginTop: "1rem" }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Đóng trailer" : "Xem trailer"}
      </button>
      {open && (
        <>
          <iframe className="trailer" title={`Trailer ${title}`} data-no-translate="" allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${id}`} />
          <p><a href={url} target="_blank" rel="noreferrer">Mở trên YouTube</a></p>
        </>
      )}
    </section>
  );
}

function ShowtimeFilters({ cinemas, filters }) {
  const navigate = useNavigate();
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { date, fromTime, toTime } = form.elements;
    date.setCustomValidity(!date.value && (fromTime.value || toTime.value) ? "Chọn ngày khi lọc theo giờ." : "");
    toTime.setCustomValidity(fromTime.value && toTime.value && fromTime.value >= toTime.value ? "Giờ kết thúc phải sau giờ bắt đầu." : "");
    if (!form.reportValidity()) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (value) params.set(key, value);
    navigate({ search: params.toString() });
  }
  return <form className="show-filters" aria-label="Lọc suất chiếu" onSubmit={submit} noValidate>
    <label>Rạp<select name="cinemaId" defaultValue={filters.cinemaId}>
      <option value="">Tất cả rạp</option>
      {cinemas.map(cinema => <option key={cinema.id} value={cinema.id} data-no-translate="">{cinema.name}</option>)}
    </select></label>
    <label>Ngày chiếu<input name="date" type="date" defaultValue={filters.date} /></label>
    <label>Định dạng<select name="format" defaultValue={filters.format}>
      <option value="">Tất cả</option><option>2D</option><option>3D</option><option>IMAX</option>
    </select></label>
    <label>Từ giờ<input name="fromTime" type="time" defaultValue={filters.fromTime} /></label>
    <label>Đến giờ<input name="toTime" type="time" defaultValue={filters.toTime} /></label>
    <button type="submit">Lọc suất chiếu</button>
    <button className="reset-filters" type="button" onClick={event => {
      event.currentTarget.form.reset();
      navigate({ search: "" });
    }}>Xóa bộ lọc</button>
  </form>;
}

export function MoviePage() {
  const { movie, showtimes, cinemas, filters } = useLoaderData();
  const { page, pageSize, total } = showtimes.pagination;
  const pages = Math.ceil(total / pageSize);
  const href = number => "?" + new URLSearchParams({ ...filters, page: number });
  const names = new Map(cinemas.map(cinema => [cinema.id, cinema.name]));
  const navigation = useNavigation();
  return (
    <>
      <Link to="/">← Danh sách phim</Link>
      <div className="panel movie-detail-header">
        <div className="movie-poster-wrap" style={{ borderRadius: "0.5rem" }}>
          {movie.posterUrl ? (
            <img src={movie.posterUrl} alt="" width="208" height="300" />
          ) : (
            <div className="movie-poster-fallback" aria-hidden="true">
              <span data-no-translate="">{movie.title}</span>
            </div>
          )}
          {movie.ageRating && <span className="movie-badge" data-no-translate="">{movie.ageRating}</span>}
        </div>
        <div>
          <h1 data-no-translate="">{movie.title}</h1>
          <p className="muted" style={{ fontWeight: 700 }}>
            {movie.durationMinutes} phút {movie.ageRating && <>· <span data-no-translate="">{movie.ageRating}</span></>}
          </p>
          {movie.synopsis && <p data-no-translate="">{movie.synopsis}</p>}
          <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />
        </div>
      </div>

      <h2>Suất chiếu mở bán</h2>
      <ShowtimeFilters key={JSON.stringify(filters)} cinemas={cinemas} filters={filters} />
      {navigation.state !== "idle" && <p role="status">Đang tải suất chiếu…</p>}
      {showtimes.items.length ? (
        <ul className="showtimes">
          {showtimes.items.map(({ id, startsAt, format, cinemaId }) => (
            <li key={id}>
              <Link to={`/showtimes/${id}/seats`}>
                <span>{names.has(cinemaId) ? <span data-no-translate="">{names.get(cinemaId)}</span> : "Rạp chưa xác định"} · <time dateTime={startsAt} data-no-translate="">{showtimeFormat.format(new Date(startsAt))}</time> · <span data-no-translate="">{format}</span></span>
                <span>Chọn ghế →</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Chưa có suất chiếu mở bán.</p>}
      {pages > 1 && <nav className="pager" aria-label="Phân trang suất chiếu">
        {page > 1 && <Link to={href(page - 1)}>Trang trước</Link>}
        <span>Trang {page}/{pages}</span>
        {page < pages && <Link to={href(page + 1)}>Trang sau</Link>}
      </nav>}
      <p style={{ marginTop: "1.25rem" }}>
        <a href={`/share/movies/${movie.id}`}>Trang chia sẻ phim</a>
      </p>
    </>
  );
}
