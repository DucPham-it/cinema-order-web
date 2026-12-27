import { useLanguage } from "../../lib/i18n.js";
import { useParams } from "react-router";
import { BookingHeading } from "../../components/booking-timeline.jsx";
import { QuickBookForm } from "./quick-book.jsx";

export function BookPage() {
  const { t } = useLanguage();
  const { movieId = "" } = useParams();

  return (
    <section className="booking-flow">
      <BookingHeading step={0} title={t("Đặt vé")} description={t("Chọn phim và suất chiếu phù hợp để bắt đầu.")} />
      <div className="booking-box-centered">
        <div className="panel booking-panel">
          <QuickBookForm key={movieId} initialMovieId={movieId} centered />
        </div>
      </div>
    </section>
  );
}
