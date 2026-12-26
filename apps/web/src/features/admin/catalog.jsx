import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { LoadState, operationMessage, usePanel, money, Results, useChoices, useList, WorkspaceHeading } from "../operations/shared.jsx";

const name = ["name", "Tên"];
const status = ["status", "Trạng thái", { active: "Hoạt động", inactive: "Tạm dừng" }];
const active = ["active", "Áp dụng", "boolean"];
const cinema = ["cinemaId", "Rạp", "cinemas"];
const kinds = { standard: "Thường", vip: "VIP", couple: "Đôi" };
const format = ["format", "Định dạng", { "2D": "2D", "3D": "3D", IMAX: "IMAX" }];
const movieStatus = { coming_soon: "Sắp chiếu", now_showing: "Đang chiếu", archived: "Lưu trữ" };
const catalogs = {
  cinemas: { title: "Rạp", fields: [name, ["address", "Địa chỉ"], status] },
  auditoriums: { title: "Phòng", refs: ["cinemas"], fields: [cinema, name, status] },
  seats: { title: "Ghế", refs: ["cinemas", "auditoriums"], fields: [
    ["auditoriumId", "Phòng", "auditoriums"], ["rowLabel", "Hàng"], ["seatNumber", "Số ghế", "number", 1],
    ["kind", "Loại ghế", kinds], ["x", "Cột X", "number"], ["y", "Dòng Y", "number"],
    ["segmentNo", "Phân đoạn", "number", 1], ["isActive", "Sử dụng", "boolean"],
  ] },
  genres: { title: "Thể loại", fields: [name] },
  movies: { title: "Phim", refs: ["genres"], fields: [
    ["title", "Tên phim"], ["slug", "Đường dẫn ngắn"], ["durationMinutes", "Thời lượng (phút)", "number", 1],
    ["ageRating", "Phân loại tuổi"], ["releaseDate", "Ngày khởi chiếu", "date"], ["status", "Trạng thái", movieStatus],
    ["posterUrl", "URL poster (tùy chọn)", "url"], ["trailerUrl", "URL YouTube (tùy chọn)", "url"],
    ["genreIds", "Thể loại (chọn nhiều)", "genres"], ["synopsis", "Tóm tắt", "textarea"],
  ] },
  "price-rules": { title: "Giá vé", refs: ["cinemas"], fields: [
    cinema, format, ["seatKind", "Loại ghế", kinds], ["amountVnd", "Giá (₫)", "number"], active,
  ] },
  combos: { title: "Combo", refs: ["cinemas"], fields: [cinema, name, ["priceVnd", "Giá (₫)", "number"], active] },
};

function label(item, lists) {
  const cinemaName = lists.cinemas?.find(c => c.id === item.cinemaId)?.name;
  const room = lists.auditoriums?.find(a => a.id === item.auditoriumId);
  if (item.auditoriumId) return (room ? label(room, lists) : item.auditoriumId) + " · " + item.rowLabel + item.seatNumber;
  return [cinemaName, item.title ?? item.name ?? (item.format + " · " + kinds[item.seatKind])].filter(Boolean).join(" · ");
}

function catalogValue(item, [key, , type], lists) {
  const value = item[key];
  if (type === "boolean") return <span className="state-chip" data-state={value ? "active" : "inactive"}>
    {value ? "Hoạt động" : "Ngừng hoạt động"}
  </span>;
  if (key === "status") return <span className="state-chip" data-state={value}>{type[value] ?? "—"}</span>;
  if (key.endsWith("Vnd")) return money(value);
  if (type === "genres") return <span data-no-translate="">{value?.map(id => lists.genres.find(genre => genre.id === id)?.name)
    .filter(Boolean).join(", ") || "—"}</span>;
  if (Array.isArray(lists[type])) {
    const entry = lists[type].find(row => row.id === value);
    return entry ? <span data-no-translate="">{label(entry, lists)}</span> : "—";
  }
  if (typeof value === "string" && typeof type !== "object") return <span data-no-translate="">{value}</span>;
  return (typeof type === "object" ? type[value] : value) ?? "—";
}

