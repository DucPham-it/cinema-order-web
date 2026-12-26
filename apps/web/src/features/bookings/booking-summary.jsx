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

const seatKinds = { standard: "Thường", regular: "Thường", vip: "VIP", couple: "Đôi" };
export const displayPrice = value => value == null ? "—" : formatVnd(value);

export function BookingPair({ label, children, noTranslate = false }) {
  return <div className="booking-pair"><span>{label}</span><strong data-no-translate={noTranslate ? "" : undefined}>{children}</strong></div>;
}

export function ShowtimeRows({ detail, cinemaName, includeRoom }) {
  const startsAt = Date.parse(detail?.startsAt);
  const parts = Number.isFinite(startsAt) ? showtime.formatToParts(startsAt) : [];
  const part = type => parts.find(entry => entry.type === type)?.value;
  return <>
    <BookingPair label="Rạp" noTranslate>{cinemaName ?? "—"}</BookingPair>
    {includeRoom && <BookingPair label="Phòng chiếu" noTranslate>{detail?.auditoriumName ?? "—"}</BookingPair>}
    <BookingPair label="Ngày chiếu">{parts.length ? [part("day"), part("month"), part("year")].join("/") : "—"}</BookingPair>
    <BookingPair label="Giờ chiếu">{parts.length ? [part("hour"), part("minute")].join(":") : "—"}</BookingPair>
    <BookingPair label="Định dạng">{detail?.format ?? "—"}</BookingPair>
  </>;
}

export function SeatPriceLines({ seats }) {
  return seats.map(({ seatId, seatLabel, seatKind, priceVnd }) => <div className="booking-price-line" key={seatId}>
    <div><strong>{seatKinds[seatKind] ?? "Ghế"} · <span data-no-translate="">{seatLabel}</span></strong>
      {priceVnd != null && <small>1 × {displayPrice(priceVnd)}</small>}
    </div>
    <strong>{displayPrice(priceVnd)}</strong>
  </div>);
}

export function BookingSummary({ booking, showStatus = true, showtimeInfo }) {
  const { detail = booking.showtime, cinemaName, movieTitle } = showtimeInfo ?? {};
  const { seats = [], combos = [], contact } = booking;
  return <div className="booking-review">
    <div className="booking-review-top">
      <div>
        {booking.bookingCode && <div className="booking-reference">
          <code className="select-all" aria-label="Mã dùng để tra cứu đặt chỗ">{booking.bookingCode}</code>
        </div>}
        <h3>{movieTitle ? <span data-no-translate="">{movieTitle}</span> : "Đơn đặt vé"}</h3>
      </div>
      {showStatus && booking.status && <span className={`booking-status booking-status-${booking.status}`}>
        {bookingStatus[booking.status] ?? "Đang cập nhật"}
      </span>}
    </div>
    <section>
      <h4>Suất chiếu</h4>
      <ShowtimeRows detail={detail} cinemaName={cinemaName} includeRoom />
    </section>
    <section>
      <h4>Thông tin liên hệ</h4>
      <BookingPair label="Họ và tên" noTranslate={!!contact?.name}>{contact?.name || "Chưa nhập"}</BookingPair>
      <BookingPair label="Email nhận vé" noTranslate={!!contact?.email}>{contact?.email || "Chưa nhập"}</BookingPair>
      <BookingPair label="Số điện thoại" noTranslate={!!contact?.phone}>{contact?.phone || "Chưa nhập"}</BookingPair>
    </section>
    <section>
      <h4>Vé đã chọn · {seats.length} ghế</h4>
      <BookingPair label="Ghế" noTranslate={seats.length > 0}>{seats.map(seat => seat.seatLabel).join(", ") || "Chưa chọn"}</BookingPair>
      <SeatPriceLines seats={seats} />
      <BookingPair label="Tiền vé">{displayPrice(booking.ticketSubtotalVnd)}</BookingPair>
    </section>
    <section>
      <h4>Combo bắp nước</h4>
      {combos.length ? combos.map(combo => <div className="booking-price-line" key={combo.comboId}>
        <div><strong data-no-translate="">{combo.name}</strong><small>{combo.quantity} × {displayPrice(combo.unitPriceVnd)}</small></div>
        <strong>{displayPrice(combo.quantity * combo.unitPriceVnd)}</strong>
      </div>) : <p className="booking-muted">Không chọn combo.</p>}
      <BookingPair label="Tiền combo">{displayPrice(booking.comboSubtotalVnd)}</BookingPair>
    </section>
    <div className="booking-total"><BookingPair label="Tổng tiền">{displayPrice(booking.totalVnd)}</BookingPair></div>
  </div>;
}
