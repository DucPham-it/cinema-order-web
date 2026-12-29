import { localizeComboName, useLanguage } from "../../lib/i18n.js";
import { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { onlineManager, skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useFormState } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminCancelBookingBodySchema, operationsBookingsQuerySchema } from "../../../../../packages/contracts/schemas/booking-tickets.js";
import { formField } from "../../lib/form-schema.js";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { ListOptions, LoadState, Results, localTime, money, useChoices, useFilteredList, useList, usePanel, WorkspaceHeading } from "./shared.jsx";

const path = "/operations/bookings";
const states = {
  pending_payment: "Chờ thanh toán", confirmed: "Đã xác nhận", expired: "Hết hạn",
  payment_failed: "Thanh toán lỗi", cancellation_pending: "Đã yêu cầu hủy", cancelled: "Đã hủy",
};
const ticketStates = { valid: "Còn hiệu lực", checked_in: "Đã soát", void: "Vô hiệu" };
const schema = adminCancelBookingBodySchema.extend({
  reason: z.string().trim().pipe(formField(adminCancelBookingBodySchema.shape.reason, issue => issue.code === "too_small"
    ? "Nhập lý do hủy." : "Lý do tối đa 500 ký tự.")),
});
const unknown = "Chưa rõ kết quả. Kiểm tra lại trạng thái đơn trước khi thao tác tiếp.";

const watchNetwork = notify => onlineManager.subscribe(notify);
const isOnline = () => onlineManager.isOnline();
const cancellable = ["pending_payment", "confirmed"];

