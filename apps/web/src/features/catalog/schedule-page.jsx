import { scheduleMovieLabel, useLanguage } from "../../lib/i18n.js";
import { useMemo } from "react";
import { Link, useLoaderData, useNavigation, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAllItems, fetchListPage } from "../../api/list-items.js";
import { showtimeDateKey, showtimeDateLabel, showtimeTimeLabel } from "./showtime-date.js";

export async function loadSchedule({ request }) {
  const query = new URL(request.url).searchParams;
  const requestedPage = Number(query.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const filters = {};
  for (const key of ["movieId", "cinemaId"]) {
    const value = query.get(key);
    if (/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value ?? "")) filters[key] = value;
  }
  const date = query.get("date");
  if (/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date && !date.startsWith("0000")) filters.date = date;
  const format = query.get("format");
  if (["2D", "3D", "IMAX"].includes(format)) filters.format = format;
  const result = await fetchListPage("/showtimes", {
    signal: request.signal, skipAuth: true, timeout: 20_000, params: { ...filters, page, pageSize: 20 },
  });
  return { ...result, filters };
}

export function SchedulePage() {
  const { t, locale, language } = useLanguage();
  const { items: showtimes, pagination, filters } = useLoaderData();
  const [, setParams] = useSearchParams();
  const navigation = useNavigation();
  const catalog = useQuery({
    queryKey: ["schedule-filter-options"],
    queryFn: async ({ signal }) => {
      const options = { signal, skipAuth: true, timeout: 20_000 };
      const [movies, cinemas] = await Promise.all([
        fetchAllItems("/movies", options),
        fetchAllItems("/cinemas", options),
      ]);
      return { movies, cinemas };
    },
  });
  const { movies, cinemas } = catalog.data ?? emptyCatalog;
  const hasPreviousPage = pagination.page > 1;
  const hasNextPage = pagination.page * pagination.pageSize < pagination.total;
  const { cinemaId = "", date = "", movieId = "", format = "" } = filters;
  const change = (key, value) => {
    const params = new URLSearchParams(filters);
    if (value) params.set(key, value);
    else params.delete(key);
    setParams(params, { preventScrollReset: true });
  };

  const cinemaNames = useMemo(() => new Map(cinemas.map(c => [c.id, c.name])), [cinemas]);
  const movieMap = useMemo(() => new Map(movies.map(m => [m.id, m])), [movies]);

  const datedShowtimes = useMemo(() => showtimes
    .map(st => ({ ...st, dateKey: showtimeDateKey(st.startsAt) }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)), [showtimes]);
  const grouped = useMemo(() => {
    const byMovie = new Map();
    for (const st of datedShowtimes) {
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
  }, [datedShowtimes, movieMap, cinemaNames]);

  return (
    <section>
      <span className="eyebrow">Starlight Cinema</span>
      <h1>{t("Lịch chiếu")}</h1>
      <p className="muted" style={{ marginBottom: "1.25rem" }}>
        {t("Chọn rạp, ngày chiếu và bộ phim để xem các suất đang mở bán.")}
      </p>

      <div className="panel" style={{ marginBottom: "1.5rem" }} aria-busy={navigation.state !== "idle"}>
        <div className="schedule-filters">
          <label className="field">
            {t("Rạp chiếu")}
            <select value={cinemaId} onChange={e => change("cinemaId", e.target.value)}>
              <option value="">{t("Tất cả rạp")}</option>
              {cinemas.map(c => <option key={c.id} value={c.id} data-no-translate="">{c.name}</option>)}
            </select>
          </label>
          <label className="field">
            {t("Ngày chiếu")}
            <input type="date" value={date} onChange={e => change("date", e.target.value)} />
          </label>
          <label className="field">
            {scheduleMovieLabel[language]}
            <select value={movieId} onChange={e => change("movieId", e.target.value)}>
              <option value="">{t("Tất cả phim")}</option>
              {movies.map(m => <option key={m.id} value={m.id} data-no-translate="">{m.title}</option>)}
            </select>
          </label>
          <label className="field">
            {t("Định dạng")}
            <select value={format} onChange={e => change("format", e.target.value)}>
              <option value="">{t("Tất cả định dạng")}</option>
              <option value="2D">2D</option>
              <option value="3D">3D</option>
              <option value="IMAX">IMAX</option>
            </select>
          </label>
        </div>

        {catalog.isPending ? <p role="status">{t("Đang tải dữ liệu…")}</p> :
          catalog.isError ? <p role="alert">{t("Chưa tải được dữ liệu")} <button onClick={() => catalog.refetch()}>{t("Thử lại")}</button></p> :
          grouped.length ? (
          <div>
            {grouped.map(({ movie, cinemas: movieCinemas }) => (
              <article key={movie.id} className="schedule-movie">
                <div className="movie-poster-wrap">
                  {movie.posterUrl ? (
                    <img src={movie.posterUrl} alt="" loading="lazy" />
                  ) : (
                    <div className="movie-poster-fallback">
                      {movie.title ? <span data-no-translate="">{movie.title}</span> : <span>{t("Phim đang chiếu")}</span>}
                    </div>
                  )}
                  {movie.ageRating && <span className="movie-badge" data-no-translate="">{movie.ageRating}</span>}
                </div>
                <div>
                  <h3><Link to={`/movies/${movie.id}`} data-no-translate={movie.title ? "" : undefined}>{movie.title ?? t("Phim đang chiếu")}</Link></h3>
                  {movie.durationMinutes && <p className="movie-card-meta">{movie.durationMinutes}{t(" phút")}</p>}
                  {movieCinemas.map(({ cinemaId: cId, cinemaName, dates }) => (
                    <div key={cId} className="schedule-cinema">
                      <h4 className="schedule-theater" data-no-translate={cinemaName ? "" : undefined}>{cinemaName ?? t("Rạp chưa xác định")}</h4>
                      {dates.map(([key, list]) => {
                        const label = showtimeDateLabel(list[0].startsAt, locale);
                        return <div key={key} className="schedule-cinema-row">
                          <time className="schedule-date" dateTime={key} data-no-translate="">{label}</time>
                          <div className="schedule-times">
                            {list.map(st => {
                              const time = showtimeTimeLabel(st.startsAt, locale);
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
            {t("Không có suất chiếu phù hợp với bộ lọc hiện tại.")}
          </p>
        )}
        {(hasPreviousPage || hasNextPage) && <nav className="pager" aria-label={t("Phân trang")}>
          {hasPreviousPage && <button onClick={() => change("page", pagination.page - 1)}>{t("Trang trước")}</button>}
          {hasNextPage &&
            <button onClick={() => change("page", pagination.page + 1)}>{t("Trang sau")}</button>}
        </nav>}
      </div>
    </section>
  );
}

const emptyCatalog = { movies: [], cinemas: [] };
