import { catalogLabel, useLanguage } from "../../lib/i18n.js";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { memo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { auditoriumBody, cinemaBody, comboBody, genreBody, movieBody, priceRuleBody, seatBody } from "../../../../../packages/contracts/schemas/catalog.js";
import { formField } from "../../lib/form-schema.js";
import { invalidatePublicCatalog } from "../catalog/invalidate.js";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { catalogPageSize, isFreshChoiceList, LoadState, operationMessage, usePanel, money, Results, useChoices, useList, WorkspaceHeading } from "../operations/shared.jsx";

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
  if (item.auditoriumId) {
    const room = lists.auditoriums?.find(a => a.id === item.auditoriumId);
    return (room ? label(room, lists) : item.auditoriumId) + " · " + item.rowLabel + item.seatNumber;
  }
  const cinemaName = lists.cinemas?.find(c => c.id === item.cinemaId)?.name;
  return [cinemaName, item.title ?? item.name ?? (item.format + " · " + kinds[item.seatKind])].filter(Boolean).join(" · ");
}

function catalogValue(item, [key, , type], lists, t) {
  const value = item[key];
  if (type === "boolean") return <span className="state-chip" data-state={value ? "active" : "inactive"}>
    {t(value ? "Hoạt động" : "Ngừng hoạt động")}
  </span>;
  if (key === "status") return <span className="state-chip" data-state={value}>{t(type[value] ?? "—")}</span>;
  if (key.endsWith("Vnd")) return money(value);
  if (type === "genres") return <span>{value?.map(id => lists.genres.find(genre => genre.id === id)?.name)
    .filter(Boolean).map(name => t(catalogLabel(name))).join(", ") || "—"}</span>;
  if (Array.isArray(lists[type])) {
    const entry = lists[type].find(row => row.id === value);
    return entry ? <span data-no-translate="">{label(entry, lists)}</span> : "—";
  }
  if (typeof value === "string" && typeof type !== "object") return <span data-no-translate="">{value}</span>;
  return (typeof type === "object" ? t(type[value]) : value) ?? "—";
}

function gridPositions(seats, axis) {
  const values = [...new Set(seats.map(seat => seat[axis]))].sort((a, b) => a - b);
  return new Map(values.map((value, index) => [value, index + 1]));
}

const SeatGrid = memo(function SeatGrid({ seats }) {
  const columns = gridPositions(seats, "x");
  const rows = gridPositions(seats, "y");
  return <ul className="seat-map catalog-seat-map" style={{ gridTemplateColumns: `repeat(${columns.size}, 2.5rem)` }}>
    {seats.map(seat => <li key={seat.id} className={`seat ${seat.isActive ? seat.kind : "inactive"}`}
      style={{ gridColumn: columns.get(seat.x), gridRow: rows.get(seat.y) }}>
      {seat.rowLabel}{seat.seatNumber}
    </li>)}
  </ul>;
});

function SeatLayoutPreview({ auditoriumId, onRoom, lists, disabled }) {
  const { t } = useLanguage();
  const { user, version } = useSession();
  const query = useQuery({
    queryKey: ["cinema-ops", user.id, version, "/admin/seats", "layout", auditoriumId],
    enabled: !!auditoriumId,
    retry: false,
    queryFn: ({ signal }) => fetchAllItems("/admin/seats", { signal, params: { auditoriumId } }),
  });
  const seats = query.data ?? [];

  return <section className="panel ops-list-panel">
    <div className="catalog-admin-heading">
      <h2>{t("Sơ đồ phòng chiếu")}</h2>
      <label className="field">{t("Phòng chiếu")}
        <select disabled={disabled} value={auditoriumId} onChange={event => onRoom(event.target.value)}>
          <option value="">{t("Chọn phòng")}</option>
          {lists.auditoriums.map(room => <option key={room.id} value={room.id} data-no-translate="">{label(room, lists)}</option>)}
        </select>
      </label>
    </div>
    {auditoriumId && <LoadState query={query} />}
    {query.isSuccess && (seats.length ? <>
      <div className="screen">{t("MÀN HÌNH")}</div>
      <div className="seat-map-scroll" tabIndex={0} role="region" aria-label={t("Sơ đồ ghế")}>
        <SeatGrid seats={seats} />
      </div>
      <div className="seat-legend" aria-label={t("Chú giải ghế")}>
        <span><i className="seat-swatch" aria-hidden="true" />{t("Thường")}</span>
        <span><i className="seat-swatch vip" aria-hidden="true" />VIP</span>
        <span><i className="seat-swatch couple" aria-hidden="true" />{t("Đôi")}</span>
        <span><i className="seat-swatch unavailable" aria-hidden="true" />{t("Ngừng sử dụng")}</span>
      </div>
    </> : <p className="list-message">{t("Phòng chưa có ghế.")}</p>)}
  </section>;
}