function Details({ id, admin, panel, busy, setBusy, list }) {
  const { t, locale } = useLanguage();
  const { user, version } = useSession();
  const client = useQueryClient();
  const online = useSyncExternalStore(watchNetwork, isOnline);
  // A Manager can also read an order. A successful GET alone cannot restore Admin access.
  const accessKey = ["cancel-denied", user.id, user.role, user.cinemaId, version];
  const { data: denied } = useQuery({ queryKey: accessKey, queryFn: skipToken, gcTime: Infinity });
  const query = useList(path + "/" + id, undefined, {
    gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: !busy,
  });
  const refreshList = list.refetch;
  const order = query.data;
  const [notice, setNotice] = useState(null);
  const lock = useRef(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  // A paused query can still contain cached data. Require a fresh response on every open.
  const verified = query.isSuccess && query.isFetchedAfterMount && query.fetchStatus === "idle" && order?.id === id;
  const row = list.data?.items.find(item => item.id === id);
  const mismatch = verified && row && row.status !== order.status;
  const listReady = list.isSuccess && list.fetchStatus === "idle";
  const conflict = useRef(null);
  useEffect(() => {
    if (!verified || !listReady || busy) return;
    // Detail GET may expire a pending order. Refresh once per discrepancy, never loop.
    const key = mismatch ? row.status + "/" + order.status : null;
    if (key && conflict.current !== key) refreshList();
    conflict.current = key;
  }, [verified, listReady, busy, mismatch, row?.status, order?.status, refreshList]);

  const settled = verified && Object.hasOwn(states, order.status) && !cancellable.includes(order.status);
  const { markClean } = panel;
  useEffect(() => {
    if (!settled) return;
    reset();
    markClean();
    setNotice(previous => {
      if (previous?.uncertain) return null;
      if (previous?.pending && order.status === "cancelled") return { locked: true, text: "Đã hủy đơn." };
      return previous;
    });
  }, [settled, order?.status, reset, markClean]);
  const canCancel = admin && online && verified && listReady && row && !mismatch &&
    cancellable.includes(order.status) && !notice?.locked && !denied;

  async function cancel(body) {
    if (lock.current || !active.current || !isOnline() || !canCancel || !window.confirm(t("Xác nhận yêu cầu hủy đơn {id}?", { id }))) return;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const { status, data: { data } } = await api.post(path + "/" + id + "/cancellations", body, { skipRefresh: true });
      if (!active.current) return;
      if (data.id !== id || !(status === 200 && data.status === "cancelled" ||
        status === 202 && data.status === "cancellation_pending")) throw new Error("Unexpected cancellation result");
      setNotice({ locked: true, pending: status === 202, text: status === 200 ? "Đã hủy đơn." : "Đã nhận yêu cầu hủy, chưa xác nhận hoàn tiền." });
      reset();
      panel.markClean();
    } catch (error) {
      if (!active.current) return;
      const status = error.response?.status;
      if (status === 401 || status === 403) {
        client.setQueryData(accessKey, requestMessage(error));
        return;
      }
      if ([404, 409, 422, 429].includes(status)) {
        const policy = error.response.data?.error?.code === "CANCELLATION_NOT_ALLOWED";
        setNotice({ error: true, locked: status === 404, text: policy ? "Đơn không đủ điều kiện hủy theo chính sách." : requestMessage(error) });
        if (status !== 409) return;
      } else {
        setNotice({ error: true, locked: true, uncertain: true, text: unknown });
        return;
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
    refreshList();
    query.refetch();
  }

  async function reload() {
    if (lock.current || !isOnline()) return;
    lock.current = true;
    setBusy(true);
    try {
      if (denied) {
        const profile = (await api.get("/me")).data.data;
        if (!active.current || !isOnline() || profile.id !== user.id || profile.role !== "admin") return;
      }
      refreshList();
      const result = await query.refetch();
      if (!active.current || !result.isSuccess || result.data?.id !== id) return;
      if (denied) client.setQueryData(accessKey, null);
      setNotice(null);
    } catch {
      // Keep access blocked if the account cannot be verified.
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }

  return <section {...panel.panelProps} className="panel" aria-label={t("Chi tiết đơn")}
    onKeyDown={e => { if (e.key === "Escape") panel.change(null); }}>
    <h2>{t("Chi tiết đơn")}</h2>
    <p>{id}</p>
    <div className="ops-actions">
      <Button type="button" variant="outline" disabled={busy} onClick={() => panel.change(null)}>{t("Đóng")}</Button>
      <Button type="button" disabled={busy || !online || query.isFetching} onClick={reload}>{t("Kiểm tra lại trạng thái")}</Button>
    </div>
    {denied && <p role="alert">{t(denied)}{t(" Kiểm tra lại trạng thái để xác minh quyền quản trị viên.")}</p>}
    {notice && <p role={notice.error ? "alert" : "status"}>{t(notice.text)}</p>}
    {((notice?.pending && !settled) || (verified && order.status === "cancellation_pending")) &&
      <p className="pending-notice">{t("Chọn “Kiểm tra lại trạng thái” để cập nhật đơn. Cần xác minh riêng kết quả hoàn tiền với bộ phận phụ trách.")}</p>}
    {mismatch && listReady && <p role="alert">{t("Trạng thái đơn chưa đồng bộ. Hãy kiểm tra lại.")}</p>}
    {!online || query.isPaused ? <p role="status">{t("Đang ngoại tuyến. Cần kết nối để xác minh đơn.")}</p>
      : query.isFetching ? <p role="status">{t("Đang tải chi tiết…")}</p>
      : query.isError ? <p role="alert">{t(requestMessage(query.error))}</p>
      : !verified ? <p role="alert">{t("Không thể xác minh đơn.")}</p> : <>
        <div className="ops-grid">
          <p className="metric">{t("Trạng thái")}<strong>{t(states[order.status])}</strong></p>
          <p className="metric">{t("Tổng tiền")}<strong>{money(order.totalVnd)}</strong></p>
          <p className="metric">{t("Giờ chiếu (UTC+7)")}<strong>{localTime(order.showtime.startsAt, locale)}</strong></p>
        </div>
        <p>{t("Suất chiếu {format}", { format: order.showtime.format })} · {order.showtimeId}</p>
        <p>{t("Ghế ")}{order.seats.map(s => s.seatLabel).join(", ")} · {money(order.ticketSubtotalVnd)}</p>
        <p>{t("Combo")} · {money(order.comboSubtotalVnd)}</p>
        <ul>{order.combos.map(c => <li key={c.comboId} data-no-translate="">{localizeComboName(c.name, t)}{t(" × ")}{c.quantity}</li>)}</ul>
        <ul>{order.tickets.map(ticket => <li key={ticket.id}>{t("Vé ")}{ticket.seatLabel} · {t(ticketStates[ticket.status])}</li>)}</ul>
        {order.cancelledAt && <p>{t("Hủy lúc ")}{localTime(order.cancelledAt, locale)}</p>}
        {canCancel && <form noValidate onSubmit={handleSubmit(cancel)} onChange={panel.markDirty}>
          <div className="ops-grid">
            <label>{t("Lý do hủy")}
              <textarea {...register("reason")} rows={3} readOnly={busy} required autoComplete="off"
                aria-invalid={!!errors.reason} aria-describedby="reason-note" />
            </label>
          </div>
          <p id="reason-note" role={errors.reason ? "alert" : undefined}>
            {errors.reason?.message ?? t("Tối đa 500 ký tự. Không nhập mã vé hoặc thông tin thanh toán.")}
          </p>
          <Button type="submit" className="danger" disabled={busy}>{busy ? t("Đang gửi…") : t("Yêu cầu hủy đơn")}</Button>
        </form>}
      </>}
  </section>;
}

export function OperationsBookings() {
  const { user } = useSession();
  if (!["admin", "manager"].includes(user.role)) return null;
  return <BookingList admin={user.role === "admin"} />;
}

const BookingFilterFields = memo(function BookingFilterFields({ admin, busy, fetching, control, register }) {
  const { t } = useLanguage();
  const choices = useChoices(admin ? ["cinemas"] : []);
  const { errors } = useFormState({ control });
  return <>
    {choices.failed && <LoadState query={choices.failed} />}
    {admin && <label>{t("Rạp")}<select {...register("cinemaId")} disabled={busy || choices.pending}>
      <option value="">{t("Tất cả rạp")}</option>
      <ListOptions items={choices.lists.cinemas} labelKey="name" />
    </select></label>}
    <label>{t("Trạng thái đơn")}<select {...register("status")} disabled={busy}>
      <option value="">{t("Tất cả trạng thái")}</option>
      {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </select></label>
    <label>{t("Mã suất chiếu")}<input placeholder="UUID" disabled={busy} aria-invalid={!!errors.showtimeId}
      aria-describedby={errors.showtimeId ? "show-error" : undefined}
      {...register("showtimeId", { setValueAs: v => v.trim(), validate: v => !v || operationsBookingsQuerySchema.shape.showtimeId.safeParse(v).success })} /></label>
    <Button type="submit" disabled={busy || fetching}>{t("Lọc đơn")}</Button>
    {errors.showtimeId && <p role="alert" id="show-error">{t("Mã suất chiếu phải là UUID.")}</p>}
  </>;
});

function BookingList({ admin }) {
  const { t, locale } = useLanguage();
  const [busy, setBusy] = useState(false);
  const panel = usePanel(busy);
  const list = useFilteredList(path, {});
  const pagination = list.query.data?.pagination;
  useEffect(() => {
    // Removing the last matching order may leave a filtered page empty.
    if (!list.query.isFetching && !list.query.isError && pagination && pagination.page > 1 &&
      (pagination.page - 1) * pagination.pageSize >= pagination.total) {
      list.setPage(Math.max(1, Math.ceil(pagination.total / pagination.pageSize)));
    }
  }, [pagination, list.query.isFetching, list.query.isError, list.setPage]);
  const { register, control, handleSubmit } = useForm();
  function apply(values) {
    if (!panel.change(null)) return;
    list.apply(Object.fromEntries(Object.entries(values).filter(([, value]) => value)));
  }
  return <>
    <WorkspaceHeading headingProps={panel.headingProps} title={t("Đơn đặt vé")}
      description={t("Theo dõi đơn, tình trạng thanh toán và hoàn tiền.")} />
    <section className="panel ops-list-panel">
      <form aria-label={t("Bộ lọc đơn đặt vé")} className="ops-grid ops-inline-filters" onSubmit={handleSubmit(apply)} noValidate>
        <BookingFilterFields admin={admin} busy={busy} fetching={list.query.isFetching} control={control} register={register} />
      </form>
      {panel.action && <Details key={panel.action} id={panel.action} admin={admin} panel={panel}
        busy={busy} setBusy={setBusy} list={list.query} />}
      {list.query.isFetching && !list.query.isPending && <p role="status">{t("Đang cập nhật danh sách…")}</p>}
      <Results query={list.query} headings={["ID đơn", "Ngày tạo", "Trạng thái", "Tổng tiền", "Thao tác"]}
        disabled={busy || list.query.isFetching} onPage={page => { if (panel.change(null)) list.setPage(page); }}
        renderRow={item => <tr key={item.id}>
          <td>{item.id}</td><td>{localTime(item.createdAt, locale)}</td><td><span className="state-chip" data-state={item.status}>{t(states[item.status] ?? "Chưa rõ")}</span></td><td>{money(item.totalVnd)}</td>
          <td><Button variant="outline" disabled={busy || list.query.isFetching || item.id === panel.action} aria-label={t("Xem đơn {id}", { id: item.id })}
            onClick={e => panel.change(item.id, e.currentTarget)}>{t("Xem")}</Button></td>
        </tr>} />
    </section>
  </>;
}
