import { localizeComboName, useLanguage } from "../../lib/i18n.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { contactSchema as contactContract, MAX_INT32 } from "../../../../../packages/contracts/schemas/booking-tickets.js";
import { formField } from "../../lib/form-schema.js";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useBooking, useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary, formatVnd } from "../bookings/booking-summary.jsx";
import { TicketList } from "../tickets/ticket-list.jsx";
import { BookingDetails } from "../bookings/booking-details.jsx";
import { fetchBookingDetails } from "../bookings/booking-api.js";
import { readCheckout, rememberCheckout } from "./checkout-recovery.js";
import { BookingHeading } from "../../components/booking-timeline.jsx";
import { useBookingShowtime } from "../bookings/booking-showtime.js";

const millisecondsPerSecond = 1_000;
const maxComboQuantity = MAX_INT32;
const bookingsPath = "/bookings";
const comboImageBase =
  "https://api-website.cinestar.com.vn/media/.thumbswysiwyg/pictures/HINHQRORDER/";
const comboImages = {
  "Combo Gấu": "Combo_G_u_k_m_Snack_Th_i_.jpg?rand=1788947004",
  "Combo Có Gấu": "Combo_C_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020",
  "Combo Nhà Gấu": "Combo_Nh_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020",
};
const contactSchema = contactContract.extend({
  name: z.string().trim().pipe(formField(contactContract.shape.name, issue => issue.code === "too_big" ? "Họ tên tối đa 100 ký tự." : "Nhập họ tên.")),
  email: formField(contactContract.shape.email, issue => issue.code === "too_big" ? "Email tối đa 254 ký tự." : "Nhập email hợp lệ."),
  phone: z.string().trim().pipe(formField(contactContract.shape.phone, "Nhập số điện thoại hợp lệ.")),
});

export function CheckoutPage() {
  const { t } = useLanguage();
  const session = useSession();
  if (!session.ready) return <p role="status">{t("Đang kiểm tra phiên…")}</p>;
  if (session.user && session.user.role !== "customer") return <p role="alert">{t("Tài khoản này không thể đặt vé.")}</p>;
  return <CheckoutContent key={session.version} session={session} />;
}

function CheckoutContent({ session }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { key, pathname, state } = useLocation();
  const isResult = pathname === "/checkout/payment" || pathname === "/checkout/ticket";
  const entry = isResult ? state?.checkoutEntry : key;
  const { hold: activeHold, dispatch } = useBooking(state?.showtimeId);
  const userId = session.user?.id ?? null;
  const [saved] = useState(() => entry && (isResult || !activeHold) ? readCheckout(entry, userId) : null);
  const [submission, setSubmission] = useState(null);
  const submittedHold = submission?.hold;
  // Core can commit before expiry while the response is still in transit.
  const expiredDuringSubmit = submittedHold && Date.parse(submittedHold.expiresAt) <= Date.now();
  const hold = activeHold ?? (expiredDuringSubmit ? submittedHold : null);
  useLayoutEffect(() => {
    if (submittedHold && hold !== submittedHold) setSubmission(null);
    if (activeHold && activeHold !== submission?.failedHold && submission?.expiredError) setSubmission(null);
  }, [activeHold, hold, submittedHold, submission]);
  const [order, setOrder] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!hold || order) return;
    const tick = setInterval(() => setNow(Date.now()), millisecondsPerSecond);
    return () => clearInterval(tick);
  }, [hold, order]);

  if (order && order.entry === entry) {
    return isResult ? <CheckoutResult {...order} /> : <p role="status">{t("Đang tải đơn đặt vé…")}</p>;
  }
  if (saved && saved.entry === entry) return <RestoredCheckout saved={saved} version={session.version} />;
  if (isResult) return <Navigate to="/checkout" replace />;

  const remaining = activeHold
    ? Math.max(0, Math.ceil((Date.parse(activeHold.expiresAt) - now) / millisecondsPerSecond))
    : 0;
  if (!hold || (remaining <= 0 && hold !== submittedHold)) return <section className="panel">
    <h1>{t("Đặt vé")}</h1><p>{t("Chưa có ghế đang giữ hoặc đã hết thời gian giữ ghế.")}</p>
    {submission?.expiredError && <p role="alert" className="field-error">{t(submission.expiredError)}</p>}
    <Link to={hold ? "/showtimes/" + hold.showtimeId + "/seats" : "/"} className="underline">{t("Chọn ghế")}</Link>
  </section>;

  return <CheckoutForm key={hold.id + ":" + hold.version} {...{ hold, remaining, session }}
    onSubmitting={() => setSubmission({ hold })}
    onSettled={expiredError => setSubmission(current => {
      if (current?.hold !== hold) return current;
      return expiredError ? { expiredError, failedHold: hold } : null;
    })}
    onBooked={booking => {
      rememberCheckout(entry, userId, booking);
      setOrder({ booking, showtimeId: hold.showtimeId, entry });
      dispatch({ type: "booked", hold });
      void navigate(booking.paymentRequired || booking.totalVnd > 0 ? "/checkout/payment" : "/checkout/ticket",
        { replace: true, state: { checkoutEntry: entry } });
    }} />;
}

