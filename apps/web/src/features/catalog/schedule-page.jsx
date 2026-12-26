import { useMemo, useState } from "react";
import { Link, useLoaderData } from "react-router";
import { fetchAllItems } from "../../api/list-items.js";
import { showtimeDateKey, showtimeDateLabel, showtimeDateOptions, showtimeTimeLabel } from "./showtime-date.js";

export async function loadSchedule({ request }) {
  const options = { signal: request.signal, skipAuth: true, timeout: 20_000 };
  const [movies, cinemas, showtimes] = await Promise.all([
    fetchAllItems("/movies", options),
    fetchAllItems("/cinemas", options),
    fetchAllItems("/showtimes", options),
  ]);
  return { movies, cinemas, showtimes };
}

export function SchedulePage() {
  const { movies, cinemas, showtimes } = useLoaderData();
  const [cinemaId, setCinemaId] = useState("");
  const [date, setDate] = useState("");
  const [movieId, setMovieId] = useState("");
  const [format, setFormat] = useState("");

  const cinemaNames = useMemo(() => new Map(cinemas.map(c => [c.id, c.name])), [cinemas]);
  const movieMap = useMemo(() => new Map(movies.map(m => [m.id, m])), [movies]);

  const datedShowtimes = useMemo(() => showtimes
    .map(st => ({ ...st, dateKey: showtimeDateKey(st.startsAt) }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)), [showtimes]);
  const dateOptions = useMemo(() => showtimeDateOptions(datedShowtimes), [datedShowtimes]);

  const grouped = useMemo(() => {
    const filtered = datedShowtimes.filter(st => {
      if (cinemaId && st.cinemaId !== cinemaId) return false;
      if (movieId && st.movieId !== movieId) return false;
      if (format && st.format !== format) return false;
      if (date && st.dateKey !== date) return false;
      return true;
    });

    const byMovie = new Map();
    for (const st of filtered) {
      if (!byMovie.has(st.movieId)) byMovie.set(st.movieId, new Map());
      const byCinema = byMovie.get(st.movieId);
      if (!byCinema.has(st.cinemaId)) byCinema.set(st.cinemaId, new Map());
      const byDate = byCinema.get(st.cinemaId);
      if (!byDate.has(st.dateKey)) byDate.set(st.dateKey, []);
      byDate.get(st.dateKey).push(st);
    }

    return Array.from(byMovie.entries()).map(([mId, byCinema]) => ({
      movie: movieMap.get(mId) ?? { id: mId },
      cinemas: Array.from(byCinema.entries()).map(([cId, byDate]) => ({
        cinemaId: cId,
        cinemaName: cinemaNames.get(cId),
        dates: [...byDate],
      })),
    }));
  }, [datedShowtimes, cinemaId, date, movieId, format, movieMap, cinemaNames]);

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
              {cinemas.map(c => <option key={c.id} value={c.id} data-no-translate="">{c.name}</option>)}
            </select>
          </label>
          <label className="field">
            Ngày chiếu
            <select value={date} onChange={e => setDate(e.target.value)}>
              <option value="">Tất cả ngày</option>
              {dateOptions.map(([key, label]) => <option key={key} value={key} data-no-translate="">{label}</option>)}
            </select>
          </label>
          <label className="field">
            Phim
            <select value={movieId} onChange={e => setMovieId(e.target.value)}>
              <option value="">Tất cả phim</option>
              {movies.map(m => <option key={m.id} value={m.id} data-no-translate="">{m.title}</option>)}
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
                      {movie.title ? <span data-no-translate="">{movie.title}</span> : <span>Phim đang chiếu</span>}
                    </div>
                  )}
                  {movie.ageRating && <span className="movie-badge" data-no-translate="">{movie.ageRating}</span>}
                </div>
                <div>
                  <h3><Link to={`/movies/${movie.id}`} data-no-translate={movie.title ? "" : undefined}>{movie.title ?? "Phim đang chiếu"}</Link></h3>
                  {movie.durationMinutes && <p className="movie-card-meta">{movie.durationMinutes} phút</p>}
                  {movieCinemas.map(({ cinemaId: cId, cinemaName, dates }) => (
                    <div key={cId} className="schedule-cinema">
                      <h4 className="schedule-theater" data-no-translate={cinemaName ? "" : undefined}>{cinemaName ?? "Rạp chưa xác định"}</h4>
                      {dates.map(([key, list]) => {
                        const label = showtimeDateLabel(list[0].startsAt);
                        return <div key={key} className="schedule-cinema-row">
                          <time className="schedule-date" dateTime={key} data-no-translate="">{label}</time>
                          <div className="schedule-times">
                            {list.map(st => {
                              const time = showtimeTimeLabel(st.startsAt);
                              return <Link key={st.id} to={`/showtimes/${st.id}/seats`} className="schedule-time-pill"
                                aria-label={`${label} · ${time} · ${st.format}`} data-no-translate="">
                                <time dateTime={st.startsAt}>{time}</time> · {st.format}
                              </Link>;
                            })}
                          </div>
                        </div>;
                      })}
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