function SeatLayoutPreview({ auditoriumId, onRoom, lists, disabled }) {
  const { user, version } = useSession();
  const query = useQuery({
    queryKey: ["cinema-ops", user.id, version, "/admin/seats", "layout", auditoriumId],
    enabled: !!auditoriumId,
    retry: false,
    queryFn: ({ signal }) => fetchAllItems("/admin/seats", { signal, params: { auditoriumId } }),
  });
  const seats = query.data ?? [];
  const columns = [...new Set(seats.map(seat => seat.x))].sort((a, b) => a - b);
  const rows = [...new Set(seats.map(seat => seat.y))].sort((a, b) => a - b);
  const columnPositions = new Map(columns.map((column, index) => [column, index + 1]));
  const rowPositions = new Map(rows.map((row, index) => [row, index + 1]));

  return <section className="panel ops-list-panel">
    <div className="catalog-admin-heading">
      <h2>Sơ đồ phòng chiếu</h2>
      <label className="field">Phòng chiếu
        <select disabled={disabled} value={auditoriumId} onChange={event => onRoom(event.target.value)}>
          <option value="">Chọn phòng</option>
          {lists.auditoriums.map(room => <option key={room.id} value={room.id} data-no-translate="">{label(room, lists)}</option>)}
        </select>
      </label>
    </div>
    {auditoriumId && <LoadState query={query} />}
    {query.isSuccess && (seats.length ? <>
      <div className="screen">MÀN HÌNH</div>
      <div className="seat-map-scroll" tabIndex={0} role="region" aria-label="Sơ đồ ghế">
        <ul className="seat-map catalog-seat-map" style={{ gridTemplateColumns: `repeat(${columns.length}, 2.5rem)` }}>
          {seats.map(seat => <li key={seat.id} className={`seat ${seat.isActive ? seat.kind : "inactive"}`}
            style={{ gridColumn: columnPositions.get(seat.x), gridRow: rowPositions.get(seat.y) }}>
            {seat.rowLabel}{seat.seatNumber}
          </li>)}
        </ul>
      </div>
      <div className="seat-legend" aria-label="Chú giải ghế">
        <span><i className="seat-swatch" aria-hidden="true" />Thường</span>
        <span><i className="seat-swatch vip" aria-hidden="true" />VIP</span>
        <span><i className="seat-swatch couple" aria-hidden="true" />Đôi</span>
        <span><i className="seat-swatch unavailable" aria-hidden="true" />Ngừng sử dụng</span>
      </div>
    </> : <p className="list-message">Phòng chưa có ghế.</p>)}
  </section>;
}

function fieldSchema([key, , type, min = 0]) {
  const invalid = "Kiểm tra giá trị.";
  if (type === "boolean") return z.enum(["true", "false"], invalid).transform(value => value === "true");
  if (type === "genres") return z.array(z.guid(invalid));
  if (typeof type === "object") return z.enum(Object.keys(type), invalid);
  if (type === "number") {
    const max = key.endsWith("Vnd") ? Number.MAX_SAFE_INTEGER : 2147483647;
    return z.number(invalid).int(invalid).min(min, invalid).max(max, "Giá trị quá lớn.");
  }
  if (key.endsWith("Id")) return z.guid("Chọn một mục.");
  if (type === "date") return z.iso.date("Chọn ngày hợp lệ.");
  if (type === "textarea") return z.string().trim().max(10000, invalid);
  if (type === "url") {
    const url = key === "trailerUrl"
      ? z.string().regex(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/, "Dùng URL https://www.youtube.com/watch?v= và mã video 11 ký tự.")
      : z.url("Nhập URL hợp lệ.");
    return z.string().trim().transform(value => value || null).pipe(url.nullable());
  }
  return z.string().trim().min(1, "Nhập thông tin.").max(500, invalid);
}

function Editor({ fields, record, lists, save, close, busy, markDirty }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(z.object(Object.fromEntries(fields.map(field => [field[0], fieldSchema(field)])))),
    defaultValues: Object.fromEntries(fields.map(([key, , type]) => [key,
      type === "boolean" ? String(record[key] ?? true) : record[key] ?? (type === "genres" ? [] : "")])),
  });
  return <form noValidate onChange={markDirty} onSubmit={handleSubmit(save)}>
    <fieldset disabled={busy} className="ops-grid">
      {fields.map(([key, title, type = "text", min = 0]) => {
        const choices = type === "boolean" ? { true: "Có", false: "Không" } : typeof type === "object" ? type
          : lists[type] && Object.fromEntries(lists[type].map(row => [row.id, label(row, lists)]));
        const required = !["url", "textarea", "genres"].includes(type);
        const props = { ...register(key, { valueAsNumber: type === "number" }), required, "aria-invalid": !!errors[key] };
        return <label key={key}>{title}
          {choices ? <select {...props} multiple={type === "genres"}>
            {type !== "genres" && <option value="">Chọn…</option>}
            {Object.entries(choices).map(([value, text]) => <option value={value} key={value}
              data-no-translate={lists[type] ? "" : undefined}>{text}</option>)}
          </select> : type === "textarea" ? <textarea {...props} maxLength={10000} />
            : <input {...props} type={type} min={type === "number" ? min : undefined} maxLength={type === "text" ? 500 : undefined} />}
          {errors[key] && <span role="alert" className="field-error">{errors[key].message}</span>}
        </label>;
      })}
    </fieldset>
    <div className="ops-actions"><Button disabled={busy}>Lưu</Button>
      <Button type="button" variant="outline" onClick={close} disabled={busy}>Đóng</Button></div>
  </form>;
}

