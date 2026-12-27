import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BookingStatusCheck } from "../bookings/booking-status-check.jsx";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary, formatVnd } from "../bookings/booking-summary.jsx";
import { guestBookingRequestConfig } from "../bookings/booking-api.js";
import { TicketList } from "../tickets/ticket-list.jsx";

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
  const config = bookingCode ? guestBookingRequestConfig(bookingCode) : undefined;
  const pending = current.status === "pending_payment";
  const [localNow, setLocalNow] = useState(Date.now);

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
      const { data } = paymentId
        ? await api.post(path + "/" + encodeURIComponent(paymentId) + "/simulations", { outcome }, config)
        : await api.post(path, undefined, config);
      if (!session.isCurrent(session.version)) return;
      if (paymentId) setProcessing(true);
      else if (data.data.status === "processing") setPreparing(true);
      else {
        setPreparing(false);
        setPaymentId(data.data.paymentId);
      }
    } catch (failure) {
      if (!session.isCurrent(session.version)) return;
      const code = failure.response?.data?.error?.code;
      if (failure.response?.status === 409 && ["BOOKING_NOT_PAYABLE", "PAYMENT_OUTCOME_CONFLICT"].includes(code)) {
        setPreparing(false);
        setProcessing(true);
      } else setError(requestMessage(failure));
    } finally { setBusy(false); }
  }

  return <div className="payment-review">
    <section className="panel checkout-summary">
      <h2>{t("Tổng kết đơn hàng")}</h2>
      <BookingSummary booking={current} showtimeInfo={showtimeInfo} showStatus={!(pending && (processing || expired))} />
      {!pending && <TicketList booking={current} />}
    </section>
    <section className="panel payment-actions" aria-label={t("Thanh toán")}>
      {pending && <div className="payment-action-heading">
        <h2>{t("Thanh toán mô phỏng")}</h2>
        <div className="payment-amount"><span className="booking-muted">{t("Số tiền thanh toán")}</span><strong>{formatVnd(current.totalVnd)}</strong></div>
      </div>}
      {pending && preparing && !expired && (
        <p role="status">{t("Đang chuẩn bị giao dịch…")}</p>
      )}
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
        <div className="flex flex-wrap gap-2">
          {paymentId ? (
            <>
              <Button
                type="button"
                disabled={busy}
                onClick={() => submitPaymentAction("succeeded")}
              >
                {t("Mô phỏng thành công")}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => submitPaymentAction("failed")}
              >
                {t("Mô phỏng thất bại")}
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
              disabled={busy}
              onClick={onCancel}
            >
              {t("Hủy đặt chỗ")}
            </Button>
          )}
        </div>
      )}
      {["payment_failed", "expired"].includes(current.status) && <div>
        <p>{t("Hãy giữ ghế và tạo đơn mới để tiếp tục.")}</p>
        <Button asChild variant="outline">
          <Link to={"/showtimes/" + encodeURIComponent(showtimeId) + "/seats"}>{t("Chọn ghế cho đơn mới")}</Link>
        </Button>
      </div>}
    </section>
  </div>;
}
