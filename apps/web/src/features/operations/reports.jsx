import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Button } from "../../components/ui/button.jsx";
import { useSession } from "../../app/providers.jsx";
import { LoadState, localDate, money, Results, useChoices, useFilteredList } from "./shared.jsx";

const groups = { day: "Ngày", cinema: "Rạp", movie: "Phim" };
const percent = n => n.toLocaleString("vi-VN", { style: "percent", maximumFractionDigits: 1 });
const compact = n => n.toLocaleString("vi-VN", { notation: "compact" });

function Metrics({ totals }) {
  const values = [
    ["Doanh thu ròng", money(totals.netRevenueVnd)], ["Tiền vé", money(totals.ticketRevenueVnd)],
    ["Combo", money(totals.comboRevenueVnd)], ["Tỷ lệ lấp đầy", percent(totals.occupancyRate)],
    ["Vé phát hành", totals.issuedTicketCount], ["Vé đã hủy", totals.cancelledTicketCount],
    ["Ghế đã bán / sức chứa", totals.soldSeatCount + " / " + totals.capacity],
  ];
  return <div className="ops-grid report-metrics">{values.map(([label, value]) =>
    <div className="metric" key={label}>{label}<strong>{value}</strong></div>)}</div>;
}

const date = z.iso.date("Chọn ngày hợp lệ.").refine(value => !value.startsWith("0000"), "Chọn năm hợp lệ.");
const optionalId = z.union([z.literal(""), z.guid()], "Mã không hợp lệ.");
const reportSchema = z.object({
  fromDate: date, toDate: date, groupBy: z.enum(["day", "cinema", "movie"], "Chọn nhóm."),
  movieId: optionalId, cinemaId: optionalId.optional(),
}).refine(({ fromDate, toDate }) => {
  const days = (Date.parse(toDate) - Date.parse(fromDate)) / 86400000;
  return days >= 0 && days < 366;
}, { path: ["toDate"], message: "Chọn khoảng ngày hợp lệ, tối đa 366 ngày." });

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
  const cinema = !admin ? "Rạp được phân công" : !filters.cinemaId ? "Tất cả rạp"
    : choices.lists.cinemas.find(c => c.id === filters.cinemaId)?.name ?? filters.cinemaId;
  const movie = !filters.movieId ? "Tất cả phim"
    : movies.find(m => m.id === filters.movieId)?.title ?? filters.movieId;
  return <>
    <h1>Doanh thu {admin ? "hệ thống" : "rạp được phân công"}</h1>
    <form noValidate onSubmit={handleSubmit(values => apply(params(values)))} className="ops-grid report-filters" aria-label="Bộ lọc doanh thu">
      <label>Từ ngày<input type="date" {...field("fromDate", dateOptions)} required /></label>
      <label>Đến ngày<input type="date" {...field("toDate", dateOptions)} required /></label>
      {admin && <label>Rạp<select {...field("cinemaId")}><option value="">Tất cả rạp</option>
        {choices.lists.cinemas.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>}
      <label>Phim<select {...field("movieId")} disabled={!admin && history.isPending}><option value="">Tất cả phim</option>
        {movies.map(m => <option value={m.id} key={m.id}>{m.title}</option>)}</select></label>
      <label>Nhóm theo<select {...field("groupBy")}>{Object.entries(groups).map(([key, label]) =>
        <option key={key} value={key}>{label}</option>)}</select></label>
      <Button disabled={query.isFetching}>Xem báo cáo</Button>
    </form>
    {Object.entries(errors).map(([key, error]) => <p key={key} id={"report-error-" + key} role="alert" className="field-error">{error.message}</p>)}
    {changed && <p role="status">Chọn Xem báo cáo để áp dụng bộ lọc.</p>}
    {query.isFetching && <p role="status">Đang tải báo cáo…</p>}
    {!admin && history.isFetching && <p role="status">Đang tải phim trong kỳ báo cáo…</p>}
    {!admin && history.isError && <LoadState query={history} />}
    {choices.failed && <LoadState query={choices.failed} />}
    {report && <>
      <h2 className="report-period">Tổng kỳ {filters.fromDate} – {filters.toDate} · theo {groups[filters.groupBy].toLowerCase()} · {cinema} · {movie}</h2>
      <Metrics totals={report.totals} />
      {report.items.length > 0 && <figure className="panel report-chart" aria-labelledby="report-caption">
        <figcaption id="report-caption">Doanh thu ròng (₫) theo {groups[filters.groupBy].toLowerCase()} · trang {page}</figcaption>
        <a className="report-table-link" href="#report-table">Xem số liệu trong bảng</a>
        <ResponsiveContainer width="100%" height={275} minWidth={0}>
          <BarChart data={report.items} margin={{ top: 16, right: 10, bottom: 8 }}>
            <XAxis dataKey="label" stroke="#B8BECB" tick={{ fill: "#CBD5E1", fontSize: 12 }} tickFormatter={text => text.length > 12 ? text.slice(0, 11) + "…" : text} />
            <YAxis width={68} stroke="#B8BECB" tick={{ fill: "#CBD5E1", fontSize: 12 }} tickFormatter={compact} />
            <Tooltip formatter={money} contentStyle={{ backgroundColor: "#19191D", border: "1px solid #4B4E5C", borderRadius: "0.5rem", color: "#F8FAFC" }} />
            <Bar dataKey="netRevenueVnd" name="Doanh thu ròng" fill="#DF2144" radius={[6,6,0,0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </figure>}
    </>}
    {visible && <Results tableId="report-table" query={query} onPage={setPage} headings={[groups[filters.groupBy], "Doanh thu ròng", "Vé hiệu lực", "Lấp đầy"]}
      renderRow={r => <tr key={r.groupKey}><td>{r.label}</td><td>{money(r.netRevenueVnd)}</td>
        <td>{r.activeTicketCount}</td><td>{percent(r.occupancyRate)}</td></tr>} />}
  </>;
}
