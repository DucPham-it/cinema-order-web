
import { StrictMode } from "react";

import {
  beforeEach,
  afterEach,
  describe,
  it,
  expect,
  vi,
} from "vitest";

import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import { setLanguage } from "../../lib/i18n.js";

import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";

import {
  AppProviders,
  useSession,
} from "../../app/providers.jsx";

import * as client from "../../api/client.js";

import { LoginPage, RegisterPage } from "./pages.jsx";

// ======================================================
// 1. Mock Google SDK
// ======================================================

const googleSdk = vi.hoisted(() => ({
  onSuccess: null,
  onError: null,
  scriptLoadFailed: false,
}));

vi.mock("@react-oauth/google", async () => {
  const { useEffect } = await import("react");

  return {
    GoogleOAuthProvider: ({
      children,
      locale,
      onScriptLoadSuccess,
      onScriptLoadError,
    }) => {
      const failed = googleSdk.scriptLoadFailed;

      useEffect(() => {
        if (failed) {
          onScriptLoadError?.();
        } else {
          onScriptLoadSuccess?.();
        }
      }, []);

      return failed ? null : <div data-testid="google-provider" lang={locale}>{children}</div>;
    },

    GoogleLogin: ({
      nonce,
      onSuccess,
      onError,
    }) => {
      // Giữ callback để có thể mô phỏng Google SDK
      // trả kết quả sau khi component đã unmount.
      useEffect(() => {
        googleSdk.onSuccess = onSuccess;
        googleSdk.onError = onError;
      }, [onSuccess, onError]);

      return (
        <>
          <button
            type="button"
            data-nonce={nonce}
            onClick={() =>
              onSuccess({
                credential: "mock-google-id-token",
              })
            }
          >
            Mock Google Login
          </button>

          <button
            type="button"
            onClick={onError}
          >
            Mock Google Error
          </button>
        </>
      );
    },
  };
});

// ======================================================
// 2. Test fixtures
// ======================================================

const NONCE = "a".repeat(64);
const SECOND_NONCE = "b".repeat(64);

const CUSTOMER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "customer@gmail.com",
  fullName: "Google Customer",
  role: "customer",
};

const PASSWORD_CUSTOMER = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "password@example.test",
  fullName: "Password Customer",
  role: "customer",
};

const GOOGLE_CREDENTIAL = {
  credential: "mock-google-id-token",
};

const PASSWORD_CREDENTIALS = {
  email: PASSWORD_CUSTOMER.email,
  password: "demo-password-123",
};

function challengeResponse(nonce = NONCE) {
  return {
    data: {
      data: {
        nonce,
        expiresIn: 300,
      },
    },
  };
}

function SessionProbe() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <>
      <span>
        {session.user?.role ?? "guest"} at {location.pathname}
      </span>

      <span data-testid="session-email">
        {session.user?.email ?? ""}
      </span>

      <span data-testid="logout-status">
        {session.logoutStatus}
      </span>

      <button
        type="button"
        onClick={() => navigate("/")}
      >
        Rời trang đăng nhập
      </button>

      {session.user && (
        <button
          type="button"
          onClick={() => session.signOut()}
        >
          Đăng xuất kiểm thử
        </button>
      )}
    </>
  );
}

function mount({ routed = false } = {}) {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={["/login"]}>
        <AppProviders>
          <SessionProbe />

          {routed ? (
            <Routes>
              <Route
                path="/login"
                element={<LoginPage />}
              />

              <Route
                path="*"
                element={<p>Trang khác</p>}
              />
            </Routes>
          ) : (
            <LoginPage />
          )}
        </AppProviders>
      </MemoryRouter>
    </StrictMode>,
  );
}

// Mặc định mount giữ LoginPage tồn tại sau navigation.
// Điều này giúp test session guard độc lập với unmount.
//
// routed: true mô phỏng router thực tế, LoginPage
// sẽ unmount khi người dùng rời trang.

async function fillPasswordForm(user) {
  await user.type(
    screen.getByLabelText("Email"),
    PASSWORD_CREDENTIALS.email,
  );

  await user.type(
    screen.getByLabelText("Mật khẩu"),
    PASSWORD_CREDENTIALS.password,
  );
}

async function captureGoogleCallback() {
  await screen.findByRole("button", {
    name: "Mock Google Login",
  });

  await waitFor(() => {
    expect(googleSdk.onSuccess).toEqual(expect.any(Function));
    expect(googleSdk.onError).toEqual(expect.any(Function));
  });

  // Lưu callback tại thời điểm hiện tại.
  // Không đọc lại callback mới khi thực hiện test.
  return googleSdk.onSuccess;
}

