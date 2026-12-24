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
        <div className="mx-auto inline-block rounded-xl bg-white p-2 shadow-md">
          <img className="mx-auto block rounded" src={qr} width="160" height="160" alt="Mã QR soát vé" />
        </div>
      )}
      <p className="m-0 text-sm text-[#D4D7E0]">
        <strong>Mã vé</strong>{" "}
        <code className="ml-1 rounded bg-black/40 px-2 py-0.5 font-bold tracking-wider text-[#F5C518] border border-white/12">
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
      {feedback && <p role="status" className="m-0 text-xs font-semibold text-[#6EE7B7]">{feedback}</p>}
    </div>
  );
}

export function TicketList({ booking }) {
  if (booking.status !== "confirmed" || !booking.tickets?.length) return null;
  return (
    <section className="my-4 space-y-3">
      <div className="section-head-title">
        <span className="section-accent-bar" aria-hidden="true" />
        <h2 className="m-0 text-lg font-bold">Vé điện tử</h2>
      </div>
      <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {booking.tickets.map(ticket => (
          <li key={ticket.id} className="panel border-t-4 border-t-[#DF2144] text-center space-y-2">
            <p className="m-0 inline-flex items-center justify-center rounded-full bg-[#DF2144]/18 px-3 py-1 text-sm font-extrabold text-[#FF9CB0] border border-[#DF2144]/40">
              Ghế {ticket.seatLabel}
            </p>
            {ticket.status === "valid" && canonicalCode.test(ticket.qrToken ?? "")
              ? <TicketCode key={ticket.qrToken} code={ticket.qrToken} />
              : <p className="m-0 text-sm text-[#B8BECB]">{({ checked_in: "Đã soát vé", void: "Vé đã hủy" })[ticket.status] ?? "Mã vé chưa có"}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