function Resource({ resource, setResource }) {
  const { title, fields, refs = [] } = catalogs[resource];
  const path = "/admin/" + resource;
  const [page, setPage] = useState(1);
  const [auditoriumId, setAuditoriumId] = useState("");
  const query = useList(path, { page, pageSize: 15, ...(auditoriumId && { auditoriumId }) });
  const { lists, pending, failed } = useChoices(refs);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ method, record, body }) => api.request({ method, url: path + (record.id ? "/" + record.id : ""), data: body }),
    onSuccess: async (_, { method }) => {
      panel.clear();
      if (method === "delete" && page > 1 && query.data?.items.length === 1) setPage(page - 1);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["cinema-ops"] }),
        client.invalidateQueries({ queryKey: ["cinemas"] }),
        client.invalidateQueries({ queryKey: ["movie-suggestions"] }),
      ]);
    },
  });
  const panel = usePanel(mutation.isPending);
  const { action } = panel;
  function open(next, event) {
    if (panel.change(next, event?.currentTarget)) mutation.reset();
  }
  const locked = mutation.isPending || !!action || pending || !!failed;
  const columns = fields.filter(([key]) => !["slug", "posterUrl", "trailerUrl", "synopsis"].includes(key));
  return <>
    <WorkspaceHeading headingProps={panel.headingProps} title="Danh mục"
      description="Quản trị dữ liệu nền của toàn bộ hệ thống." />
    <div className="panel catalog-tabs-panel">
      <div className="catalog-admin-tabs" role="group" aria-label="Nhóm danh mục">{Object.entries(catalogs).map(([key, { title }]) =>
        <button type="button" key={key} aria-pressed={key === resource}
          disabled={mutation.isPending} onClick={() => { if (key !== resource && panel.change(null)) setResource(key); }}>{title}</button>)}</div>
    </div>
    {resource === "seats" && <SeatLayoutPreview auditoriumId={auditoriumId}
      onRoom={id => {
        if (panel.change(null)) { setAuditoriumId(id); setPage(1); }
      }} lists={lists} disabled={pending || mutation.isPending} />}
    <section className="panel ops-list-panel">
      <div className="catalog-admin-heading">
        <div><h2>{resource === "seats" ? "Danh sách ghế" : title}</h2>
          {query.data && <p>{query.data.pagination.total} bản ghi</p>}
        </div>
        <Button disabled={locked} onClick={event => open({ method: "post", record: {} }, event)}>
          <span aria-hidden="true">+</span> Thêm mới
        </Button>
      </div>
      {mutation.isSuccess && <p role="status">Đã cập nhật danh mục.</p>}
      {failed && <LoadState query={failed} />}
      {action && <section className="panel" {...panel.panelProps} aria-labelledby="catalog-editor-title">
        {action.method === "delete" ? <>
          <h2 id="catalog-editor-title">Xóa <span data-no-translate="">{label(action.record, lists)}</span>?</h2>
          <div className="ops-actions">
            <Button className="danger" disabled={mutation.isPending} onClick={() => mutation.mutate(action)}>Xác nhận xóa</Button>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => open(null)}>Giữ lại</Button>
          </div>
        </> : <>
          <h2 id="catalog-editor-title">{action.record.id ? "Chỉnh sửa" : "Thêm mới"} · {title}</h2>
          <Editor markDirty={panel.markDirty} fields={fields} lists={lists} record={action.record} busy={mutation.isPending}
            close={() => open(null)} save={body => mutation.mutate({ ...action, body })} />
        </>}
        {mutation.isError && <p className="field-error" role="alert">{operationMessage(mutation.error)}</p>}
      </section>}
      <Results disabled={!!action || mutation.isPending} query={query} onPage={setPage}
        headings={[...columns.map(([key, title]) => key === "genreIds" ? "Thể loại" : title), "Thao tác"]} renderRow={row =>
        <tr key={row.id}>{columns.map(field => <td key={field[0]}>{catalogValue(row, field, lists)}</td>)}
          <td><div className="ops-actions">{["put", "delete"].map(method =>
            <Button variant="outline" key={method} className={method === "delete" ? "ops-outline-accent" : undefined}
              disabled={locked} onClick={event => open({ method, record: row }, event)}>
              {method === "put" ? "Sửa" : "Xóa"}
            </Button>)}</div></td></tr>} />
    </section>
  </>;
}

export function CatalogAdmin() {
  const [resource, setResource] = useState("cinemas");
  return <Resource key={resource} resource={resource} setResource={setResource} />;
}