const catalogBodies = {
  cinemas: cinemaBody, auditoriums: auditoriumBody, seats: seatBody, genres: genreBody,
  movies: movieBody, "price-rules": priceRuleBody, combos: comboBody,
};

function fieldSchema([key, , type], body) {
  const contract = body.shape[key];
  const invalid = "Kiểm tra giá trị.";
  if (type === "boolean") return z.enum(["true", "false"], invalid).transform(value => value === "true")
    .pipe(formField(contract, invalid));
  if (type === "genres" || typeof type === "object") return formField(contract, invalid);
  if (type === "number") {
    return z.number(invalid).pipe(formField(contract, issue => issue.code === "too_big" ? "Giá trị quá lớn." : invalid));
  }
  if (key.endsWith("Id")) return formField(contract, "Chọn một mục.");
  if (type === "date") return formField(contract, "Chọn ngày hợp lệ.");
  if (type === "textarea") return z.string().trim().pipe(formField(contract, invalid));
  if (type === "url") {
    const message = key === "trailerUrl"
      ? "Dùng URL https://www.youtube.com/watch?v= và mã video 11 ký tự."
      : "Nhập URL hợp lệ.";
    return z.string().trim().transform(value => value || null).pipe(formField(contract, message));
  }
  return z.string().trim().pipe(formField(contract, issue => issue.code === "too_small" ? "Nhập thông tin." : invalid));
}

function Editor({ resource, fields, record, lists, save, close, busy, markDirty }) {
  const { t } = useLanguage();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(z.object(Object.fromEntries(fields.map(field => [field[0], fieldSchema(field, catalogBodies[resource])])))),
    defaultValues: Object.fromEntries(fields.map(([key, , type]) => [key,
      type === "boolean" ? String(record[key] ?? true) : record[key] ?? (type === "genres" ? [] : "")])),
  });
  return <form noValidate onChange={markDirty} onSubmit={handleSubmit(save)}>
    <fieldset disabled={busy} className="ops-grid">
      {fields.map(([key, title, type = "text", min = 0]) => {
        const choices = type === "boolean" ? { true: "Có", false: "Không" } : typeof type === "object" ? type
          : lists[type] && Object.fromEntries(lists[type].map(row => [row.id, label(row, lists)]));
        const required = !["url", "textarea", "genres"].includes(type);
        const errorId = errors[key] ? "catalog-field-error-" + key : undefined;
        const props = { ...register(key, { valueAsNumber: type === "number" }), required,
          "aria-invalid": !!errors[key], "aria-describedby": errorId };
        return <label key={key}>{t(title)}
          {choices ? <select {...props} multiple={type === "genres"}>
            {type !== "genres" && <option value="">{t("Chọn…")}</option>}
            {Object.entries(choices).map(([value, text]) => <option value={value} key={value}
              data-no-translate={lists[type] && type !== "genres" ? "" : undefined}>
              {type === "genres" ? t(catalogLabel(text)) : lists[type] ? text : t(text)}
            </option>)}
          </select> : type === "textarea" ? <textarea {...props} maxLength={10000} />
            : <input {...props} type={type} min={type === "number" ? min : undefined} maxLength={type === "text" ? 500 : undefined} />}
          {errors[key] && <span id={errorId} role="alert" className="field-error">{t(errors[key].message)}</span>}
        </label>;
      })}
    </fieldset>
    <div className="ops-actions"><Button disabled={busy}>{t("Lưu")}</Button>
      <Button type="button" variant="outline" onClick={close} disabled={busy}>{t("Đóng")}</Button></div>
  </form>;
}

