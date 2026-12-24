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

const statusClass = {
  confirmed: "status-chip status-chip-confirmed",
  pending_payment: "status-chip status-chip-warning",
  cancellation_pending: "status-chip status-chip-warning",
  payment_failed: "status-chip status-chip-danger",
  expired: "status-chip status-chip-danger",
  cancelled: "status-chip status-chip-danger",
};

export function BookingSummary({ booking, showStatus = true }) {
  return (
    <div className="space-y-2.5 rounded-xl bg-[#1A1A1F] border border-white/10 p-4 text-sm text-[#E2E8F0]">
      {showStatus && (
        <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          Trạng thái{" "}
          <strong className={statusClass[booking.status] ?? "status-chip"}>
            {bookingStatus[booking.status] ?? "Đang cập nhật"}
          </strong>
        </p>
      )}
      {booking.showtime?.startsAt && (
        <p className="m-0 font-medium text-white">
          Suất chiếu {showtime.format(new Date(booking.showtime.startsAt))}
        </p>
      )}
      {booking.seats?.length > 0 && (
        <p className="m-0 font-bold text-[#7EE0FF]">
          Ghế {booking.seats.map(seat => seat.seatLabel).join(", ")}
        </p>
      )}
      {booking.combos?.length > 0 && (
        <ul aria-label="Combo" className="m-0 list-disc pl-5 text-[#E2E8F0]">
          {booking.combos.map(combo => (
            <li key={combo.comboId}>{combo.name} × {combo.quantity}</li>
          ))}
        </ul>
      )}
      {booking.contact && (
        <p className="m-0 break-words text-[#D4D7E0]">
          Liên hệ {booking.contact.name} · {booking.contact.email}
        </p>
      )}
      {booking.ticketSubtotalVnd !== undefined && (
        <p className="m-0 text-[#D4D7E0]">Tiền vé {formatVnd(booking.ticketSubtotalVnd)}</p>
      )}
      {booking.comboSubtotalVnd !== undefined && (
        <p className="m-0 text-[#D4D7E0]">Tiền combo {formatVnd(booking.comboSubtotalVnd)}</p>
      )}
      <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-base font-semibold text-white">
        Tổng tiền <strong className="text-lg font-extrabold text-[#F5C518]">{formatVnd(booking.totalVnd)}</strong>
      </p>
    </div>
  );
}
