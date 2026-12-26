import { useLoaderData, useParams } from "react-router";
import { fetchAllItems } from "../../api/list-items.js";
import { BookingHeading } from "../../components/booking-timeline.jsx";
import { QuickBookForm } from "./quick-book.jsx";

export async function loadBookPage({ request }) {
  const movies = await fetchAllItems("/movies", {
    signal: request.signal,
    skipAuth: true,
    timeout: 20_000,
  });
  return { movies };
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
