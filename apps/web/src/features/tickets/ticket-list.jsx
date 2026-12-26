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
  return <>
    {qr && <img className="mx-auto" src={qr} width="160" height="160" alt="Mã QR soát vé" />}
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

export function TicketList({ booking }) {
  if (booking.status !== "confirmed" || !booking.tickets?.length) return null;
  return <section className="my-4 space-y-3">
    <h2 className="text-lg font-semibold">Vé điện tử</h2>
    <ul className="grid list-none gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {booking.tickets.map(ticket => <li key={ticket.id} className="panel text-center">
        <p className="font-semibold">Ghế {ticket.seatLabel}</p>
        {ticket.status === "valid" && canonicalCode.test(ticket.qrToken ?? "")
          ? <TicketCode key={ticket.qrToken} code={ticket.qrToken} />
          : <p>{({ checked_in: "Đã soát vé", void: "Vé đã hủy" })[ticket.status] ?? "Mã vé chưa có"}</p>}
      </li>)}
    </ul>
  </section>;
}
