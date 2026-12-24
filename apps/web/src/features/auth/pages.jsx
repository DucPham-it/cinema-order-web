import { useEffect, useRef, useState } from "react";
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
    success="Đăng nhập thành công"
    submit={async values => { const user = await session.signIn(values); window.setTimeout(() => navigate(roleHome(user.role), { replace: true }), 900); }} />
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
  const schema = z.object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại."),
    newPassword: password,
    confirmPassword: z.string().min(1, "Nhập lại mật khẩu mới."),
  }).refine(values => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận không khớp với mật khẩu mới.",
  });
  return (
    <AccountForm
      title="Đổi mật khẩu"
      schema={schema}
      defaults={{ currentPassword: "", newPassword: "", confirmPassword: "" }}
      fields={[
        { name: "currentPassword", label: "Mật khẩu hiện tại", type: "password", autoComplete: "current-password" },
        { name: "newPassword", label: "Mật khẩu mới", type: "password", autoComplete: "new-password" },
        { name: "confirmPassword", label: "Xác nhận mật khẩu mới", type: "password", autoComplete: "new-password" },
      ]}
      submit={async ({ currentPassword, newPassword }) => {
        await api.put("/me/password", { currentPassword, newPassword });
        session.forgetSession();
        navigate("/login", { replace: true });
      }}
    />
  );
}

const roleLabels = {
  customer: "Khách hàng",
  staff: "Nhân viên",
  manager: "Quản lý rạp",
  admin: "Quản trị viên",
};

function readStoredAvatar(userId) {
  if (!userId) return "";
  try {
    return localStorage.getItem(`cinefilm.avatar.${userId}`) ?? "";
  } catch {
    return "";
  }
}

function saveStoredAvatar(userId, dataUrl) {
  if (!userId) return;
  try {
    if (dataUrl) localStorage.setItem(`cinefilm.avatar.${userId}`, dataUrl);
    else localStorage.removeItem(`cinefilm.avatar.${userId}`);
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function ProfilePage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["me"], queryFn: async ({ signal }) => (await api.get("/me", { signal })).data.data });
  if (profile.isPending) return <p role="status">Đang tải hồ sơ…</p>;
  if (profile.isError) return <p role="alert">{requestMessage(profile.error)} <Button onClick={() => profile.refetch()}>Thử lại</Button></p>;
  return <ProfileContent data={profile.data} queryClient={queryClient} session={session} />;
}

function ProfileContent({ data, queryClient, session }) {
  const fileInputRef = useRef(null);
  const [avatarUrl, setAvatarUrl] = useState(() => readStoredAvatar(data.id));
  const [avatarStatus, setAvatarStatus] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setAvatarUrl(readStoredAvatar(data.id));
  }, [data.id]);

  const form = useForm({
    resolver: zodResolver(
      z.object({
        fullName,
        phone: z.union([z.literal(""), z.string().regex(/^\+?[0-9]{8,15}$/, "Số điện thoại không hợp lệ.")]),
      }),
    ),
    defaultValues: { fullName: data.fullName, phone: data.phone ?? "" },
  });

  function handleAvatarChange(event) {
    setAvatarError("");
    setAvatarStatus("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarError("Vui lòng chọn tệp hình ảnh (PNG, JPG hoặc WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError("Ảnh đại diện tối đa 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      setAvatarUrl(result);
      saveStoredAvatar(data.id, result);
      setAvatarStatus("Đã cập nhật ảnh đại diện.");
    };
    reader.onerror = () => setAvatarError("Không thể đọc tệp ảnh. Vui lòng thử lại.");
    reader.readAsDataURL(file);
  }

  function removeAvatar() {
    setAvatarUrl("");
    setAvatarError("");
    setAvatarStatus("Đã đặt lại ảnh đại diện mặc định.");
    saveStoredAvatar(data.id, "");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function onSubmit(values) {
    setMessage("");
    try {
      const { data: res } = await api.put("/me", { ...values, phone: values.phone || null });
      queryClient.setQueryData(["me"], res.data);
      session.updateUser(res.data);
      setMessage("Đã lưu thông tin cá nhân.");
    } catch (error) {
      form.setError("root", { message: requestMessage(error) });
    }
  }

  const initial = (data.fullName?.trim()?.[0] || data.email?.[0] || "U").toUpperCase();

  return (
    <section className="profile-layout">
      <div className="panel profile-avatar-card">
        <p className="cinema-eyebrow mb-2">
          <span className="cinema-eyebrow-dot" aria-hidden="true" />
          Ảnh đại diện
        </p>
        <div className="profile-avatar-frame">
          {avatarUrl ? (
            <img src={avatarUrl} alt={`Ảnh đại diện của ${data.fullName || "người dùng"}`} />
          ) : (
            <span className="profile-avatar-initial" aria-hidden="true">{initial}</span>
          )}
        </div>
        <h2 className="mt-4 mb-1 text-xl font-extrabold text-white">{data.fullName || "Thành viên CineFilm"}</h2>
        {data.email && <p className="m-0 text-sm text-[#B8BECB] break-all">{data.email}</p>}
        <span className="mt-3 inline-flex items-center rounded-full border border-[#1EB7E8]/40 bg-[#1EB7E8]/12 px-3 py-1 text-xs font-bold text-[#7EE0FF]">
          {roleLabels[data.role] ?? data.role}
        </span>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          id="avatar-upload"
          onChange={handleAvatarChange}
        />

        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" onClick={() => fileInputRef.current?.click()}>
            Cập nhật ảnh đại diện
          </Button>
          {avatarUrl && (
            <Button type="button" variant="outline" onClick={removeAvatar}>
              Xóa ảnh
            </Button>
          )}
        </div>
        <p className="mt-2.5 mb-0 text-xs text-[#9CA3B5]">Hỗ trợ PNG, JPG, WebP · Tối đa 2 MB</p>
        {avatarError && <p role="alert" className="field-error">{avatarError}</p>}
        {avatarStatus && <p role="status" className="mt-2 text-xs font-semibold text-[#6EE7B7]">{avatarStatus}</p>}
      </div>

      <div className="panel profile-info-card">
        <p className="cinema-eyebrow mb-1">
          <span className="cinema-eyebrow-dot" aria-hidden="true" />
          Tài khoản CineFilm
        </p>
        <h1>Hồ sơ</h1>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <fieldset disabled={form.formState.isSubmitting}>
            {data.email && (
              <div className="field">
                <label htmlFor="profile-email">Email đăng nhập</label>
                <input id="profile-email" type="email" value={data.email} disabled className="w-full opacity-75" />
              </div>
            )}
            <Field name="fullName" label="Họ tên" autoComplete="name" register={form.register} errors={form.formState.errors} />
            <Field name="phone" label="Điện thoại" type="tel" autoComplete="tel" register={form.register} errors={form.formState.errors} />
            <Button className="mt-2 w-full" type="submit">
              {form.formState.isSubmitting ? "Đang lưu…" : "Xác nhận"}
            </Button>
          </fieldset>
          {form.formState.errors.root && <p role="alert" className="field-error">{form.formState.errors.root.message}</p>}
          {message && (
            <p role="status" className="mt-3 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-3 py-2 text-sm font-medium text-[#6EE7B7]">
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