function RestoredCheckout({ saved, version }) {
  const { t } = useLanguage();
  const detail = useQuery({
    queryKey: ["restored-checkout", version, saved.id],
    queryFn: ({ signal }) => fetchBookingDetails(saved.id, saved.code, signal),
    gcTime: 0,
  });
  if (detail.isPending) return <p role="status">{t("Đang tải đơn đặt vé…")}</p>;
  if (detail.isError) return <p role="alert">{t(requestMessage(detail.error))} <Button onClick={() => detail.refetch()}>{t("Thử lại")}</Button></p>;
  return <CheckoutResult booking={{ ...detail.data, bookingCode: saved.code }} showtimeId={detail.data.showtimeId} entry={saved.entry} />;
}

function CheckoutResult({ booking, showtimeId, entry }) {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const [resolved, setResolved] = useState(null);
  const heading = useRef(null);
  const current = {
    ...booking, ...resolved, bookingCode: booking.bookingCode, showtimeId,
    showtime: resolved?.showtime ? { ...booking.showtime, ...resolved.showtime } : booking.showtime,
  };
  const showtimeInfo = useBookingShowtime(showtimeId, current.showtime);
  const confirmed = current.status === "confirmed";
  const pending = current.status === "pending_payment";
  const failed = current.status === "payment_failed";
  const reviewConfirmed = confirmed && !resolved && current.totalVnd > 0 && pathname === "/checkout/payment";
  const ticketRoute = { checkoutEntry: entry };
  const seatMapPath = "/showtimes/" + encodeURIComponent(showtimeId) + "/seats";
  useEffect(() => {
    heading.current?.focus();
  }, [current.status, pathname]);
  if (confirmed && !reviewConfirmed && pathname !== "/checkout/ticket") {
    return <Navigate to="/checkout/ticket" replace state={ticketRoute} />;
  }
  if (!confirmed && pathname !== "/checkout/payment") {
    return <Navigate to="/checkout/payment" replace state={ticketRoute} />;
  }
  if (reviewConfirmed) return <div className="booking-flow booking-payment-flow">
    <BookingHeading step={3} headingRef={heading} title={t("Thanh toán")}
      description={t("Đơn này đã được xác nhận.")} />
    <section className="panel booking-receipt">
      <BookingSummary booking={current} showtimeInfo={showtimeInfo} />
      <Button asChild><Link to="/checkout/ticket" replace state={ticketRoute}>{t("Xem vé điện tử")}</Link></Button>
    </section>
  </div>;
  return <div className="booking-flow booking-payment-flow">
    {(pending || failed || confirmed) && <Button asChild variant="outline" className="payment-mobile-back">
      <Link to={confirmed ? "/" : seatMapPath}>{t(confirmed ? "← Về trang chủ" : "← Quay lại")}</Link>
    </Button>}
    <BookingHeading step={confirmed ? 4 : 3} headingRef={heading}
      title={confirmed ? t("Đặt vé thành công") : pending ? t("Thanh toán") : failed ? t("Thanh toán thất bại") : t("Kết quả thanh toán")}
      description={confirmed ? t("Vé điện tử của bạn đã sẵn sàng.")
        : pending ? t("Kiểm tra thông tin đơn hàng trước khi thanh toán.")
          : failed ? t("Giao dịch chưa hoàn tất. Ghế đã được nhả.") : t("Kiểm tra trạng thái đơn đặt vé của bạn.")} />
    {pending
      ? <BookingDetails booking={current} code={current.bookingCode} onCancelled={setResolved} showtimeInfo={showtimeInfo} inCheckout />
      : <section className="panel booking-receipt">
        {failed && <h2 className="payment-summary-heading">{t("Tổng kết đơn hàng")}</h2>}
        <BookingSummary booking={current} showtimeInfo={showtimeInfo} copyBookingCode={confirmed} />
        {confirmed && <p className="booking-confirmation">{t("Đơn đã xác nhận. Bạn có thể xem vé điện tử bên dưới.")}</p>}
        {failed && <p className="payment-notice payment-notice-error" role="status">
          {t("Thanh toán không thành công.")}
        </p>}
        <TicketList booking={current} movieTitle={showtimeInfo.movieTitle} cinemaName={showtimeInfo.cinemaName}
          auditoriumName={showtimeInfo.detail?.auditoriumName} startsAt={showtimeInfo.detail?.startsAt} />
        <div className="booking-receipt-actions">
          {current.bookingCode && <Link to="/lookup" className="underline">{t("Tra cứu đặt chỗ")}</Link>}
          {["payment_failed", "expired"].includes(current.status) && <Button asChild variant="outline">
            <Link to={seatMapPath}>{t("Chọn ghế cho đơn mới")}</Link>
          </Button>}
        </div>
      </section>}
    {confirmed && <div className="payment-home-action">
      <Button asChild variant="outline"><Link to="/">{t("Về trang chủ")}</Link></Button>
    </div>}
  </div>;
}

