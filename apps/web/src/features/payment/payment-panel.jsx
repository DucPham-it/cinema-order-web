import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { BookingStatusCheck } from "../bookings/booking-status-check.jsx";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary, formatVnd } from "../bookings/booking-summary.jsx";
import { guestBookingRequestConfig } from "../bookings/booking-api.js";
import { TicketList } from "../tickets/ticket-list.jsx";

const paymentRequestTimeoutMs = 20_000;

export function PaymentPanel({
  booking,
  showtimeId,
  onResolved,
  onCancel,
  now,
  inCheckout = false,
  showtimeInfo,
}) {
  const { t } = useLanguage();
  const [paymentId, setPaymentId] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const [current, setCurrent] = useState(booking);
  const bookingCode = booking.bookingCode;
  const path = "/bookings/" + encodeURIComponent(booking.id) + "/payments";
  const config = bookingCode
    ? { ...guestBookingRequestConfig(bookingCode), timeout: paymentRequestTimeoutMs }
    : { timeout: paymentRequestTimeoutMs };
  const pending = current.status === "pending_payment";
  const [localNow, setLocalNow] = useState(Date.now);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (now !== undefined || !pending) return;

    const timer = setInterval(() => {
      setLocalNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, [now, pending]);

  const expired = pending && !(Date.parse(booking.expiresAt) > (now ?? localNow));
  async function submitPaymentAction(outcome) {
    if (!(Date.parse(booking.expiresAt) > Date.now())) {
      setLocalNow(Date.now());
      setError("Đơn đã hết hạn thanh toán.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      let id = paymentId;
      if (!id) {
        const { data } = await api.post(path, undefined, config);
        if (!mounted.current || !session.isCurrent(session.version)) return;
        if (data.data.status === "processing") {
          setPreparing(true);
          return;
        }
        id = data.data.paymentId;
        setPreparing(false);
        setPaymentId(id);
      }
      if (!outcome || !id) return;
      if (!(Date.parse(booking.expiresAt) > Date.now())) {
        setLocalNow(Date.now());
        return;
      }
      await api.post(path + "/" + encodeURIComponent(id) + "/simulations", { outcome }, config);
      if (mounted.current && session.isCurrent(session.version)) setProcessing(true);
    } catch (failure) {
      if (!mounted.current || !session.isCurrent(session.version)) return;
      const code = failure.response?.data?.error?.code;
      if (failure.response?.status === 409 && ["BOOKING_NOT_PAYABLE", "PAYMENT_OUTCOME_CONFLICT"].includes(code)) {
        setPreparing(false);
        setProcessing(true);
      } else {
        if (code === "PAYMENT_UNAVAILABLE") setPreparing(false);
        setError(code === "PAYMENT_NOT_READY"
          ? "Giao dịch thanh toán chưa sẵn sàng. Vui lòng thử lại."
          : code === "PAYMENT_UNAVAILABLE"
            ? "Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau."
            : requestMessage(failure));
      }
    } finally { if (mounted.current) setBusy(false); }
  }

  if (!pending) return <section className="panel booking-receipt">
    <BookingSummary booking={current} showtimeInfo={showtimeInfo} />
    <TicketList booking={current} movieTitle={showtimeInfo?.movieTitle} cinemaName={showtimeInfo?.cinemaName}
      auditoriumName={showtimeInfo?.detail?.auditoriumName} startsAt={showtimeInfo?.detail?.startsAt} />
    {["payment_failed", "expired"].includes(current.status) && <Button asChild variant="outline">
      <Link to={"/showtimes/" + encodeURIComponent(showtimeId) + "/seats"}>{t("Chọn ghế cho đơn mới")}</Link>
    </Button>}
  </section>;

  return <div className="payment-review">
    <section className="panel checkout-summary payment-order-summary">
      <h2>{t("Tổng kết đơn hàng")}</h2>
      <BookingSummary booking={current} showtimeInfo={showtimeInfo} showStatus={!(pending && (processing || expired))} />
    </section>
    <section className="panel payment-actions" aria-label={t("Thanh toán")}>
      {pending && <div className="payment-action-heading">
        <div><h2>{t("Thanh toán mô phỏng")}</h2>
          <p className="booking-muted">{t("Không sử dụng tiền thật. Chọn kết quả để thử luồng thanh toán.")}</p>
        </div>
        <div className="payment-amount"><span className="booking-muted">{t("Số tiền thanh toán")}</span><strong>{formatVnd(current.totalVnd)}</strong></div>
      </div>}
      {pending && preparing && !expired && (
        <p role="status">{t("Đang chuẩn bị giao dịch…")}</p>
      )}
      {!processing && !preparing && !expired && !error && <p className="payment-notice">
        {t("Đơn đang chờ thanh toán. Hoàn tất trước khi hết hạn giữ chỗ.")}
      </p>}
      {processing && pending && <p role="status">{t("Đang chờ máy chủ xác nhận kết quả…")}</p>}
      {pending && !expired && error && (
        <p role="alert" className="field-error">
          {t(error)}
        </p>
      )}
      {pending && (processing || (expired && !busy)) && (
        <BookingStatusCheck
          booking={booking}
          code={bookingCode}
          showtimeId={showtimeId}
          onResolved={onResolved ?? setCurrent}
        />
      )}
      {pending && !processing && expired && (
        <p role="status" className="field-error">
          {t("Đơn đã hết hạn thanh toán.")}
        </p>
      )}

      {pending && !processing && !expired && (
        <div className="payment-button-group">
          {inCheckout && <Button asChild variant="outline" className="payment-back">
            <Link to={"/showtimes/" + encodeURIComponent(showtimeId) + "/seats"}
              aria-disabled={busy || undefined} onClick={event => { if (busy) event.preventDefault(); }}>{t("← Quay lại")}</Link>
          </Button>}
          {(paymentId || (inCheckout && !preparing)) ? (
            <>
              <Button
                type="button"
                disabled={busy}
                onClick={() => submitPaymentAction("succeeded")}
              >
                {t(inCheckout ? "Thanh toán thành công" : "Mô phỏng thành công")}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="payment-secondary"
                disabled={busy}
                onClick={() => submitPaymentAction("failed")}
              >
                {t(inCheckout ? "Thanh toán thất bại" : "Mô phỏng thất bại")}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => submitPaymentAction()}
            >
              {busy
                ? t("Đang tạo giao dịch…")
                : preparing
                  ? t("Kiểm tra giao dịch")
                  : onResolved && !inCheckout
                    ? t("Tiếp tục thanh toán")
                    : t("Tạo giao dịch")}
            </Button>
          )}

          {onCancel && (
            <Button
              type="button"
              variant="outline"
              className="payment-cancel"
              disabled={busy}
              onClick={onCancel}
            >
              {t(inCheckout ? "Hủy đơn" : "Hủy đặt chỗ")}
            </Button>
          )}
        </div>
      )}
    </section>
  </div>;
}
