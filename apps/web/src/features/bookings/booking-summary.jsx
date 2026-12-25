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
    <div className="space-y-2.5 rounded-lg bg-[#F9EFE5] border border-[#DED1C5] p-4 text-sm text-[#24213D]">
      {showStatus && (
        <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#DED1C5] pb-2.5 font-semibold text-[#212156]">
          Trạng thái{" "}
          <strong className={statusClass[booking.status] ?? "status-chip"}>
            {bookingStatus[booking.status] ?? "Đang cập nhật"}
          </strong>
        </p>
      )}
      {booking.showtime?.startsAt && (
        <p className="m-0 font-bold text-[#212156]">
          Suất chiếu {showtime.format(new Date(booking.showtime.startsAt))}
        </p>
      )}
      {booking.seats?.length > 0 && (
        <p className="m-0 font-bold text-[#A52C20]">
          Ghế {booking.seats.map(seat => seat.seatLabel).join(", ")}
        </p>
      )}
      {booking.combos?.length > 0 && (
        <ul aria-label="Combo" className="m-0 list-disc pl-5 text-[#24213D]">
          {booking.combos.map(combo => (
            <li key={combo.comboId}>{combo.name} × {combo.quantity}</li>
          ))}
        </ul>
      )}
      {booking.contact && (
        <p className="m-0 break-words text-[#645E69]">
          Liên hệ {booking.contact.name} · {booking.contact.email}
        </p>
      )}
      {booking.ticketSubtotalVnd !== undefined && (
        <p className="m-0 text-[#645E69]">Tiền vé {formatVnd(booking.ticketSubtotalVnd)}</p>
      )}
      {booking.comboSubtotalVnd !== undefined && (
        <p className="m-0 text-[#645E69]">Tiền combo {formatVnd(booking.comboSubtotalVnd)}</p>
      )}
      <p className="m-0 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DED1C5] pt-2.5 text-base font-bold text-[#212156]">
        Tổng tiền <strong className="text-xl font-extrabold text-[#A52C20]">{formatVnd(booking.totalVnd)}</strong>
      </p>
    </div>
  );
}
