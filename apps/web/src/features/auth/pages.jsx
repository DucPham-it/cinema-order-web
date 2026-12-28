import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "../../api/client.js";
import { useSession, roleHome } from "../../app/providers.jsx";
import { Field, requestMessage } from "../../components/form.jsx";
import { AccountAvatar } from "../../components/account-avatar.jsx";
import { Button } from "../../components/ui/button.jsx";
import { Input } from "../../components/ui/input.jsx";
import { currentPassword, email, password, fullName, token } from "./validation.js";
import { formField } from "../../lib/form-schema.js";
import {
  loginSchema, registerSchema, verifyEmailSchema, resendVerificationSchema,
  requestPasswordResetSchema, resetPasswordSchema,
} from "../../../../../packages/contracts/schemas/auth.js";
import { changePasswordSchema, updateMeSchema } from "../../../../../packages/contracts/schemas/users.js";
import {
  GoogleLogin,
  GoogleOAuthProvider,
} from "@react-oauth/google";

export function AccountForm({
  title,
  subtitle,
  schema,
  fields,
  defaults = {},
  submit,
  submitLabel = "Xác nhận",
  success = "Thao tác thành công.",
  children,
  disabled = false,
  footer,
}) {
  const { t } = useLanguage();
  const [succeeded, setSucceeded] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  async function onSubmit(values) {
    setSucceeded(false);
    try {
      await submit(values);
      for (const field of fields.filter(field => field.type === "password")) form.resetField(field.name, { defaultValue: "" });
      setSucceeded(true);
    } catch (error) { form.setError("root", { message: requestMessage(error) }); }
  }
  return <section className="panel form-panel auth-panel">
    {title && <h1>{t(title)}</h1>}
    {subtitle && <p className="auth-subtitle muted">{t(subtitle)}</p>}
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <fieldset disabled={disabled || form.formState.isSubmitting}>
        {fields.map(field => <Field key={field.name} {...field} register={form.register} errors={form.formState.errors} />)}
        <Button type="submit" className="auth-submit-btn">{form.formState.isSubmitting ? t("Đang xử lý…") : t(submitLabel)}</Button>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="field-error">{t(form.formState.errors.root.message)}</p>}
      {succeeded && success && <p role="status">{t(success)}</p>}
    </form>
    {children}
    {footer && <>
      <div className="auth-rule" />
      <div className="auth-footer">{footer}</div>
    </>}
  </section>;
}

const emailField = { name: "email", label: "Email", type: "email", autoComplete: "email" };
const passwordField = { name: "password", label: "Mật khẩu", type: "password", autoComplete: "current-password" };

