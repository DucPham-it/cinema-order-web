import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from "react-router";
import { AppProviders, useSession } from "../../app/providers.jsx";
import { StaffCreatePage, StaffPasswordPage } from "../admin/pages.jsx";
import { setLanguage } from "../../lib/i18n.js";
import { LoginPage, PasswordPage, ProfilePage, RegisterPage, ResetPasswordPage } from "./pages.jsx";
import { checkInAction, CheckInPage } from "../operations/check-in.jsx";
import { api, restoreSession } from "../../api/client.js";
import { password } from "./validation.js";

function mount(element) { return render(<MemoryRouter><AppProviders>{element}</AppProviders></MemoryRouter>); }
function mountCheckIn() {
  const router = createMemoryRouter([{ path: "/", Component: CheckInPage, action: checkInAction }]);
  return render(<AppProviders><RouterProvider router={router} /></AppProviders>);
}
// PostgreSQL md5('cinema-demo:cinema:1')::uuid and md5('cinema-demo:user:3')::uuid.
const cinemaId = "47edf11c-8622-b2ec-4eb2-09eae32c29ec";
const staffId = "74ee9029-f5c3-84f1-213f-c09add4bf262";
const failure = (status, code = "ERROR") => ({ response: { status, data: { error: { code } } } });
const messages = {
  401: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
  403: "Bạn không có quyền thực hiện thao tác này.",
  404: "Không tìm thấy dữ liệu hoặc vé không hợp lệ.",
  409: "Dữ liệu đã thay đổi hoặc thao tác bị trùng. Vui lòng kiểm tra lại.",
  422: "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.",
  429: "Bạn thao tác quá nhiều. Vui lòng thử lại sau.",
};

