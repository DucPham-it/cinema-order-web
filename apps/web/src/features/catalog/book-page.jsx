import { useLoaderData, useParams } from "react-router";
import { api } from "../../api/client.js";
import { BookingHeading } from "../../components/booking-timeline.jsx";
import { QuickBookForm } from "./quick-book.jsx";

export async function loadBookPage({ request }) {
  const { data } = await api.get("/movies", {
    signal: request.signal,
    params: { page: 1, pageSize: 100 },
    skipAuth: true,
    timeout: 20_000,
  });
  return { movies: data.data?.items ?? [] };
}

export function BookPage() {
  const { movies } = useLoaderData();
  const { movieId = "" } = useParams();

  return (
    <section className="booking-flow">
      <BookingHeading step={0} title="Đặt vé" description="Chọn phim và suất chiếu phù hợp để bắt đầu." />
      <div className="booking-box-centered">
        <div className="panel booking-panel">
          <QuickBookForm key={movieId} movies={movies} initialMovieId={movieId} centered />
        </div>
      </div>
    </section>
  );
}
