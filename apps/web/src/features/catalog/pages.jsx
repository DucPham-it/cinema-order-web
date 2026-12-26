import { useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useNavigate } from "react-router";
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

const filterNames = ["cinemaId", "date", "format", "fromTime", "toTime"];

async function loadCinemas(signal) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await read("/cinemas", { signal, params: { page, pageSize: 100 } });
    items.push(...batch.items);
    if (!batch.items.length || page * batch.pagination.pageSize >= batch.pagination.total) return items;
  }
}

export async function loadMovie({ request, params: { movieId } }) {
  const { searchParams } = new URL(request.url);
  const filters = Object.fromEntries(filterNames.filter(key => searchParams.get(key)).map(key => [key, searchParams.get(key)]));
  const page = Number(searchParams.get("page")) || 1;
  const { signal } = request;
  const [movie, showtimes, cinemas] = await Promise.all([
    read("/movies/" + encodeURIComponent(movieId), { signal }),
    read("/showtimes", { signal, params: { movieId, ...filters, page } }),
    loadCinemas(signal),
  ]);
  return { movie, showtimes, cinemas, filters };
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

const showtimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});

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
      {cinemas.map(cinema => <option key={cinema.id} value={cinema.id}>{cinema.name}</option>)}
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
      <h1>{movie.title}</h1>
      <p>{movie.durationMinutes} phút {movie.ageRating && `· ${movie.ageRating}`}</p>
      {movie.synopsis && <p>{movie.synopsis}</p>}
      <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />
      <h2>Suất chiếu mở bán</h2>
      <ShowtimeFilters key={JSON.stringify(filters)} cinemas={cinemas} filters={filters} />
      {navigation.state !== "idle" && <p role="status">Đang tải suất chiếu…</p>}
      {showtimes.items.length ? (
        <ul className="showtimes">
          {showtimes.items.map(({ id, startsAt, format, cinemaId }) => (
            <li key={id}><Link to={`/showtimes/${id}/seats`}>{names.get(cinemaId) ?? "Rạp chưa xác định"} · <time dateTime={startsAt}>{showtimeFormat.format(new Date(startsAt))}</time> · {format} · Chọn ghế</Link></li>
          ))}
        </ul>
      ) : <p>Chưa có suất chiếu mở bán.</p>}
      {pages > 1 && <nav className="pager" aria-label="Phân trang suất chiếu">
        {page > 1 && <Link to={href(page - 1)}>Trang trước</Link>}
        <span>Trang {page}/{pages}</span>
        {page < pages && <Link to={href(page + 1)}>Trang sau</Link>}
      </nav>}
      <a href={`/share/movies/${movie.id}`}>Trang chia sẻ phim</a>
    </>
  );
}