function useGoogleAuthFlow({ session, navigate, authInFlight, otherBusy, mode }) {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const googleEnabled = Boolean(googleClientId);

  const [googleError, setGoogleError] = useState("");
  const [googleErrorCode, setGoogleErrorCode] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  const [retryRequired, setRetryRequired] = useState(false);

  // Quản lý vòng đời component chứa Google Sign-In.
  const mounted = useRef(false);
  // Challenge hiện tại được phép sử dụng.
  const activeChallenge = useRef(null);
  // Dùng chung request khi StrictMode chạy effect hai lần.
  const challengeRequest = useRef(null);
  // Đọc trạng thái session hiện hành thay vì closure cũ.
  const latestSession = useRef(session);

  useLayoutEffect(() => {
    latestSession.current = session;
  }, [session]);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Callback được lưu bởi Google SDK không còn hợp lệ sau khi unmount.
      activeChallenge.current = null;
    };
  }, []);

  const canPrepareChallenge =
    googleEnabled &&
    session.ready &&
    !session.user &&
    session.logoutStatus === "idle" &&
    !otherBusy &&
    !googleBusy &&
    !retryRequired;

  function invalidateChallenge() {
    activeChallenge.current = null;
    challengeRequest.current = null;
    setChallenge(null);
  }

  function isCurrentChallenge(candidate) {
    const currentSession = latestSession.current;
    return (
      mounted.current &&
      candidate != null &&
      activeChallenge.current === candidate &&
      currentSession.isCurrent(candidate.version) &&
      currentSession.ready &&
      !currentSession.user &&
      currentSession.logoutStatus === "idle" &&
      Date.now() < candidate.expiresAt &&
      !authInFlight.current
    );
  }

  useEffect(() => {
    if (!canPrepareChallenge) return;

    let active = true;
    let expiryTimer;
    let issuedChallenge;

    const version = session.version;
    setChallengeLoading(true);

    const cached = challengeRequest.current;
    if (
      !cached ||
      cached.version !== version ||
      cached.attempt !== challengeAttempt
    ) {
      const startedAt = Date.now();
      const promise = api.post(
        "/auth/google/challenge",
        {},
        {
          skipAuth: true,
          withCredentials: true,
        },
      ).then(({ data }) => {
        const result = data?.data;
        if (
          typeof result?.nonce !== "string" ||
          !/^[a-f0-9]{64}$/.test(result.nonce) ||
          result.expiresIn !== 300
        ) {
          throw new Error("Invalid Google challenge");
        }
        return {
          nonce: result.nonce,
          expiresAt: startedAt + result.expiresIn * 1000,
          version,
        };
      });

      challengeRequest.current = {
        version,
        attempt: challengeAttempt,
        promise,
      };
    }

    challengeRequest.current.promise
      .then(result => {
        if (!active || !mounted.current || !session.isCurrent(version)) return;

        const remaining = result.expiresAt - Date.now();
        if (remaining <= 0) {
          invalidateChallenge();
          setRetryRequired(true);
          setGoogleErrorCode("");
          setGoogleError(
            mode === "register"
              ? "Phiên đăng ký Google đã hết hạn."
              : "Phiên đăng nhập Google đã hết hạn.",
          );
          return;
        }

        issuedChallenge = result;
        activeChallenge.current = result;
        setChallenge(result);

        expiryTimer = setTimeout(() => {
          if (!active || activeChallenge.current !== result) return;
          invalidateChallenge();
          setRetryRequired(true);
          setGoogleErrorCode("");
          setGoogleError(
            mode === "register"
              ? "Phiên đăng ký Google đã hết hạn. Vui lòng thử lại."
              : "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.",
          );
        }, remaining);
      })
      .catch(error => {
        if (!active || !mounted.current) return;
        invalidateChallenge();
        setRetryRequired(true);
        setGoogleErrorCode("");
        setGoogleError(requestMessage(error));
      })
      .finally(() => {
        if (active && mounted.current) setChallengeLoading(false);
      });

    return () => {
      active = false;
      clearTimeout(expiryTimer);
      if (activeChallenge.current === issuedChallenge) {
        activeChallenge.current = null;
      }
    };
  }, [canPrepareChallenge, challengeAttempt, session.version, mode]);

  function retryGoogleChallenge() {
    if (authInFlight.current || !mounted.current) return;
    invalidateChallenge();
    setGoogleError("");
    setGoogleErrorCode("");
    setRetryRequired(false);
    setChallengeLoading(true);
    setChallengeAttempt(previous => previous + 1);
  }

  function rejectGoogleChallenge(candidate, message) {
    if (!isCurrentChallenge(candidate)) return;
    invalidateChallenge();
    setChallengeLoading(false);
    setRetryRequired(true);
    setGoogleErrorCode("");
    setGoogleError(message);
  }

  function clearGoogleErrors() {
    setGoogleError("");
    setGoogleErrorCode("");
    setRetryRequired(false);
  }

  async function handleGoogleSuccess(response, candidate) {
    // Callback cũ, hết hạn, unmount, form submit hoặc thay đổi session đều bị bỏ qua.
    if (!isCurrentChallenge(candidate)) return;

    if (typeof response?.credential !== "string" || !response.credential) {
      rejectGoogleChallenge(candidate, "Không nhận được thông tin từ Google.");
      return;
    }

    authInFlight.current = true;
    const expectedVersion = candidate.version + 1;
    invalidateChallenge();

    setGoogleError("");
    setGoogleErrorCode("");
    setGoogleBusy(true);

    try {
      const user = await session.signIn({ credential: response.credential }, "google");
      if (!mounted.current || !session.isCurrent(expectedVersion)) return;
      navigate(roleHome(user.role), { replace: true });
    } catch (error) {
      if (!mounted.current || !session.isCurrent(expectedVersion)) return;
      setRetryRequired(true);
      const code = error.response?.data?.error?.code ?? "";
      setGoogleErrorCode(code);

      if (code === "EMAIL_ALREADY_EXISTS") {
        setGoogleError("Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.");
      } else if (code === "GOOGLE_CHALLENGE_INVALID") {
        setGoogleError(
          mode === "register"
            ? "Phiên đăng ký Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại."
            : "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
        );
      } else if (code === "INVALID_CREDENTIALS") {
        setGoogleError("Không thể xác thực tài khoản Google.");
      } else if (code === "FORBIDDEN") {
        setGoogleError("Tài khoản này không hỗ trợ đăng nhập bằng Google.");
      } else {
        setGoogleError(requestMessage(error));
      }
    } finally {
      authInFlight.current = false;
      if (mounted.current) setGoogleBusy(false);
    }
  }

  return {
    googleEnabled,
    googleClientId,
    googleBusy,
    googleError,
    googleErrorCode,
    challenge,
    challengeLoading,
    retryRequired,
    isCurrentChallenge,
    invalidateChallenge,
    clearGoogleErrors,
    retryGoogleChallenge,
    rejectGoogleChallenge,
    handleGoogleSuccess,
  };
}

