import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client.js";
import { useSession, roleHome } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { email, password, fullName, token } from "./validation.js";

export function AccountForm({ title, schema, fields, defaults = {}, submit, submitLabel = "Xác nhận", success = "Thao tác thành công." }) {
  const [message, setMessage] = useState("");
  const form = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  async function onSubmit(values) {
    setMessage("");
    try {
      await submit(values);
      for (const field of fields.filter(field => field.type === "password")) form.resetField(field.name, { defaultValue: "" });
      setMessage(success);
    } catch (error) { form.setError("root", { message: requestMessage(error) }); }
  }
  return <section className="panel form-panel">
    <p className="cinema-eyebrow mb-1"><span className="cinema-eyebrow-dot" aria-hidden="true" />Tài khoản CineFilm</p>
    <h1>{title}</h1>
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <fieldset disabled={form.formState.isSubmitting}>
        {fields.map(field => <Field key={field.name} {...field} register={form.register} errors={form.formState.errors} />)}
        <Button className="mt-1 w-full" type="submit">{form.formState.isSubmitting ? "Đang xử lý…" : submitLabel}</Button>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="field-error">{form.formState.errors.root.message}</p>}
      {message && <p role="status" className="mt-3 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-3 py-2 text-sm font-medium text-[#6EE7B7]">{message}</p>}
    </form>
  </section>;
}

const emailField = { name: "email", label: "Email", type: "email", autoComplete: "email" };
const passwordField = { name: "password", label: "Mật khẩu", type: "password", autoComplete: "current-password" };

export function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  return <><AccountForm title="Đăng nhập" schema={z.object({ email, password: z.string().min(1, "Nhập mật khẩu.") })}
    fields={[emailField, passwordField]} defaults={{ email: "", password: "" }} submitLabel="Đăng nhập"
    submit={async values => { const user = await session.signIn(values); navigate(roleHome(user.role), { replace: true }); }} />
    <p className="mt-4 text-center text-sm text-[#B8BECB]"><Link to="/register">Tạo tài khoản</Link> · <Link to="/forgot-password">Quên mật khẩu?</Link></p></>;
}

export function RegisterPage() {
  return <AccountForm title="Đăng ký" schema={z.object({ fullName, email, password })}
    fields={[{ name: "fullName", label: "Họ tên", autoComplete: "name" }, emailField, { ...passwordField, autoComplete: "new-password" }]}
    defaults={{ fullName: "", email: "", password: "" }}
    submit={values => api.post("/auth/register", values, { skipAuth: true })}
    success="Yêu cầu đã được tiếp nhận. Kiểm tra email để xác thực tài khoản." />;
}

export function VerifyPage() {
  const [query] = useSearchParams();
  return <><AccountForm title="Xác thực email" schema={z.object({ token })}
    defaults={{ token: query.get("token") ?? "" }} fields={[{ name: "token", label: "Mã xác thực", autoComplete: "off" }]}
    submit={values => api.post("/auth/email-verifications", values, { skipAuth: true })} success="Email đã xác thực. Bạn có thể đăng nhập." />
    <p className="mt-4 text-center text-sm"><Link to="/resend-verification">Gửi lại email xác thực</Link></p></>;
}

export function ResendVerificationPage() {
  return <AccountForm title="Gửi lại email xác thực" schema={z.object({ email })} fields={[emailField]} defaults={{ email: "" }}
    submit={values => api.post("/auth/email-verification-requests", values, { skipAuth: true })}
    success="Nếu tài khoản phù hợp, bạn sẽ nhận được email xác thực." />;
}

export function ForgotPasswordPage() {
  return <AccountForm title="Quên mật khẩu" schema={z.object({ email })} fields={[emailField]} defaults={{ email: "" }}
    submit={values => api.post("/auth/password-reset-requests", values, { skipAuth: true })}
    success="Nếu tài khoản phù hợp, bạn sẽ nhận được email đặt lại mật khẩu." />;
}

export function ResetPasswordPage() {
  const [query] = useSearchParams();
  const session = useSession();
  const navigate = useNavigate();
  return <AccountForm title="Đặt lại mật khẩu" schema={z.object({ token, newPassword: password })}
    fields={[{ name: "token", label: "Mã đặt lại mật khẩu", autoComplete: "off" }, { name: "newPassword", label: "Mật khẩu mới", type: "password", autoComplete: "new-password" }]}
    defaults={{ token: query.get("token") ?? "", newPassword: "" }}
    submit={async values => {
      await api.post("/auth/password-resets", values, {
        skipAuth: true,
      });

      if (session.user) {
        try {
          await api.get("/me", { skipRefresh: true });
        } catch (error) {
          if (
            error.response?.status === 401 &&
            session.isCurrent(session.version)
          ) {
            session.forgetSession();
            navigate("/login", { replace: true });
          }
        }
      }
    }} success="Đã đặt lại mật khẩu. Vui lòng đăng nhập." />;
}

export function PasswordPage() {
  const session = useSession();
  const navigate = useNavigate();
  return <AccountForm title="Đổi mật khẩu" schema={z.object({ currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại."), newPassword: password })}
    defaults={{ currentPassword: "", newPassword: "" }}
    fields={[{ name: "currentPassword", label: "Mật khẩu hiện tại", type: "password", autoComplete: "current-password" }, { name: "newPassword", label: "Mật khẩu mới", type: "password", autoComplete: "new-password" }]}
    submit={async values => { await api.put("/me/password", values); session.forgetSession(); navigate("/login", { replace: true }); }} />;
}

export function ProfilePage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["me"], queryFn: async ({ signal }) => (await api.get("/me", { signal })).data.data });
  if (profile.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  if (profile.isError) return <p role="alert">{requestMessage(profile.error)} <Button onClick={() => profile.refetch()}>Thử lại</Button></p>;
  return <AccountForm title="Hồ sơ" schema={z.object({ fullName, phone: z.union([z.literal(""), z.string().regex(/^\+?[0-9]{8,15}$/, "Số điện thoại không hợp lệ.")]) })}
    fields={[{ name: "fullName", label: "Họ tên", autoComplete: "name" }, { name: "phone", label: "Điện thoại", type: "tel", autoComplete: "tel" }]}
    defaults={{ fullName: profile.data.fullName, phone: profile.data.phone ?? "" }}
    submit={async values => { const { data } = await api.put("/me", { ...values, phone: values.phone || null }); queryClient.setQueryData(["me"], data.data); session.updateUser(data.data); }} />;
}
