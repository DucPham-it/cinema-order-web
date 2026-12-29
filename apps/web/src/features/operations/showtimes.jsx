import { useLanguage } from "../../lib/i18n.js";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { showtimeBody } from "../../../../../packages/contracts/schemas/catalog.js";
import { formField } from "../../lib/form-schema.js";
import { invalidatePublicCatalog } from "../catalog/invalidate.js";
import { cinemaTimeZone } from "../../lib/format.js";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { Button } from "../../components/ui/button.jsx";
import { isFreshChoiceList, ListOptions, LoadState, operationMessage, useFilteredList, usePanel, localDate, localTime, Results, useChoices, useList, WorkspaceHeading } from "./shared.jsx";

const path = "/operations/showtimes";
const statuses = { draft: "Nháp", on_sale: "Đang bán", started: "Đang chiếu", completed: "Đã kết thúc", cancelled: "Đã hủy" };
const next = { draft: "on_sale", on_sale: "started", started: "completed" };
const verbs = { on_sale: "Mở bán", started: "Bắt đầu", completed: "Kết thúc" };

function ShowtimeMetric({ label, date, status }) {
  const { t } = useLanguage();
  const query = useList(path, { date, ...(status && { status }), page: 1, pageSize: 1 });
  return <div className="metric">{t(label)}<strong>{query.data?.pagination.total ?? "—"}</strong></div>;
}

function Attendees({ show, title, close, panelProps }) {
  const { t, locale } = useLanguage();
  const [page, setPage] = useState(1);
  const query = useList(path + "/" + show.id + "/attendees", { page, pageSize: 20 });
  return <section className="panel" {...panelProps}>
    <h2>{t("Danh sách khán giả · ")}<span data-no-translate="">{title}</span></h2>
    <p>{localTime(show.startsAt, locale)} · {show.format}</p>
    <div className="ops-actions">
      <Button onClick={() => query.refetch()} disabled={query.isFetching}>{t("Cập nhật")}</Button>
      <Link to="/operations/check-in">{t("Mở form soát vé")}</Link>
      <Button variant="outline" onClick={close}>{t("Đóng")}</Button>
    </div>
    <Results query={query} onPage={setPage} headings={["Ghế", "Khán giả", "Trạng thái vé"]} renderRow={r =>
      <tr key={r.ticketId}><td data-no-translate="">{r.seatLabel}</td><td data-no-translate="">{r.contactNameMasked}</td>
        <td>{r.status === "checked_in" ? t("Đã soát") : t("Chưa soát")}{r.checkedInAt && <small>{localTime(r.checkedInAt, locale)}</small>}</td></tr>} />
  </section>;
}

export function vietnamInput(iso) {
  const date = new Date(iso);
  return localDate(date) + "T" + date.toLocaleTimeString("en-GB", { timeZone: cinemaTimeZone, hour12: false });
}

const showSchema = showtimeBody.extend({
  movieId: formField(showtimeBody.shape.movieId, "Chọn phim."),
  auditoriumId: formField(showtimeBody.shape.auditoriumId, "Chọn phòng hoặc nhập UUID hợp lệ."),
  startsAt: z.iso.datetime({ local: true, error: "Nhập giờ chiếu hợp lệ." })
    .refine(value => !value.endsWith("Z") && !value.startsWith("0000"), "Nhập giờ Việt Nam.")
    .transform(value => new Date(value + "+07:00").toISOString())
    .pipe(formField(showtimeBody.shape.startsAt, "Nhập giờ chiếu hợp lệ.")),
  format: formField(showtimeBody.shape.format, "Chọn định dạng."),
});

function roomName(row) {
  return typeof row.auditoriumName === "string" ? row.auditoriumName.trim() : "";
}

function useManagerRooms(schedule) {
  const { user, version } = useSession();
  function collect(items, rooms = new Map()) {
    for (const item of items) {
      if (item.cinemaId !== user.cinemaId) continue;
      const name = roomName(item);
      if (name || !rooms.has(item.auditoriumId)) rooms.set(item.auditoriumId, name);
    }
    return rooms;
  }

  return useQuery({
    queryKey: ["cinema-ops", user.id, user.role, user.cinemaId, version, path, "rooms"],
    enabled: user.role === "manager", retry: false,
    initialData: () => {
      if (user.role !== "manager" || !schedule?.isSuccess || schedule.fetchStatus !== "idle") return;
      const { items, pagination } = schedule.data;
      if (items.length && items.length === pagination.total) return [...collect(items)];
    },
    initialDataUpdatedAt: schedule?.dataUpdatedAt,
    queryFn: async ({ signal }) => {
      const rooms = new Map();
      let count = 0;
      for (let page = 1; ; page++) {
        const { items, pagination } = (await api.get(path, { params: { page, pageSize: 100 }, signal })).data.data;
        collect(items, rooms);
        count += items.length;
        if (!items.length || count >= pagination.total) return [...rooms];
      }
    },
  });
}

