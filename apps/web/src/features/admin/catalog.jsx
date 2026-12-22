import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { api } from "../../api/client.js";
import { Button } from "../../components/ui/button.jsx";
import { LoadState, operationMessage, usePanel, money, Results, useChoices, useList } from "../operations/shared.jsx";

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
    ["ageRating", "Phân loại tuổi"], ["releaseDate", "Khởi chiếu", "date"], ["status", "Trạng thái", movieStatus],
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

function details(item) {
  if (item.durationMinutes) return item.durationMinutes + " phút · " + movieStatus[item.status];
  if (item.kind) return kinds[item.kind] + (item.isActive ? "" : " · Ngừng sử dụng");
  if (item.active !== undefined) return money(item.amountVnd ?? item.priceVnd) + (item.active ? "" : " · Tạm dừng");
  return [item.address, item.cinemaId && "Mã phòng " + item.id, status[2][item.status]].filter(Boolean).join(" · ");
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
            {Object.entries(choices).map(([value, text]) => <option value={value} key={value}>{text}</option>)}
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
  const query = useList(path, { page, pageSize: 15 });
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
  return <>
    <h1 {...panel.headingProps}>Quản lý danh mục</h1>
    <div className="ops-actions">{Object.entries(catalogs).map(([key, { title }]) =>
      <Button key={key} aria-pressed={key === resource} variant={key === resource ? "default" : "outline"}
        disabled={mutation.isPending} onClick={() => { if (key !== resource && panel.change(null)) setResource(key); }}>{title}</Button>)}</div>
    <div className="ops-actions"><Button disabled={locked} onClick={event => open({ method: "post", record: {} }, event)}>Thêm mới</Button>
      {mutation.isSuccess && <span role="status">Đã cập nhật danh mục.</span>}
    </div>
    {failed && <LoadState query={failed} />}
    {action && <section className="panel" {...panel.panelProps}>
      {action.method === "delete" ? <>
        <h2>Xóa {label(action.record, lists)}?</h2>
        <div className="ops-actions">
          <Button className="danger" disabled={mutation.isPending} onClick={() => mutation.mutate(action)}>Xác nhận xóa</Button>
          <Button variant="outline" disabled={mutation.isPending} onClick={() => open(null)}>Giữ lại</Button>
        </div>
      </> : <>
        <h2>{action.record.id ? "Chỉnh sửa" : "Thêm mới"} · {title}</h2>
        <Editor markDirty={panel.markDirty} fields={fields} lists={lists} record={action.record} busy={mutation.isPending}
          close={() => open(null)} save={body => mutation.mutate({ ...action, body })} />
      </>}
      {mutation.isError && <p className="field-error" role="alert">{operationMessage(mutation.error)}</p>}
    </section>}
    <Results disabled={!!action || mutation.isPending} query={query} onPage={setPage} headings={[title, "Chi tiết", "Thao tác"]} renderRow={row =>
      <tr key={row.id}><td>{label(row, lists)}</td><td>{details(row)}</td>
        <td><div className="ops-actions">{["put", "delete"].map(method =>
          <Button variant="outline" key={method} disabled={locked} onClick={event => open({ method, record: row }, event)}>
            {method === "put" ? "Sửa" : "Xóa"}
          </Button>)}</div></td></tr>} />
  </>;
}

export function CatalogAdmin() {
  const [resource, setResource] = useState("cinemas");
  return <Resource key={resource} resource={resource} setResource={setResource} />;
}
