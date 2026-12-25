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
import { GoogleLogin } from "@react-oauth/google";

export function AccountForm({ title, schema, fields, defaults = {}, submit, submitLabel = "Xác nhận", success = "Thao tác thành công.", children, disabled=false}) {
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
  return <section className="panel form-panel"><h1>{title}</h1>
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <fieldset disabled={disabled || form.formState.isSubmitting}>
        {fields.map(field => <Field key={field.name} {...field} register={form.register} errors={form.formState.errors} />)}
        <Button type="submit">{form.formState.isSubmitting ? "Đang xử lý…" : submitLabel}</Button>
      </fieldset>
      {form.formState.errors.root && <p role="alert" className="field-error">{form.formState.errors.root.message}</p>}
      {message && <p role="status">{message}</p>}
    </form>
    {children}
  </section>;
}

const emailField = { name: "email", label: "Email", type: "email", autoComplete: "email" };
const passwordField = { name: "password", label: "Mật khẩu", type: "password", autoComplete: "current-password" };

export function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();

  const googleEnabled = Boolean(
    import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim(),
  );

  const [googleError, setGoogleError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);

  const [nonce, setNonce] = useState(null);
  const [challengeLoading, setChallengeLoading] =
    useState(googleEnabled);

  const [challengeAttempt, setChallengeAttempt] =
    useState(0);

  const googleInFlight = useRef(false);
  const challengeRequest = useRef(null);

  // Tạo challenge trước khi hiển thị nút Google.
  useEffect(() => {
    if (!googleEnabled) return;

    let active = true;
    let expiryTimer;

    setChallengeLoading(true);

    // Dùng chung request khi React StrictMode
    // chạy effect hai lần.
    if (!challengeRequest.current) {
      const startedAt = Date.now();

      challengeRequest.current = api.post(
        "/auth/google/challenge",
        {},
        {
          skipAuth: true,
          withCredentials: true,
        },
      ).then(({ data }) => {
        const challenge = data?.data;

        if (
          typeof challenge?.nonce !== "string" ||
          !/^[a-f0-9]{64}$/.test(challenge.nonce) ||
          challenge.expiresIn !== 300
        ) {
          throw new Error("Invalid Google challenge");
        }

        return {
          nonce: challenge.nonce,
          expiresAt:
            startedAt + challenge.expiresIn * 1000,
        };
      });
    }

    challengeRequest.current
      .then((challenge) => {
        if (!active) return;

        const remaining =
          challenge.expiresAt - Date.now();

        if (remaining <= 0) {
          setNonce(null);
          setGoogleError(
            "Phiên đăng nhập Google đã hết hạn.",
          );
          return;
        }

        setNonce(challenge.nonce);

        expiryTimer = setTimeout(() => {
          if (!active) return;

          setNonce(null);

          setGoogleError(
            "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.",
          );
        }, remaining);
      })
      .catch((error) => {
        if (!active) return;

        setNonce(null);
        setGoogleError(requestMessage(error));
      })
      .finally(() => {
        if (active) {
          setChallengeLoading(false);
        }
      });

    return () => {
      active = false;
      clearTimeout(expiryTimer);
    };
  }, [googleEnabled, challengeAttempt]);

  // Tạo challenge mới sau khi hết hạn hoặc thất bại.
  function retryGoogleChallenge() {
    if (challengeLoading || googleInFlight.current) {
      return;
    }

    challengeRequest.current = null;

    setNonce(null);
    setGoogleError("");
    setChallengeLoading(true);

    setChallengeAttempt((previous) => previous + 1);
  }

  async function handleGoogleSuccess(response) {
    if (googleInFlight.current) return;

    setGoogleError("");

    if (!response.credential) {
      setNonce(null);

      setGoogleError(
        "Không nhận được thông tin từ Google.",
      );

      return;
    }

    if (!nonce) {
      setGoogleError(
        "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.",
      );

      return;
    }

    googleInFlight.current = true;
    setGoogleBusy(true);

    try {
      const user = await session.signIn(
        {
          credential: response.credential,
        },
        "google",
      );

      navigate(roleHome(user.role), {
        replace: true,
      });

    } catch (error) {
      const code =
        error.response?.data?.error?.code;

      // Challenge có thể đã được tiêu thụ.
      // Yêu cầu challenge mới trước lần thử tiếp theo.
      setNonce(null);

      if (code === "EMAIL_ALREADY_EXISTS") {
        setGoogleError(
          "Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.",
        );

      } else if (code === "GOOGLE_CHALLENGE_INVALID") {
        setGoogleError(
          "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
        );

      } else if (code === "INVALID_CREDENTIALS") {
        setGoogleError(
          "Không thể xác thực tài khoản Google.",
        );

      } else {
        setGoogleError(requestMessage(error));
      }

    } finally {
      googleInFlight.current = false;
      setGoogleBusy(false);
    }
  }

  return (
    <>
      <AccountForm
        title="Đăng nhập"
        schema={z.object({
          email,
          password: z.string().min(
            1,
            "Nhập mật khẩu.",
          ),
        })}
        fields={[emailField, passwordField]}
        defaults={{
          email: "",
          password: "",
        }}
        submitLabel="Đăng nhập"
        disabled={googleBusy}
        submit={async (values) => {
          const user = await session.signIn(values);

          navigate(roleHome(user.role), {
            replace: true,
          });
        }}
      >
        {googleEnabled && (
          <div className="google-sign-in">

            <div className="login-divider">
              <span>hoặc</span>
            </div>

            {googleBusy ? (
              <p role="status">
                Đang đăng nhập…
              </p>

            ) : challengeLoading ? (
              <p role="status">
                Đang chuẩn bị đăng nhập Google…
              </p>

            ) : nonce ? (
              <GoogleLogin
                key={nonce}
                nonce={nonce}
                onSuccess={handleGoogleSuccess}
                onError={() => {
                  setNonce(null);

                  setGoogleError(
                    "Đăng nhập Google thất bại.",
                  );
                }}
              />

            ) : (
              <Button
                type="button"
                onClick={retryGoogleChallenge}
              >
                Thử lại Google Login
              </Button>
            )}

            {googleError && (
              <p role="alert" className="field-error">
                {googleError}
              </p>
            )}

          </div>
        )}
      </AccountForm>

      <p>
        <Link to="/register">
          Tạo tài khoản
        </Link>

        {" · "}

        <Link to="/forgot-password">
          Quên mật khẩu?
        </Link>
      </p>
    </>
  );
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
    <Link to="/resend-verification">Gửi lại email xác thực</Link></>;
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
