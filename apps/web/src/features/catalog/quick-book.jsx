import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";

async function fetchPublic(path, { signal, params } = {}) {
  const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
  return data.data;
}

const dateKeyFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

const displayDateFormat = new Intl.DateTimeFormat("vi-VN", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Ho_Chi_Minh",
});

export function QuickBookForm({ movies = [], initialMovieId = "", centered = false }) {
  const navigate = useNavigate();
  const [movieId, setMovieId] = useState(initialMovieId || (centered && movies[0]?.id ? movies[0].id : ""));
  const [cinemaId, setCinemaId] = useState("");
  const [date, setDate] = useState("");
  const [showtimeId, setShowtimeId] = useState("");

  const cinemasQuery = useQuery({
    queryKey: ["quickbook-cinemas"],
    enabled: centered || Boolean(movieId),
    queryFn: ({ signal }) => fetchPublic("/cinemas", { signal, params: { page: 1, pageSize: 100 } }),
  });

  const showtimesQuery = useQuery({
    queryKey: ["quickbook-showtimes", movieId],
    enabled: Boolean(movieId),
    queryFn: ({ signal }) => fetchPublic("/showtimes", { signal, params: { movieId, page: 1, pageSize: 100 } }),
  });

  const cinemas = cinemasQuery.data?.items ?? [];
  const allShowtimes = showtimesQuery.data?.items ?? [];

  const availableCinemas = useMemo(() => {
    if (!movieId) return cinemas;
    const ids = new Set(allShowtimes.map(item => item.cinemaId));
    const filtered = cinemas.filter(c => ids.has(c.id));
    return filtered.length ? filtered : cinemas;
  }, [cinemas, allShowtimes, movieId]);

  const effectiveCinemaId = cinemaId && availableCinemas.some(c => c.id === cinemaId) ? cinemaId : "";

  const availableDates = useMemo(() => {
    if (!movieId || !effectiveCinemaId) return [];
    const seen = new Map();
    for (const item of allShowtimes) {
      if (item.cinemaId !== effectiveCinemaId) continue;
      const d = new Date(item.startsAt);
      const key = dateKeyFormat.format(d);
      if (!seen.has(key)) seen.set(key, displayDateFormat.format(d));
    }
    return Array.from(seen.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [allShowtimes, movieId, effectiveCinemaId]);

  const effectiveDate = date && availableDates.some(([key]) => key === date) ? date : "";

  const availableTimes = useMemo(() => {
    if (!movieId || !effectiveCinemaId || !effectiveDate) return [];
    return allShowtimes
      .filter(item => item.cinemaId === effectiveCinemaId && dateKeyFormat.format(new Date(item.startsAt)) === effectiveDate)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }, [allShowtimes, movieId, effectiveCinemaId, effectiveDate]);

  const effectiveShowtimeId = showtimeId && availableTimes.some(s => s.id === showtimeId) ? showtimeId : "";

  function handleSubmit(event) {
    event.preventDefault();
    if (!effectiveShowtimeId) return;
    navigate(`/showtimes/${effectiveShowtimeId}/seats`);
  }

  return (
    <form
      className={`quickbook${centered ? " centered-quickbook" : ""}`}
      aria-label="Đặt vé nhanh"
      onSubmit={handleSubmit}
    >
      <div className="quick-heading">
        <h2>{centered ? "Chọn phim và suất chiếu" : "Đặt vé nhanh"}</h2>
        {!centered && <p>Chọn suất chiếu của bạn</p>}
      </div>

      <label className="field">
        Phim
        <select
          value={movieId}
          onChange={event => {
            setMovieId(event.target.value);
            setCinemaId("");
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">Chọn phim</option>
          {movies.map(movie => (
            <option key={movie.id} value={movie.id}>{movie.title}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Rạp
        <select
          value={effectiveCinemaId}
          disabled={!movieId || cinemasQuery.isPending}
          onChange={event => {
            setCinemaId(event.target.value);
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">{cinemasQuery.isPending && movieId ? "Đang tải rạp…" : "Chọn rạp"}</option>
          {availableCinemas.map(cinema => (
            <option key={cinema.id} value={cinema.id}>{cinema.name}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Ngày chiếu
        <select
          value={effectiveDate}
          disabled={!movieId || !effectiveCinemaId || showtimesQuery.isPending}
          onChange={event => {
            setDate(event.target.value);
            setShowtimeId("");
          }}
        >
          <option value="">{showtimesQuery.isPending && effectiveCinemaId ? "Đang tải ngày…" : "Chọn ngày"}</option>
          {availableDates.map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Giờ chiếu
        <select
          value={effectiveShowtimeId}
          disabled={!effectiveDate || !availableTimes.length}
          onChange={event => setShowtimeId(event.target.value)}
        >
          <option value="">Chọn giờ</option>
          {availableTimes.map(st => (
            <option key={st.id} value={st.id}>
              {timeFormat.format(new Date(st.startsAt))} · {st.format}
            </option>
          ))}
        </select>
      </label>

      {centered && movieId && effectiveCinemaId && !showtimesQuery.isPending && !availableDates.length && (
        <p className="field-error quick-availability" role="status">
          Chưa có suất chiếu mở bán cho lựa chọn này.
        </p>
      )}

      <button type="submit" className="quick-submit" disabled={!effectiveShowtimeId}>
        Chọn ghế →
      </button>
    </form>
  );
}
