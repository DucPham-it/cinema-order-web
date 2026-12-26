import { QuickBooking, Schedule } from "./schedule.jsx";
import details from "./cinestar-details.json";
import { BookingTimeline } from "../../components/booking-timeline.jsx";
import { useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";

async function read(path, { signal, params } = {}) {
  try {
    const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
    return data.data;
  } catch (error) {
    if (error.response?.status === 404) throw new Response(null, { status: 404 });
    throw error;
  }
}

export async function loadMovies({ request }) {
  const query = new URL(request.url).searchParams;
  const q = (query.get("q") ?? "").trim();
  const page = Number(query.get("page")) || 1;
  const data = await read("/movies", { signal: request.signal, params: { q, page } });
  return { ...data, q };
}

export async function loadMovie({ request, params: { movieId } }) {
  return { movie: await read("/movies/" + encodeURIComponent(movieId), { signal: request.signal }) };
}

function MovieSearch({ initial }) {
  const [text, setText] = useState(initial);
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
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
    <label htmlFor="movie-search">Tên phim</label>
    <input id="movie-search" name="q" type="search" autoComplete="off" value={text} maxLength={100}
      onChange={event => { setText(event.target.value); setOpen(true); }} />
    <button type="submit">Tìm phim</button>
    {enabled && <div className="suggestions">
      <p role="status">{suggestions.isPending ? "Đang tìm gợi ý…" : suggestions.isError
        ? "Chưa tải được gợi ý. Bạn vẫn có thể tìm phim." : suggestions.data.items.length ? "Gợi ý phim" : "Không có gợi ý."}</p>
      <ul>{suggestions.data?.items.map(item => <li key={item.id}><Link to={"/movies/" + item.id}>{item.title}</Link></li>)}</ul>
    </div>}
  </Form>;
}

function resultsHref(q, page) {
  const query = new URLSearchParams({ page });
  if (q) query.set("q", q);
  return `/?${query}`;
}

export function MoviesPage() {
  const { items, pagination, q } = useLoaderData();
  const navigation = useNavigation();
  const pages = Math.ceil(pagination.total / pagination.pageSize);

  return (
    <>
      <section className="hero-theater">
        <span className="eyebrow">STARLIGHT CINEMA · NOW SHOWING</span>
        <h1>Phim</h1>
        <p>Khám phá các bộ phim đang chiếu, chọn suất chiếu phù hợp và giữ ghế ngay trực tuyến.</p>
      </section>
      <div className="filmstrip" aria-hidden="true">
        {Array.from({ length: 24 }, (_, idx) => <i key={idx} />)}
      </div>
      <QuickBooking />
      <MovieSearch key={q} initial={q} />
      <section aria-label="Kết quả tìm phim" aria-busy={navigation.state !== "idle"}>
        {items.length ? (
          <ul className="movie-grid">
            {items.map((movie) => (
              <li key={movie.id}>
                <h2><Link to={`/movies/${movie.id}`}>{movie.title}</Link></h2>
                {movie.posterUrl && <img src={movie.posterUrl} alt="" loading="lazy" width="160" height="230" />}
              </li>
            ))}
          </ul>
        ) : <p>Không có phim phù hợp.</p>}
      </section>
      {pages > 1 && (
        <nav className="pager" aria-label="Phân trang">
          {pagination.page > 1 && <Link to={resultsHref(q, pagination.page - 1)}>Trang trước</Link>}
          <span>Trang {pagination.page}/{pages}</span>
          {pagination.page < pages && <Link to={resultsHref(q, pagination.page + 1)}>Trang sau</Link>}
        </nav>
      )}
    </>
  );
}

function Trailer({ title, url }) {
  const [open, setOpen] = useState(false);
  const id = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(url ?? "")?.[1];
  if (!id) return null;

  return (
    <section aria-label="Trailer">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Đóng trailer" : "Xem trailer"}
      </button>
      {open && (
        <>
          <iframe className="trailer" title={`Trailer ${title}`} allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${id}`} />
          <p><a href={url} target="_blank" rel="noreferrer">Mở trên YouTube</a></p>
        </>
      )}
    </section>
  );
}

export function MoviePage() {
  const { movie } = useLoaderData();
  const info = details[movie.id] ?? {};
  const facts = [
    ["Thể loại", info.genres], ["Đạo diễn", info.director], ["Diễn viên", info.actors],
    ["Khởi chiếu", info.release?.split("-").reverse().join("/")],
  ];
  return (
    <>
      <Link to="/">← Danh sách phim</Link>
      <article className="film-detail">
        {movie.posterUrl && <img className="film-cover" src={movie.posterUrl} alt={`Poster ${movie.title}`}
          onError={event => { event.currentTarget.hidden = true; }} key={movie.posterUrl} />}
        <div className="film-copy">
          <h1>{movie.title}</h1>
          <p className="film-tags">{[info.format, movie.ageRating, movie.durationMinutes + " phút", info.country, info.language]
            .filter(Boolean).map(tag => <span key={tag}>{tag}</span>)}</p>
          {facts.some(([, value]) => value) && <>
            <h2>Mô tả</h2>
            <dl>{facts.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </>}
          {movie.synopsis && <><h2>Nội dung phim</h2><p>{movie.synopsis}</p></>}
          <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />
        </div>
      </article>
      <BookingTimeline />
      <h2>Suất chiếu mở bán</h2>
      <Schedule key={movie.id} movieId={movie.id} />
      <a href={`/share/movies/${movie.id}`}>Trang chia sẻ phim</a>
    </>
  );
}