async function deliverGoogleCallback(callback) {
  await act(async () => {
    await callback(GOOGLE_CREDENTIAL);
  });
}

beforeEach(() => {
  vi.stubEnv(
    "VITE_GOOGLE_CLIENT_ID",
    "mock-client-id.apps.googleusercontent.com",
  );

  googleSdk.onSuccess = null;
  googleSdk.onError = null;
  googleSdk.scriptLoadFailed = false;

  vi.mocked(client.restoreSession)
    .mockReset()
    .mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  setLanguage("vi");
});

it.each([
  [mount, "Preparing Google sign-in…", "Retry Google sign-in", "Signing in with Google…"],
  [mountRegister, "Preparing Google sign-up…", "Retry Google sign-up", "Verifying Google account…"],
])("translates Google state and updates the SDK locale on %s", async (renderPage, preparing, retry, busy) => {
  await setLanguage("en");
  let rejectChallenge;
  const post = vi.spyOn(client.api, "post")
    .mockImplementationOnce(() => new Promise((_, reject) => { rejectChallenge = reject; }))
    .mockResolvedValueOnce(challengeResponse());
  let finishLogin;
  vi.spyOn(client, "login").mockImplementationOnce(() => new Promise(resolve => { finishLogin = resolve; }));

  renderPage();
  expect(await screen.findByText(preparing)).toBeVisible();
  await waitFor(() => expect(rejectChallenge).toBeTypeOf("function"));
  await act(async () => rejectChallenge(new Error("offline")));
  await userEvent.click(await screen.findByRole("button", { name: retry }));

  expect(await screen.findByTestId("google-provider")).toHaveAttribute("lang", "en");
  act(() => setLanguage("vi"));
  await waitFor(() => expect(screen.getByTestId("google-provider")).toHaveAttribute("lang", "vi"));
  await act(() => setLanguage("en"));
  await waitFor(() => expect(screen.getByTestId("google-provider")).toHaveAttribute("lang", "en"));
  expect(post).toHaveBeenCalledTimes(2);

  await userEvent.click(await screen.findByRole("button", { name: "Mock Google Login" }));
  expect(await screen.findByText(busy)).toBeVisible();
  await act(async () => finishLogin(CUSTOMER));
});

// ======================================================
// 3. Existing Google Login tests
// ======================================================

describe("Google Login frontend", () => {
  it("requests a challenge once under StrictMode", async () => {
    const post = vi.spyOn(
      client.api,
      "post",
    ).mockResolvedValue(
      challengeResponse(),
    );

    mount();

    const button = await screen.findByRole(
      "button",
      {
        name: "Mock Google Login",
      },
    );

    expect(post).toHaveBeenCalledTimes(1);

    expect(post).toHaveBeenCalledWith(
      "/auth/google/challenge",
      {},
      {
        skipAuth: true,
        withCredentials: true,
      },
    );

    expect(button).toHaveAttribute(
      "data-nonce",
      NONCE,
    );
  });

  it("signs in with Google and navigates home", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mount();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(login).toHaveBeenCalledExactlyOnceWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(CUSTOMER.email);
  });

  it("requests a new challenge after the previous one is rejected", async () => {
    const post = vi.spyOn(client.api, "post")
      .mockResolvedValueOnce(
        challengeResponse(NONCE),
      )
      .mockResolvedValueOnce(
        challengeResponse(SECOND_NONCE),
      );

    const login = vi.spyOn(client, "login")
      .mockRejectedValueOnce({
        response: {
          status: 401,
          data: {
            error: {
              code: "GOOGLE_CHALLENGE_INVALID",
            },
          },
        },
      })
      .mockResolvedValueOnce(CUSTOMER);

    mount();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      /Phiên đăng nhập Google không hợp lệ/,
    );

    await userEvent.click(
      screen.getByRole("button", {
        name: "Thử lại đăng nhập Google",
      }),
    );

    const newButton =
      await screen.findByRole("button", {
        name: "Mock Google Login",
      });

    expect(newButton).toHaveAttribute(
      "data-nonce",
      SECOND_NONCE,
    );

    expect(post).toHaveBeenCalledTimes(2);

    await userEvent.click(newButton);

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(login).toHaveBeenCalledTimes(2);
  });

  it("shows a retry button when challenge creation fails", async () => {
    const post = vi.spyOn(client.api, "post")
      .mockRejectedValueOnce(
        new Error("Network error"),
      )
      .mockResolvedValueOnce(
        challengeResponse(SECOND_NONCE),
      );

    mount();

    const retry =
      await screen.findByRole("button", {
        name: "Thử lại đăng nhập Google",
      });

    expect(
      screen.queryByRole("button", {
        name: "Mock Google Login",
      }),
    ).not.toBeInTheDocument();

    await userEvent.click(retry);

    const googleButton =
      await screen.findByRole("button", {
        name: "Mock Google Login",
      });

    expect(googleButton).toHaveAttribute(
      "data-nonce",
      SECOND_NONCE,
    );

    expect(post).toHaveBeenCalledTimes(2);
  });

  it("does not automatically link an existing email", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    vi.spyOn(client, "login")
      .mockRejectedValue({
        response: {
          status: 409,
          data: {
            error: {
              code: "EMAIL_ALREADY_EXISTS",
            },
          },
        },
      });

    mount();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.",
    );

    expect(
      screen.getByText("guest at /login"),
    ).toBeVisible();
  });

  it("handles errors returned by Google SDK", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mount();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Error",
      }),
    );

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Đăng nhập Google thất bại.",
    );

    expect(login).not.toHaveBeenCalled();
  });

  it("hides Google Login when Client ID is not configured", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");

    const post = vi.spyOn(client.api, "post");

    mount();

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "Đăng nhập",
        }),
      ).toBeEnabled();
    });

    expect(
      screen.queryByRole("button", {
        name: "Mock Google Login",
      }),
    ).not.toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
  });

  it("preserves normal password login", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(PASSWORD_CUSTOMER);

    mount();

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "Đăng nhập",
        }),
      ).toBeEnabled();
    });

    const user = userEvent.setup();

    await fillPasswordForm(user);

    await user.click(
      screen.getByRole("button", {
        name: "Đăng nhập",
      }),
    );

    expect(login).toHaveBeenCalledExactlyOnceWith(
      PASSWORD_CREDENTIALS,
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
  });
});

