import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { Button } from "../../components/ui/button.jsx";
import { LoadState, operationMessage, useFilteredList, usePanel, localDate, localTime, Results, useChoices, useList, WorkspaceHeading } from "./shared.jsx";

const path = "/operations/showtimes";
const statuses = { draft: "Nháp", on_sale: "Đang bán", started: "Đang chiếu", completed: "Đã kết thúc", cancelled: "Đã hủy" };
const next = { draft: "on_sale", on_sale: "started", started: "completed" };
const verbs = { on_sale: "Mở bán", started: "Bắt đầu", completed: "Kết thúc" };

function ShowtimeMetric({ label, date, status }) {
  const query = useList(path, { date, ...(status && { status }), page: 1, pageSize: 1 });
  return <div className="metric">{label}<strong>{query.data?.pagination.total ?? "—"}</strong></div>;
}

function Attendees({ show, title, close, panelProps }) {
  const [page, setPage] = useState(1);
  const query = useList(path + "/" + show.id + "/attendees", { page, pageSize: 20 });
  return <section className="panel" {...panelProps}>
    <h2>Danh sách khán giả · <span data-no-translate="">{title}</span></h2>
    <p>{localTime(show.startsAt)} · {show.format}</p>
    <div className="ops-actions">
      <Button onClick={() => query.refetch()} disabled={query.isFetching}>Cập nhật</Button>
      <Link to="/operations/check-in">Mở form soát vé</Link>
      <Button variant="outline" onClick={close}>Đóng</Button>
    </div>
    <Results query={query} onPage={setPage} headings={["Ghế", "Khán giả", "Trạng thái vé"]} renderRow={r =>
      <tr key={r.ticketId}><td data-no-translate="">{r.seatLabel}</td><td data-no-translate="">{r.contactNameMasked}</td>
        <td>{r.status === "checked_in" ? "Đã soát" : "Chưa soát"}{r.checkedInAt && <small>{localTime(r.checkedInAt)}</small>}</td></tr>} />
  </section>;
}

export function vietnamInput(iso) {
  const date = new Date(iso);
  return localDate(date) + "T" + date.toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
}

const showSchema = z.object({
  movieId: z.guid("Chọn phim."),
  auditoriumId: z.guid("Chọn phòng hoặc nhập UUID hợp lệ."),
  startsAt: z.iso.datetime({ local: true, error: "Nhập giờ chiếu hợp lệ." })
    .refine(value => !value.endsWith("Z") && !value.startsWith("0000"), "Nhập giờ Việt Nam.")
    .transform(value => new Date(value + "+07:00").toISOString()),
  format: z.enum(["2D", "3D", "IMAX"], "Chọn định dạng."),
});

function roomName(row) {
  return typeof row.auditoriumName === "string" ? row.auditoriumName.trim() : "";
}

function useManagerRooms() {
  const { user, version } = useSession();
  return useQuery({
    queryKey: ["cinema-ops", user.id, user.role, user.cinemaId, version, path, "rooms"],
    enabled: user.role === "manager", retry: false,
    queryFn: async ({ signal }) => {
      const rooms = new Map();
      let count = 0;
      for (let page = 1; ; page++) {
        const { items, pagination } = (await api.get(path, { params: { page, pageSize: 100 }, signal })).data.data;
        for (const item of items) {
          if (item.cinemaId === user.cinemaId && (roomName(item) || !rooms.has(item.auditoriumId))) {
            rooms.set(item.auditoriumId, roomName(item));
          }
        }
        count += items.length;
        if (!items.length || count >= pagination.total) return [...rooms];
      }
    },
  });
}