function ComboImage({ image, name }) {
  const [failed, setFailed] = useState(false);
  if (image && !failed) {
    return <img className="checkout-combo-image" src={comboImageBase + image} alt="" onError={() => setFailed(true)} />;
  }
  const icon = /nước suối|water/i.test(name) ? "💧" : /combo|drink|nước/i.test(name) ? "🥤" : "🍿";
  return <span aria-hidden="true" className="checkout-combo-icon">{icon}</span>;
}

function CheckoutForm({ hold, remaining, session, onSubmitting, onSettled, onBooked }) {
  const { t } = useLanguage();
  const [quantities, setQuantities] = useState({});
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const activeHold = useRef(null);
  useLayoutEffect(() => {
    activeHold.current = hold;
    return () => { activeHold.current = null; };
  }, [hold]);

  const isCurrent = () => activeHold.current === hold && session.isCurrent(session.version);
  const { register, watch, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: session.user?.fullName ?? "", email: session.user?.email ?? "", phone: session.user?.phone ?? "" },
  });
  const showtimeInfo = useBookingShowtime(hold.showtimeId);
  const { detail } = showtimeInfo;
  const combos = useQuery({
    queryKey: ["checkout-combos", hold.showtimeId],
    queryFn: ({ signal }) => fetchAllItems("/cinemas/" + detail.cinemaId + "/combos", { signal }),
    enabled: !!detail?.cinemaId,
  });

  async function submitBooking(contact) {
    if (!isCurrent()) return;
    setError("");
    if (Date.parse(hold.expiresAt) <= Date.now()) {
      setError("Đã hết thời gian giữ ghế.");
      return;
    }
    onSubmitting();
    let expiredError;
    try {
      const { data: bookingResponse } = await api.post(bookingsPath, {
        holdId: hold.id, holdVersion: hold.version, contact,
        combos: Object.entries(quantities).filter(([, quantity]) => quantity > 0)
          .map(([comboId, quantity]) => ({ comboId, quantity })),
      }, session.user ? undefined : { skipAuth: true, headers: { "X-Hold-Token": hold.holdToken } });
      if (!isCurrent()) return;
      onBooked({ ...bookingResponse.data, contact, showtime: bookingResponse.data.showtime ?? detail });
      void queryClient.invalidateQueries({ queryKey: ["seatmap", hold.showtimeId] });
      void queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
    } catch (failure) {
      if (!isCurrent()) return;
      const details = failure.response?.data?.error?.details;
      for (const detail of Array.isArray(details) ? details : []) {
        if (typeof detail?.field !== "string") continue;
        const name = detail.field.replace(/^contact\./, "");
        if (["name", "email", "phone"].includes(name)) {
          setFieldError(name, { type: "server", message: "Máy chủ từ chối thông tin này. Vui lòng kiểm tra lại." });
        }
      }
      const message = failure.response?.data?.error?.code === "HOLD_EXPIRED"
        ? "Đã hết thời gian giữ ghế."
        : requestMessage(failure);
      if (Date.parse(hold.expiresAt) <= Date.now()) expiredError = message;
      setError(message);
    } finally {
      if (isCurrent()) onSettled(expiredError);
    }
  }

  const seatMap = queryClient.getQueryData(["seatmap", hold.showtimeId])?.seats ?? [];
  const seats = (hold.seatIds ?? []).map(seatId => {
    const seat = seatMap.find(candidate => candidate.id === seatId);
    return { seatId, seatLabel: seat?.label ?? "—", seatKind: seat?.kind, priceVnd: seat?.priceVnd };
  });
  const selectedCombos = (combos.data ?? []).filter(combo => quantities[combo.id] > 0).map(combo => ({
    comboId: combo.id, name: combo.name, unitPriceVnd: combo.priceVnd, quantity: quantities[combo.id],
  }));
  const ticketSubtotalVnd = seats.every(seat => seat.priceVnd != null)
    ? seats.reduce((total, seat) => total + seat.priceVnd, 0) : undefined;
  const comboSubtotalVnd = selectedCombos.reduce((total, combo) => total + combo.quantity * combo.unitPriceVnd, 0);
  const draft = {
    showtimeId: hold.showtimeId, showtime: detail, contact: watch(), seats, combos: selectedCombos,
    ticketSubtotalVnd, comboSubtotalVnd,
    totalVnd: ticketSubtotalVnd == null ? undefined : ticketSubtotalVnd + comboSubtotalVnd,
  };
  function setQuantity(id, quantity) {
    setQuantities(previous => ({
      ...previous,
      [id]: Number.isInteger(quantity) ? Math.max(0, Math.min(quantity, maxComboQuantity)) : 0,
    }));
  }

  return <div className="booking-flow">
    <BookingHeading step={2} title={t("Thông tin đặt vé")} description={t("Kiểm tra thông tin liên hệ và lựa chọn đồ ăn, thức uống.")} />
    <form noValidate onSubmit={handleSubmit(submitBooking)} className="checkout-layout">
      <div className="checkout-fields">
        <section className="panel">
          <h2>{t("Thông tin liên hệ")}</h2>
          <Field name="name" label={t("Họ và tên")} register={register} errors={errors} autoComplete="name" disabled={isSubmitting} />
          <Field name="email" label={t("Email nhận vé")} type="email" register={register} errors={errors} autoComplete="email" disabled={isSubmitting} />
          <Field name="phone" label={t("Số điện thoại")} type="tel" register={register} errors={errors} autoComplete="tel" disabled={isSubmitting} />
          <p className="booking-muted">{t("Vé điện tử sẽ được gửi tới email này.")}</p>
        </section>
        <section className="panel">
          <h2 id="checkout-combos">{t("Combo bắp nước")}</h2>
          <p className="booking-muted">{t("Tùy chọn · có thể bỏ qua")}</p>
          <fieldset disabled={isSubmitting} aria-labelledby="checkout-combos">
            {combos.isPending && !showtimeInfo.error && <p role="status">{t("Đang tải combo…")}</p>}
            {(combos.error || showtimeInfo.error) && <p role="alert" className="field-error">
              {t(requestMessage(combos.error ?? showtimeInfo.error))}
            </p>}
            {combos.data?.length === 0 && <p>{t("Rạp chưa có combo.")}</p>}
            {combos.data?.map(combo => {
              const quantity = quantities[combo.id] ?? 0;
              const [title, ...parts] = combo.name.split(" · ");
              const description = localizeComboName(parts.join(" · "), t);
              const displayName = localizeComboName(combo.name, t);
              const image = Object.hasOwn(comboImages, title) ? comboImages[title] : undefined;
              return <div key={combo.id} className="checkout-combo">
                <ComboImage key={image} image={image} name={combo.name} />
                <div className="checkout-combo-copy">
                  <strong data-no-translate="">{t(title)}</strong>
                  {description && <p className="booking-muted" data-no-translate="">{description}</p>}
                  <p className="checkout-combo-price">{formatVnd(combo.priceVnd)}</p>
                </div>
                <div className="checkout-quantity">
                  <button type="button" aria-label={t("Giảm {combo}", { combo: displayName })} disabled={!quantity}
                    onClick={() => setQuantity(combo.id, quantity - 1)}>−</button>
                  <input type="number" min="0" max={maxComboQuantity} step="1" value={quantity}
                    aria-label={t("Số lượng {combo}", { combo: displayName })} style={{ width: `${String(quantity).length + 1}ch` }}
                    onChange={event => setQuantity(combo.id, event.target.valueAsNumber)} />
                  <button type="button" aria-label={t("Thêm {combo}", { combo: displayName })} disabled={quantity === maxComboQuantity}
                    onClick={() => setQuantity(combo.id, quantity + 1)}>+</button>
                </div>
              </div>;
            })}
          </fieldset>
        </section>
      </div>
      <aside className="panel checkout-summary">
        <h2>{t("Tổng kết đơn hàng")}</h2>
        <BookingSummary booking={draft} showStatus={false} showtimeInfo={showtimeInfo} />
        {error && <p role="alert" className="field-error">{t(error)}</p>}
        <div className="checkout-summary-footer">
          {remaining > 0 ? <p className="checkout-countdown">{t("Còn {time} giữ ghế", {
            time: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`,
          })}</p>
            : <p role="status">{t("Đang chờ kết quả đặt vé…")}</p>}
          <Button disabled={isSubmitting}>{isSubmitting ? t("Đang tạo đơn…") : t("Tiếp tục thanh toán →")}</Button>
        </div>
      </aside>
    </form>
  </div>;
}
