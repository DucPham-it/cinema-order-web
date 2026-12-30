import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { TicketList } from "../tickets/ticket-list.jsx";
import {
  fetchBookingDetails,
  guestBookingRequestConfig,
} from "./booking-api.js";
import { BookingStatusCheck } from "./booking-status-check.jsx";
import { BookingSummary } from "./booking-summary.jsx";
import { PaymentPanel } from "../payment/payment-panel.jsx";

function cancellationBlock(booking, now) {
  if (booking.status === "pending_payment") {
    return Date.parse(booking.expiresAt) > now
      ? ""
      : "Đơn đã hết hạn thanh toán.";
  }

  if (booking.status !== "confirmed") return "";

  if (booking.tickets?.some(t => t.status === "checked_in")) {
    return "Đơn đã có vé được soát nên không thể hủy.";
  }

  const start = Date.parse(booking.showtime?.startsAt);

  if (!Number.isFinite(start)) {
    return "Chưa xác định được giờ chiếu.";
  }

  return start - now >= 120 * 60_000
    ? ""
    : "Chỉ được hủy khi còn ít nhất 120 phút trước giờ chiếu.";
}

export function BookingDetails({ booking, code, onCancelled, inCheckout = false, showtimeInfo }) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!["pending_payment", "confirmed"].includes(booking.status)) {
      return;
    }

    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, [booking.id, booking.status]);

  const cancelReason = cancellationBlock(booking, now);

  const expiredPending =
    booking.status === "pending_payment" &&
    !(Date.parse(booking.expiresAt) > now);

  const canRequest =
    ["pending_payment", "confirmed"].includes(booking.status) &&
    !cancelReason;

  useEffect(() => {
    if (expiredPending && !busy) {
      setConfirming(false);
      setError("");
    }
  }, [expiredPending, busy]);

  async function requestCancellation() {
    const currentTime = Date.now();
    const reason = cancellationBlock(booking, currentTime);

    if (reason) {
      setNow(currentTime);
      setConfirming(false);
      return;
    }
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
      if (!session.isCurrent(session.version)) return;

      const errorCode = failure.response?.data?.error?.code;

      if (errorCode === "CANCELLATION_NOT_ALLOWED") {
        if (
          failure.response?.status === 409 &&
          booking.status === "pending_payment"
        ) {
          try {
            const latest = await fetchBookingDetails(
              booking.id,
              code,
            );

            if (!session.isCurrent(session.version)) return;

            if (
              latest?.id === booking.id &&
              latest.status !== booking.status
            ) {
              setConfirming(false);
              setError("");
              onCancelled(latest);

              await Promise.all([
                queryClient.invalidateQueries({
                  queryKey: ["seatmap", booking.showtimeId],
                }),
                queryClient.invalidateQueries({
                  queryKey: ["customer-bookings"],
                }),
              ]);

              return;
            }
          } catch (refreshError) {
            if (!session.isCurrent(session.version)) return;

            setError(requestMessage(refreshError));
            return;
          }
        }

        setError("Đơn đặt vé không đủ điều kiện hủy.");
      } else if (errorCode === "TICKET_ALREADY_USED") {
        setError("Đơn đã có vé được soát nên không thể hủy.");
      } else {
        setError(requestMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  if (
    booking.status === "pending_payment" &&
    (inCheckout || booking.totalVnd > 0) &&
    !confirming &&
    !busy
  ) {
    return (
      <PaymentPanel
        key={booking.id}
        booking={{
          ...booking,
          bookingCode: code ?? null,
        }}
        showtimeId={booking.showtimeId}
        now={now}
        inCheckout={inCheckout}
        showtimeInfo={showtimeInfo}
        onResolved={onCancelled}
        onCancel={() => {
          setError("");
          setConfirming(true);
        }}
      />
    );
}

  const displayBooking = code
  ? { ...booking, bookingCode: code }
  : booking;

return <section className="panel space-y-3">
  <BookingSummary
    booking={displayBooking}
    showtimeInfo={showtimeInfo}
    showStatus={!expiredPending}
  />
  <TicketList booking={displayBooking} />
    {cancelReason && (
      <p role="status" className="field-error">
        {t(cancelReason)}
      </p>
    )}
    {booking.status === "cancellation_pending" && <BookingStatusCheck booking={booking} code={code}
      showtimeId={booking.showtimeId} onResolved={onCancelled} />}
    {canRequest && !confirming && <Button type="button" variant="outline" onClick={() => setConfirming(true)}>{t("Hủy đặt chỗ")}</Button>}
    {canRequest && confirming && <div className="space-y-2">
      <p>{t("Bạn muốn gửi yêu cầu hủy đặt chỗ này?")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={requestCancellation}>{busy ? t("Đang xử lý…") : t("Xác nhận hủy")}</Button>
        <Button type="button" disabled={busy} variant="outline" onClick={() => setConfirming(false)}>{t("Quay lại")}</Button>
      </div>
    </div>}
    {error && <p role="alert" className="field-error">{t(error)}</p>}
  </section>;
}