// ======================================================
// 4. Regression tests for stale Google callbacks
// PR #66 - N5 review
// ======================================================

describe("Google Login stale callback protection", () => {
  it("ignores a Google callback after LoginPage unmounts", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mount({ routed: true });

    const staleCallback =
      await captureGoogleCallback();

    const user = userEvent.setup();

    await user.click(
      screen.getByRole("button", {
        name: "Rời trang đăng nhập",
      }),
    );

    expect(
      await screen.findByText("Trang khác"),
    ).toBeVisible();

    expect(
      screen.queryByRole("button", {
        name: "Mock Google Login",
      }),
    ).not.toBeInTheDocument();

    // Google trả callback sau khi LoginPage đã unmount.
    await deliverGoogleCallback(staleCallback);

    expect(login).not.toHaveBeenCalled();

    expect(
      screen.getByText("guest at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toBeEmptyDOMElement();
  });

  it("does not replace the session after successful password login", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValueOnce(PASSWORD_CUSTOMER)
      .mockResolvedValueOnce(CUSTOMER);

    // Giữ LoginPage mounted để kiểm tra session guard,
    // không chỉ kiểm tra việc component unmount.
    mount();

    const staleCallback =
      await captureGoogleCallback();

    const user = userEvent.setup();

    await fillPasswordForm(user);

    await user.click(
      screen.getByRole("button", {
        name: "Đăng nhập",
      }),
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(
      PASSWORD_CUSTOMER.email,
    );

    // Google callback của tài khoản B trả về muộn
    // sau khi tài khoản A đã đăng nhập.
    await deliverGoogleCallback(staleCallback);

    expect(login).toHaveBeenCalledExactlyOnceWith(
      PASSWORD_CREDENTIALS,
    );

    // Không được dispatch Google Login request.
    expect(login).not.toHaveBeenCalledWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    // Phiên của tài khoản A phải được giữ nguyên.
    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(
      PASSWORD_CUSTOMER.email,
    );
  });

  it("ignores a stale Google callback while password login is pending", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    let finishPasswordLogin;

    const pendingPasswordLogin = new Promise(
      resolve => {
        finishPasswordLogin = resolve;
      },
    );

    const login = vi.spyOn(client, "login")
      .mockReturnValueOnce(pendingPasswordLogin)
      .mockResolvedValueOnce(CUSTOMER);

    mount();

    const staleCallback =
      await captureGoogleCallback();

    const user = userEvent.setup();

    await fillPasswordForm(user);

    await user.click(
      screen.getByRole("button", {
        name: "Đăng nhập",
      }),
    );

    await waitFor(() => {
      expect(login).toHaveBeenCalledTimes(1);
    });

    // Password login chưa hoàn thành nhưng Google SDK
    // đã trả callback từ lần đăng nhập trước.
    await deliverGoogleCallback(staleCallback);

    expect(login).toHaveBeenCalledTimes(1);

    expect(login).not.toHaveBeenCalledWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    await act(async () => {
      finishPasswordLogin(PASSWORD_CUSTOMER);
    });

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(
      PASSWORD_CUSTOMER.email,
    );
  });

  it("does not restore a session after logout using an old Google callback", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValueOnce(PASSWORD_CUSTOMER)
      .mockResolvedValueOnce(CUSTOMER);

    const logout = vi.spyOn(client, "logout")
      .mockResolvedValue(undefined);

    mount();

    const staleCallback =
      await captureGoogleCallback();

    const user = userEvent.setup();

    await fillPasswordForm(user);

    await user.click(
      screen.getByRole("button", {
        name: "Đăng nhập",
      }),
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(
      PASSWORD_CUSTOMER.email,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Đăng xuất kiểm thử",
      }),
    );

    expect(
      await screen.findByText("guest at /"),
    ).toBeVisible();

    await waitFor(() => {
      expect(logout).toHaveBeenCalledTimes(1);

      expect(
        screen.getByTestId("logout-status"),
      ).toHaveTextContent("idle");
    });

    // Google trả callback từ trước cả password login
    // và logout.
    await deliverGoogleCallback(staleCallback);

    expect(login).toHaveBeenCalledExactlyOnceWith(
      PASSWORD_CREDENTIALS,
    );

    expect(login).not.toHaveBeenCalledWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    // Sau logout không được tự động đăng nhập lại.
    expect(
      screen.getByText("guest at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toBeEmptyDOMElement();

    expect(
      screen.queryByRole("button", {
        name: "Đăng xuất kiểm thử",
      }),
    ).not.toBeInTheDocument();
  });

  it("ignores callbacks belonging to a replaced Google challenge", async () => {
    const post = vi.spyOn(client.api, "post")
      .mockResolvedValueOnce(
        challengeResponse(NONCE),
      )
      .mockResolvedValueOnce(
        challengeResponse(SECOND_NONCE),
      );

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mount();

    const staleCallback =
      await captureGoogleCallback();

    const staleErrorCallback =
      googleSdk.onError;

    const user = userEvent.setup();

    await user.click(
      screen.getByRole("button", {
        name: "Mock Google Error",
      }),
    );

    await user.click(
      await screen.findByRole("button", {
        name: "Thử lại đăng nhập Google",
      }),
    );

    const newGoogleButton =
      await screen.findByRole("button", {
        name: "Mock Google Login",
      });

    expect(newGoogleButton).toHaveAttribute(
      "data-nonce",
      SECOND_NONCE,
    );

    expect(post).toHaveBeenCalledTimes(2);

    // Callback thành công thuộc nonce cũ.
    await deliverGoogleCallback(staleCallback);

    expect(login).not.toHaveBeenCalled();

    // Callback lỗi cũ cũng không được vô hiệu hóa
    // challenge mới.
    await act(async () => {
      staleErrorCallback?.();
    });

    expect(
      screen.getByRole("button", {
        name: "Mock Google Login",
      }),
    ).toHaveAttribute(
      "data-nonce",
      SECOND_NONCE,
    );

    // Challenge mới vẫn được phép đăng nhập.
    await user.click(
      screen.getByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(login).toHaveBeenCalledExactlyOnceWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
  });
});

// ======================================================
// 5. Google SDK script loading regression tests
// PR #66 - N5 review
// ======================================================

describe("Google SDK script loading failures", () => {
  it("shows SDK loading failure and retries with a new challenge", async () => {
    googleSdk.scriptLoadFailed = true;

    const post = vi.spyOn(client.api, "post")
      .mockResolvedValueOnce(
        challengeResponse(NONCE),
      )
      .mockResolvedValueOnce(
        challengeResponse(SECOND_NONCE),
      );

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mount();

    const alert =
      await screen.findByRole("alert");

    expect(alert).toHaveTextContent(
      /Không thể tải Google Sign-In/,
    );

    expect(
      screen.queryByRole("button", {
        name: "Mock Google Login",
      }),
    ).not.toBeInTheDocument();

    expect(login).not.toHaveBeenCalled();

    const retry =
      screen.getByRole("button", {
        name: "Thử lại đăng nhập Google",
      });

    expect(retry).toBeEnabled();

    // Mô phỏng mạng phục hồi và SDK tải lại thành công.
    googleSdk.scriptLoadFailed = false;

    await userEvent.click(retry);

    const googleButton =
      await screen.findByRole("button", {
        name: "Mock Google Login",
      });

    expect(googleButton).toHaveAttribute(
      "data-nonce",
      SECOND_NONCE,
    );

    expect(post).toHaveBeenCalledTimes(2);

    expect(
      screen.queryByRole("alert"),
    ).not.toBeInTheDocument();

    await userEvent.click(googleButton);

    expect(login).toHaveBeenCalledExactlyOnceWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
  });

  it("preserves password login when Google SDK fails to load", async () => {
    googleSdk.scriptLoadFailed = true;

    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(PASSWORD_CUSTOMER);

    mount();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      /Không thể tải Google Sign-In/,
    );

    const passwordButton =
      screen.getByRole("button", {
        name: "Đăng nhập",
      });

    expect(passwordButton).toBeEnabled();

    expect(
      screen.getByLabelText("Email"),
    ).toBeEnabled();

    expect(
      screen.getByLabelText("Mật khẩu"),
    ).toBeEnabled();

    const user = userEvent.setup();

    await fillPasswordForm(user);

    await user.click(passwordButton);

    expect(login).toHaveBeenCalledExactlyOnceWith(
      PASSWORD_CREDENTIALS,
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();

    expect(
      screen.getByTestId("session-email"),
    ).toHaveTextContent(
      PASSWORD_CUSTOMER.email,
    );
  });
});

// ======================================================
// 6. Google Sign-Up on RegisterPage
// ======================================================

function mountRegister() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <AppProviders>
        <SessionProbe />
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route path="/login" element={<div>Login</div>} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </AppProviders>
    </MemoryRouter>,
  );
}

