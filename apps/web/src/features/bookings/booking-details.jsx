import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { TicketList } from "../tickets/ticket-list.jsx";
import { guestBookingRequestConfig } from "./booking-api.js";
import { BookingStatusCheck } from "./booking-status-check.jsx";
import { BookingSummary } from "./booking-summary.jsx";

export function BookingDetails({ booking, code, onCancelled }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const queryClient = useQueryClient();
  const canRequest = ["pending_payment", "confirmed"].includes(booking.status);

  async function requestCancellation() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/bookings/" + encodeURIComponent(booking.id) + "/cancellations", undefined,
        code ? guestBookingRequestConfig(code) : undefined);
      if (!session.isCurrent(session.version)) return;
      const result = data.data;
      onCancelled({ ...booking, ...result, tickets: [] });
      setConfirming(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["seatmap", booking.showtimeId] }),
        queryClient.invalidateQueries({ queryKey: ["customer-bookings"] }),
      ]);
    } catch (failure) {
      if (session.isCurrent(session.version)) setError(requestMessage(failure));
    } finally { setBusy(false); }
  }

  return <section className="panel space-y-3">
    <BookingSummary booking={booking} />
    <TicketList booking={booking} />
    {booking.status === "cancellation_pending" && <BookingStatusCheck booking={booking} code={code}
      showtimeId={booking.showtimeId} onResolved={onCancelled} />}
    {canRequest && !confirming && <Button type="button" variant="outline" onClick={() => setConfirming(true)}>Hủy đặt chỗ</Button>}
    {canRequest && confirming && <div className="space-y-2">
      <p>Bạn muốn gửi yêu cầu hủy đặt chỗ này?</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={requestCancellation}>{busy ? "Đang xử lý…" : "Xác nhận hủy"}</Button>
        <Button type="button" disabled={busy} variant="outline" onClick={() => setConfirming(false)}>Quay lại</Button>
      </div>
    </div>}
    {error && <p role="alert" className="field-error">{error}</p>}
  </section>;
}
