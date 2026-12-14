import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSession } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingDetails, readBooking } from "../bookings/shared.jsx";

const schema = z.object({ bookingCode: z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/, "Nhập mã đặt chỗ 43 ký tự.") });

export function LookupPage() {
  const session = useSession();
  return <Lookup key={session.version} session={session} />;
}

function Lookup({ session }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema), defaultValues: { bookingCode: "" },
  });

  async function lookup({ bookingCode }) {
    setResult(null);
    setError("");
    try {
      const booking = await readBooking(null, bookingCode);
      if (session.isCurrent(session.version)) setResult({ booking, bookingCode });
    } catch (failure) {
      if (session.isCurrent(session.version)) setError(requestMessage(failure));
    }
  }

  return <div className="space-y-4">
    <section className="panel form-panel">
      <h1>Tra cứu đặt chỗ</h1>
      <form noValidate onSubmit={handleSubmit(lookup)}>
        <Field name="bookingCode" label="Mã đặt chỗ" register={register} errors={errors}
          autoComplete="off" spellCheck={false} maxLength={60} disabled={isSubmitting} />
        <Button disabled={isSubmitting}>{isSubmitting ? "Đang tra cứu…" : "Tra cứu"}</Button>
      </form>
      {error && <p role="alert" className="field-error">{error}</p>}
      {result && !result.booking && <p role="status">Chưa có thông tin đặt chỗ.</p>}
    </section>
    {result?.booking && <BookingDetails booking={result.booking} code={result.bookingCode}
      onCancelled={booking => setResult({ ...result, booking })} />}
  </div>;
}
