import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router";
import { useBooking, useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary, formatVnd } from "../bookings/booking-summary.jsx";
import { TicketList } from "../tickets/ticket-list.jsx";
import { PaymentPanel } from "../payment/payment-panel.jsx";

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
  const { hold, dispatch } = useBooking();
  const [order, setOrder] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!hold || order) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [hold, order]);

  if (order) return <div className="space-y-3">
    <h1 className="text-2xl font-semibold">Đặt vé</h1>
    {order.booking.bookingCode && <div className="panel">
      <p>Mã dùng để tra cứu đặt chỗ</p>
      <code className="break-all select-all">{order.booking.bookingCode}</code>
      <p><Link to="/lookup" className="underline">Tra cứu đặt chỗ</Link></p>
    </div>}
    {order.booking.paymentRequired ? <PaymentPanel booking={order.booking} showtimeId={order.showtimeId} />
      : <section className="panel"><BookingSummary booking={order.booking} /><TicketList booking={order.booking} /></section>}
  </div>;

  // The hold can expire locally while Core is returning a successful booking.
  // Keep that submission mounted until the response arrives.
  const checkoutHold = hold ?? submission?.hold;
  const isPending = checkoutHold && submission?.hold === checkoutHold;
  const remaining = hold ? Math.max(0, Math.ceil((Date.parse(hold.expiresAt) - now) / 1000)) : 0;
  if (!checkoutHold || (remaining <= 0 && !isPending)) return <section className="panel">
    <h1>Đặt vé</h1><p>Chưa có ghế đang giữ hoặc đã hết thời gian giữ ghế.</p>
    {submission?.expiredError && <p role="alert" className="field-error">{submission.expiredError}</p>}
    <Link to={hold ? "/showtimes/" + hold.showtimeId + "/seats" : "/"} className="underline">Chọn ghế</Link>
  </section>;

  return <CheckoutForm key={checkoutHold.id + ":" + checkoutHold.version}
    hold={checkoutHold} remaining={remaining} session={session}
    onSubmitting={() => setSubmission({ hold: checkoutHold })}
    onSettled={expiredError => setSubmission(current => {
      if (current?.hold !== checkoutHold) return current;
      return expiredError ? { expiredError } : null;
    })}
    onBooked={booking => {
      setOrder({ booking, showtimeId: checkoutHold.showtimeId });
      dispatch({ type: "booked", hold: checkoutHold });
    }} />;
}

function CheckoutForm({ hold, remaining, session, onSubmitting, onSettled, onBooked }) {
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
      const { data } = await api.get("/showtimes/" + hold.showtimeId, { signal });
      return (await api.get("/cinemas/" + data.data.cinemaId + "/combos", { signal, params: { pageSize: 100 } })).data.data.items;
    },
  });

  async function submit(contact) {
    if (!isCurrent()) return;
    setError("");
    if (Date.parse(hold.expiresAt) <= Date.now()) {
      setError("Đã hết thời gian giữ ghế.");
      return;
    }
    onSubmitting();
    let expiredError;
    try {
      const { data } = await api.post("/bookings", {
        holdId: hold.id, holdVersion: hold.version, contact,
        combos: Object.entries(quantities).filter(([, quantity]) => quantity > 0)
          .map(([comboId, quantity]) => ({ comboId, quantity })),
      }, session.user ? undefined : { skipAuth: true, headers: { "X-Hold-Token": hold.holdToken } });
      if (!isCurrent()) return;
      onBooked(data.data);
      void queryClient.invalidateQueries({ queryKey: ["seatmap", hold.showtimeId] });
      void queryClient.invalidateQueries({ queryKey: ["customer-bookings"] });
    } catch (failure) {
      if (!isCurrent()) return;
      const details = failure.response?.data?.error?.details ?? [];
      for (const { field } of details) {
        const name = field?.replace(/^contact\./, "");
        if (["name", "email", "phone"].includes(name)) {
          setFieldError(name, { type: "server", message: "Máy chủ từ chối thông tin này. Vui lòng kiểm tra lại." });
        }
      }
      const message = requestMessage(failure);
      if (Date.parse(hold.expiresAt) <= Date.now()) expiredError = message;
      setError(message);
    } finally {
      onSettled(expiredError);
    }
  }

  return <section className="panel form-panel">
    <h1>Thông tin đặt vé</h1>
    {remaining > 0 ? <p>Còn {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")} giữ ghế</p>
      : <p role="status">Đã hết thời gian giữ ghế. Đang chờ kết quả đặt vé…</p>}
    <form noValidate onSubmit={handleSubmit(submit)} className="mt-4 grid gap-4">
      <Field name="name" label="Họ tên" register={register} errors={errors} autoComplete="name" disabled={isSubmitting} />
      <Field name="email" label="Email" type="email" register={register} errors={errors} autoComplete="email" disabled={isSubmitting} />
      <Field name="phone" label="Số điện thoại" type="tel" register={register} errors={errors} autoComplete="tel" disabled={isSubmitting} />
      <fieldset disabled={isSubmitting} className="space-y-2">
        <legend className="font-semibold">Combo bắp nước</legend>
        {combos.isPending && <p role="status">Đang tải combo…</p>}
        {combos.isError && <p role="alert" className="field-error">{requestMessage(combos.error)}</p>}
        {combos.data?.length === 0 && <p>Rạp chưa có combo.</p>}
        {combos.data?.map(combo => <label key={combo.id} className="flex flex-wrap items-center justify-between gap-2">
          <span>{combo.name} · {formatVnd(combo.priceVnd)}</span>
          <input type="number" min="0" max="2147483647" step="1" value={quantities[combo.id] ?? 0} className="w-24"
            onChange={event => {
              const quantity = event.target.valueAsNumber;
              setQuantities(previous => ({ ...previous, [combo.id]:
                Number.isInteger(quantity) && quantity > 0 ? Math.min(quantity, 2147483647) : 0 }));
            }} />
        </label>)}
      </fieldset>
      <p>Tổng tiền do máy chủ xác nhận sau khi tạo đơn.</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div><Button disabled={isSubmitting || remaining <= 0}>{isSubmitting ? "Đang tạo đơn…" : "Xác nhận đặt vé"}</Button></div>
    </form>
  </section>;
}
