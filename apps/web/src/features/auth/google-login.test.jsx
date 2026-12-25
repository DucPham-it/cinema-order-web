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
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
  MemoryRouter,
  useLocation,
} from "react-router";

import {
  AppProviders,
  useSession,
} from "../../app/providers.jsx";

import * as client from "../../api/client.js";

import { LoginPage } from "./pages.jsx";

// ======================================================
// 1. Mock Google SDK
// ======================================================

vi.mock("@react-oauth/google", () => ({
  GoogleLogin: ({
    nonce,
    onSuccess,
    onError,
  }) => (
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
  ),
}));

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

  return (
    <span>
      {session.user?.role ?? "guest"} at {location.pathname}
    </span>
  );
}

function mount() {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={["/login"]}>
        <AppProviders>
          <SessionProbe />
          <LoginPage />
        </AppProviders>
      </MemoryRouter>
    </StrictMode>,
  );
}

beforeEach(() => {
  vi.stubEnv(
    "VITE_GOOGLE_CLIENT_ID",
    "mock-client-id.apps.googleusercontent.com",
  );

  vi.mocked(client.restoreSession)
    .mockReset()
    .mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// ======================================================
// 3. Google Login tests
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

    expect(login).toHaveBeenCalledWith(
      {
        credential: "mock-google-id-token",
      },
      "google",
    );

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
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
        name: "Thử lại Google Login",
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
        name: "Thử lại Google Login",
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

    const login = vi.spyOn(client, "login");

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

  it("hides Google Login when Client ID is not configured", () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");

    const post = vi.spyOn(client.api, "post");

    mount();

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
      .mockResolvedValue(CUSTOMER);

    mount();

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText("Email"),
      "customer@gmail.com",
    );

    await user.type(
      screen.getByLabelText("Mật khẩu"),
      "demo-password-123",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Đăng nhập",
      }),
    );

    expect(login).toHaveBeenCalledWith({
      email: "customer@gmail.com",
      password: "demo-password-123",
    });

    expect(
      await screen.findByText("customer at /"),
    ).toBeVisible();
  });
});