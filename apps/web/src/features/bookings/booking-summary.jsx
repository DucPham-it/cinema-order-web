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