function ShowForm({ row, lists, save, markDirty }) {
  const rooms = useManagerRooms();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(showSchema),
    defaultValues: { movieId: row.movieId ?? "", auditoriumId: row.auditoriumId ?? "",
      startsAt: row.startsAt ? vietnamInput(row.startsAt) : "", format: row.format ?? "2D" },
  });
  const field = key => ({ ...register(key), "aria-invalid": !!errors[key] });
  const error = key => errors[key] && <span role="alert" className="field-error">{errors[key].message}</span>;
  return <form noValidate onChange={markDirty} onSubmit={handleSubmit(save)}>
    <div className="ops-grid">
      <label>Phim<select required {...field("movieId")}>
        <option value="">Chọn phim</option>
        {lists.movies.map(movie => <option value={movie.id} key={movie.id} data-no-translate="">{movie.title}</option>)}
      </select>{error("movieId")}</label>
      {lists.auditoriums ? <label>Phòng<select required {...field("auditoriumId")}>
        <option value="">Chọn phòng</option>
        {lists.auditoriums.map(room => <option key={room.id} value={room.id} data-no-translate="">
          {lists.cinemas.find(c => c.id === room.cinemaId)?.name} · {room.name}
        </option>)}
      </select>{error("auditoriumId")}</label> : <label>Mã phòng của rạp
        <input {...field("auditoriumId")} required list="room-ids" title="Nhập UUID phòng do Admin cung cấp" />
        <datalist id="room-ids">{rooms.data?.map(([id, name]) => <option key={id} value={id} label={name || undefined} />)}</datalist>
        {error("auditoriumId")}
      </label>}
      <label>Giờ chiếu (Việt Nam)<input type="datetime-local" step="1" required {...field("startsAt")} />{error("startsAt")}</label>
      <label>Định dạng<select {...field("format")}>{["2D","3D","IMAX"].map(f => <option key={f}>{f}</option>)}</select>{error("format")}</label>
    </div>
    {!lists.auditoriums && <>
      <p>Gợi ý từ lịch của rạp. Với phòng mới, nhập UUID do Admin cung cấp.</p>
      <LoadState query={rooms} />
    </>}
    <p>Hai suất cùng phòng cần cách nhau ít nhất 15 phút sau khi phim kết thúc.</p>
    <Button>Lưu suất</Button>
  </form>;
}

