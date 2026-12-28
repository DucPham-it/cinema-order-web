import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { lookupBookingBodySchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";
import { formField } from "../../lib/form-schema.js";
import { useSession } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingDetails } from "../bookings/booking-details.jsx";
import { fetchBookingDetails } from "../bookings/booking-api.js";

const schema = lookupBookingBodySchema.extend({
  bookingCode: z.string().trim().pipe(formField(lookupBookingBodySchema.shape.bookingCode,
    "Hãy sao chép đầy đủ mã tra cứu trong email xác nhận hoặc phần tổng kết đơn.")),
});

export function LookupPage() {
  const session = useSession();
  return <BookingLookupForm key={session.version} session={session} />;
}

function BookingLookupForm({ session }) {
  const { t } = useLanguage();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema), defaultValues: { bookingCode: "" },
  });

  async function lookup({ bookingCode }) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResult(null);
    setError("");
    try {
      const booking = await fetchBookingDetails(null, bookingCode, controller.signal);
      if (!controller.signal.aborted && session.isCurrent(session.version)) setResult({ booking, bookingCode });
    } catch (failure) {
      if (!controller.signal.aborted && session.isCurrent(session.version)) setError(requestMessage(failure));
    }
  }

  return <div className="lookup-page">
    <section className="panel lookup-form-panel">
      <h1>{t("Tra cứu đặt chỗ")}</h1>
      <p className="lookup-help">{t("Dùng mã tra cứu trong email xác nhận hoặc phần tổng kết đơn. Mã XXXX-XXXX trên vé dùng để soát vé.")}</p>
      <form noValidate onSubmit={handleSubmit(lookup)}>
        <Field name="bookingCode" label={t("Mã đặt chỗ")} register={register} errors={errors}
          autoComplete="off" spellCheck={false} maxLength={512} disabled={isSubmitting} />
        <Button disabled={isSubmitting}>{isSubmitting ? t("Đang tra cứu…") : t("Tra cứu")}</Button>
      </form>
      {error && <p role="alert" className="field-error">{t(error)}</p>}
      {result && !result.booking && <p role="status">{t("Chưa có thông tin đặt chỗ.")}</p>}
    </section>
    {result?.booking && <BookingDetails booking={result.booking} code={result.bookingCode}
      onCancelled={booking => setResult(current => current === result ? { ...current, booking } : current)} />}
  </div>;
}
