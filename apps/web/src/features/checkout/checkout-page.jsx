import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation } from "react-router";
import { useBooking, useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary, formatVnd } from "../bookings/booking-summary.jsx";
import { TicketList } from "../tickets/ticket-list.jsx";
import { PaymentPanel } from "../payment/payment-panel.jsx";
import { fetchBookingDetails } from "../bookings/booking-api.js";
import { readCheckout, rememberCheckout } from "./checkout-recovery.js";
import { BookingTimeline } from "../../components/booking-timeline.jsx";

const millisecondsPerSecond = 1_000;
const maxComboQuantity = 2_147_483_647;
const bookingsPath = "/bookings";
const contactSchema = z.object({
  name: z.string().trim().min(1, "Nhập họ tên.").max(100),
  email: z.email("Nhập email hợp lệ.").max(254),
  phone: z.string().trim().regex(/^\+?[0-9]{8,15}$/, "Nhập số điện thoại hợp lệ."),
});

export function CheckoutPage() {
  const session = useSession();
  if (!session.ready) return <p role="status">Đang kiểm tra phiên…</p>;
  if (session.user && session.user.role !== "customer") return <p role="alert">Tài khoản này không thể đặt vé.</p>;
  return <CheckoutContent key={session.version} session={session} />;
}

function CheckoutContent({ session }) {
  const { key: entry, state } = useLocation();
  const { hold: activeHold, dispatch } = useBooking(state?.showtimeId);
  const userId = session.user?.id ?? null;
  const [saved] = useState(() => activeHold ? null : readCheckout(entry, userId));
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

  if (order) return <CheckoutResult {...order} />;
  if (!hold && saved) return <RestoredCheckout saved={saved} version={session.version} />;

  const remaining = activeHold
    ? Math.max(0, Math.ceil((Date.parse(activeHold.expiresAt) - now) / millisecondsPerSecond))
    : 0;
  if (!hold || (remaining <= 0 && hold !== submittedHold)) return <section className="panel">
    <h1>Đặt vé</h1><p>Chưa có ghế đang giữ hoặc đã hết thời gian giữ ghế.</p>
    {submission?.expiredError && <p role="alert" className="field-error">{submission.expiredError}</p>}
    <Link to={hold ? "/showtimes/" + hold.showtimeId + "/seats" : "/"} className="underline">Chọn ghế</Link>
  </section>;

  return <CheckoutForm key={hold.id + ":" + hold.version} {...{ hold, remaining, session }}
    onSubmitting={() => setSubmission({ hold })}
    onSettled={expiredError => setSubmission(current => {
      if (current?.hold !== hold) return current;
      return expiredError ? { expiredError, failedHold: hold } : null;
    })}
    onBooked={booking => {
      if (booking.paymentRequired) rememberCheckout(entry, userId, booking);
      setOrder({ booking, showtimeId: hold.showtimeId });
      dispatch({ type: "booked", hold });
    }} />;
}

function RestoredCheckout({ saved, version }) {
  const detail = useQuery({
    queryKey: ["restored-checkout", version, saved.id],
    queryFn: ({ signal }) => fetchBookingDetails(saved.id, saved.code, signal),
    gcTime: 0,
  });
  if (detail.isPending) return <p role="status">Đang tải đơn đặt vé…</p>;
  if (detail.isError) return <p role="alert">{requestMessage(detail.error)} <Button onClick={() => detail.refetch()}>Thử lại</Button></p>;
  return <CheckoutResult booking={{ ...detail.data, bookingCode: saved.code }} showtimeId={detail.data.showtimeId} />;
}

function CheckoutResult({ booking, showtimeId }) {
  return <div className="space-y-3">
    <BookingTimeline step={booking.status === "pending_payment" ? 4 : 5} />
    <h1 className="text-2xl font-semibold">Đặt vé</h1>
    {booking.bookingCode && <div className="panel">
      <p>Mã dùng để tra cứu đặt chỗ</p>
      <code className="break-all select-all">{booking.bookingCode}</code>
      <p><Link to="/lookup" className="underline">Tra cứu đặt chỗ</Link></p>
    </div>}
    {booking.status === "pending_payment" ? <PaymentPanel booking={booking} showtimeId={showtimeId} />
      : <section className="panel"><BookingSummary booking={booking} /><TicketList booking={booking} /></section>}
  </div>;
}

