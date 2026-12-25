import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button } from "../../components/ui/button.jsx";

const canonicalCode = /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/;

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
  return (
    <div className="space-y-3 pt-2">
      {qr && (
        <div className="mx-auto inline-block rounded-md bg-white p-2 border border-[#DED1C5] shadow-sm">
          <img className="mx-auto block" src={qr} width="144" height="144" alt="Mã QR soát vé" />
        </div>
      )}
      <p className="m-0 text-sm text-[#24213D]">
        <strong>Mã vé</strong>{" "}
        <code className="eticket-code ml-1">
          {displayed}
        </code>
      </p>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(displayed);
            setFeedback("Đã sao chép mã vé.");
          } catch {
            setFeedback("Hãy chọn và sao chép mã vé ở trên.");
          }
        }}
      >
        Sao chép mã vé
      </Button>
      {feedback && <p role="status" className="m-0 text-xs font-bold text-[#205B36]">{feedback}</p>}
    </div>
  );
}

export function TicketList({ booking }) {
  if (booking.status !== "confirmed" || !booking.tickets?.length) return null;
  return (
    <section className="my-4 space-y-3">
      <div className="section-head-title">
        <span className="section-accent-bar" aria-hidden="true" />
        <h2 className="m-0 text-2xl">Vé điện tử</h2>
      </div>
      <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {booking.tickets.map(ticket => (
          <li key={ticket.id} className="eticket-card space-y-2">
            <p className="cinema-eyebrow mb-0 justify-center">CINEFILM · ADMIT ONE</p>
            <p className="m-0 inline-flex items-center justify-center rounded bg-[#212156] px-3 py-1 text-sm font-extrabold text-[#F9EFE5]">
              Ghế {ticket.seatLabel}
            </p>
            {ticket.status === "valid" && canonicalCode.test(ticket.qrToken ?? "")
              ? <TicketCode key={ticket.qrToken} code={ticket.qrToken} />
              : <p className="m-0 text-sm text-[#645E69]">{({ checked_in: "Đã soát vé", void: "Vé đã hủy" })[ticket.status] ?? "Mã vé chưa có"}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