export function Showtimes() {
  const { user } = useSession();
  const admin = user.role === "admin";
  const manage = admin || user.role === "manager";
  const [search, setSearch] = useState("");
  const { query, page, setPage, apply } = useFilteredList(path, {});
  const choices = useChoices(admin ? ["movies", "cinemas", "auditoriums"] : ["movies", "cinemas"]);
  const { lists } = choices;
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ mode, row, body }) => {
      const url = path + "/" + row.id;
      if (mode === "delete") return api.delete(url);
      if (mode === "status") return api.put(url + "/status", { status: next[row.status] });
      return row.id ? api.put(url, body) : api.post(path, body);
    },
    onSuccess: async (_, { mode }) => {
      panel.clear();
      if (mode === "delete" && page > 1 && query.data?.items.length === 1) setPage(page - 1);
      await client.invalidateQueries({ queryKey: ["cinema-ops"] });
    },
  });
  const busy = mutation.isPending;
  const panel = usePanel(busy);
  const { action } = panel;
  function open(mode, row = {}, event) {
    if (mode && action?.mode === mode && action.row.id === row.id) {
      panel.panelProps.ref.current?.focus();
      return false;
    }
    if (!panel.change(mode ? { mode, row } : null, event?.currentTarget)) return false;
    mutation.reset();
    return true;
  }
  function changePage(value) { if (open(null)) { setSearch(""); setPage(value); } }
  function filter(event) {
    event.preventDefault();
    if (query.isFetching || !open(null)) return;
    setSearch("");
    apply(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
  }
  const movie = r => lists.movies.find(m => m.id === r.movieId)?.title ?? r.movieId;
  const cinema = r => lists.cinemas.find(c => c.id === r.cinemaId)?.name || "Chưa có tên rạp";
  const auditorium = r => lists.auditoriums?.find(a => a.id === r.auditoriumId && a.cinemaId === r.cinemaId)?.name?.trim()
    || roomName(r) || "Chưa có tên phòng";
  const place = r => cinema(r) + " · " + auditorium(r);
  const today = localDate();
  const assignedCinema = lists.cinemas.find(c => c.id === user.cinemaId)?.name;
  return <>
    <WorkspaceHeading headingProps={panel.headingProps} title="Suất chiếu"
      description={<>Lịch vận hành · {admin ? "Tất cả rạp"
        : assignedCinema ? <span data-no-translate="">{assignedCinema}</span> : "Rạp được phân công"}</>}
      action={manage && <Button type="button" disabled={busy || choices.pending || !!choices.failed}
        onClick={event => open("edit", {}, event)}><span aria-hidden="true">+</span> Tạo suất</Button>} />
    {admin && <section className="ops-grid report-metrics" aria-label="Thống kê suất chiếu hôm nay">
      <ShowtimeMetric label="Suất hôm nay" date={today} />
      <ShowtimeMetric label="Đang mở bán" date={today} status="on_sale" />
      <ShowtimeMetric label="Đang chiếu" date={today} status="started" />
      <ShowtimeMetric label="Đã kết thúc" date={today} status="completed" />
    </section>}
    <section className="panel ops-list-panel">
      <form aria-label="Bộ lọc suất chiếu" onSubmit={filter}><fieldset disabled={busy} className="ops-grid ops-inline-filters">
        <label>Ngày chiếu<input type="date" name="date" /></label>
        {admin && <label>Tìm phim trong trang này<input type="search" disabled={busy || !!action}
          value={search} onChange={e => setSearch(e.target.value)} /></label>}
        {admin && <label>Rạp<select name="cinemaId"><option value="">Tất cả rạp</option>
          {lists.cinemas.map(c => <option value={c.id} key={c.id} data-no-translate="">{c.name}</option>)}</select></label>}
        <label>Trạng thái<select name="status"><option value="">Tất cả</option>
          {Object.entries(statuses).map(([s, title]) => <option key={s} value={s}>{title}</option>)}</select></label>
        <Button disabled={query.isFetching}>Lọc suất</Button>
      </fieldset></form>
      {query.isFetching && !query.isPending && <p role="status">Đang cập nhật lịch…</p>}
      {choices.failed && <LoadState query={choices.failed} />}
      {mutation.isSuccess && <p role="status">Đã cập nhật lịch chiếu.</p>}
      {action?.mode === "view" && <Attendees panelProps={panel.panelProps} key={action.row.id} show={action.row} title={movie(action.row) + " · " + place(action.row)} close={() => open(null)} />}
      {manage && action && action.mode !== "view" && <section {...panel.panelProps} key={action.mode + action.row.id} className="panel">
        <h2>{action.mode === "edit" ? (action.row.id ? "Sửa suất nháp" : "Tạo suất nháp")
          : (action.mode === "delete" ? "Xóa suất nháp" : verbs[next[action.row.status]]) + "?"}</h2>
        {action.row.id && <p data-no-translate="">{movie(action.row)} · {place(action.row)} · {localTime(action.row.startsAt)}</p>}
        <fieldset disabled={busy}>
          {action.mode === "edit" ? <ShowForm row={action.row} lists={lists} markDirty={panel.markDirty} save={body => mutation.mutate({ ...action, body })} />
            : <Button onClick={() => mutation.mutate(action)}>Xác nhận</Button>}
          <Button variant="outline" onClick={() => open(null)}>Đóng</Button>
        </fieldset>
        {mutation.isError && <p role="alert" className="field-error">
          {operationMessage(mutation.error, next[action.row.status])}
        </p>}
      </section>}
      {!admin && <label className="show-search">Tìm phim trong trang này
        <input type="search" disabled={busy || !!action} value={search} onChange={e => setSearch(e.target.value)} />
      </label>}
      <Results filterItem={search.trim() ? row => movie(row).toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")) : null}
        disabled={busy || query.isFetching} query={query} onPage={changePage}
        headings={admin ? ["Phim", "Rạp", "Phòng", "Định dạng", "Giờ Việt Nam", "Trạng thái", "Thao tác"]
          : ["Phim và phòng", "Giờ Việt Nam", "Trạng thái", "Thao tác"]} renderRow={r =>
        <tr key={r.id}>{admin
          ? <><td data-no-translate="">{movie(r)}</td><td data-no-translate="">{cinema(r)}</td><td data-no-translate="">{auditorium(r)}</td><td>{r.format}</td></>
          : <td data-no-translate="">{movie(r)} · {r.format}<small>{place(r)}</small></td>}
          <td>{localTime(r.startsAt)}</td>
          <td><span className="state-chip" data-state={r.status}>{statuses[r.status] ?? "Chưa rõ"}</span></td><td><fieldset className="ops-actions" disabled={busy}>
            <Button variant="outline" onClick={event => open("view", r, event)}>Khán giả</Button>
            {manage && r.status === "draft" && <>
              <Button disabled={choices.pending || !!choices.failed} variant="outline" onClick={event => open("edit", r, event)}>Sửa</Button>
              <Button variant="outline" onClick={event => open("delete", r, event)}>Xóa</Button>
            </>}
            {manage && next[r.status] && <Button onClick={event => open("status", r, event)}>{verbs[next[r.status]]}</Button>}
          </fieldset></td></tr>} />
    </section>
  </>;
}
