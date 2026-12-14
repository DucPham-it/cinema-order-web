import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { TicketList } from "../tickets/TicketList.jsx";

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const showtime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});
export const formatVnd = value => vnd.format(value);
export const bookingStatus = {
  pending_payment: "Chờ thanh toán", confirmed: "Đã xác nhận", payment_failed: "Thanh toán thất bại",
  expired: "Đã hết hạn", cancellation_pending: "Đang xử lý hủy", cancelled: "Đã hủy",
};
export const guestConfig = code => ({ skipAuth: true, headers: { "X-Booking-Code": code } });
export const readBooking = async (id, code, signal) => {
  const response = code
    ? await api.post("/bookings/lookup", { bookingCode: code }, { skipAuth: true, signal })
    : await api.get("/bookings/" + encodeURIComponent(id), { signal });
  return response.data.data;
};

export function BookingSummary({ booking, showStatus = true }) {
  return <div className="space-y-2">
    {showStatus && <p>Trạng thái <strong>{bookingStatus[booking.status] ?? "Đang cập nhật"}</strong></p>}
    {booking.showtime?.startsAt && <p>Suất chiếu {showtime.format(new Date(booking.showtime.startsAt))}</p>}
    {booking.seats?.length > 0 && <p>Ghế {booking.seats.map(seat => seat.seatLabel).join(", ")}</p>}
    {booking.combos?.length > 0 && <ul aria-label="Combo">{booking.combos.map(combo =>
      <li key={combo.comboId}>{combo.name} × {combo.quantity}</li>,
    )}</ul>}
    {booking.contact && <p className="break-words">Liên hệ {booking.contact.name} · {booking.contact.email}</p>}
    {booking.ticketSubtotalVnd !== undefined && <p>Tiền vé {formatVnd(booking.ticketSubtotalVnd)}</p>}
    {booking.comboSubtotalVnd !== undefined && <p>Tiền combo {formatVnd(booking.comboSubtotalVnd)}</p>}
    <p>Tổng tiền <strong>{formatVnd(booking.totalVnd)}</strong></p>
  </div>;
}

export function BookingDetails({ booking, code, onCancelled }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const queryClient = useQueryClient();
  const canRequest = ["pending_payment", "confirmed"].includes(booking.status);

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/bookings/" + encodeURIComponent(booking.id) + "/cancellations", undefined,
        code ? guestConfig(code) : undefined);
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
    {canRequest && !confirming && <Button type="button" variant="outline" onClick={() => setConfirming(true)}>Hủy đặt chỗ</Button>}
    {canRequest && confirming && <div className="space-y-2">
      <p>Bạn muốn gửi yêu cầu hủy đặt chỗ này?</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={cancel}>{busy ? "Đang xử lý…" : "Xác nhận hủy"}</Button>
        <Button type="button" disabled={busy} variant="outline" onClick={() => setConfirming(false)}>Quay lại</Button>
      </div>
    </div>}
    {error && <p role="alert" className="field-error">{error}</p>}
  </section>;
}
