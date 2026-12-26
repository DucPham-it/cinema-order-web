import { useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { password } from "../auth/validation.js";
import { LoadState, Results, useChoices, useFilteredList, usePanel, WorkspaceHeading } from "../operations/shared.jsx";

const roles = { customer: "Khách hàng", staff: "Nhân viên", manager: "Quản lý rạp", admin: "Quản trị viên" };
const employee = role => role === "staff" || role === "manager";
const path = "/admin/users";

function UserEditor({ action, panel, cinemas, busy, save, stale }) {
  const { row, reset } = action;
  const [error, setError] = useState("");
  const [role, setRole] = useState(row.role);
  const [cinemaId, setCinemaId] = useState(row.cinemaId ?? "");
  const [disabled, setDisabled] = useState(row.disabled);
  const changed = role !== row.role || cinemaId !== (row.cinemaId ?? "") || disabled !== row.disabled;
  const active = cinemas.filter(c => c.status === "active");
  const assigned = active.some(c => c.id === cinemaId);

  async function submit(event) {
    event.preventDefault();
    if (busy || stale) return;
    setError("");
    let body;
    if (reset) {
      const parsed = password.safeParse(new FormData(event.currentTarget).get("newPassword"));
      if (!parsed.success) return setError(parsed.error.issues[0].message);
      body = { newPassword: parsed.data };
    } else {
      if (!changed || (employee(role) && !assigned)) return;
      if (!window.confirm("Cập nhật quyền của " + row.email + "? Các phiên đăng nhập của tài khoản này sẽ hết hiệu lực.")) return;
      body = { role, cinemaId: employee(role) ? cinemaId : null, disabled };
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

  return <section className="panel" {...panel.panelProps} aria-label="Chỉnh sửa tài khoản">
    <h2>{reset ? "Đặt lại mật khẩu" : "Quyền truy cập"} · <span data-no-translate="">{row.fullName}</span></h2>
    <p><span data-no-translate="">{row.email}</span> · {roles[row.role]}</p>
    <form onSubmit={submit} onChange={panel.markDirty}>
      {stale && <p role="alert">Dữ liệu tài khoản đã thay đổi hoặc không tải được. Đóng và chọn lại tài khoản.</p>}
      <fieldset disabled={busy || stale} className="ops-grid">
        {reset ? <label>Mật khẩu mới<input type="password" name="newPassword" autoComplete="new-password" required /></label> : <>
          {employee(role) && <>
            <label>Vai trò mới<select value={role} onChange={e => setRole(e.target.value)}>
              <option value="staff">Nhân viên</option><option value="manager">Quản lý rạp</option>
            </select></label>
            <label>Rạp phân công<select required value={assigned ? cinemaId : ""} onChange={e => setCinemaId(e.target.value)}>
              <option value="">Chọn rạp đang hoạt động</option>
              {active.map(c => <option key={c.id} value={c.id} data-no-translate="">{c.name}</option>)}
            </select></label>
          </>}
          <label>Trạng thái tài khoản<select value={disabled ? "locked" : "active"} onChange={e => setDisabled(e.target.value === "locked")}>
            <option value="active">Hoạt động</option><option value="locked">Đã khóa</option>
          </select></label>
        </>}
      </fieldset>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="ops-actions">
        <Button type="submit" disabled={busy || stale || (!reset && (!changed || (employee(role) && !assigned)))}>
          {busy ? "Đang lưu…" : reset ? "Đặt lại mật khẩu" : "Lưu quyền"}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => panel.change(null)}>Đóng</Button>
      </div>
    </form>
  </section>;
}

export function AdminUsers() {
  const session = useSession();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState("");
  const panel = usePanel(busy);
  const { query, apply, setPage } = useFilteredList(path, {});
  const choices = useChoices(["cinemas"]);
  const { cinemas } = choices.lists;
  const cinemaNames = new Map(cinemas.map(cinema => [cinema.id, cinema.name]));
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
    <WorkspaceHeading headingProps={panel.headingProps} title="Người dùng"
      description="Quản lý quyền, phạm vi rạp và trạng thái tài khoản."
      action={<Button asChild><Link to="/admin/users/new"><span aria-hidden="true">+</span> Tạo nhân viên</Link></Button>} />
    <section className="panel ops-list-panel">
      <form className="ops-grid ops-inline-filters" onSubmit={filter} aria-label="Bộ lọc người dùng">
        <label><span className="sr-only">Vai trò</span><select name="role" disabled={busy}>
          <option value="">Tất cả vai trò</option>
          {Object.entries(roles).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select></label>
        <label><span className="sr-only">Rạp</span><select name="cinemaId" disabled={busy || choices.pending}>
          <option value="">Tất cả rạp</option>
          {cinemas.map(c => <option key={c.id} value={c.id} data-no-translate="">{c.name}</option>)}
        </select></label>
        <Button disabled={blocked} type="submit" aria-label="Lọc tài khoản">Lọc</Button>
      </form>
      {choices.failed && <LoadState query={choices.failed} />}
      {notice && <p role="status">{notice}</p>}
      {action && <UserEditor key={action.row.id + ":" + action.reset} action={action} panel={panel} cinemas={cinemas} busy={busy} save={save} stale={stale} />}
      <Results query={query} disabled={blocked} onPage={page => {
        if (panel.change(null)) { setNotice(""); setPage(page); }
      }} headings={["Họ tên", "Email", "Vai trò", "Rạp", "Trạng thái", "Thao tác"]} renderRow={row =>
        <tr key={row.id}><td data-no-translate="">{row.fullName}</td><td data-no-translate="">{row.email}</td><td>{roles[row.role]}</td>
          <td>{row.cinemaId ? (cinemaNames.has(row.cinemaId)
            ? <span data-no-translate="">{cinemaNames.get(row.cinemaId)}</span>
            : "Chưa có tên rạp") : "—"}</td>
          <td><span className="state-chip" data-state={row.disabled ? "cancelled" : "active"}>{row.disabled ? "Đã khóa" : "Hoạt động"}</span></td>
          <td><fieldset className="ops-actions" disabled={blocked} aria-label={"Tài khoản " + row.email}>
            <Button variant="outline" disabled={action?.row.id === row.id && !action.reset}
              onClick={e => open(row, false, e)}>Sửa quyền</Button>
            {employee(row.role) && <Button variant="outline" className="ops-outline-accent" disabled={action?.row.id === row.id && action.reset}
              onClick={e => open(row, true, e)}>Đặt mật khẩu</Button>}
          </fieldset></td>
        </tr>} />
      <Link className="ops-secondary-link" to="/admin/users/password">Đặt mật khẩu theo ID</Link>
    </section>
  </>;
}