const comboImages = {
  "Combo Gấu": "Combo_G_u_k_m_Snack_Th_i_.jpg?rand=1788947004",
  "Combo Có Gấu": "Combo_C_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020",
  "Combo Nhà Gấu": "Combo_Nh_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020",
};

function CheckoutForm({ hold, remaining, session, onSubmitting, onSettled, onBooked }) {
  const [contactStep, setContactStep] = useState(false);
  const [quantities, setQuantities] = useState({});
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const activeHold = useRef(null);
  useLayoutEffect(() => {
    activeHold.current = hold;
    return () => { activeHold.current = null; };
  }, [hold]);

  const isCurrent = () => activeHold.current === hold && session.isCurrent(session.version);
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: session.user?.fullName ?? "", email: session.user?.email ?? "", phone: session.user?.phone ?? "" },
  });
  const combos = useQuery({
    queryKey: ["checkout-combos", hold.showtimeId],
    queryFn: async ({ signal }) => {
      const { data: showtimeResponse } = await api.get("/showtimes/" + hold.showtimeId, { signal });
      return fetchAllItems("/cinemas/" + showtimeResponse.data.cinemaId + "/combos", { signal });
    },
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
      onBooked(bookingResponse.data);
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
      const message = requestMessage(failure);
      if (Date.parse(hold.expiresAt) <= Date.now()) expiredError = message;
      setError(message);
    } finally {
      if (isCurrent()) onSettled(expiredError);
    }
  }

  const selected = (combos.data ?? []).filter(c => quantities[c.id]);
  const subtotal = selected.reduce((sum, c) => sum + c.priceVnd * quantities[c.id], 0);
  return <><BookingTimeline step={contactStep ? 3 : 2} /><section className="panel form-panel">
    <h1>{contactStep ? "Thông tin đặt vé" : "Chọn bắp nước"}</h1>
    {remaining > 0 ? <p>Còn {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")} giữ ghế</p>
      : <p role="status">Đang chờ kết quả đặt vé…</p>}
    {!contactStep ? <div className="grid gap-4 mt-4">
      {combos.isPending && <p role="status">Đang tải combo…</p>}
      {combos.isError && <p role="alert">{requestMessage(combos.error)} <button onClick={() => combos.refetch()}>Thử lại</button></p>}
      {combos.data?.length === 0 && <p>Rạp chưa có combo.</p>}
      {combos.data?.map(combo => {
        const [title, description] = combo.name.split(" · ");
        const image = comboImages[title];
        return <label key={combo.id} className="snack-choice">
          {image && <img src={`https://api-website.cinestar.com.vn/media/.thumbswysiwyg/pictures/HINHQRORDER/${image}`}
            alt="" onError={event => { event.currentTarget.hidden = true; }} />}
          <span><strong>{title}</strong>{description && <small>{description}</small>}{formatVnd(combo.priceVnd)}</span>
          <input type="number" min="0" max={maxComboQuantity} step="1" value={quantities[combo.id] ?? 0}
            onChange={event => {
              const quantity = event.target.valueAsNumber;
              setQuantities(previous => ({ ...previous, [combo.id]:
                Number.isInteger(quantity) && quantity > 0 ? Math.min(quantity, maxComboQuantity) : 0 }));
            }} />
        </label>;
      })}
      <strong aria-live="polite">Bắp nước · {formatVnd(subtotal)}</strong>
      <Button type="button" onClick={() => setContactStep(true)}>{selected.length ? "Tiếp tục" : "Bỏ qua bắp nước"}</Button>
    </div> : <form noValidate onSubmit={handleSubmit(submitBooking)} className="mt-4 grid gap-4">
      <Field name="name" label="Họ tên" register={register} errors={errors} autoComplete="name" disabled={isSubmitting} />
      <Field name="email" label="Email" type="email" register={register} errors={errors} autoComplete="email" disabled={isSubmitting} />
      <Field name="phone" label="Số điện thoại" type="tel" register={register} errors={errors} autoComplete="tel" disabled={isSubmitting} />
      {selected.map(c => <p key={c.id}>{quantities[c.id]} × {c.name} · {formatVnd(c.priceVnd * quantities[c.id])}</p>)}
      <Button type="button" disabled={isSubmitting} onClick={() => setContactStep(false)}>Chỉnh bắp nước</Button>
      <p>Tổng tiền do máy chủ xác nhận sau khi tạo đơn.</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div><Button disabled={isSubmitting}>{isSubmitting ? "Đang tạo đơn…" : "Xác nhận đặt vé"}</Button></div>
    </form>}
  </section></>;
}
