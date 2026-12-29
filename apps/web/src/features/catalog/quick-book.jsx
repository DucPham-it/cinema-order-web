import { useLanguage } from "../../lib/i18n.js";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { fetchAllItems, fetchListPage } from "../../api/list-items.js";
import { useCatalogList } from "./use-catalog-list.js";
import { showtimeDateOptions, showtimeTimeLabel } from "./showtime-date.js";

const emptyItems = [];
function fetchPublicItems(path, signal, params) {
  return fetchAllItems(path, { signal, params, skipAuth: true, timeout: 20_000 });
}

function useQuickBookPages(path, params, enabled, firstPage) {
  return useInfiniteQuery({
    queryKey: ["quickbook", path, params], enabled, initialPageParam: 1,
    initialData: firstPage ? { pages: [firstPage], pageParams: [1] } : undefined,
    queryFn: ({ signal, pageParam }) => fetchListPage(path, {
      signal, skipAuth: true, timeout: 20_000, params: { ...params, page: pageParam, pageSize: 100 },
    }),
    getNextPageParam: ({ pagination }) => pagination.page * pagination.pageSize < pagination.total
      ? pagination.page + 1
      : undefined,
  });
}

export function QuickBookForm({ initialMovies, initialMovieId = "", centered = false }) {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const form = useForm({
    // The home route does not need validation until the booking form is submitted.
    resolver: async (...args) => (await import("./quick-book-validation.js")).resolveQuickBook(...args),
    defaultValues: { selectedMovieId: null, cinemaId: "", date: "", showtimeId: "" },
  });
  const { selectedMovieId, cinemaId, date, showtimeId } = form.watch();
  const setMovieId = value => form.setValue("selectedMovieId", value);
  const setCinemaId = value => form.setValue("cinemaId", value);
  const setDate = value => form.setValue("date", value);
  const setShowtimeId = value => form.setValue("showtimeId", value);

  const moviesQuery = useQuickBookPages("/movies", { status: "now_showing" }, true, initialMovies);
  const listedMovies = useMemo(() => moviesQuery.data?.pages.flatMap(page => page.items) ?? emptyItems, [moviesQuery.data]);
  const listedInitial = listedMovies.some(movie => movie.id === initialMovieId);
  const needsInitialMovie = Boolean(initialMovieId) && selectedMovieId === null && moviesQuery.isSuccess && !listedInitial;
  const initialMovie = useQuery({
    queryKey: ["quickbook-movie", initialMovieId],
    enabled: needsInitialMovie,
    queryFn: async ({ signal }) => (await api.get("/movies/" + encodeURIComponent(initialMovieId), {
      signal, skipAuth: true, timeout: 20_000,
    })).data.data,
  });
  const extraMovie = !listedInitial && initialMovie.data?.status === "now_showing" ? initialMovie.data : null;
  const movieOptions = useMemo(() => (extraMovie ? [...listedMovies, extraMovie] : listedMovies).map(movie => (
    <option key={movie.id} value={movie.id} data-no-translate="">{movie.title}</option>
  )), [listedMovies, extraMovie]);
  const movieId = selectedMovieId ?? (listedInitial || extraMovie ? initialMovieId : centered && !initialMovieId ? listedMovies[0]?.id ?? "" : "");

  const cinemasQuery = useCatalogList("/cinemas", {
    enabled: Boolean(movieId), timeout: 20_000, staleTime: 15_000,
  });

  const showtimesQuery = useQuickBookPages("/showtimes", { movieId }, Boolean(movieId));

  const cinemas = cinemasQuery.data ?? emptyItems;
  const allShowtimes = useMemo(() => showtimesQuery.data?.pages.flatMap(page => page.items) ?? emptyItems, [showtimesQuery.data]);
  const failedQueries = [
    moviesQuery,
    ...(needsInitialMovie ? [initialMovie] : []),
    ...(movieId ? [cinemasQuery, showtimesQuery] : []),
  ].filter(query => query.isError);
  const hasError = failedQueries.length > 0;
  const initialMovieMissing = needsInitialMovie && initialMovie.error?.response?.status === 404;
  const loadingMovies = moviesQuery.isPending || (needsInitialMovie && initialMovie.isPending);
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
  const availableDates = useMemo(() => showtimeDateOptions(cinemaShowtimes, locale), [cinemaShowtimes, locale]);

  const effectiveDate = date && availableDates.some(([key]) => key === date) ? date : "";
  const times = useQuery({
    queryKey: ["quickbook-times", movieId, effectiveCinemaId, effectiveDate],
    enabled: !!effectiveDate,
    queryFn: ({ signal }) => fetchPublicItems("/showtimes", signal, {
      movieId, cinemaId: effectiveCinemaId, date: effectiveDate,
    }),
  });
  if (times.isError) failedQueries.push(times);

  const availableTimes = times.data ?? emptyItems;

  const timeOptions = useMemo(() => availableTimes.map(st => (
    <option key={st.id} value={st.id} data-no-translate="">
      {showtimeTimeLabel(st.startsAt, locale)} · {st.format}
    </option>
  )), [availableTimes, locale]);

  const effectiveShowtimeId = showtimeId && availableTimes.some(s => s.id === showtimeId) ? showtimeId : "";

  function book() {
    if (!effectiveShowtimeId || hasError || times.isError) return;
    navigate(`/showtimes/${effectiveShowtimeId}/seats`);
  }

  return (
    <form
      className={`quickbook${centered ? " centered-quickbook" : ""}`}
      aria-label={t("Đặt vé nhanh")}
      onSubmit={form.handleSubmit(book)}
    >
      <div className="quick-heading">
        <h2>{centered ? t("Chọn phim và suất chiếu") : t("Đặt vé nhanh")}</h2>
      </div>

      <label className="field">
        {t("Phim")}
        <select
          value={movieId}
          disabled={moviesQuery.isPending || (!listedMovies.length && moviesQuery.isError)}
          onChange={event => {
            setMovieId(event.target.value);
            setCinemaId("");
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">{loadingMovies ? t("Đang tải phim…") : t("Chọn phim")}</option>
          {movieOptions}
        </select>
      </label>

      <label className="field">
        {t("Rạp")}
        <select
          value={effectiveCinemaId}
          disabled={hasError || loadingAvailability || !availableCinemas.length}
          onChange={event => {
            setCinemaId(event.target.value);
            setDate("");
            setShowtimeId("");
          }}
        >
          <option value="">{loadingAvailability && !hasError ? t("Đang tải suất chiếu…") : t("Chọn rạp")}</option>
          {availableCinemas.map(cinema => (
            <option key={cinema.id} value={cinema.id} data-no-translate="">{cinema.name}</option>
          ))}
        </select>
      </label>

      <label className="field">
        {t("Ngày chiếu")}
        <select
          value={effectiveDate}
          disabled={hasError || !effectiveCinemaId || !availableDates.length}
          onChange={event => {
            setDate(event.target.value);
            setShowtimeId("");
          }}
        >
          <option value="">{t("Chọn ngày")}</option>
          {availableDates.map(([key, label]) => (
            <option key={key} value={key} data-no-translate="">{label}</option>
          ))}
        </select>
      </label>

      <label className="field">
        {t("Giờ chiếu")}
        <select
          value={effectiveShowtimeId}
          disabled={hasError || times.isError || !availableTimes.length}
          onChange={event => setShowtimeId(event.target.value)}
        >
          <option value="">{effectiveDate && times.isPending ? t("Đang tải suất chiếu…") : t("Chọn giờ")}</option>
          {timeOptions}
        </select>
      </label>

      <button type="submit" className="quick-submit" disabled={hasError || times.isError || !effectiveShowtimeId}>
        {t("Chọn ghế →")}
      </button>
      {(moviesQuery.hasNextPage || showtimesQuery.hasNextPage) && <div className="quick-availability">
        {moviesQuery.hasNextPage && <button type="button" disabled={moviesQuery.isFetching}
          onClick={() => void moviesQuery.fetchNextPage()}>{t("Tải thêm phim")}</button>}
        {showtimesQuery.hasNextPage && <button type="button" disabled={showtimesQuery.isFetching}
          onClick={() => void showtimesQuery.fetchNextPage()}>{t("Tải thêm suất chiếu")}</button>}
      </div>}
      {failedQueries.length ? (
        <div className="quick-availability">
          <p className="field-error" role="alert">
            {initialMovieMissing ? t("Không tìm thấy phim đã chọn.") : t("Không tải được dữ liệu đặt vé.")}
          </p>
          <button type="button" disabled={failedQueries.some(query => query.isFetching)}
            onClick={() => { for (const query of failedQueries) void query.refetch(); }}>
            {t("Thử lại")}
          </button>
        </div>
      ) : movieId && cinemasQuery.isSuccess && showtimesQuery.isSuccess && !availableCinemas.length && (
        <p className="muted quick-availability" role="status">{t("Chưa có suất chiếu mở bán cho lựa chọn này.")}</p>
      )}
    </form>
  );
}