function ShowForm({ row, lists, cinemaNames, schedule, save, markDirty }) {
  const { t } = useLanguage();
  const rooms = useManagerRooms(schedule);
  const roomOptions = useMemo(() => lists.auditoriums?.map(room =>
    <option key={room.id} value={room.id} data-no-translate="">{cinemaNames.get(room.cinemaId)} · {room.name}</option>
  ), [lists.auditoriums, cinemaNames]);
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(showSchema),
    defaultValues: { movieId: row.movieId ?? "", auditoriumId: row.auditoriumId ?? "",
      startsAt: row.startsAt ? vietnamInput(row.startsAt) : "", format: row.format ?? "2D" },
  });
  const field = key => ({ ...register(key), "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? "showtime-error-" + key : undefined });
  const error = key => errors[key] && <span id={"showtime-error-" + key} role="alert" className="field-error">{t(errors[key].message)}</span>;
  return <form noValidate onChange={markDirty} onSubmit={handleSubmit(save)}>
    <div className="ops-grid">
      <label>{t("Phim")}<select required {...field("movieId")}>
        <option value="">{t("Chọn phim")}</option>
        <ListOptions items={lists.movies} labelKey="title" />
      </select>{error("movieId")}</label>
      {lists.auditoriums ? <label>{t("Phòng")}<select required {...field("auditoriumId")}>
        <option value="">{t("Chọn phòng")}</option>
        {roomOptions}
      </select>{error("auditoriumId")}</label> : <label>{t("Mã phòng của rạp")}
        <input {...field("auditoriumId")} required list="room-ids" title={t("Nhập UUID phòng do quản trị viên cung cấp")} />
        <datalist id="room-ids">{rooms.data?.map(([id, name]) => <option key={id} value={id} label={name || undefined} />)}</datalist>
        {error("auditoriumId")}
      </label>}
      <label>{t("Giờ chiếu (Việt Nam)")}<input type="datetime-local" step="1" required {...field("startsAt")} />{error("startsAt")}</label>
      <label>{t("Định dạng")}<select {...field("format")}>{["2D","3D","IMAX"].map(f => <option key={f}>{f}</option>)}</select>{error("format")}</label>
    </div>
    {!lists.auditoriums && <>
      <p>{t("Gợi ý từ lịch của rạp. Với phòng mới, nhập UUID do quản trị viên cung cấp.")}</p>
      <LoadState query={rooms} />
    </>}
    <p>{t("Hai suất cùng phòng cần cách nhau ít nhất 15 phút sau khi phim kết thúc.")}</p>
    <Button>{t("Lưu suất")}</Button>
  </form>;
}

export function Showtimes() {
  const { t, locale } = useLanguage();
  const { user } = useSession();
  const admin = user.role === "admin";
  const manage = admin || user.role === "manager";
  const [search, setSearch] = useState("");
  const { query, page, setPage, apply, matches } = useFilteredList(path, {});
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
      await Promise.all([
        // A showtime write leaves the movie, cinema and auditorium catalogs unchanged.
        client.invalidateQueries({ queryKey: ["cinema-ops"], predicate: q => !isFreshChoiceList(q) }),
        invalidatePublicCatalog(client),
      ]);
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
  const titles = useMemo(() => new Map(lists.movies.map(m => [m.id, m.title])), [lists.movies]);
  const cinemaNames = useMemo(() => new Map(lists.cinemas.map(c => [c.id, c.name])), [lists.cinemas]);
  const movie = r => titles.get(r.movieId) ?? r.movieId;
  const cinema = r => cinemaNames.get(r.cinemaId) || t("Chưa có tên rạp");
  const term = search.trim().toLocaleLowerCase("vi");
  const auditorium = r => lists.auditoriums?.find(a => a.id === r.auditoriumId && a.cinemaId === r.cinemaId)?.name?.trim()
    || roomName(r) || t("Chưa có tên phòng");
  const place = r => cinema(r) + " · " + auditorium(r);
  const today = localDate();
  const assignedCinema = cinemaNames.get(user.cinemaId);
  return <>
    <WorkspaceHeading headingProps={panel.headingProps} title={t("Suất chiếu")}
      description={<>{t("Lịch vận hành · ")}{admin ? t("Tất cả rạp")
        : assignedCinema ? <span data-no-translate="">{assignedCinema}</span> : t("Rạp được phân công")}</>}
      action={manage && <Button type="button" disabled={busy || choices.pending || !!choices.failed}
        onClick={event => open("edit", {}, event)}><span aria-hidden="true">+</span>{t(" Tạo suất")}</Button>} />
    {admin && <section className="ops-grid report-metrics" aria-label={t("Thống kê suất chiếu hôm nay")}>
      <ShowtimeMetric label={t("Suất hôm nay")} date={today} />
      <ShowtimeMetric label={t("Đang mở bán")} date={today} status="on_sale" />
      <ShowtimeMetric label={t("Đang chiếu")} date={today} status="started" />
      <ShowtimeMetric label={t("Đã kết thúc")} date={today} status="completed" />
    </section>}
    <section className="panel ops-list-panel">
      <form aria-label={t("Bộ lọc suất chiếu")} onSubmit={filter}><fieldset disabled={busy} className="ops-grid ops-inline-filters">
        <label>{t("Ngày chiếu")}<input type="date" name="date" /></label>
        {admin && <label>{t("Tìm phim trong trang này")}<input type="search" disabled={busy || !!action}
          value={search} onChange={e => setSearch(e.target.value)} /></label>}
        {admin && <label>{t("Rạp")}<select name="cinemaId"><option value="">{t("Tất cả rạp")}</option>
          {lists.cinemas.map(c => <option value={c.id} key={c.id} data-no-translate="">{c.name}</option>)}</select></label>}
        <label>{t("Trạng thái")}<select name="status"><option value="">{t("Tất cả")}</option>
          {Object.entries(statuses).map(([s, title]) => <option key={s} value={s}>{t(title)}</option>)}</select></label>
        <Button disabled={query.isFetching}>{t("Lọc suất")}</Button>
      </fieldset></form>
      {query.isFetching && !query.isPending && <p role="status">{t("Đang cập nhật lịch…")}</p>}
      {choices.failed && <LoadState query={choices.failed} />}
      {mutation.isSuccess && <p role="status">{t("Đã cập nhật lịch chiếu.")}</p>}
      {action?.mode === "view" && <Attendees panelProps={panel.panelProps} key={action.row.id} show={action.row} title={movie(action.row) + " · " + place(action.row)} close={() => open(null)} />}
      {manage && action && action.mode !== "view" && <section {...panel.panelProps} key={action.mode + action.row.id} className="panel">
        <h2>{action.mode === "edit" ? (action.row.id ? t("Sửa suất nháp") : t("Tạo suất nháp"))
          : t(action.mode === "delete" ? "Xóa suất nháp" : verbs[next[action.row.status]]) + "?"}</h2>
        {action.row.id && <p data-no-translate="">{movie(action.row)} · {place(action.row)} · {localTime(action.row.startsAt, locale)}</p>}
        <fieldset disabled={busy}>
          {action.mode === "edit" ? <ShowForm row={action.row} lists={lists} cinemaNames={cinemaNames}
            schedule={page === 1 && matches({}) ? query : undefined}
            markDirty={panel.markDirty} save={body => mutation.mutate({ ...action, body })} />
            : <Button onClick={() => mutation.mutate(action)}>{t("Xác nhận")}</Button>}
          <Button variant="outline" onClick={() => open(null)}>{t("Đóng")}</Button>
        </fieldset>
        {mutation.isError && <p role="alert" className="field-error">
          {operationMessage(mutation.error, next[action.row.status], t)}
        </p>}
      </section>}
      {!admin && <label className="show-search">{t("Tìm phim trong trang này")}
        <input type="search" disabled={busy || !!action} value={search} onChange={e => setSearch(e.target.value)} />
      </label>}
      <Results filterItem={term ? row => movie(row).toLocaleLowerCase("vi").includes(term) : null}
        disabled={busy || query.isFetching} query={query} onPage={changePage}
        headings={admin ? ["Phim", "Rạp", "Phòng", "Định dạng", "Giờ Việt Nam", "Trạng thái", "Thao tác"]
          : ["Phim và phòng", "Giờ Việt Nam", "Trạng thái", "Thao tác"]} renderRow={r =>
        <tr key={r.id}>{admin
          ? <><td data-no-translate="">{movie(r)}</td><td data-no-translate="">{cinema(r)}</td><td data-no-translate="">{auditorium(r)}</td><td>{r.format}</td></>
          : <td data-no-translate="">{movie(r)} · {r.format}<small>{place(r)}</small></td>}
          <td>{localTime(r.startsAt, locale)}</td>
          <td><span className="state-chip" data-state={r.status}>{t(statuses[r.status] ?? "Chưa rõ")}</span></td><td><fieldset className="ops-actions" disabled={busy}>
            <Button variant="outline" onClick={event => open("view", r, event)}>{t("Khán giả")}</Button>
            {manage && r.status === "draft" && <>
              <Button disabled={choices.pending || !!choices.failed} variant="outline" onClick={event => open("edit", r, event)}>{t("Sửa")}</Button>
              <Button variant="outline" onClick={event => open("delete", r, event)}>{t("Xóa")}</Button>
            </>}
            {manage && next[r.status] && <Button onClick={event => open("status", r, event)}>{t(verbs[next[r.status]])}</Button>}
          </fieldset></td></tr>} />
    </section>
  </>;
}