// Use the same width across the supported breakpoints. The React adapter calls
// initialize and renderButton again on a width change, replacing Google's iframe.
const preferredGoogleButtonWidth = 260;
// The Google iframe extends 10px beyond the requested button width on each side.
const googleFrameInlineGutter = 20;

// The SDK reads locale when its provider mounts. Remount only the widget,
// keeping the existing challenge and ignoring events from the replaced script.
function GoogleButton({ google, isRegister, language }) {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const [buttonWidth, setButtonWidth] = useState(preferredGoogleButtonWidth);
  const buttonWrap = useRef(null);
  const active = useRef(false);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useLayoutEffect(() => {
    const wrap = buttonWrap.current;
    if (!wrap) return;
    const updateWidth = () => {
      const available = Math.floor(wrap.getBoundingClientRect().width) - googleFrameInlineGutter;
      if (available > 0) setButtonWidth(Math.min(available, preferredGoogleButtonWidth));
    };
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  return (
    <GoogleOAuthProvider
      locale={language}
      clientId={google.googleClientId}
      onScriptLoadSuccess={() => {
        if (active.current && google.isCurrentChallenge(google.challenge)) {
          setReady(true);
        }
      }}
      onScriptLoadError={() => {
        if (!active.current) return;
        google.rejectGoogleChallenge(
          google.challenge,
          isRegister
            ? "Không thể tải Google Sign-In. Vui lòng thử lại hoặc đăng ký bằng email."
            : "Không thể tải Google Sign-In. Vui lòng thử lại hoặc đăng nhập bằng mật khẩu.",
        );
      }}
    >
      {!ready && <p role="status">{t("Đang tải Google Sign-In…")}</p>}

      <div ref={buttonWrap} className="google-auth-button-wrap">
        {/* Override the adapter's fixed 40px host height so the iframe can fit. */}
        <GoogleLogin
          nonce={google.challenge.nonce}
          text={isRegister ? "signup_with" : "signin_with"}
          theme="outline"
          size="large"
          shape="rectangular"
          width={buttonWidth}
          containerProps={{ className: "google-auth-button-host", style: { height: "auto" } }}
          onSuccess={response => active.current && google.handleGoogleSuccess(response, google.challenge)}
          onError={() =>
            active.current && google.rejectGoogleChallenge(
              google.challenge,
              isRegister ? "Đăng ký Google thất bại." : "Đăng nhập Google thất bại.",
            )
          }
        />
      </div>
    </GoogleOAuthProvider>
  );
}

function GoogleAuthSection({ mode, session, otherBusy, google }) {
  const { t, language } = useLanguage();
  if (!google.googleEnabled || session.user) return null;

  const isRegister = mode === "register";
  const retryLabel = isRegister ? "Thử lại đăng ký Google" : "Thử lại đăng nhập Google";
  const busyLabel = isRegister ? "Đang xác thực tài khoản Google…" : "Đang đăng nhập Google…";
  const preparingLabel = isRegister ? "Đang chuẩn bị đăng ký Google…" : "Đang chuẩn bị đăng nhập Google…";

  return (
    <div className="google-auth google-sign-in">
      <div className="google-divider login-divider">
        <span>{t("hoặc")}</span>
      </div>

      {google.googleBusy ? (
        <p role="status">{t(busyLabel)}</p>
      ) : otherBusy || !session.ready ? (
        <p role="status">{t("Đang xử lý phiên đăng nhập…")}</p>
      ) : google.retryRequired ? (
        <Button type="button" onClick={google.retryGoogleChallenge}>
          {t(retryLabel)}
        </Button>
      ) : google.challengeLoading || !google.challenge ? (
        <p role="status">{t(preparingLabel)}</p>
      ) : google.challenge.version !== session.version ? (
        <Button type="button" onClick={google.retryGoogleChallenge}>
          {t(retryLabel)}
        </Button>
      ) : (
        <GoogleButton key={google.challenge.nonce + ":" + language}
          google={google} isRegister={isRegister} language={language} />
      )}

      {isRegister && <p className="google-auth-note muted">
        {t("Lần đầu đăng ký bằng Google sẽ tạo tài khoản mới.")}
      </p>}

      {google.googleError && (
        <p role="alert" className="field-error google-auth-error">
          {t(google.googleError)}
          {isRegister && google.googleErrorCode === "EMAIL_ALREADY_EXISTS" && (
            <>
              {" "}
              <Link to="/login" className="google-text-button">
                {t("Đăng nhập bằng mật khẩu")}
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}

export function LoginPage() {
  const { t } = useLanguage();
  const session = useSession();
  const navigate = useNavigate();
  const [passwordBusy, setPasswordBusy] = useState(false);
  const authInFlight = useRef(false);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const google = useGoogleAuthFlow({
    session,
    navigate,
    authInFlight,
    otherBusy: passwordBusy,
    mode: "login",
  });

  async function handlePasswordLogin(values) {
    if (authInFlight.current) {
      throw new Error("Đang thực hiện đăng nhập.");
    }
    authInFlight.current = true;
    const expectedVersion = session.version + 1;
    // Vô hiệu hóa toàn bộ Google callback cũ trước khi bắt đầu đăng nhập mật khẩu.
    google.invalidateChallenge();
    google.clearGoogleErrors();
    setPasswordBusy(true);

    try {
      const user = await session.signIn(values);
      if (mounted.current && session.isCurrent(expectedVersion)) {
        navigate(roleHome(user.role), { replace: true });
      }
    } finally {
      authInFlight.current = false;
      if (mounted.current) setPasswordBusy(false);
    }
  }

  return (
    <AccountForm
      title={t("Đăng nhập")}
      subtitle={t("Chào mừng bạn trở lại Starlight.")}
      schema={loginSchema.extend({
        email,
        password: currentPassword("Nhập mật khẩu."),
      })}
      fields={[emailField, { ...passwordField, showPasswordToggle: true }]}
      defaults={{ email: "", password: "" }}
      submitLabel={t("Đăng nhập")}
      disabled={google.googleBusy || passwordBusy || !session.ready}
      submit={handlePasswordLogin}
      footer={
        <>
          {t("Chưa có tài khoản? ")}<Link to="/register">{t("Đăng ký")}</Link>
          {" · "}
          <Link to="/resend-verification">{t("Gửi lại xác thực")}</Link>
          {" · "}
          <Link to="/forgot-password">{t("Quên mật khẩu?")}</Link>
        </>
      }
    >
      <GoogleAuthSection
        mode="login"
        session={session}
        otherBusy={passwordBusy}
        google={google}
      />
    </AccountForm>
  );
}

export function RegisterPage() {
  const { t } = useLanguage();
  const session = useSession();
  const navigate = useNavigate();
  const [registerBusy, setRegisterBusy] = useState(false);
  const authInFlight = useRef(false);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const google = useGoogleAuthFlow({
    session,
    navigate,
    authInFlight,
    otherBusy: registerBusy,
    mode: "register",
  });

  async function handleRegister(values) {
    if (authInFlight.current) {
      throw new Error("Đang thực hiện đăng ký.");
    }
    authInFlight.current = true;
    // Vô hiệu hóa Google callback cũ khi người dùng chọn đăng ký bằng email/mật khẩu.
    google.invalidateChallenge();
    google.clearGoogleErrors();
    setRegisterBusy(true);

    try {
      await api.post("/auth/register", values, { skipAuth: true });
    } finally {
      authInFlight.current = false;
      if (mounted.current) setRegisterBusy(false);
    }
  }

  return (
    <AccountForm
      title={t("Đăng ký")}
      subtitle={t("Tạo tài khoản mới")}
      schema={registerSchema.extend({ fullName, email, password })}
      fields={[
        { name: "fullName", label: "Họ tên", autoComplete: "name" },
        emailField,
        { ...passwordField, autoComplete: "new-password" },
      ]}
      defaults={{ fullName: "", email: "", password: "" }}
      disabled={google.googleBusy || registerBusy || !session.ready}
      submit={handleRegister}
      success={t("Yêu cầu đã được tiếp nhận. Kiểm tra email để xác thực tài khoản.")}
      footer={<Link to="/login">{t("Quay lại đăng nhập")}</Link>}
    >
      <GoogleAuthSection
        mode="register"
        session={session}
        otherBusy={registerBusy}
        google={google}
      />
    </AccountForm>
  );
}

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
  if (profile.isPending) return <p role="status">{t("Đang tải hồ sơ…")}</p>;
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