function Resource({ resource, setResource }) {
  const { t } = useLanguage();
  const { title, fields, refs = [] } = catalogs[resource];
  const path = "/admin/" + resource;
  const [page, setPage] = useState(1);
  const [auditoriumId, setAuditoriumId] = useState("");
  const query = useList(path, { page, pageSize: catalogPageSize, ...(auditoriumId && { auditoriumId }) });
  const { lists, pending, failed } = useChoices(refs);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ method, record, body }) => api.request({ method, url: path + (record.id ? "/" + record.id : ""), data: body }),
    onSuccess: async (_, { method }) => {
      panel.clear();
      if (method === "delete" && page > 1 && query.data?.items.length === 1) setPage(page - 1);
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["cinema-ops"],
          // Keep only fresh lookup lists referenced by this form, never the edited catalog.
          predicate: q => !isFreshChoiceList(q) || !refs.some(name => q.queryKey.at(-2) === "/admin/" + name),
        }),
        invalidatePublicCatalog(client),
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
    <WorkspaceHeading headingProps={panel.headingProps} title={t("Danh mục")}
      description={t("Quản trị dữ liệu nền của toàn bộ hệ thống.")} />
    <div className="panel catalog-tabs-panel">
      <div className="catalog-admin-tabs" role="group" aria-label={t("Nhóm danh mục")}>{Object.entries(catalogs).map(([key, { title }]) =>
        <button type="button" key={key} aria-pressed={key === resource}
          disabled={mutation.isPending} onClick={() => { if (key !== resource && panel.change(null)) setResource(key); }}>{t(title)}</button>)}</div>
    </div>
    {resource === "seats" && <SeatLayoutPreview auditoriumId={auditoriumId}
      onRoom={id => {
        if (panel.change(null)) { setAuditoriumId(id); setPage(1); }
      }} lists={lists} disabled={pending || mutation.isPending} />}
    <section className="panel ops-list-panel">
      <div className="catalog-admin-heading">
        <div><h2>{resource === "seats" ? t("Danh sách ghế") : t(title)}</h2>
          {query.data && <p>{query.data.pagination.total}{t(" bản ghi")}</p>}
        </div>
        <Button disabled={locked} onClick={event => open({ method: "post", record: {} }, event)}>
          <span aria-hidden="true">+</span>{t(" Thêm mới")}
        </Button>
      </div>
      {mutation.isSuccess && <p role="status">{t("Đã cập nhật danh mục.")}</p>}
      {failed && <LoadState query={failed} />}
      {action && <section className="panel" {...panel.panelProps} aria-labelledby="catalog-editor-title">
        {action.method === "delete" ? <>
          <h2 id="catalog-editor-title">{t("Xóa ")}<span data-no-translate="">{label(action.record, lists)}</span>?</h2>
          <div className="ops-actions">
            <Button className="danger" disabled={mutation.isPending} onClick={() => mutation.mutate(action)}>{t("Xác nhận xóa")}</Button>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => open(null)}>{t("Giữ lại")}</Button>
          </div>
        </> : <>
          <h2 id="catalog-editor-title">{action.record.id ? t("Chỉnh sửa") : t("Thêm mới")} · {t(title)}</h2>
          <Editor resource={resource} markDirty={panel.markDirty} fields={fields} lists={lists} record={action.record} busy={mutation.isPending}
            close={() => open(null)} save={body => mutation.mutate({ ...action, body })} />
        </>}
        {mutation.isError && <p className="field-error" role="alert">{t(operationMessage(mutation.error))}</p>}
      </section>}
      <Results disabled={!!action || mutation.isPending} query={query} onPage={setPage}
        headings={[...columns.map(([key, title]) => key === "genreIds" ? "Thể loại" : title), "Thao tác"]} renderRow={row =>
        <tr key={row.id}>{columns.map(field => <td key={field[0]}>{catalogValue(row, field, lists, t)}</td>)}
          <td><div className="ops-actions">{["put", "delete"].map(method =>
            <Button variant="outline" key={method} className={method === "delete" ? "ops-outline-accent" : undefined}
              disabled={locked} onClick={event => open({ method, record: row }, event)}>
              {method === "put" ? t("Sửa") : t("Xóa")}
            </Button>)}</div></td></tr>} />
    </section>
  </>;
}

export function CatalogAdmin() {
  const [resource, setResource] = useState("cinemas");
  return <Resource key={resource} resource={resource} setResource={setResource} />;
}
