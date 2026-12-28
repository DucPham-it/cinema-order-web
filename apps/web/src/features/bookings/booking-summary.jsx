import { useState } from "react";
import { useLanguage } from "../../lib/i18n.js";
import { cinemaDateTime, showtimeTimeLabel } from "../catalog/showtime-date.js";
import { formatVnd } from "../../lib/format.js";
export { formatVnd };
export const bookingStatus = {
  pending_payment: "Chờ thanh toán", confirmed: "Đã xác nhận", payment_failed: "Thanh toán thất bại",
  expired: "Đã hết hạn", cancellation_pending: "Đang xử lý hủy", cancelled: "Đã hủy",
};

const seatKinds = { standard: "Thường", regular: "Thường", vip: "VIP", couple: "Đôi" };
export const displayPrice = value => value == null ? "—" : formatVnd(value);

export function BookingCodeBadge({ code, isLookupCode = true }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState("");
  if (!code) return null;

  const label = isLookupCode ? t("Mã đặt chỗ") : t("Mã đơn hàng");
  const codeAriaLabel = isLookupCode ? t("Mã dùng để tra cứu đặt chỗ") : t("Mã đơn hàng");
  const copyAriaLabel = isLookupCode
    ? (copied ? t("Đã sao chép mã đặt chỗ") : t("Sao chép mã đặt chỗ"))
    : (copied ? t("Đã sao chép mã đơn hàng") : t("Sao chép mã đơn hàng"));
  const copyTitle = copied ? t("Đã sao chép") : (isLookupCode ? t("Sao chép mã đặt chỗ") : t("Sao chép mã đơn hàng"));

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setFeedback(isLookupCode ? "Đã sao chép mã đặt chỗ." : "Đã sao chép mã đơn hàng.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setFeedback(
        isLookupCode
          ? "Hãy chọn và sao chép mã đặt chỗ ở trên."
          : "Hãy chọn và sao chép mã đơn hàng ở trên."
      );
    }
  }

  return (
    <>
      <div className="booking-reference booking-code-row">
        <span className="booking-code-label">{label}:</span>{" "}
        <code className="select-all booking-code-value" aria-label={codeAriaLabel}>{code}</code>
        <button
          type="button"
          className="booking-code-copy"
          onClick={handleCopy}
          aria-label={copyAriaLabel}
          title={copyTitle}
        >
          {copied ? (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          )}
        </button>
      </div>
      {feedback && <p role="status" className="booking-code-feedback">{t(feedback)}</p>}
    </>
  );
}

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

export function BookingSummary({ booking, showStatus = true, showtimeInfo }) {
  const { t } = useLanguage();
  const detail = booking.showtime ? { ...showtimeInfo?.detail, ...booking.showtime } : showtimeInfo?.detail;
  const cinemaName = booking.showtime?.cinemaName ?? showtimeInfo?.cinemaName;
  const movieTitle = booking.showtime?.movieTitle ?? showtimeInfo?.movieTitle;
  const { seats = [], combos = [], contact } = booking;
  const referenceCode = booking.bookingCode || booking.id;
  const shownOnTicket = booking.status === "confirmed" && booking.tickets?.length > 0;
  return <div className="booking-review">
    <div className="booking-review-top">
      <div>
        {!shownOnTicket && <BookingCodeBadge code={referenceCode} isLookupCode={Boolean(booking.bookingCode)} />}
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
        <div><strong data-no-translate="">{combo.name}</strong><small>{combo.quantity}{t(" × ")}{displayPrice(combo.unitPriceVnd)}</small></div>
        <strong>{displayPrice(combo.quantity * combo.unitPriceVnd)}</strong>
      </div>) : <p className="booking-muted">{t("Không chọn combo.")}</p>}
      <BookingPair label={t("Tiền combo")}>{displayPrice(booking.comboSubtotalVnd)}</BookingPair>
    </section>
    <div className="booking-total"><BookingPair label={t("Tổng tiền")}>{displayPrice(booking.totalVnd)}</BookingPair></div>
  </div>;
}
