import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingSummary } from "../bookings/booking-summary.jsx";
import { guestBookingRequestConfig, fetchBookingDetails } from "../bookings/booking-api.js";
import { TicketList } from "../tickets/ticket-list.jsx";

export function PaymentPanel({ booking, showtimeId }) {
  const [paymentId, setPaymentId] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const client = useQueryClient();
  const bookingCode = booking.bookingCode;
  const path = "/bookings/" + encodeURIComponent(booking.id) + "/payments";
  const config = bookingCode ? guestBookingRequestConfig(bookingCode) : undefined;
  const query = useQuery({
    queryKey: ["checkout-payment", session.version, booking.id],
    queryFn: async ({ signal }) => {
      const result = await fetchBookingDetails(booking.id, bookingCode, signal);
      if (result?.status && result.status !== "pending_payment") {
        void client.invalidateQueries({ queryKey: ["seatmap", showtimeId] });
        void client.invalidateQueries({ queryKey: ["customer-bookings"] });
      }
      return result;
    },
    enabled: processing,
    refetchInterval: ({ state }) => processing && !state.error &&
      (!state.data || state.data.status === "pending_payment") ? 1500 : false,
    gcTime: 0,
  });
  const current = query.data ?? booking;
  const pending = current.status === "pending_payment";

  async function submitPaymentAction(outcome) {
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
      if (session.isCurrent(session.version)) setError(requestMessage(failure));
    } finally { setBusy(false); }
  }

  return <section className="panel space-y-3">
    <h2 className="text-lg font-semibold">Thanh toán mô phỏng</h2>
    <BookingSummary booking={current} showStatus={!(processing && pending)} />
    {preparing && <p role="status">Đang chuẩn bị giao dịch…</p>}
    {processing && pending && <p role="status">Đang chờ máy chủ xác nhận kết quả…</p>}
    {query.isError && <p role="alert" className="field-error">{requestMessage(query.error)}</p>}
    {error && <p role="alert" className="field-error">{error}</p>}
    {processing && pending && <Button type="button" variant="outline" disabled={query.isFetching}
      onClick={() => query.refetch()}>Kiểm tra trạng thái</Button>}
    {pending && !processing && <div className="flex flex-wrap gap-2">
      {paymentId ? <>
        <Button type="button" disabled={busy} onClick={() => submitPaymentAction("succeeded")}>Mô phỏng thành công</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => submitPaymentAction("failed")}>Mô phỏng thất bại</Button>
      </> : <Button type="button" disabled={busy} onClick={() => submitPaymentAction()}>{busy ? "Đang tạo giao dịch…" : preparing ? "Kiểm tra giao dịch" : "Tạo giao dịch"}</Button>}
    </div>}
    {current.status === "payment_failed" && <div>
      <p>Hãy giữ ghế và tạo đơn mới để tiếp tục.</p>
      <Button asChild variant="outline">
        <Link to={"/showtimes/" + encodeURIComponent(showtimeId) + "/seats"}>Chọn ghế cho đơn mới</Link>
      </Button>
    </div>}
    <TicketList booking={current} />
  </section>;
}
