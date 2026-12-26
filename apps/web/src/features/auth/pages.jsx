import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import {
  GoogleLogin,
  GoogleOAuthProvider,
} from "@react-oauth/google";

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

  const googleClientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  const googleEnabled = Boolean(googleClientId);

  const [googleError, setGoogleError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [challenge, setChallenge] = useState(null);

  const [challengeLoading, setChallengeLoading] =
    useState(false);

  const [challengeAttempt, setChallengeAttempt] =
    useState(0);

  const [retryRequired, setRetryRequired] =
    useState(false);

  const [sdkReady, setSdkReady] = useState(false);

  // Quản lý vòng đời của LoginPage.
  const mounted = useRef(false);

  // Challenge hiện tại được phép sử dụng.
  const activeChallenge = useRef(null);

  // Dùng chung request khi StrictMode chạy effect hai lần.
  const challengeRequest = useRef(null);

  // Không cho phép password login và Google login
  // cùng bắt đầu trong một thời điểm.
  const loginInFlight = useRef(false);

  // Đọc trạng thái session hiện hành thay vì closure cũ.
  const latestSession = useRef(session);

  useLayoutEffect(() => {
    latestSession.current = session;
  }, [session]);

  useLayoutEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      // Callback được lưu bởi Google SDK sẽ không
      // còn hợp lệ sau khi LoginPage unmount.
      activeChallenge.current = null;
    };
  }, []);

  const canPrepareChallenge =
    googleEnabled &&
    session.ready &&
    !session.user &&
    session.logoutStatus === "idle" &&
    !passwordBusy &&
    !googleBusy &&
    !retryRequired;

  function invalidateChallenge() {
    activeChallenge.current = null;
    challengeRequest.current = null;
    setChallenge(null);
    setSdkReady(false);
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
      !loginInFlight.current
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
      .then((result) => {
        if (
          !active ||
          !mounted.current ||
          !session.isCurrent(version)
        ) {
          return;
        }

        const remaining =
          result.expiresAt - Date.now();

        if (remaining <= 0) {
          invalidateChallenge();
          setRetryRequired(true);

          setGoogleError(
            "Phiên đăng nhập Google đã hết hạn.",
          );

          return;
        }

        issuedChallenge = result;

        activeChallenge.current = result;
        setChallenge(result);

        expiryTimer = setTimeout(() => {
          if (
            !active ||
            activeChallenge.current !== result
          ) {
            return;
          }

          invalidateChallenge();
          setRetryRequired(true);

          setGoogleError(
            "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.",
          );
        }, remaining);
      })
      .catch((error) => {
        if (!active || !mounted.current) return;

        invalidateChallenge();
        setRetryRequired(true);
        setGoogleError(requestMessage(error));
      })
      .finally(() => {
        if (active && mounted.current) {
          setChallengeLoading(false);
        }
      });

    return () => {
      active = false;
      clearTimeout(expiryTimer);

      if (
        activeChallenge.current === issuedChallenge
      ) {
        activeChallenge.current = null;
      }
    };
  }, [
    canPrepareChallenge,
    challengeAttempt,
    session.version,
  ]);

  function retryGoogleChallenge() {
    if (
      loginInFlight.current ||
      !mounted.current
    ) {
      return;
    }

    invalidateChallenge();

    setGoogleError("");
    setRetryRequired(false);
    setChallengeLoading(true);

    setChallengeAttempt(
      previous => previous + 1,
    );
  }

  function rejectGoogleChallenge(candidate, message) {
    if (!isCurrentChallenge(candidate)) return;

    invalidateChallenge();

    setChallengeLoading(false);
    setRetryRequired(true);
    setGoogleError(message);
  }

  async function handleGoogleSuccess(
    response,
    candidate,
  ) {
    // Callback cũ, hết hạn, unmount, password login
    // hoặc thay đổi session đều bị bỏ qua.
    if (!isCurrentChallenge(candidate)) return;

    if (typeof response?.credential !== "string" ||
        !response.credential) {
      rejectGoogleChallenge(
        candidate,
        "Không nhận được thông tin từ Google.",
      );

      return;
    }

    loginInFlight.current = true;

    // AppProviders.signIn tăng sessionEpoch đúng một lần
    // khi bắt đầu một lần đăng nhập mới.
    const expectedVersion = candidate.version + 1;

    // Vô hiệu hóa callback ngay trước khi dispatch login.
    invalidateChallenge();

    setGoogleError("");
    setGoogleBusy(true);

    try {
      const user = await session.signIn(
        {
          credential: response.credential,
        },
        "google",
      );

      if (
        !mounted.current ||
        !session.isCurrent(expectedVersion)
      ) {
        return;
      }

      navigate(roleHome(user.role), {
        replace: true,
      });

    } catch (error) {
      if (
        !mounted.current ||
        !session.isCurrent(expectedVersion)
      ) {
        return;
      }

      setRetryRequired(true);

      const code =
        error.response?.data?.error?.code;

      if (code === "EMAIL_ALREADY_EXISTS") {
        setGoogleError(
          "Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.",
        );

      } else if (
        code === "GOOGLE_CHALLENGE_INVALID"
      ) {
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
      loginInFlight.current = false;

      if (mounted.current) {
        setGoogleBusy(false);
      }
    }
  }

  async function handlePasswordLogin(values) {
    if (loginInFlight.current) {
      throw new Error("Đang thực hiện đăng nhập.");
    }

    loginInFlight.current = true;

    const expectedVersion = session.version + 1;

    // Vô hiệu hóa toàn bộ Google callback cũ
    // trước khi bắt đầu đăng nhập mật khẩu.
    invalidateChallenge();

    setGoogleError("");
    setRetryRequired(false);
    setPasswordBusy(true);

    try {
      const user = await session.signIn(values);

      if (
        mounted.current &&
        session.isCurrent(expectedVersion)
      ) {
        navigate(roleHome(user.role), {
          replace: true,
        });
      }

    } finally {
      loginInFlight.current = false;

      if (mounted.current) {
        setPasswordBusy(false);
      }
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
        disabled={
          googleBusy ||
          passwordBusy ||
          !session.ready
        }
        submit={handlePasswordLogin}
      >
        {googleEnabled && !session.user && (
          <div className="google-sign-in">

            <div className="login-divider">
              <span>hoặc</span>
            </div>

            {googleBusy ? (
              <p role="status">
                Đang đăng nhập Google…
              </p>

            ) : passwordBusy || !session.ready ? (
              <p role="status">
                Đang xử lý phiên đăng nhập…
              </p>

            ) : retryRequired ? (
              <Button
                type="button"
                onClick={retryGoogleChallenge}
              >
                Thử lại Google Login
              </Button>

            ) : challengeLoading || !challenge ? (
              <p role="status">
                Đang chuẩn bị đăng nhập Google…
              </p>

            ) : challenge.version !== session.version ? (
              <Button
                type="button"
                onClick={retryGoogleChallenge}
              >
                Thử lại Google Login
              </Button>

            ) : (
              <GoogleOAuthProvider
                key={challenge.nonce}
                clientId={googleClientId}

                onScriptLoadSuccess={() => {
                  if (
                    isCurrentChallenge(challenge)
                  ) {
                    setSdkReady(true);
                  }
                }}

                onScriptLoadError={() => {
                  rejectGoogleChallenge(
                    challenge,
                    "Không thể tải Google Sign-In. Vui lòng thử lại hoặc đăng nhập bằng mật khẩu.",
                  );
                }}
              >
                {!sdkReady && (
                  <p role="status">
                    Đang tải Google Sign-In…
                  </p>
                )}

                <GoogleLogin
                  key={challenge.nonce}
                  nonce={challenge.nonce}

                  onSuccess={(response) =>
                    handleGoogleSuccess(
                      response,
                      challenge,
                    )
                  }

                  onError={() =>
                    rejectGoogleChallenge(
                      challenge,
                      "Đăng nhập Google thất bại.",
                    )
                  }
                />
              </GoogleOAuthProvider>
            )}

            {googleError && (
              <p
                role="alert"
                className="field-error"
              >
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