describe("Google Sign-Up on RegisterPage", () => {
  it("registers/signs in with Google and navigates home", async () => {
    const post = vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    const login = vi.spyOn(client, "login")
      .mockResolvedValue(CUSTOMER);

    mountRegister();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(post).toHaveBeenCalledWith(
      "/auth/google/challenge",
      {},
      expect.objectContaining({
        skipAuth: true,
        withCredentials: true,
      }),
    );

    expect(login).toHaveBeenCalledExactlyOnceWith(
      GOOGLE_CREDENTIAL,
      "google",
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
  });

  it("links back to password login on EMAIL_ALREADY_EXISTS", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    vi.spyOn(client, "login")
      .mockRejectedValue({
        response: {
          status: 409,
          data: {
            error: {
              code: "EMAIL_ALREADY_EXISTS",
            },
          },
        },
      });

    mountRegister();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.",
    );

    const link = screen.getByRole("link", {
      name: "Đăng nhập bằng mật khẩu",
    });
    expect(link).toHaveAttribute("href", "/login");
  });

  it("shows forbidden message for unsupported Google account", async () => {
    vi.spyOn(client.api, "post")
      .mockResolvedValue(challengeResponse());

    vi.spyOn(client, "login")
      .mockRejectedValue({
        response: {
          status: 403,
          data: {
            error: {
              code: "FORBIDDEN",
            },
          },
        },
      });

    mountRegister();

    await userEvent.click(
      await screen.findByRole("button", {
        name: "Mock Google Login",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tài khoản này không hỗ trợ đăng nhập bằng Google.",
    );
  });

  it("hides Google Sign-Up when Client ID is not configured", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
    const post = vi.spyOn(client.api, "post");

    mountRegister();

    await screen.findByRole("button", { name: "Xác nhận" });

    expect(
      screen.queryByRole("button", { name: "Mock Google Login" }),
    ).not.toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
  });

  it("ignores a stale Google callback while email registration is pending", async () => {
    let finishRegister;
    const pendingRegister = new Promise(resolve => {
      finishRegister = resolve;
    });

    const post = vi.spyOn(client.api, "post")
      .mockResolvedValueOnce(challengeResponse())
      .mockReturnValueOnce(pendingRegister);

    const login = vi.spyOn(client, "login");

    mountRegister();

    const staleCallback = await captureGoogleCallback();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Họ tên"), "Nguyễn Văn A");
    await user.type(screen.getByLabelText("Email"), "customer@example.test");
    await user.type(screen.getByLabelText("Mật khẩu"), "demo-pass-123");
    await user.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/auth/register",
        {
          fullName: "Nguyễn Văn A",
          email: "customer@example.test",
          password: "demo-pass-123",
        },
        { skipAuth: true },
      );
    });

    await deliverGoogleCallback(staleCallback);

    finishRegister({ data: { data: { registered: true } } });

    expect(await screen.findByText(/Kiểm tra email/)).toBeVisible();
    expect(login).not.toHaveBeenCalled();
  });
});
