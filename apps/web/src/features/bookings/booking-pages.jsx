import { Link, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { BookingDetails } from "./booking-details.jsx";
import { bookingStatus, formatVnd } from "./booking-summary.jsx";
import { fetchBookingDetails } from "./booking-api.js";

function CustomerOnly({ children }) {
  const { ready, user, version } = useSession();
  if (!ready) return <p role="status">Đang kiểm tra phiên…</p>;
  if (!user) return <p><Link to="/login">Đăng nhập</Link> để xem lịch sử đặt vé.</p>;
  if (user.role !== "customer") return <p role="alert">Màn hình dành cho khách hàng.</p>;
  return <div key={version}>{children}</div>;
}

export function BookingHistoryPage() {
  return <CustomerOnly><BookingHistoryContent /></CustomerOnly>;
}

function BookingHistoryContent() {
  const [params, setParams] = useSearchParams();
  const { version } = useSession();
  const requestedPage = Number(params.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const list = useQuery({
    queryKey: ["customer-bookings", version, page],
    queryFn: async ({ signal }) => (await api.get("/me/bookings", { params: { page, pageSize: 20 }, signal })).data.data,
    refetchInterval: ({ state }) => {
      const deadlines = (state.data?.items ?? []).filter(item => item.status === "pending_payment")
        .map(item => Date.parse(item.expiresAt)).filter(Number.isFinite);
      if (state.error || !deadlines.length) return false;
      return Math.max(1000, Math.min(...deadlines) - Date.now());
    },
    refetchOnWindowFocus: "always",
  });

  return <section className="panel space-y-4">
    <div className="flex items-center gap-3">
      <span className="section-accent-bar" aria-hidden="true" />
      <h1 className="m-0">Lịch sử đặt vé</h1>
    </div>
    {list.isPending ? <p role="status" className="text-[#645E69]">Đang tải lịch sử…</p>
      : list.isError ? <p role="alert" className="field-error">{requestMessage(list.error)}</p>
      : list.data.items.length ? <ul className="grid list-none gap-3 p-0 md:grid-cols-2">
        {list.data.items.map(item => <li key={item.id} className="rounded-lg border border-[#DED1C5] border-l-4 border-l-[#A52C20] bg-[#F9EFE5] p-4 space-y-1.5 transition-colors hover:border-[#A52C20]">
          <Link className="break-all font-bold text-[#212156] underline hover:text-[#A52C20]" to={"/me/bookings/" + item.id}>Đơn {item.id}</Link>
          <p className="m-0 text-sm text-[#645E69]">{bookingStatus[item.status]} · <strong className="text-[#A52C20]">{formatVnd(item.totalVnd)}</strong></p>
        </li>)}
      </ul> : <p className="text-[#645E69]">Chưa có đơn đặt vé.</p>}
    <div className="pager">
      {page > 1 && <button type="button" onClick={() => setParams({ page: page - 1 })}>Trang trước</button>}
      {list.data && page * list.data.pagination.pageSize < list.data.pagination.total &&
        <button type="button" onClick={() => setParams({ page: page + 1 })}>Trang sau</button>}
    </div>
  </section>;
}

export function BookingDetailPage() {
  const { bookingId } = useParams();
  return <CustomerOnly><BookingDetailContent key={bookingId} bookingId={bookingId} /></CustomerOnly>;
}

function BookingDetailContent({ bookingId }) {
  const { version } = useSession();
  const client = useQueryClient();
  const key = ["customer-booking", version, bookingId];
  const detail = useQuery({ queryKey: key, queryFn: ({ signal }) => fetchBookingDetails(bookingId, null, signal) });

  return <div className="space-y-3">
    <Link to="/me/bookings" className="underline">Về lịch sử đặt vé</Link>
    <h1 className="text-2xl font-semibold">Chi tiết đặt vé</h1>
    {detail.isPending ? <p role="status">Đang tải chi tiết…</p>
      : detail.isError ? <p role="alert">{requestMessage(detail.error)}</p>
      : detail.data ? <BookingDetails booking={detail.data} onCancelled={booking => client.setQueryData(key, booking)} />
      : <p>Chưa có thông tin đặt chỗ.</p>}
  </div>;
}
