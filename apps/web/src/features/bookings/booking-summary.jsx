import { useState } from "react";
import { localizeComboName, useLanguage } from "../../lib/i18n.js";
import { Button } from "../../components/ui/button.jsx";
import { cinemaDateTime, showtimeTimeLabel } from "../catalog/showtime-date.js";
import { formatVnd } from "../../lib/format.js";
export { formatVnd };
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
  const { t, locale } = useLanguage();
  const startsAt = Date.parse(detail?.startsAt);
  const hasStartsAt = Number.isFinite(startsAt);
  const date = cinemaDateTime(locale, { day: "2-digit", month: locale === "vi-VN" ? "2-digit" : "short", year: "numeric" });
  return <>
    <BookingPair label={t("Rạp")} noTranslate>{cinemaName ?? "—"}</BookingPair>
    {includeRoom && <BookingPair label={t("Phòng chiếu")} noTranslate>{detail?.auditoriumName ?? "—"}</BookingPair>}
    <BookingPair label={t("Ngày chiếu")}>{hasStartsAt ? date.format(startsAt) : "—"}</BookingPair>
    <BookingPair label={t("Giờ chiếu")}>{hasStartsAt ? showtimeTimeLabel(startsAt, locale) : "—"}</BookingPair>
    <BookingPair label={t("Định dạng")}>{detail?.format ?? "—"}</BookingPair>
  </>;
}

export function SeatPriceLines({ seats }) {
  const { t } = useLanguage();
  return seats.map(({ seatId, seatLabel, seatKind, priceVnd }) => <div className="booking-price-line" key={seatId}>
    <div><strong>{t(seatKinds[seatKind] ?? "Ghế")} · <span data-no-translate="">{seatLabel}</span></strong>
      {priceVnd != null && <small>{t("1 × ")}{displayPrice(priceVnd)}</small>}
    </div>
    <strong>{displayPrice(priceVnd)}</strong>
  </div>);
}

export function BookingReference({
  code,
  canCopy = false,
  isLookupCode = true,
}) {
  const { t } = useLanguage();
  const [feedback, setFeedback] = useState("");

  if (!code) return null;

  const label = isLookupCode
    ? "Mã đặt chỗ"
    : "Mã đơn hàng";

  const codeLabel = isLookupCode
    ? "Mã dùng để tra cứu đặt chỗ"
    : "Mã đơn hàng";

  const copyLabel = isLookupCode
    ? "Sao chép mã đặt chỗ"
    : "Sao chép mã đơn hàng";

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);

      setFeedback(
        isLookupCode
          ? "Đã sao chép mã đặt chỗ."
          : "Đã sao chép mã đơn hàng."
      );
    } catch {
      setFeedback(
        isLookupCode
          ? "Hãy chọn và sao chép mã đặt chỗ ở trên."
          : "Hãy chọn và sao chép mã đơn hàng ở trên."
      );
    }
  }

  return (
    <>
      <div
        className={
          canCopy
            ? "booking-reference booking-reference-copy"
            : "booking-reference"
        }
      >
        {(canCopy || !isLookupCode) && <span>{t(label)}</span>}

        <code
          className="select-all"
          data-no-translate=""
          aria-label={t(codeLabel)}
        >
          {code}
        </code>

        {canCopy && (
          <Button
            type="button"
            variant="outline"
            className="booking-copy-button"
            onClick={copyCode}
            aria-label={t(copyLabel)}
            title={t(copyLabel)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
            </svg>
          </Button>
        )}
      </div>

      {feedback && <p role="status">{t(feedback)}</p>}
    </>
  );
}

export function BookingSummary({ booking, showStatus = true, showtimeInfo, copyBookingCode = false }) {
  const { t } = useLanguage();
  const detail = booking.showtime ? { ...showtimeInfo?.detail, ...booking.showtime } : showtimeInfo?.detail;
  const cinemaName = booking.showtime?.cinemaName ?? showtimeInfo?.cinemaName;
  const movieTitle = booking.showtime?.movieTitle ?? showtimeInfo?.movieTitle;
  const { seats = [], combos = [], contact } = booking;
  return <div className="booking-review">
    <div className="booking-review-top">
      <div>
        {booking.bookingCode ? (
          <BookingReference
            key={booking.bookingCode}
            code={booking.bookingCode}
            canCopy={copyBookingCode}
          />
        ) : booking.id && !(
          booking.status === "confirmed" &&
          booking.tickets?.length > 0
        ) ? (
          <BookingReference
            key={booking.id}
            code={booking.id}
            canCopy
            isLookupCode={false}
          />
        ) : null}
        <h3>{movieTitle ? <span data-no-translate="">{movieTitle}</span> : t("Đơn đặt vé")}</h3>
      </div>
      {showStatus && booking.status && <span className={`booking-status booking-status-${booking.status}`}>
        {t(bookingStatus[booking.status] ?? "Đang cập nhật")}
      </span>}
    </div>
    <section>
      <h4>{t("Suất chiếu")}</h4>
      <ShowtimeRows detail={detail} cinemaName={cinemaName} includeRoom />
    </section>
    <section>
      <h4>{t("Thông tin liên hệ")}</h4>
      <BookingPair label={t("Họ và tên")} noTranslate={!!contact?.name}>{contact?.name || t("Chưa nhập")}</BookingPair>
      <BookingPair label={t("Email nhận vé")} noTranslate={!!contact?.email}>{contact?.email || t("Chưa nhập")}</BookingPair>
      <BookingPair label={t("Số điện thoại")} noTranslate={!!contact?.phone}>{contact?.phone || t("Chưa nhập")}</BookingPair>
    </section>
    <section>
      <h4>{t("Vé đã chọn · ")}{seats.length}{t(" ghế")}</h4>
      <BookingPair label={t("Ghế")} noTranslate={seats.length > 0}>{seats.map(seat => seat.seatLabel).join(", ") || t("Chưa chọn")}</BookingPair>
      <SeatPriceLines seats={seats} />
      <BookingPair label={t("Tiền vé")}>{displayPrice(booking.ticketSubtotalVnd)}</BookingPair>
    </section>
    <section>
      <h4>{t("Combo bắp nước")}</h4>
      {combos.length ? combos.map(combo => <div className="booking-price-line" key={combo.comboId}>
        <div><strong data-no-translate="">{localizeComboName(combo.name, t)}</strong><small>{combo.quantity}{t(" × ")}{displayPrice(combo.unitPriceVnd)}</small></div>
        <strong>{displayPrice(combo.quantity * combo.unitPriceVnd)}</strong>
      </div>) : <p className="booking-muted">{t("Không chọn combo.")}</p>}
      <BookingPair label={t("Tiền combo")}>{displayPrice(booking.comboSubtotalVnd)}</BookingPair>
    </section>
    <div className="booking-total"><BookingPair label={t("Tổng tiền")}>{displayPrice(booking.totalVnd)}</BookingPair></div>
  </div>;
}
