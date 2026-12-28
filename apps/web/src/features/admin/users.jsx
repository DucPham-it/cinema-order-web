import { useLanguage } from "../../lib/i18n.js";
import { memo, useId, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { adminResetPasswordSchema, updateUserAccessSchema } from "../../../../../packages/contracts/schemas/users.js";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { ListOptions, LoadState, Results, useChoices, useFilteredList, usePanel, WorkspaceHeading } from "../operations/shared.jsx";

const roles = { customer: "Khách hàng", staff: "Nhân viên", manager: "Quản lý rạp", admin: "Quản trị viên" };
const employee = role => role === "staff" || role === "manager";
const path = "/admin/users";
const accessSchema = z.preprocess(values => ({
  ...values,
  cinemaId: employee(values.role) ? values.cinemaId : null,
}), updateUserAccessSchema);

const passwordError = error => error?.type === "too_small"
  ? "Mật khẩu cần ít nhất 8 ký tự."
  : "Mật khẩu tối đa 72 byte UTF-8.";

const CinemaAssignment = memo(function CinemaAssignment({ register, cinemas, value, invalid, errorId }) {
  const { t } = useLanguage();
  return <label>{t("Rạp phân công")}<select {...register("cinemaId")} required value={value}
    data-user-editor-validation="" aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}>
    <option value="">{t("Chọn rạp đang hoạt động")}</option>
    <ListOptions items={cinemas} labelKey="name" />
  </select></label>;
});

function UserEditor({ action, panel, cinemas, busy, save, stale }) {
  const { t } = useLanguage();
  const { row, reset } = action;
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const errorId = useId();
  const form = useForm({
    resolver: zodResolver(reset ? adminResetPasswordSchema : accessSchema),
    defaultValues: reset ? { newPassword: "" } : {
      role: row.role, cinemaId: row.cinemaId ?? "", disabled: row.disabled,
    },
    shouldFocusError: false,
  });
  const [role, cinemaId, disabled] = form.watch(["role", "cinemaId", "disabled"]);
  const changed = role !== row.role || cinemaId !== (row.cinemaId ?? "") || disabled !== row.disabled;
  const active = useMemo(() => cinemas.filter(c => c.status === "active"), [cinemas]);
  const assigned = active.some(c => c.id === cinemaId);

  async function submit(body) {
    if (busy || stale) return;
    setError("");
    setInvalidField("");
    if (!reset) {
      if (!changed || (employee(role) && !assigned)) return;
      if (!window.confirm(t("Cập nhật quyền của {email}? Các phiên đăng nhập của tài khoản này sẽ hết hiệu lực.", { email: row.email }))) return;
    }
    try {
      await save(body);
    } catch (failure) {
      const code = failure.response?.data?.error?.code;
      if (code === "LAST_ADMIN") setError("Phải giữ ít nhất một quản trị viên đang hoạt động.");
      else if (code === "CINEMA_INACTIVE") setError("Rạp không còn hoạt động. Vui lòng chọn rạp khác.");
      else if (code === "ROLE_TRANSITION_NOT_ALLOWED") setError("Không thể đổi giữa hai vai trò này.");
      else setError(requestMessage(failure));
    }
  }

  function invalid(errors) {
    if (busy || stale) return;
    setInvalidField(Object.keys(errors)[0] ?? "");
    setError(reset ? passwordError(errors.newPassword) : requestMessage({ response: { status: 422 } }));
  }

  return <section className="panel" {...panel.panelProps} aria-label={t("Chỉnh sửa tài khoản")}>
    <h2>{reset ? t("Đặt lại mật khẩu") : t("Quyền truy cập")} · <span data-no-translate="">{row.fullName}</span></h2>
    <p><span data-no-translate="">{row.email}</span> · {t(roles[row.role])}</p>
    <form onSubmit={form.handleSubmit(submit, invalid)} onChange={panel.markDirty}
      aria-describedby={error && !reset ? errorId : undefined}>
      {stale && <p role="alert">{t("Dữ liệu tài khoản đã thay đổi hoặc không tải được. Đóng và chọn lại tài khoản.")}</p>}
      <fieldset disabled={busy || stale} className="ops-grid">
        {reset ? <label>{t("Mật khẩu mới")}<input type="password" {...form.register("newPassword")} autoComplete="new-password" required
          data-user-editor-validation="" aria-invalid={invalidField === "newPassword"}
          aria-describedby={error ? errorId : undefined} /></label> : <>
          {employee(role) && <>
            <label>{t("Vai trò mới")}<select {...form.register("role")} value={role}>
              <option value="staff">{t("Nhân viên")}</option><option value="manager">{t("Quản lý rạp")}</option>
            </select></label>
            <CinemaAssignment register={form.register} cinemas={active} value={assigned ? cinemaId : ""}
              invalid={invalidField === "cinemaId"} errorId={errorId} />
          </>}
          <label>{t("Trạng thái tài khoản")}<Controller control={form.control} name="disabled" render={({ field }) =>
            <select {...field} value={field.value ? "locked" : "active"} onChange={e => field.onChange(e.target.value === "locked")}>
            <option value="active">{t("Hoạt động")}</option><option value="locked">{t("Đã khóa")}</option>
          </select>} /></label>
        </>}
      </fieldset>
      {error && <p id={errorId} role="alert" className="field-error">{t(error)}</p>}
      <div className="ops-actions">
        <Button type="submit" disabled={busy || stale || (!reset && (!changed || (employee(role) && !assigned)))}>
          {busy ? t("Đang lưu…") : reset ? t("Đặt lại mật khẩu") : t("Lưu quyền")}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => panel.change(null)}>{t("Đóng")}</Button>
      </div>
    </form>
  </section>;
}

