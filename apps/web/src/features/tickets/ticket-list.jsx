import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "../../components/ui/button.jsx";
import { cinemaDateTime } from "../catalog/showtime-date.js";
import { BookingReference } from "../bookings/booking-summary.jsx";
const canonicalCode = /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/;

function TicketCode({ code }) {
  const { t } = useLanguage();
  const [qr, setQr] = useState("");
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(code, { width: 160, margin: 4 })
      .then(image => { if (active) setQr(image); })
      .catch(() => { if (active) setFeedback("Chưa tạo được ảnh QR. Bạn vẫn có thể dùng mã vé."); });
    return () => { active = false; };
  }, [code]);

  const displayed = code.slice(0, 4) + "-" + code.slice(4);
  return <>
    {qr && <img className="ticket-qr" src={qr} width="160" height="160" alt={t("Mã QR soát vé")} />}
    <p><strong>{t("Mã vé")}</strong> <code className="ticket-code-value">{displayed}</code></p>
    <Button type="button" variant="outline" onClick={async () => {
      try {
        await navigator.clipboard.writeText(displayed);
        setFeedback("Đã sao chép mã vé.");
      } catch {
        setFeedback("Hãy chọn và sao chép mã vé ở trên.");
      }
    }}>{t("Sao chép mã vé")}</Button>
    {feedback && <p role="status">{t(feedback)}</p>}
  </>;
}

export function TicketList({ booking, movieTitle, cinemaName, auditoriumName, startsAt }) {
  const { t, locale } = useLanguage();
  if (booking.status !== "confirmed" || !booking.tickets?.length) return null;
  movieTitle = booking.showtime?.movieTitle ?? movieTitle;
  cinemaName = booking.showtime?.cinemaName ?? cinemaName;
  auditoriumName = booking.showtime?.auditoriumName ?? auditoriumName;
  startsAt = booking.showtime?.startsAt ?? startsAt;
  const showtime = Date.parse(startsAt);
  const showtimeDate = cinemaDateTime(locale, { dateStyle: "short", timeStyle: "short" });
  return <section className="booking-tickets my-4 space-y-3">
    <h2>{t("Vé điện tử")}</h2>
    <ul className="ticket-card-list">
      {booking.tickets.map(ticket => <li key={ticket.id} className="ticket-card">
        <div className="ticket-card-top">
          <p className="ticket-card-brand">Starlight · {t("Dành cho 1 khách")}</p>
          {ticket.status === "valid" && <span className="booking-status booking-status-confirmed">{t("Hợp lệ")}</span>}
        </div>
        {movieTitle && <h3 data-no-translate="">{movieTitle}</h3>}
        <BookingReference
          key={booking.bookingCode || booking.id}
          code={booking.bookingCode || booking.id}
          canCopy
          isLookupCode={Boolean(booking.bookingCode)}
        />
        <p className="ticket-seat">{t("Ghế ")}<strong data-no-translate="">{ticket.seatLabel}</strong></p>
        {(cinemaName || auditoriumName) && <p className="booking-muted" data-no-translate="">{[cinemaName, auditoriumName].filter(Boolean).join(" · ")}</p>}
        {Number.isFinite(showtime) && <time dateTime={startsAt}>{showtimeDate.format(showtime)}</time>}
        <div className="ticket-perforation" aria-hidden="true" />
        {ticket.status === "valid" && canonicalCode.test(ticket.qrToken ?? "")
          ? <TicketCode key={ticket.qrToken} code={ticket.qrToken} />
          : <p>{t(({ checked_in: "Đã soát vé", void: "Vé đã hủy" })[ticket.status] ?? "Mã vé chưa có")}</p>}
      </li>)}
    </ul>
  </section>;
}
