import { useLanguage } from "../../lib/i18n.js";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSession } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingDetails } from "../bookings/booking-details.jsx";
import { fetchBookingDetails } from "../bookings/booking-api.js";

const schema = z.object({
  bookingCode: z.string().trim().min(32, "Mã đặt chỗ phải có từ 32 đến 512 ký tự.")
    .max(512, "Mã đặt chỗ phải có từ 32 đến 512 ký tự."),
});

export function LookupPage() {
  const session = useSession();
  return <BookingLookupForm key={session.version} session={session} />;
}

function BookingLookupForm({ session }) {
  const { t } = useLanguage();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema), defaultValues: { bookingCode: "" },
  });

  async function lookup({ bookingCode }) {
    setResult(null);
    setError("");
    try {
      const booking = await fetchBookingDetails(null, bookingCode);
      if (session.isCurrent(session.version)) setResult({ booking, bookingCode });
    } catch (failure) {
      if (session.isCurrent(session.version)) setError(requestMessage(failure));
    }
  }

  return <div className="lookup-page">
    <section className="panel lookup-form-panel">
      <h1>{t("Tra cứu đặt chỗ")}</h1>
      <p className="lookup-help">{t("Nhập mã đặt chỗ đã nhận qua email để xem đơn.")}</p>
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
