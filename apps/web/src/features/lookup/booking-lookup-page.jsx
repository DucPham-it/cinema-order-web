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

  return <div className="mx-auto grid max-w-3xl gap-4">
    <section className="panel border-t-4 border-t-[#A52C20] space-y-3">
      <p className="cinema-eyebrow mb-0"><span className="cinema-eyebrow-dot" aria-hidden="true" />Khách vãng lai &amp; mã đơn</p>
      <h1 className="m-0">Tra cứu đặt chỗ</h1>
      <p className="m-0 text-sm text-[#645E69]">Nhập mã đặt chỗ được cấp sau khi đặt vé để xem trạng thái thanh toán, vé điện tử QR hoặc gửi yêu cầu hủy.</p>
      <form className="max-w-lg pt-1" noValidate onSubmit={handleSubmit(lookup)}>
        <Field name="bookingCode" label="Mã đặt chỗ" register={register} errors={errors}
          autoComplete="off" spellCheck={false} maxLength={512} disabled={isSubmitting} />
        <Button disabled={isSubmitting}>{isSubmitting ? "Đang tra cứu…" : "Tra cứu"}</Button>
      </form>
      {error && <p role="alert" className="field-error">{error}</p>}
      {result && !result.booking && <p role="status" className="text-[#645E69]">Chưa có thông tin đặt chỗ.</p>}
    </section>
    {result?.booking && <BookingDetails booking={result.booking} code={result.bookingCode}
      onCancelled={booking => setResult(current => current === result ? { ...current, booking } : current)} />}
  </div>;
}
