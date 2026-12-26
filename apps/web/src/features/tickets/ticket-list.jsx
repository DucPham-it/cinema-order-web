import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "../../components/ui/button.jsx";

const canonicalCode = /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/;
const showtimeDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

function TicketCode({ code }) {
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
    {qr && <img className="ticket-qr" src={qr} width="160" height="160" alt="Mã QR soát vé" />}
    <p><strong>Mã vé</strong> <code>{displayed}</code></p>
    <Button type="button" variant="outline" onClick={async () => {
      try {
        await navigator.clipboard.writeText(displayed);
        setFeedback("Đã sao chép mã vé.");
      } catch {
        setFeedback("Hãy chọn và sao chép mã vé ở trên.");
      }
    }}>Sao chép mã vé</Button>
    {feedback && <p role="status">{feedback}</p>}
  </>;
}

export function TicketList({ booking, movieTitle, cinemaName, auditoriumName, startsAt }) {
  if (booking.status !== "confirmed" || !booking.tickets?.length) return null;
  const showtime = Date.parse(startsAt);
  return <section className="booking-tickets my-4 space-y-3">
    <h2>Vé điện tử</h2>
    <ul className="ticket-card-list">
      {booking.tickets.map(ticket => <li key={ticket.id} className="ticket-card">
        <div className="ticket-card-top">
          <p className="ticket-card-brand">Starlight · Admit one</p>
          {ticket.status === "valid" && <span className="booking-status booking-status-confirmed">Hợp lệ</span>}
        </div>
        {movieTitle && <h3 data-no-translate="">{movieTitle}</h3>}
        <p className="ticket-seat">Ghế <strong data-no-translate="">{ticket.seatLabel}</strong></p>
        {(cinemaName || auditoriumName) && <p className="booking-muted" data-no-translate="">{[cinemaName, auditoriumName].filter(Boolean).join(" · ")}</p>}
        {Number.isFinite(showtime) && <time dateTime={startsAt}>{showtimeDate.format(showtime)}</time>}
        <div className="ticket-perforation" aria-hidden="true" />
        {ticket.status === "valid" && canonicalCode.test(ticket.qrToken ?? "")
          ? <TicketCode key={ticket.qrToken} code={ticket.qrToken} />
          : <p>{({ checked_in: "Đã soát vé", void: "Vé đã hủy" })[ticket.status] ?? "Mã vé chưa có"}</p>}
      </li>)}
    </ul>
  </section>;
}
