import { AccountForm, emailField } from "./account-form.jsx";
import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { AccountAvatar } from "../../components/account-avatar.jsx";
import { Button } from "../../components/ui/button.jsx";
import { Input } from "../../components/ui/input.jsx";
import { currentPassword, email, password, fullName, token } from "./validation.js";
import { formField } from "../../lib/form-schema.js";
import {
  verifyEmailSchema, resendVerificationSchema,
  requestPasswordResetSchema, resetPasswordSchema,
} from "../../../../../packages/contracts/schemas/auth.js";
import { changePasswordSchema, updateMeSchema } from "../../../../../packages/contracts/schemas/users.js";

export function VerifyPage() {
  const { t } = useLanguage();
  const [query] = useSearchParams();
  return <AccountForm title={t("Xác thực email")} subtitle={t("Mở liên kết xác thực được gửi vào hộp thư của bạn.")} schema={verifyEmailSchema.extend({ token })}
    defaults={{ token: query.get("token") ?? "" }} fields={[{ name: "token", label: "Mã xác thực", autoComplete: "off" }]}
    submit={values => api.post("/auth/email-verifications", values, { skipAuth: true })} success={t("Email đã xác thực. Bạn có thể đăng nhập.")}
    footer={<><Link to="/resend-verification">{t("Gửi lại email xác thực")}</Link>{" · "}<Link to="/login">{t("Quay lại đăng nhập")}</Link></>} />;
}

export function ResendVerificationPage() {
  const { t } = useLanguage();
  return <AccountForm title={t("Gửi lại email xác thực")} subtitle={t("Nhập địa chỉ email của tài khoản.")} schema={resendVerificationSchema.extend({ email })} fields={[emailField]} defaults={{ email: "" }}
    submit={values => api.post("/auth/email-verification-requests", values, { skipAuth: true })}
    success={t("Nếu tài khoản phù hợp, bạn sẽ nhận được email xác thực.")}
    footer={<Link to="/login">{t("Quay lại đăng nhập")}</Link>} />;
}

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  return <AccountForm title={t("Quên mật khẩu")} subtitle={t("Nhập email để nhận liên kết đặt lại mật khẩu.")} schema={requestPasswordResetSchema.extend({ email })} fields={[emailField]} defaults={{ email: "" }}
    submit={values => api.post("/auth/password-reset-requests", values, { skipAuth: true })}
    success={t("Nếu tài khoản phù hợp, bạn sẽ nhận được email đặt lại mật khẩu.")}
    footer={<Link to="/login">{t("Quay lại đăng nhập")}</Link>} />;
}

export function ResetPasswordPage() {
  const { t } = useLanguage();
  const [query] = useSearchParams();
  const session = useSession();
  const navigate = useNavigate();
  return <AccountForm title={t("Đặt lại mật khẩu")} subtitle={t("Chọn mật khẩu mới cho tài khoản.")} schema={resetPasswordSchema.extend({ token, newPassword: password })}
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
    }} success={t("Đã đặt lại mật khẩu. Vui lòng đăng nhập.")}
    footer={<Link to="/login">{t("Quay lại đăng nhập")}</Link>} />;
}

export function PasswordPage() {
  const { t } = useLanguage();
  const session = useSession();
  const navigate = useNavigate();
  return <AccountForm title={t("Đổi mật khẩu")} subtitle={t("Sau khi đổi mật khẩu, bạn cần đăng nhập lại.")} schema={changePasswordSchema.extend({ currentPassword: currentPassword("Nhập mật khẩu hiện tại."), newPassword: password })}
    defaults={{ currentPassword: "", newPassword: "" }}
    fields={[{ name: "currentPassword", label: "Mật khẩu hiện tại", type: "password", autoComplete: "current-password" }, { name: "newPassword", label: "Mật khẩu mới", type: "password", autoComplete: "new-password" }]}
    submit={async values => { await api.put("/me/password", values); session.forgetSession(); navigate("/login", { replace: true }); }} />;
}

export function ProfilePage() {
  const { t } = useLanguage();
  const session = useSession();
  const profile = useQuery({ queryKey: ["me"], queryFn: async ({ signal }) => (await api.get("/me", { signal })).data.data });
  // Initialize the editable fields only after a stale profile has been refreshed.
  if (profile.isPending || (profile.isFetching && !profile.isFetchedAfterMount)) return <p role="status">{t("Đang tải hồ sơ…")}</p>;
  if (profile.isError) return <p role="alert">{t(requestMessage(profile.error))} <Button onClick={() => profile.refetch()}>{t("Thử lại")}</Button></p>;
  return <ProfileForm key={`${session.version}:${profile.data.id}`} profile={profile.data} session={session} />;
}