describe("N5 mock forms", () => {
  it("updates a validation message already displayed when the language changes", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
    const user = userEvent.setup();
    const enteredName = "X".repeat(101);
    mount(<RegisterPage />);
    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: enteredName } });
    await user.click(await screen.findByRole("button", { name: "Xác nhận" }));
    expect(await screen.findByText("Họ tên tối đa 100 ký tự.")).toBeVisible();
    try {
      await act(() => setLanguage("en"));
      const name = screen.getByLabelText("Full name");
      expect(name).toHaveValue(enteredName);
      expect(name).toHaveAccessibleDescription("Full name must be at most 100 characters.");
    } finally {
      act(() => setLanguage("vi"));
      vi.unstubAllEnvs();
    }
  });

  it("reveals and hides the login password without submitting or clearing it", async () => {
    const post = vi.spyOn(api, "post");
    const user = userEvent.setup();
    mount(<LoginPage />);
    const input = screen.getByLabelText(/^Mật khẩu$/);
    const show = screen.getByRole("button", { name: "Hiện mật khẩu" });
    await waitFor(() => expect(show).toBeEnabled());
    expect(input).toHaveAttribute("type", "password");
    await user.type(input, "example-password");
    await user.click(show);
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("example-password");
    await user.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }));
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveValue("example-password");
    expect(post.mock.calls.some(([path]) => path === "/auth/login")).toBe(false);
  });

  it("validates password in UTF-8 bytes", () => {
    expect(password.safeParse("é".repeat(36)).success).toBe(true);
    expect(password.safeParse("é".repeat(37)).success).toBe(false);
    expect(password.safeParse("short").success).toBe(false);
  });

  it("saved profile stays current when leaving and returning within the query cache lifetime", async () => {
    const original = { id: cinemaId, fullName: "Tên cũ", phone: "0900000000", role: "customer" };
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: { data: original } });
    vi.spyOn(api, "put").mockResolvedValue({ data: { data: { ...original, fullName: "Tên mới" } } });
    function ProfileNavigation() {
      const [visible, setVisible] = useState(true);
      return <><button onClick={() => setVisible(!visible)}>{visible ? "Rời hồ sơ" : "Quay lại hồ sơ"}</button>{visible && <ProfilePage />}</>;
    }
    mount(<ProfileNavigation />);
    const user = userEvent.setup();
    const name = await screen.findByLabelText("Họ và tên");
    await user.clear(name); await user.type(name, "Tên mới");
    await user.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await screen.findByRole("status");
    await user.click(screen.getByRole("button", { name: "Rời hồ sơ" }));
    await user.click(screen.getByRole("button", { name: "Quay lại hồ sơ" }));
    expect(await screen.findByLabelText("Họ và tên")).toHaveValue("Tên mới");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it.each(["staff", "manager"])("assigns %s to the 101st cinema and clears the password after success", async role => {
    const cinemas = Array.from({ length: 100 }, (_, i) => ({ id: crypto.randomUUID(), name: "Rạp " + (i + 1) }));
    cinemas.push({ id: cinemaId, name: "Rạp 101" });
    vi.spyOn(api, "get").mockImplementation(async (path, { params: { page, pageSize } }) => {
      expect(path).toBe("/cinemas");
      return { data: { data: { items: cinemas.slice((page - 1) * pageSize, page * pageSize),
        pagination: { page, pageSize, total: cinemas.length } } } };
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { data: { fullName: "Nhân viên", email: "staff@example.test", role } } });
    mount(<StaffCreatePage />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Email"), "staff@example.test");
    await user.type(screen.getByLabelText("Họ tên"), "Nhân viên");
    await user.selectOptions(screen.getByLabelText("Vai trò"), role);
    await user.selectOptions(screen.getByLabelText("Rạp"), cinemaId);
    const input = screen.getByLabelText("Mật khẩu ban đầu");
    expect(input).toHaveAttribute("type", "password");
    await user.type(input, "demo-pass-123");
    await user.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    await screen.findByRole("status");
    expect(post).toHaveBeenCalledWith("/admin/users", expect.objectContaining({ role, cinemaId, password: "demo-pass-123" }));
    expect(input).toHaveValue("");
    expect(screen.queryByText("demo-pass-123")).not.toBeInTheDocument();
  });

  it("rejects an incomplete Staff form before sending a request", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { data: { items: [{ id: cinemaId, name: "Rạp test" }], pagination: { page: 1, pageSize: 100, total: 1 } } } });
    const post = vi.spyOn(api, "post");
    mount(<StaffCreatePage />);
    await userEvent.click(await screen.findByRole("button", { name: "Tạo tài khoản" }));
    await screen.findByText("Mật khẩu cần ít nhất 8 ký tự.");
    expect(post).not.toHaveBeenCalled();
  });

  it.each([401, 403, 409, 422, 429])("Staff form displays HTTP %s and releases loading state", async status => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { data: { items: [{ id: cinemaId, name: "Rạp test" }], pagination: { page: 1, pageSize: 100, total: 1 } } } });
    let reject;
    vi.spyOn(api, "post").mockImplementation(() => new Promise((resolve, rejectPromise) => { reject = rejectPromise; }));
    mount(<StaffCreatePage />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Email"), "staff@example.test");
    await user.type(screen.getByLabelText("Họ tên"), "Nhân viên");
    await user.selectOptions(screen.getByLabelText("Rạp"), cinemaId);
    await user.type(screen.getByLabelText("Mật khẩu ban đầu"), "demo-pass-123");
    await user.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    expect(screen.getByRole("button", { name: "Đang xử lý…" })).toBeDisabled();
    reject(failure(status));
    expect(await screen.findByRole("alert")).toHaveTextContent(messages[status]);
    expect(screen.getByRole("button", { name: "Tạo tài khoản" })).toBeEnabled();
  });

  it.each([
    ...[401, 403, 404, 422, 429].map(status => [status, "ERROR", messages[status]]),
    [401, "INVALID_CREDENTIALS", "Thông tin đăng nhập hoặc mật khẩu hiện tại không đúng."],
  ])("self password change displays HTTP %s %s without navigating", async (status, code, message) => {
    const put = vi.spyOn(api, "put").mockRejectedValue(failure(status, code));
    mount(<PasswordPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Mật khẩu hiện tại"), "demo-old-pass");
    await user.type(screen.getByLabelText("Mật khẩu mới"), "demo-new-pass");
    await user.click(screen.getByRole("button", { name: "Xác nhận" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(put).toHaveBeenCalledWith("/me/password", { currentPassword: "demo-old-pass", newPassword: "demo-new-pass" });
    expect(screen.getByRole("heading", { name: "Đổi mật khẩu" })).toBeVisible();
  });

  function SessionProbe() {
    const { user } = useSession();
    return <span>{user?.role ?? "guest"} at {useLocation().pathname}</span>;
  }
  it("password reset clears revoked session and redirects to login", async () => {
    vi.mocked(restoreSession).mockResolvedValueOnce({
      role: "customer",
    });

    vi.spyOn(api, "post").mockResolvedValue({
      data: { data: { updated: true } },
    });

    const get = vi.spyOn(api, "get")
      .mockRejectedValue(failure(401));

    mount(<><SessionProbe /><ResetPasswordPage /></>);

    await screen.findByText("customer at /");

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText("Mã đặt lại mật khẩu"),
      "A".repeat(43),
    );

    await user.type(
      screen.getByLabelText("Mật khẩu mới"),
      "demo-new-pass",
    );

    await user.click(
      screen.getByRole("button", { name: "Xác nhận" }),
    );

    await screen.findByText("guest at /login");

    expect(get).toHaveBeenCalledWith("/me", {
      skipRefresh: true,
    });
});

  it("password reset preserves another valid session", async () => {
    vi.mocked(restoreSession).mockResolvedValueOnce({
      role: "customer",
    });

    vi.spyOn(api, "post").mockResolvedValue({
      data: { data: { updated: true } },
    });

    vi.spyOn(api, "get").mockResolvedValue({
      data: { data: { role: "customer" } },
    });

    mount(<><SessionProbe /><ResetPasswordPage /></>);

    await screen.findByText("customer at /");

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText("Mã đặt lại mật khẩu"),
      "A".repeat(43),
    );

    await user.type(
      screen.getByLabelText("Mật khẩu mới"),
      "demo-new-pass",
    );

    await user.click(
      screen.getByRole("button", { name: "Xác nhận" }),
    );

    await screen.findByText(
      "Đã đặt lại mật khẩu. Vui lòng đăng nhập.",
    );

    expect(screen.getByText("customer at /")).toBeVisible();
});
  it("changing own password clears the active session and redirects to login", async () => {
    vi.mocked(restoreSession).mockResolvedValueOnce({ role: "manager" });
    vi.spyOn(api, "put").mockResolvedValue({ data: { data: { updated: true } } });
    mount(<><SessionProbe /><PasswordPage /></>);
    await screen.findByText("manager at /");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Mật khẩu hiện tại"), "demo-old-pass");
    await user.type(screen.getByLabelText("Mật khẩu mới"), "demo-new-pass");
    await user.click(screen.getByRole("button", { name: "Xác nhận" }));
    await screen.findByText("guest at /login");
  });

  it("admin reset sends only newPassword and preserves the Admin session", async () => {
    vi.mocked(restoreSession).mockResolvedValueOnce({ role: "admin" });
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: { data: { updated: true } } });
    mount(<><SessionProbe /><StaffPasswordPage /></>);
    await screen.findByText("admin at /");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("ID nhân viên"), staffId);
    await user.type(screen.getByLabelText("Mật khẩu mới"), "demo-new-pass");
    await user.click(screen.getByRole("button", { name: "Xác nhận" }));
    await screen.findByRole("status");
    expect(screen.getByText("admin at /")).toBeVisible();
    expect(screen.getByLabelText("Mật khẩu mới")).toHaveValue("");
    expect(put).toHaveBeenCalledWith(`/admin/users/${staffId}/password`, { newPassword: "demo-new-pass" });
  });

  it("still rejects malformed staff IDs before sending", async () => {
    const put = vi.spyOn(api, "put");
    mount(<StaffPasswordPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("ID nhân viên"), "invalid-id");
    await user.type(screen.getByLabelText("Mật khẩu mới"), "demo-new-pass");
    await user.click(screen.getByRole("button", { name: "Xác nhận" }));
    await screen.findByText("ID nhân viên không hợp lệ.");
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ["uppercase", "K7M9Q3XA"], ["lowercase", "k7m9q3xa"], ["dash", "k7m9-q3xa"], ["spaces", " k7m9 - q3xa "],
  ])("check-in accepts %s and sends only qrToken", async (_, raw) => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { data: { seatLabel: "A1" } } });
    mountCheckIn();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Mã vé"));
    await user.paste(raw);
    await user.click(screen.getByRole("button", { name: "Kiểm tra vé" }));
    await screen.findByRole("status");
    expect(post).toHaveBeenCalledOnce();
    const [path, body] = post.mock.calls[0];
    expect(path).toBe("/ticket-check-ins");
    expect(Object.keys(body)).toEqual(["qrToken"]);
    expect(body.qrToken === raw).toBe(true);
    expect(post.mock.calls[0][2].signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects an invalid check-in action submission before calling the API", async () => {
    const post = vi.spyOn(api, "post");
    const request = new Request("http://localhost/operations/check-in", {
      method: "POST", body: new URLSearchParams({ qrToken: "INVALID0" }),
    });
    expect(await checkInAction({ request })).toEqual({ error: messages[422] });
    expect(post).not.toHaveBeenCalled();
  });

  it("check-in clears the previous ticket immediately and rejects an invalid replacement locally", async () => {
    const post = vi.spyOn(api, "post")
      .mockResolvedValueOnce({ data: { data: { seatLabel: "A1" } } })
      .mockResolvedValueOnce({ data: { data: { seatLabel: "B2" } } });
    mountCheckIn();
    const user = userEvent.setup();
    const input = screen.getByLabelText("Mã vé");
    const check = screen.getByRole("button", { name: "Kiểm tra vé" });
    await user.type(input, "K7M9-Q3XA");
    await user.click(check);
    await screen.findByText(/Soát vé thành công · Ghế A1/);
    await user.clear(input);
    expect(screen.queryByText(/Soát vé thành công/)).not.toBeInTheDocument();
    await user.type(input, "INVALID0");
    await user.click(check);
    await screen.findByText(/Mã vé gồm 8 ký tự hợp lệ/);
    expect(screen.queryByText(/Soát vé thành công/)).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    await user.clear(input);
    await user.type(input, "K7M9-Q3XB");
    await user.click(check);
    await screen.findByText(/Soát vé thành công · Ghế B2/);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("check-in clears a server error when the staff member edits the code", async () => {
    vi.spyOn(api, "post").mockRejectedValue(failure(409));
    mountCheckIn();
    const user = userEvent.setup();
    const input = screen.getByLabelText("Mã vé");
    await user.type(input, "K7M9-Q3XA");
    await user.click(screen.getByRole("button", { name: "Kiểm tra vé" }));
    await screen.findByRole("alert");
    await user.clear(input);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    [409, "TICKET_ALREADY_USED", "Vé đã được soát. Không thể soát lại."],
    [409, "TICKET_NOT_VALID", "Vé không hợp lệ để soát."],
    [409, "CHECK_IN_WINDOW_CLOSED", "Ngoài thời gian soát vé."],
    [409, "UNKNOWN_CONFLICT", messages[409]],
    [404, "TICKET_ALREADY_USED", messages[404]],
  ])("check-in scopes HTTP %s / %s to the correct message", async (status, code, message) => {
    const post = vi.spyOn(api, "post").mockRejectedValue(failure(status, code));
    mountCheckIn();
    const user = userEvent.setup();
    const input = screen.getByLabelText("Mã vé");
    await user.type(input, "K7M9-Q3XA{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(input).toHaveValue("K7M9-Q3XA");
    expect(screen.queryByText(/Soát vé thành công/)).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it.each([404, 409, 422, 429])("check-in renders HTTP %s and allows retry", async status => {
    vi.spyOn(api, "post").mockRejectedValue(failure(status));
    mountCheckIn();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Mã vé"), "K7M9-Q3XA");
    await user.click(screen.getByRole("button", { name: "Kiểm tra vé" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(messages[status]);
    expect(screen.getByLabelText("Mã vé").value === "K7M9-Q3XA").toBe(true);
    await waitFor(() => expect(screen.getByRole("button", { name: "Kiểm tra vé" })).toBeEnabled());
    expect(screen.queryByText(/Soát vé thành công/)).not.toBeInTheDocument();
  });

  it("invalid ticket input is rejected without sending; pending check-in disables submission", async () => {
    let resolve;
    const post = vi.spyOn(api, "post").mockImplementation(() => new Promise(done => { resolve = done; }));
    mountCheckIn();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Mã vé"), "INVALID0");
    await user.click(screen.getByRole("button", { name: "Kiểm tra vé" }));
    await screen.findByText(/Mã vé gồm 8 ký tự hợp lệ/);
    expect(post).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText("Mã vé"));
    await user.type(screen.getByLabelText("Mã vé"), "K7M9-Q3XA");
    await user.click(screen.getByRole("button", { name: "Kiểm tra vé" }));
    expect(screen.getByRole("button", { name: "Đang kiểm tra…" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Đang kiểm tra…" }));
    expect(post).toHaveBeenCalledOnce();
    resolve({ data: { data: { seatLabel: "A1" } } });
    await screen.findByRole("status");
  });
});
