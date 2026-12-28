import { scheduleMovieLabel, useLanguage } from "../../lib/i18n.js";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { salesReportQuerySchema } from "../../../../../packages/contracts/schemas/operations.js";
import { formField } from "../../lib/form-schema.js";
import { Component, lazy, memo, Suspense } from "react";
import { Button } from "../../components/ui/button.jsx";
import { useSession } from "../../app/providers.jsx";
import { LoadState, localDate, money, Results, useChoices, useFilteredList, WorkspaceHeading } from "./shared.jsx";

const groups = { day: "Ngày", cinema: "Rạp", movie: "Phim" };
const percent = (n, locale) => n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
// Keep the table usable while the optional chart chunk loads or if it fails.
function loadChart() {
  return lazy(() => import("./sales-chart.jsx"));
}

class ChartBoundary extends Component {
  state = { failed: false, Chart: loadChart() };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    const { Chart, failed } = this.state;
    const { t } = this.props;
    return <div style={{ minHeight: 275 }}>
      {failed ? <>
        <p role="status">{t("Không tải được biểu đồ. Xem số liệu trong bảng bên dưới.")}</p>
        <Button type="button" onClick={() => this.setState({ failed: false, Chart: loadChart() })}>
          {t("Thử lại biểu đồ")}
        </Button>
      </> : <Suspense fallback={<p role="status">{t("Đang tải biểu đồ…")}</p>}>
        <Chart items={this.props.items} />
      </Suspense>}
    </div>;
  }
}

const FilterOptions = memo(function FilterOptions({ items, labelKey }) {
  return items.map(item => <option value={item.id} key={item.id} data-no-translate="">{item[labelKey]}</option>);
});

function Metrics({ totals }) {
  const { t, locale } = useLanguage();
  return <div className="ops-grid report-metrics">
    <div className="metric">{t("Doanh thu ròng")}<strong>{money(totals.netRevenueVnd)}</strong>
      <dl className="report-breakdown"><dt>{t("Vé")}</dt><dd>{money(totals.ticketRevenueVnd)}</dd>
        <dt>{t("Combo")}</dt><dd>{money(totals.comboRevenueVnd)}</dd></dl>
    </div>
    <div className="metric">{t("Vé phát hành")}<strong>{totals.issuedTicketCount}</strong></div>
    <div className="metric">{t("Vé còn hiệu lực")}<strong>{totals.activeTicketCount ?? totals.issuedTicketCount - totals.cancelledTicketCount}</strong></div>
    <div className="metric">{t("Tỷ lệ lấp đầy")}<strong>{percent(totals.occupancyRate, locale)}</strong></div>
  </div>;
}

const date = formField(salesReportQuerySchema.shape.fromDate, issue => issue.code === "custom"
  ? "Chọn năm hợp lệ." : "Chọn ngày hợp lệ.");
const optionalId = field => z.union([z.literal(""), field.unwrap()], "Mã không hợp lệ.");
const reportSchema = z.object({
  fromDate: date, toDate: date, groupBy: formField(salesReportQuerySchema.shape.groupBy.removeDefault(), "Chọn nhóm."),
  movieId: optionalId(salesReportQuerySchema.shape.movieId),
  cinemaId: optionalId(salesReportQuerySchema.shape.cinemaId).optional(),
}).refine(({ fromDate, toDate, groupBy, movieId, cinemaId }) => salesReportQuerySchema.safeParse({
  fromDate, toDate, groupBy, movieId: movieId || undefined, cinemaId: cinemaId || undefined,
}).success, { path: ["toDate"], message: "Chọn khoảng ngày hợp lệ, tối đa 366 ngày." });

// Public catalog excludes archived films. Core scopes movie groups to the Manager's cinema.
function useReportMovies(user, version, fromDate, toDate) {
  const enabled = user.role === "manager" && reportSchema.safeParse({
    fromDate, toDate, groupBy: "movie", movieId: "",
  }).success;
  return useQuery({
    queryKey: ["cinema-ops", user.id, user.role, user.cinemaId, version, "report-movies", fromDate, toDate],
    enabled, retry: false, refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const movies = new Map();
      for (let page = 1; ; page++) {
        const params = { fromDate, toDate, groupBy: "movie", page, pageSize: 100 };
        const { items, pagination } = (await api.get("/operations/reports/sales", { signal, params })).data.data;
        for (const row of items) {
          if (row.movieId) movies.set(row.movieId, { id: row.movieId, title: row.label });
        }
        if (!items.length || page * pagination.pageSize >= pagination.total) return [...movies.values()];
      }
    },
  });
}