const profileSchema = updateMeSchema.extend({
  fullName,
  phone: z.string().transform(value => value || null).pipe(formField(updateMeSchema.shape.phone, "Số điện thoại không hợp lệ.")),
});
const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const maxAvatarBytes = 2 * 1024 * 1024;

function ProfileForm({ profile, session }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [avatar, setAvatar] = useState(session.profileAvatar);
  const [reading, setReading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [saved, setSaved] = useState(false);
  const picker = useRef(null);
  const reader = useRef(null);
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: profile.fullName, phone: profile.phone ?? "" },
  });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => () => reader.current?.abort(), []);

  function chooseAvatar(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    reader.current?.abort();
    setReading(false);
    setSaved(false);
    setAvatarError("");
    if (!avatarTypes.includes(file.type) || file.size > maxAvatarBytes) {
      setAvatarError("Vui lòng chọn ảnh JPG, PNG hoặc WebP không quá 2 MB.");
      return;
    }
    const next = new FileReader();
    reader.current = next;
    setReading(true);
    next.onload = () => { setAvatar(String(next.result)); setReading(false); };
    next.onerror = () => {
      setAvatarError("Không thể đọc ảnh. Vui lòng thử lại.");
      setReading(false);
    };
    next.readAsDataURL(file);
  }

  function removeAvatar() {
    reader.current?.abort();
    setReading(false);
    setAvatar("");
    setAvatarError("");
    setSaved(false);
  }

  async function save(values) {
    setSaved(false);
    try {
      const { data } = await api.put("/me", { ...values, phone: values.phone || null });
      if (!session.isCurrent(session.version)) return;
      queryClient.setQueryData(["me"], data.data);
      session.updateUser(data.data);
      if (avatar !== session.profileAvatar) session.updateProfileAvatar(avatar);
      form.reset({ fullName: data.data.fullName, phone: data.data.phone ?? "" });
      setSaved(true);
    } catch (error) {
      if (session.isCurrent(session.version)) form.setError("root", { message: requestMessage(error) });
    }
  }

  return <div className="profile-page">
    <h1>{t("Tài khoản")}</h1>
    <p className="muted">{t("Quản lý hồ sơ và bảo mật.")}</p>
    <section className="panel">
      <h2>{t("Hồ sơ cá nhân")}</h2>
      <form className="profile-form" noValidate onSubmit={form.handleSubmit(save)}>
        <fieldset className="profile-avatar-pane" disabled={isSubmitting}>
          <legend>{t("Ảnh đại diện")}</legend>
          <AccountAvatar src={avatar} />
          <div className="profile-actions">
            <Button type="button" variant="outline" onClick={() => picker.current.click()}>{t("Chọn ảnh")}</Button>
            <Button type="button" variant="outline" onClick={removeAvatar} disabled={!avatar && !reading}>{t("Xóa ảnh")}</Button>
          </div>
          <input ref={picker} type="file" accept={avatarTypes.join(",")} onChange={chooseAvatar} hidden />
          <p className="muted">{t("JPG, PNG hoặc WebP · tối đa 2 MB.")}</p>
          <p className="muted">{t("Ảnh tạm thời sẽ mất khi tải lại trang hoặc kết thúc phiên đăng nhập.")}</p>
          {avatarError && <p role="alert" className="field-error">{t(avatarError)}</p>}
        </fieldset>
        <fieldset className="profile-details-pane" disabled={isSubmitting}>
          <legend>{t("Thông tin cá nhân")}</legend>
          <Field name="fullName" label={t("Họ và tên")} register={form.register} errors={errors} autoComplete="name" />
          <label className="profile-email">{t("Email")}<Input type="email" value={profile.email ?? ""} readOnly /></label>
          <Field name="phone" label={t("Số điện thoại")} type="tel" register={form.register} errors={errors} autoComplete="tel" />
          <div className="profile-actions">
            <Button type="submit" disabled={reading}>{isSubmitting ? t("Đang xử lý…") : t("Lưu thay đổi")}</Button>
            <Button asChild variant="outline"><Link to="/account/password">{t("Đổi mật khẩu")}</Link></Button>
          </div>
          {errors.root && <p role="alert" className="field-error">{t(errors.root.message)}</p>}
          {saved && <p role="status">{t("Đã lưu hồ sơ.")}</p>}
        </fieldset>
      </form>
    </section>
  </div>;
}
