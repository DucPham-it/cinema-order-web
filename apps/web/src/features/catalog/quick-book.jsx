import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAllItems } from "../../api/list-items.js";
import { showtimeDateKey, showtimeDateOptions, showtimeTimeLabel } from "./showtime-date.js";

const emptyItems = [];
function fetchPublicItems(path, signal, params) {
  return fetchAllItems(path, { signal, params, skipAuth: true, timeout: 20_000 });
}

export function QuickBookForm({ movies, initialMovieId = "", centered = false }) {
  const navigate = useNavigate();
  const [selectedMovieId, setMovieId] = useState(() => initialMovieId || (centered ? movies?.[0]?.id ?? "" : ""));
  const [cinemaId, setCinemaId] = useState("");
  const [date, setDate] = useState("");
  const [showtimeId, setShowtimeId] = useState("");

  const moviesQuery = useQuery({
    queryKey: ["quickbook-movies", "now_showing"],
    enabled: movies === undefined,
    queryFn: ({ signal }) => fetchPublicItems("/movies", signal, { status: "now_showing" }),
  });
  const movieOptions = movies ?? moviesQuery.data ?? emptyItems;
  const movieId = movieOptions.some(movie => movie.id === selectedMovieId) ? selectedMovieId : "";

  const cinemasQuery = useQuery({
    queryKey: ["quickbook-cinemas"],
    enabled: Boolean(movieId),
    queryFn: ({ signal }) => fetchPublicItems("/cinemas", signal),
  });

  const showtimesQuery = useQuery({
    queryKey: ["quickbook-showtimes", movieId],
    enabled: Boolean(movieId),
    queryFn: ({ signal }) => fetchPublicItems("/showtimes", signal, { movieId }),
  });

  const cinemas = cinemasQuery.data ?? emptyItems;
  const allShowtimes = showtimesQuery.data ?? emptyItems;
  const failedQueries = [
    ...(movies === undefined ? [moviesQuery] : []),
    ...(movieId ? [cinemasQuery, showtimesQuery] : []),
  ].filter(query => query.isError);
  const hasError = failedQueries.length > 0;
  const loadingMovies = movies === undefined && moviesQuery.isPending;
  const loadingAvailability = Boolean(movieId) && (cinemasQuery.isPending || showtimesQuery.isPending);

  const availableCinemas = useMemo(() => {
    const ids = new Set(allShowtimes.map(item => item.cinemaId));
    return cinemas.filter(c => ids.has(c.id));
  }, [cinemas, allShowtimes]);

  const effectiveCinemaId = cinemaId && availableCinemas.some(c => c.id === cinemaId) ? cinemaId : "";

  const cinemaShowtimes = useMemo(
    () => allShowtimes.filter(item => item.cinemaId === effectiveCinemaId),
    [allShowtimes, effectiveCinemaId],
  );
  const availableDates = useMemo(() => showtimeDateOptions(cinemaShowtimes), [cinemaShowtimes]);

  const effectiveDate = date && availableDates.some(([key]) => key === date) ? date : "";

  const availableTimes = useMemo(() => {
    if (!effectiveDate) return emptyItems;
    return cinemaShowtimes
      .filter(item => showtimeDateKey(item.startsAt) === effectiveDate)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }, [cinemaShowtimes, effectiveDate]);

  const effectiveShowtimeId = showtimeId && availableTimes.some(s => s.id === showtimeId) ? showtimeId : "";

  function handleSubmit(event) {
    event.preventDefault();
    if (!effectiveShowtimeId || hasError) return;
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
          disabled={loadingMovies || (movies === undefined && moviesQuery.isError)}
          onChange={event => {
            setMovieId(event.target.value);
            setCinemaId("");
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">{loadingMovies ? "Đang tải phim…" : "Chọn phim"}</option>
          {movieOptions.map(movie => (
            <option key={movie.id} value={movie.id} data-no-translate="">{movie.title}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Rạp
        <select
          value={effectiveCinemaId}
          disabled={hasError || loadingAvailability || !availableCinemas.length}
          onChange={event => {
            setCinemaId(event.target.value);
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">{loadingAvailability && !hasError ? "Đang tải suất chiếu…" : "Chọn rạp"}</option>
          {availableCinemas.map(cinema => (
            <option key={cinema.id} value={cinema.id} data-no-translate="">{cinema.name}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Ngày chiếu
        <select
          value={effectiveDate}
          disabled={hasError || !effectiveCinemaId || !availableDates.length}
          onChange={event => {
            setDate(event.target.value);
            setShowtimeId("");
          }}
        >
          <option value="">Chọn ngày</option>
          {availableDates.map(([key, label]) => (
            <option key={key} value={key} data-no-translate="">{label}</option>
          ))}
        </select>
      </label>

      <label className="field">
        Giờ chiếu
        <select
          value={effectiveShowtimeId}
          disabled={hasError || !availableTimes.length}
          onChange={event => setShowtimeId(event.target.value)}
        >
          <option value="">Chọn giờ</option>
          {availableTimes.map(st => (
            <option key={st.id} value={st.id} data-no-translate="">
              {showtimeTimeLabel(st.startsAt)} · {st.format}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className="quick-submit" disabled={hasError || !effectiveShowtimeId}>
        Chọn ghế →
      </button>
      {hasError ? (
        <div className="quick-availability">
          <p className="field-error" role="alert">Không tải được dữ liệu đặt vé.</p>
          <button type="button" disabled={failedQueries.some(query => query.isFetching)}
            onClick={() => { for (const query of failedQueries) void query.refetch(); }}>
            Thử lại
          </button>
        </div>
      ) : movieId && cinemasQuery.isSuccess && showtimesQuery.isSuccess && !availableCinemas.length && (
        <p className="muted quick-availability" role="status">Chưa có suất chiếu mở bán cho lựa chọn này.</p>
      )}
    </form>
  );
}