export function SalesReport() {
  const { t, locale, language } = useLanguage();
  const { user, version } = useSession();
  const admin = user.role === "admin";
  const today = localDate();
  const { query, page, setPage, filters, apply, matches } = useFilteredList("/operations/reports/sales",
    { fromDate: today.slice(0, 8) + "01", toDate: today, groupBy: "day" });
  const choices = useChoices(admin ? ["cinemas", "movies"] : []);
  const { register, watch, setValue, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { ...filters, movieId: "", ...(admin && { cinemaId: "" }) },
    resolver: zodResolver(reportSchema),
  });
  const values = watch();
  const history = useReportMovies(user, version, values.fromDate, values.toDate);
  const movies = admin ? choices.lists.movies : history.data ?? [];
  const dateOptions = admin ? {} : { onChange: () => setValue("movieId", "") };
  function params(values) {
    return Object.fromEntries(Object.entries(values).filter(([key, value]) => value && (admin || key !== "cinemaId")));
  }
  const field = (name, options) => ({
    ...register(name, options),
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? "report-error-" + name : undefined,
  });
  const changed = !matches(params(values));
  const visible = !changed && !Object.keys(errors).length && !query.isFetching;
  const report = visible && query.isSuccess && query.data;
  const cinema = !admin ? t("Rạp được phân công") : !filters.cinemaId ? t("Tất cả rạp")
    : choices.lists.cinemas.find(c => c.id === filters.cinemaId)?.name ?? filters.cinemaId;
  const movie = !filters.movieId ? t("Tất cả phim")
    : movies.find(m => m.id === filters.movieId)?.title ?? filters.movieId;
  const scope = admin && !filters.cinemaId ? t("Toàn hệ thống") : cinema;
  const groupLabel = key => key === "movie" ? scheduleMovieLabel[language] : t(groups[key]);
  const group = groupLabel(filters.groupBy).toLowerCase();
  return <>
    <WorkspaceHeading title={t("Báo cáo doanh thu")} description={t("Doanh thu ròng · {scope}", { scope })} />
    <form noValidate onSubmit={handleSubmit(values => apply(params(values)))} className={`ops-grid report-filters${admin ? " report-filters-admin" : ""}`} aria-label={t("Bộ lọc doanh thu")}>
      <label>{t("Từ ngày")}<input type="date" {...field("fromDate", dateOptions)} required /></label>
      <label>{t("Đến ngày")}<input type="date" {...field("toDate", dateOptions)} required /></label>
      <label>{scheduleMovieLabel[language]}<select {...field("movieId")} disabled={!admin && history.isPending}><option value="">{t("Tất cả phim")}</option>
        <FilterOptions items={movies} labelKey="title" /></select></label>
      <label>{t("Nhóm theo")}<select {...field("groupBy")}>{Object.keys(groups).map(key =>
        <option key={key} value={key}>{groupLabel(key)}</option>)}</select></label>
      {admin && <label>{t("Rạp")}<select {...field("cinemaId")}><option value="">{t("Tất cả rạp")}</option>
        <FilterOptions items={choices.lists.cinemas} labelKey="name" /></select></label>}
      <Button disabled={query.isFetching}>{t("Xem báo cáo")}</Button>
    </form>
    {Object.entries(errors).map(([key, error]) => <p key={key} id={"report-error-" + key} role="alert" className="field-error">{t(error.message)}</p>)}
    {changed && <p role="status">{t("Chọn Xem báo cáo để áp dụng bộ lọc.")}</p>}
    {query.isFetching && <p role="status">{t("Đang tải báo cáo…")}</p>}
    {!admin && history.isFetching && <p role="status">{t("Đang tải phim trong kỳ báo cáo…")}</p>}
    {!admin && history.isError && <LoadState query={history} />}
    {choices.failed && <LoadState query={choices.failed} />}
    {report && <>
      <Metrics totals={report.totals} />
      {report.items.length > 0 && <figure className="panel report-chart" aria-labelledby="report-caption">
        <figcaption id="report-caption">{t("Doanh thu theo {group} · {scope}", { group, scope })}</figcaption>
        <ChartBoundary t={t} items={report.items} />
        <a className="report-table-link" href="#report-table">{t("Xem số liệu trong bảng")}</a>
      </figure>}
    </>}
    {visible && <div className="panel ops-list-panel">
      {report && <h2 className="report-period">{t("Tổng kỳ {from} – {to} · theo {group} · {cinema} · {movie}", {
        from: filters.fromDate, to: filters.toDate, group, cinema, movie,
      })}</h2>}
      <Results tableId="report-table" query={query} onPage={setPage} headings={[groupLabel(filters.groupBy), "Doanh thu ròng", "Vé hiệu lực", "Lấp đầy"]}
      renderRow={r => <tr key={r.groupKey}><td data-no-translate="">{r.label}</td><td>{money(r.netRevenueVnd)}</td>
        <td>{r.activeTicketCount}</td><td>{percent(r.occupancyRate, locale)}</td></tr>} />
      {report && <p className="report-period">{t("Vé đã hủy ")}{report.totals.cancelledTicketCount}{t(" · Ghế đã bán / sức chứa ")}{report.totals.soldSeatCount} / {report.totals.capacity}</p>}
    </div>}
  </>;
}
