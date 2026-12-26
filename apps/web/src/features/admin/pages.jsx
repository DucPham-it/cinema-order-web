import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { useState } from "react";
import { z } from "zod";
import { api } from "../../api/client.js";
import { fetchAllItems } from "../../api/list-items.js";
import { AccountForm } from "../auth/pages.jsx";
import { staffSchema, password } from "../auth/validation.js";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { WorkspaceHeading } from "../operations/shared.jsx";

export function StaffCreatePage() {
  const [created, setCreated] = useState(null);
  const cinemas = useQuery({
    queryKey: ["cinemas", "staff-form"],
    queryFn: ({ signal }) => fetchAllItems("/cinemas", { signal, skipAuth: true }),
  });
  if (cinemas.isPending) return <p role="status">Đang tải rạp…</p>;
  if (cinemas.isError) return <p role="alert">{requestMessage(cinemas.error)} <Button onClick={() => cinemas.refetch()}>Thử lại</Button></p>;
  if (!cinemas.data.length) return <p>Chưa có rạp để phân công nhân viên.</p>;
  return <section className="ops ops-form-page">
    <WorkspaceHeading title="Tạo nhân viên" description="Tài khoản Staff/Manager hoạt động ngay sau khi tạo." />
    <AccountForm schema={staffSchema}
    defaults={{ email: "", fullName: "", password: "", role: "staff", cinemaId: "" }}
    fields={[
      { name: "email", label: "Email", type: "email", autoComplete: "off" },
      { name: "fullName", label: "Họ tên" },
      { name: "role", label: "Vai trò", options: [{ value: "staff", label: "Staff" }, { value: "manager", label: "Manager" }] },
      { name: "cinemaId", label: "Rạp", options: [{ value: "", label: "Chọn rạp" }, ...cinemas.data.map(cinema => ({ value: cinema.id, label: cinema.name, noTranslate: true }))] },
      { name: "password", label: "Mật khẩu ban đầu", type: "password", autoComplete: "new-password" },
    ]} submitLabel="Tạo tài khoản"
    submit={async values => { setCreated(null); const { data } = await api.post("/admin/users", values); setCreated(data.data); }}
    success="Đã tạo tài khoản. Nhân viên có thể đăng nhập trực tiếp." />
    {created && <p><span data-no-translate="">{created.fullName} · {created.email}</span> · {created.role}</p>}
  </section>;
}

export function StaffPasswordPage() {
  return <section className="ops ops-form-page">
    <WorkspaceHeading title="Đặt lại mật khẩu Staff / Manager"
      description={<><Link to="/admin/users">Chọn nhân viên từ danh sách</Link> để đặt mật khẩu, hoặc nhập ID bên dưới.</>} />
    <AccountForm
    schema={z.object({ userId: z.guid("ID nhân viên không hợp lệ."), newPassword: password })}
    defaults={{ userId: "", newPassword: "" }}
    fields={[{ name: "userId", label: "ID nhân viên" }, { name: "newPassword", label: "Mật khẩu mới", type: "password", autoComplete: "new-password" }]}
    submit={({ userId, newPassword }) => api.put(`/admin/users/${userId}/password`, { newPassword })}
    success="Đã đặt lại mật khẩu nhân viên. Phiên Admin được giữ nguyên." />
  </section>;
}
