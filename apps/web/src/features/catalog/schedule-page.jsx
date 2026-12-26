import { useMemo, useState } from "react";
import { Link, useLoaderData } from "react-router";
import { api } from "../../api/client.js";

async function read(path, { signal, params } = {}) {
  const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
  return data.data;
}

export async function loadSchedule({ request }) {
  const { signal } = request;
  const [movies, cinemas, showtimes] = await Promise.all([
    read("/movies", { signal, params: { page: 1, pageSize: 100 } }),
    read("/cinemas", { signal, params: { page: 1, pageSize: 100 } }),
    read("/showtimes", { signal, params: { page: 1, pageSize: 100 } }),
  ]);
  return { movies: movies.items ?? [], cinemas: cinemas.items ?? [], showtimes: showtimes.items ?? [] };
}

const dateKeyFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

const dateLabelFormat = new Intl.DateTimeFormat("vi-VN", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});

const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Ho_Chi_Minh",
});

export function SchedulePage() {
  const { movies, cinemas, showtimes } = useLoaderData();
  const [cinemaId, setCinemaId] = useState("");
  const [date, setDate] = useState("");
  const [movieId, setMovieId] = useState("");
  const [format, setFormat] = useState("");

  const cinemaNames = useMemo(() => new Map(cinemas.map(c => [c.id, c.name])), [cinemas]);
  const movieMap = useMemo(() => new Map(movies.map(m => [m.id, m])), [movies]);

  const dateOptions = useMemo(() => {
    const map = new Map();
    for (const st of showtimes) {
      const d = new Date(st.startsAt);
      const key = dateKeyFormat.format(d);
      if (!map.has(key)) map.set(key, dateLabelFormat.format(d));
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [showtimes]);

  const grouped = useMemo(() => {
    const filtered = showtimes.filter(st => {
      if (cinemaId && st.cinemaId !== cinemaId) return false;
      if (movieId && st.movieId !== movieId) return false;
      if (format && st.format !== format) return false;
      if (date && dateKeyFormat.format(new Date(st.startsAt)) !== date) return false;
      return true;
    });

    const byMovie = new Map();
    for (const st of filtered) {
      if (!byMovie.has(st.movieId)) byMovie.set(st.movieId, new Map());
      const byCinema = byMovie.get(st.movieId);
      if (!byCinema.has(st.cinemaId)) byCinema.set(st.cinemaId, []);
      byCinema.get(st.cinemaId).push(st);
    }

    return Array.from(byMovie.entries()).map(([mId, byCinema]) => ({
      movie: movieMap.get(mId) ?? { id: mId, title: "Phim đang chiếu" },
      cinemas: Array.from(byCinema.entries()).map(([cId, list]) => ({
        cinemaId: cId,
        cinemaName: cinemaNames.get(cId) ?? "Rạp Starlight",
        showtimes: list.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
      })),
    }));
  }, [showtimes, cinemaId, date, movieId, format, movieMap, cinemaNames]);

  return (
    <section>
      <span className="eyebrow">Starlight Cinema</span>
      <h1>Lịch chiếu</h1>
      <p className="muted" style={{ marginBottom: "1.25rem" }}>
        Chọn rạp, ngày chiếu và bộ phim để xem các suất đang mở bán.
      </p>

      <div className="panel" style={{ marginBottom: "1.5rem" }}>
        <div className="schedule-filters">
          <label className="field">
            Rạp chiếu
            <select value={cinemaId} onChange={e => setCinemaId(e.target.value)}>
              <option value="">Tất cả rạp</option>
              {cinemas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="field">
            Ngày chiếu
            <select value={date} onChange={e => setDate(e.target.value)}>
              <option value="">Tất cả ngày</option>
              {dateOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="field">
            Phim
            <select value={movieId} onChange={e => setMovieId(e.target.value)}>
              <option value="">Tất cả phim</option>
              {movies.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </label>
          <label className="field">
            Định dạng
            <select value={format} onChange={e => setFormat(e.target.value)}>
              <option value="">Tất cả định dạng</option>
              <option value="2D">2D</option>
              <option value="3D">3D</option>
              <option value="IMAX">IMAX</option>
            </select>
          </label>
        </div>

        {grouped.length ? (
          <div>
            {grouped.map(({ movie, cinemas: movieCinemas }) => (
              <article key={movie.id} className="schedule-movie">
                <div className="movie-poster-wrap">
                  {movie.posterUrl ? (
                    <img src={movie.posterUrl} alt="" loading="lazy" />
                  ) : (
                    <div className="movie-poster-fallback">
                      <span>{movie.title}</span>
                    </div>
                  )}
                  {movie.ageRating && <span className="movie-badge">{movie.ageRating}</span>}
                </div>
                <div>
                  <h3><Link to={`/movies/${movie.id}`}>{movie.title}</Link></h3>
                  <p className="movie-card-meta">
                    {[movie.durationMinutes ? `${movie.durationMinutes} phút` : null, movie.ageRating].filter(Boolean).join(" · ")}
                  </p>
                  {movieCinemas.map(({ cinemaId: cId, cinemaName, showtimes: list }) => (
                    <div key={cId} className="schedule-cinema-row">
                      <span className="schedule-theater">{cinemaName}</span>
                      <div className="schedule-times">
                        {list.map(st => (
                          <Link key={st.id} to={`/showtimes/${st.id}/seats`} className="schedule-time-pill">
                            {timeFormat.format(new Date(st.startsAt))} · {st.format}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ textAlign: "center", paddingBlock: "1.5rem" }}>
            Không có suất chiếu phù hợp với bộ lọc hiện tại.
          </p>
        )}
      </div>
    </section>
  );
}
