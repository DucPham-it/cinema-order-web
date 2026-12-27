import { useLanguage } from "../../lib/i18n.js";
import { Link, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { BookingDetails } from "./booking-details.jsx";
import { bookingStatus, formatVnd } from "./booking-summary.jsx";
import { fetchBookingDetails } from "./booking-api.js";
import { cinemaDateTime, showtimeTimeLabel } from "../catalog/showtime-date.js";

function CustomerOnly({ children }) {
  const { t } = useLanguage();
  const { ready, user, version } = useSession();
  if (!ready) return <p role="status">{t("Đang kiểm tra phiên…")}</p>;
  if (!user) return <p><Link to="/login">{t("Đăng nhập")}</Link>{t(" để xem lịch sử đặt vé.")}</p>;
  if (user.role !== "customer") return <p role="alert">{t("Màn hình dành cho khách hàng.")}</p>;
  return <div key={version}>{children}</div>;
}

export function BookingHistoryPage() {
  return <CustomerOnly><BookingHistoryContent /></CustomerOnly>;
}

function BookingHistoryContent() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const { version } = useSession();
  const requestedPage = Number(params.get("page"));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const requestedStatus = params.get("status");
  const status = Object.hasOwn(bookingStatus, requestedStatus) ? requestedStatus : "";
  function setFilters(nextPage, nextStatus) {
    setParams({
      ...(nextStatus && { status: nextStatus }),
      ...(nextPage > 1 && { page: nextPage }),
    });
  }
  const list = useQuery({
    queryKey: ["customer-bookings", version, page, status],
    queryFn: async ({ signal }) => (await api.get("/me/bookings", {
      params: { page, pageSize: 20, ...(status && { status }) }, signal,
    })).data.data,
    refetchInterval: ({ state }) => {
      const deadlines = (state.data?.items ?? []).filter(item => item.status === "pending_payment")
        .map(item => Date.parse(item.expiresAt)).filter(Number.isFinite);
      if (state.error || !deadlines.length) return false;
      return Math.max(1000, Math.min(...deadlines) - Date.now());
    },
    refetchOnWindowFocus: "always",
  });

  return <section className="booking-history">
    <nav className="booking-breadcrumb" aria-label={t("Đường dẫn")}>
      <Link to="/">{t("Trang chủ")}</Link> / <span aria-current="page">{t("Vé của tôi")}</span>
    </nav>
    <h1>{t("Vé của tôi")}</h1>
    <p className="booking-history-intro">{t("Theo dõi trạng thái và quản lý các đơn đặt vé.")}</p>
    <section className="panel booking-history-panel" aria-label={t("Danh sách đơn đặt vé")}>
      <form className="booking-history-filters" onSubmit={event => {
        event.preventDefault();
        setFilters(1, event.currentTarget.elements.namedItem("status").value);
      }}>
        <div className="field">
          <label htmlFor="booking-history-status">{t("Trạng thái đơn")}</label>
          <select id="booking-history-status" key={status} name="status" defaultValue={status}>
            <option value="">{t("Tất cả trạng thái")}</option>
            {Object.entries(bookingStatus).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </div>
        <Button type="submit">{t("Lọc đơn")}</Button>
      </form>
      {list.isPending ? <p role="status">{t("Đang tải lịch sử…")}</p>
        : list.isError ? <p role="alert">{t(requestMessage(list.error))}</p>
        : list.data.items.length ? <ul className="booking-history-list">
          {list.data.items.map(item => <BookingHistoryRow key={item.id} item={item} />)}
        </ul> : <p>{status ? t("Không có đơn phù hợp.") : t("Chưa có đơn đặt vé.")}</p>}
      <div className="pager">
        {page > 1 && <button type="button" onClick={() => setFilters(page - 1, status)}>{t("Trang trước")}</button>}
        {list.data && page * list.data.pagination.pageSize < list.data.pagination.total &&
          <button type="button" onClick={() => setFilters(page + 1, status)}>{t("Trang sau")}</button>}
      </div>
    </section>
  </section>;
}

function BookingHistoryRow({ item }) {
  const { t, locale } = useLanguage();
  const startsAt = Date.parse(item.startsAt);
  const showDate = cinemaDateTime(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const showtime = Number.isFinite(startsAt) ? `${showDate.format(startsAt)} · ${showtimeTimeLabel(startsAt, locale)}` : null;
  const titleId = "booking-title-" + item.id;
  return <li className="booking-history-row">
    <div>
      <h2 id={titleId}>{item.movieTitle ? <span data-no-translate="">{item.movieTitle}</span> : t("Đơn đặt vé")}</h2>
      <p className="booking-muted">
        <span title={item.id}>{item.id.slice(-8).toUpperCase()}</span>
        {item.cinemaName && <> · <span data-no-translate="">{item.cinemaName}</span></>}
        {showtime && <> · <time dateTime={item.startsAt}>{showtime}</time></>}
      </p>
      <p>{item.seatLabels?.length > 0 && <>{t("Ghế ")}{item.seatLabels.join(", ")} · </>}{formatVnd(item.totalVnd)}</p>
    </div>
    <div className="booking-history-actions">
      <span className={`booking-status booking-status-${item.status}`}>{t(bookingStatus[item.status])}</span>
      <Button asChild variant="outline">
        <Link to={"/me/bookings/" + item.id} aria-describedby={titleId}>{t("Xem chi tiết")}</Link>
      </Button>
    </div>
  </li>;
}

export function BookingDetailPage() {
  const { bookingId } = useParams();
  return <CustomerOnly><BookingDetailContent key={bookingId} bookingId={bookingId} /></CustomerOnly>;
}

function BookingDetailContent({ bookingId }) {
  const { t } = useLanguage();
  const { version } = useSession();
  const client = useQueryClient();
  const key = ["customer-booking", version, bookingId];
  const detail = useQuery({ queryKey: key, queryFn: ({ signal }) => fetchBookingDetails(bookingId, null, signal) });

  return <div className="space-y-3">
    <Link to="/me/bookings" className="underline">{t("Về Vé của tôi")}</Link>
    <h1 className="text-2xl font-semibold">{t("Chi tiết đặt vé")}</h1>
    {detail.isPending ? <p role="status">{t("Đang tải chi tiết…")}</p>
      : detail.isError ? <p role="alert">{t(requestMessage(detail.error))}</p>
      : detail.data ? <BookingDetails booking={detail.data} onCancelled={booking => client.setQueryData(key, booking)} />
      : <p>{t("Chưa có thông tin đặt chỗ.")}</p>}
  </div>;
}