export function AdminUsers() {
  const { t } = useLanguage();
  const session = useSession();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState("");
  const panel = usePanel(busy);
  const { query, apply, setPage } = useFilteredList(path, {});
  const choices = useChoices(["cinemas"]);
  const { cinemas } = choices.lists;
  const cinemaNames = useMemo(() => new Map(cinemas.map(c => [c.id, c.name])), [cinemas]);
  const { action } = panel;
  const blocked = busy || query.isFetching;
  // Access PUT replaces the full assignment. Never overwrite a newer row after a refetch.
  const current = action && query.data?.items.find(item => item.id === action.row.id);
  const stale = action && (query.isError || !current || ["disabled", "role", "cinemaId", "email"].some(
    key => current[key] !== action.row[key],
  ));
  function open(row, reset, event) {
    if (panel.change({ row, reset }, event.currentTarget)) setNotice("");
  }
  function filter(event) {
    event.preventDefault();
    if (blocked || !panel.change(null)) return;
    setNotice("");
    apply(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
  }
  async function save(body) {
    if (lock.current || stale || !session.isCurrent(session.version)) return;
    const { row, reset } = action;
    lock.current = true;
    setBusy(true);
    try {
      const account = path + "/" + encodeURIComponent(row.id);
      const endpoint = reset ? account + "/password" : account + "/access";
      const { data: { data } } = await api.put(endpoint, body, { skipRefresh: true });
      if (!session.isCurrent(session.version)) return;
      if (reset ? data?.updated !== true : data?.id !== row.id || data.role !== body.role ||
          data.disabled !== body.disabled || data.cinemaId !== body.cinemaId) throw new Error("Unexpected account response");
      panel.clear();
      if (!reset && row.id === session.user.id && data.disabled) {
        session.forgetSession();
        return;
      }
      setNotice(reset ? "Đã đặt lại mật khẩu nhân viên." : "Đã cập nhật quyền truy cập.");
      if (!reset) await client.invalidateQueries({
        queryKey: ["cinema-ops", session.user.id, session.user.role, session.user.cinemaId, session.version, path],
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <>
    <WorkspaceHeading headingProps={panel.headingProps} title={t("Người dùng")}
      description={t("Quản lý quyền, phạm vi rạp và trạng thái tài khoản.")}
      action={<Button asChild><Link to="/admin/users/new"><span aria-hidden="true">+</span>{t(" Tạo nhân viên")}</Link></Button>} />
    <section className="panel ops-list-panel">
      <form className="ops-grid ops-inline-filters" onSubmit={filter} aria-label={t("Bộ lọc người dùng")}>
        <label><span className="sr-only">{t("Vai trò")}</span><select name="role" disabled={busy}>
          <option value="">{t("Tất cả vai trò")}</option>
          {Object.entries(roles).map(([value, name]) => <option key={value} value={value}>{t(name)}</option>)}
        </select></label>
        <label><span className="sr-only">{t("Rạp")}</span><select name="cinemaId" disabled={busy || choices.pending}>
          <option value="">{t("Tất cả rạp")}</option>
          <ListOptions items={cinemas} labelKey="name" />
        </select></label>
        <Button disabled={blocked} type="submit" aria-label={t("Lọc tài khoản")}>{t("Lọc")}</Button>
      </form>
      {choices.failed && <LoadState query={choices.failed} />}
      {notice && <p role="status">{t(notice)}</p>}
      {action && <UserEditor key={action.row.id + ":" + action.reset} action={action} panel={panel} cinemas={cinemas} busy={busy} save={save} stale={stale} />}
      <Results query={query} disabled={blocked} onPage={page => {
        if (panel.change(null)) { setNotice(""); setPage(page); }
      }} headings={["Họ tên", "Email", "Vai trò", "Rạp", "Trạng thái", "Thao tác"]} renderRow={row =>
        <tr key={row.id}><td data-no-translate="">{row.fullName}</td><td data-no-translate="">{row.email}</td><td>{t(roles[row.role])}</td>
          <td>{row.cinemaId ? (cinemaNames.has(row.cinemaId)
            ? <span data-no-translate="">{cinemaNames.get(row.cinemaId)}</span>
            : t("Chưa có tên rạp")) : "—"}</td>
          <td><span className="state-chip" data-state={row.disabled ? "cancelled" : "active"}>{row.disabled ? t("Đã khóa") : t("Hoạt động")}</span></td>
          <td><fieldset className="ops-actions" disabled={blocked} aria-label={t("Tài khoản {email}", { email: row.email })}>
            <Button variant="outline" disabled={action?.row.id === row.id && !action.reset}
              onClick={e => open(row, false, e)}>{t("Sửa quyền")}</Button>
            {employee(row.role) && <Button variant="outline" className="ops-outline-accent" disabled={action?.row.id === row.id && action.reset}
              onClick={e => open(row, true, e)}>{t("Đặt mật khẩu")}</Button>}
          </fieldset></td>
        </tr>} />
      <Link className="ops-secondary-link" to="/admin/users/password">{t("Đặt mật khẩu theo ID")}</Link>
    </section>
  </>;
}
