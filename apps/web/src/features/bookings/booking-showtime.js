import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";

async function publicDetail(path, signal) {
  const { data } = await api.get(path, { signal, skipAuth: true });
  return data.data;
}

export function useBookingShowtime(id, bookedShowtime) {
  const showtime = useQuery({
    queryKey: ["booking-showtime", id],
    queryFn: ({ signal }) => publicDetail("/showtimes/" + id, signal),
    enabled: !!id && !bookedShowtime?.auditoriumName,
    staleTime: 60_000,
  });
  const detail = bookedShowtime && showtime.data
    ? { ...showtime.data, ...bookedShowtime, auditoriumName: bookedShowtime.auditoriumName ?? showtime.data.auditoriumName }
    : bookedShowtime ?? showtime.data;
  const movieId = detail?.movieId;
  const cinemaId = detail?.cinemaId;
  const movie = useQuery({
    queryKey: ["booking-movie", movieId],
    queryFn: ({ signal }) => publicDetail("/movies/" + movieId, signal),
    enabled: !!movieId && !bookedShowtime?.movieTitle,
    staleTime: 60_000,
  });
  const cinemas = useQuery({
    queryKey: ["booking-cinemas"],
    queryFn: ({ signal }) => fetchAllItems("/cinemas", { signal, skipAuth: true }),
    enabled: !!cinemaId && !bookedShowtime?.cinemaName,
    staleTime: 60_000,
  });
  return {
    detail,
    error: showtime.error,
    movieTitle: bookedShowtime?.movieTitle ?? movie.data?.title,
    cinemaName: bookedShowtime?.cinemaName ?? cinemas.data?.find(cinema => cinema.id === cinemaId)?.name,
  };
}
