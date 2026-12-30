import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { api } from "../../api/client.js";
import { setLanguage } from "../../lib/i18n.js";
import { CheckoutPage } from "./checkout-page.jsx";
import { LookupPage } from "../lookup/booking-lookup-page.jsx";
import { BookingDetailPage, BookingHistoryPage } from "../bookings/booking-pages.jsx";
import { PaymentPanel } from "../payment/payment-panel.jsx";

const fixture = vi.hoisted(() => ({ session: {}, booking: {} }));
vi.mock("../../app/providers.jsx", () => ({
  useSession: () => fixture.session,
  useBooking: () => fixture.booking,
}));

const code = "B".repeat(43);
const dto = (overrides = {}) => ({
  id: "booking-1",
  showtimeId: "showtime-1",
  status: "confirmed",
  totalVnd: 0,

  showtime: {
    startsAt: new Date(Date.now() + 180 * 60_000).toISOString(),
  },

  expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),

  seats: [
    { seatId: "seat-1", seatLabel: "A1" },
  ],

  tickets: [
    {
      id: "ticket-1",
      seatLabel: "A1",
      status: "valid",
      qrToken: "K7M9Q3XA",
    },
  ],

  ...overrides,
});
const response = data => ({ data: { data } });
const failure = status => ({ response: { status } });
function show(element, path = "/") {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const checkout = element.type === CheckoutPage;
  render(<QueryClientProvider client={queries}>
    <MemoryRouter initialEntries={[checkout ? "/checkout" : path]}><Routes>
      <Route path="/" element={element} />
      <Route path="/checkout" element={element}>
        <Route path="payment" element={null} />
        <Route path="ticket" element={null} />
      </Route>
      <Route path="/me/bookings/:bookingId" element={element} />
    </Routes></MemoryRouter>
  </QueryClientProvider>);
  return queries;
}

beforeEach(() => {
  fixture.session = { ready: true, version: 1, user: null, isCurrent: () => true };
  fixture.booking = {
    hold: { id: "hold-1", version: 4, holdToken: "hold-token", expiresAt: new Date(Date.now() + 60_000).toISOString(), showtimeId: "showtime-1" },
    dispatch: vi.fn(),
  };
  vi.spyOn(api, "get").mockImplementation(async path => path.startsWith("/showtimes")
    ? response({ cinemaId: "cinema-1" }) : response({ items: [] }));
  vi.spyOn(api, "post");
});

function fillCheckout() {
  fireEvent.change(screen.getByLabelText("Họ và tên"), { target: { value: "Nguyễn Linh" } });
  fireEvent.change(screen.getByLabelText("Email nhận vé"), { target: { value: "linh@example.test" } });
  fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0900000000" } });
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục thanh toán →" }));
}

it("validates contact, sends hold version and Guest credential, skips payment for confirmed free checkout", async () => {
  api.post.mockResolvedValue(response(dto({ bookingCode: code, paymentRequired: false })));
  show(<CheckoutPage />);
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục thanh toán →" }));
  expect(await screen.findByText("Nhập họ tên.")).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
  fillCheckout();
  expect(await screen.findByText("Đã xác nhận")).toBeVisible();
  const orderHeader = within(
  document.querySelector(".booking-review-top")
);

expect(
  orderHeader.getByLabelText("Mã dùng để tra cứu đặt chỗ")
).toHaveTextContent(code);

expect(
  orderHeader.getByRole("button", {
    name: "Sao chép mã đặt chỗ",
    exact: true,
  })
).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Thanh toán thành công" })).toBeNull();
  expect(api.post).toHaveBeenCalledWith("/bookings", expect.objectContaining({ holdId: "hold-1", holdVersion: 4 }),
    { skipAuth: true, headers: { "X-Hold-Token": "hold-token" } });
});

it("submits a combo from the second page for the showtime's cinema", async () => {
  const combos = Array.from({ length: 101 }, (_, i) => ({
    id: "combo-" + (i + 1), name: "Combo " + (i + 1), priceVnd: 20_000,
  }));
  api.get.mockImplementation(async (path, { params }) => {
    if (path === "/showtimes/showtime-1") return response({ cinemaId: "cinema-1" });
    if (path === "/cinemas") return response({ items: [] });
    expect(path).toBe("/cinemas/cinema-1/combos");
    const { page, pageSize } = params;
    return response({ items: combos.slice((page - 1) * pageSize, page * pageSize),
      pagination: { page, pageSize, total: combos.length } });
  });
  api.post.mockResolvedValue(response(dto()));
  show(<CheckoutPage />);
  fireEvent.change(await screen.findByRole("spinbutton", { name: /Combo 101/ }), { target: { value: "2" } });
  fillCheckout();
  await waitFor(() => expect(api.post).toHaveBeenCalledWith("/bookings",
    expect.objectContaining({ combos: [{ comboId: "combo-101", quantity: 2 }] }), expect.anything()));
});

it("reviews an already confirmed paid booking before showing tickets without charging twice", async () => {
  api.post.mockResolvedValueOnce(response(dto({ bookingCode: code, totalVnd: 70_000, paymentRequired: false })));
  show(<CheckoutPage />);
  fillCheckout();
  expect(await screen.findByRole("heading", { level: 1, name: "Thanh toán" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Vé điện tử" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Thanh toán thành công" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Xem vé điện tử" }));
  expect(await screen.findByRole("heading", { name: "Vé điện tử" })).toBeVisible();
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("displays checkout loading and handles a stale hold", async () => {
  let reject;
  api.post.mockImplementation(() => new Promise((_, fail) => { reject = fail; }));
  show(<CheckoutPage />);
  fillCheckout();
  expect(await screen.findByRole("button", { name: "Đang tạo đơn…" })).toBeDisabled();
  reject(failure(409));
  expect(await screen.findByRole("alert")).toHaveTextContent("Dữ liệu đã thay đổi");
});

it("translates Core's hold expiry when Checkout is in English", async () => {
  try {
    await setLanguage("en");
    api.post.mockRejectedValue({ response: { status: 409, data: { error: { code: "HOLD_EXPIRED" } } } });
    show(<CheckoutPage />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Nguyen Linh" } });
    fireEvent.change(screen.getByLabelText("Ticket email"), { target: { value: "linh@example.test" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "0900000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment →" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Seat reservation expired.");
  } finally {
    setLanguage("vi");
  }
});

it("translates an unavailable payment and keeps both mock outcomes available", async () => {
  api.post.mockResolvedValueOnce(response(dto({
    status: "pending_payment", totalVnd: 70_000, paymentRequired: true, bookingCode: code, tickets: [],
  }))).mockResolvedValueOnce(response({ paymentId: "payment-1" }))
    .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "PAYMENT_NOT_READY" } } } });
  show(<CheckoutPage />);
  fillCheckout();
  fireEvent.click(await screen.findByRole("button", { name: "Thanh toán thành công" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Giao dịch thanh toán chưa sẵn sàng. Vui lòng thử lại.");
  try {
    await act(() => setLanguage("en"));
    expect(screen.getByRole("alert")).toHaveTextContent("The payment is not ready yet. Try again.");
    expect(screen.getByRole("button", { name: "Payment successful" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Payment failed" })).toBeEnabled();
    expect(screen.queryByRole("heading", { name: "E-tickets" })).toBeNull();
  } finally {
    act(() => setLanguage("vi"));
  }
});

it.each(["confirmed", "payment_failed"])("waits for Core status %s after a 202", async terminal => {
  const showtime = { ...dto().showtime, movieTitle: "Phim snapshot", cinemaName: "Rạp snapshot", auditoriumName: "Phòng snapshot" };
  const pending = dto({ status: "pending_payment", totalVnd: 160_000, tickets: [], bookingCode: code, paymentRequired: true, showtime });
  let finish;
  api.post.mockImplementation(async path => {
    if (path === "/bookings") return response(pending);
    if (path.endsWith("/payments")) return response({ paymentId: "payment-1" });
    if (path.endsWith("/simulations")) return response({ status: "processing" });
    return new Promise(resolve => { finish = resolve; });
  });
  show(<CheckoutPage />);
  fillCheckout();
  const outcome = terminal === "confirmed" ? "succeeded" : "failed";
  fireEvent.click(await screen.findByRole("button", { name: terminal === "confirmed" ? "Thanh toán thành công" : "Thanh toán thất bại" }));
  expect(await screen.findByText("Đang chờ máy chủ xác nhận kết quả…")).toBeVisible();
  expect(screen.queryByText("Đã xác nhận")).toBeNull();
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(api.post).toHaveBeenCalledWith("/bookings/booking-1/payments/payment-1/simulations", { outcome },
    { skipAuth: true, headers: { "X-Booking-Code": code }, timeout: 35_000 });
  finish(response(dto({ status: terminal, totalVnd: 160_000, showtime: { startsAt: showtime.startsAt } })));
  expect(await screen.findByRole("heading", { level: 1, name: terminal === "confirmed" ? "Đặt vé thành công" : "Thanh toán thất bại" })).toBeVisible();
  if (terminal === "payment_failed") {
    expect(screen.getByRole("link", { name: "Chọn ghế cho đơn mới" })).toHaveAttribute("href", "/showtimes/showtime-1/seats");
    expect(screen.queryByRole("button", { name: "Thanh toán thất bại" })).toBeNull();
    expect(screen.getByText("Thanh toán không thành công.")).toBeVisible();
  } else {
    const ticket = within(screen.getByRole("heading", { name: "Vé điện tử" }).closest("section"));
    expect(ticket.getByRole("heading", { name: "Phim snapshot" })).toBeVisible();
    expect(ticket.getByText("Rạp snapshot · Phòng snapshot")).toBeVisible();
    expect(ticket.getByText((_, node) => node.matches("time"))).toHaveAttribute("datetime", showtime.startsAt);
    expect(screen.queryByRole("region", { name: "Thanh toán" })).toBeNull();
  }

});

it("looks up a Guest booking and refreshes seats after a confirmed cancellation response", async () => {
  api.post.mockResolvedValueOnce(response(dto({ status: "pending_payment" }))).mockResolvedValueOnce(response({ status: "cancelled" }));
  const queryClient = show(<LookupPage />);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đặt chỗ" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByText("Đã hủy")).toBeVisible();
  expect(api.post).toHaveBeenLastCalledWith("/bookings/booking-1/cancellations", undefined,
    { skipAuth: true, headers: { "X-Booking-Code": code } });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["seatmap", "showtime-1"] });
});

it("cancels from the payment review only after confirmation", async () => {
  api.post.mockResolvedValueOnce(response(dto({
    status: "pending_payment", totalVnd: 160_000, paymentRequired: true, bookingCode: code, tickets: [],
  }))).mockResolvedValueOnce(response({ status: "cancelled" }));
  show(<CheckoutPage />);
  fillCheckout();
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn" }));
  expect(api.post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByText("Đã hủy")).toBeVisible();
  expect(api.post).toHaveBeenLastCalledWith("/bookings/booking-1/cancellations", undefined,
    { skipAuth: true, headers: { "X-Booking-Code": code } });
  expect(screen.queryByRole("button", { name: "Thanh toán thành công" })).toBeNull();
});

it("removes a prior Guest result when a new lookup returns 404", async () => {
  api.post.mockResolvedValueOnce(response(dto())).mockRejectedValueOnce(failure(404));
  show(<LookupPage />);
  const input = screen.getByLabelText("Mã đặt chỗ");
  fireEvent.change(input, { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  expect(await screen.findByText("K7M9-Q3XA")).toBeVisible();
  const tickets = within(
  screen.getByRole("heading", {
    name: "Vé điện tử",
    }).closest("section")
  );

  expect(
    tickets.getByLabelText("Mã dùng để tra cứu đặt chỗ")
  ).toHaveTextContent(code);

  expect(
    tickets.queryByLabelText("Mã đơn hàng")
  ).toBeNull();
  fireEvent.change(input, { target: { value: "C".repeat(43) } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm thấy");
  expect(screen.queryByText("K7M9-Q3XA")).toBeNull();
});

it("renders empty Customer history", async () => {
  fixture.session.user = { role: "customer" };
  api.get.mockResolvedValue(response({ items: [], pagination: { page: 1, pageSize: 20, total: 0 } }));
  show(<BookingHistoryPage />);
  expect(await screen.findByText("Chưa có đơn đặt vé.")).toBeVisible();
});

it("refreshes an open Customer history when the payment deadline passes", async () => {
  fixture.session.user = { role: "customer" };
  const item = dto({ status: "pending_payment", expiresAt: new Date(Date.now() + 100).toISOString() });
  const page = { items: [item], pagination: { page: 1, pageSize: 20, total: 1 } };
  api.get.mockResolvedValueOnce(response(page))
    .mockResolvedValue(response({ ...page, items: [{ ...item, status: "expired" }] }));
  show(<BookingHistoryPage />);
  const order = within(await screen.findByRole("listitem"));
  expect(order.getByText("Chờ thanh toán")).toBeVisible();
  expect(await order.findByText("Đã hết hạn", {}, { timeout: 3000 })).toBeVisible();
  expect(api.get).toHaveBeenCalledTimes(2);
});

it.each([401, 404])("keeps a Customer ticket hidden when Core returns %s", async status => {
  fixture.session.user = { role: "customer" };
  api.get.mockRejectedValue(failure(status));
  show(<BookingDetailPage />, "/me/bookings/booking-1");
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("K7M9-Q3XA")).toBeNull();
});

it("hides non-valid QR codes and prevents cancellation after check-in", async () => {
  fixture.session.user = { role: "customer" };

  api.get.mockResolvedValue(response(dto({
    tickets: [
      {
        id: "1",
        seatLabel: "A1",
        status: "checked_in",
        qrToken: "K7M9Q3XA",
      },
      {
        id: "2",
        seatLabel: "A2",
        status: "void",
        qrToken: null,
      },
    ],
  })));

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  expect(await screen.findByText("Đã soát vé")).toBeVisible();

  expect(screen.queryByText("K7M9-Q3XA")).toBeNull();

  expect(
    screen.queryByRole("button", { name: "Hủy đặt chỗ" }),
  ).toBeNull();

  expect(
    screen.getByText("Đơn đã có vé được soát nên không thể hủy."),
  ).toBeVisible();

  expect(api.post).not.toHaveBeenCalled();
});

it("keeps booking on a 409 and supports free cancellation", async () => {
  fixture.session.user = { role: "customer" };

  api.get.mockResolvedValue(response(dto()));

  api.post
    .mockRejectedValueOnce(failure(409))
    .mockResolvedValueOnce(response({ status: "cancelled" }));

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  fireEvent.click(
    await screen.findByRole("button", { name: "Hủy đặt chỗ" }),
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận hủy" }),
  );

  expect(await screen.findByRole("alert"))
    .toHaveTextContent("Dữ liệu đã thay đổi");

  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận hủy" }),
  );

  expect(await screen.findByText("Đã hủy")).toBeVisible();
});

it.each([
  [119, false],
  [120, true],
  [121, true],
])(
  "checks cancellation eligibility %i minutes before showtime",
  async (minutes, expected) => {
    const now = Date.parse("2026-12-24T03:00:00Z");

    const clock = vi.spyOn(Date, "now").mockReturnValue(now);

    try {
      fixture.session.user = { role: "customer" };

      api.get.mockResolvedValue(response(dto({
        status: "confirmed",
        showtime: {
          startsAt: new Date(
            now + minutes * 60_000,
          ).toISOString(),
        },
      })));

      show(<BookingDetailPage />, "/me/bookings/booking-1");

      expect(
        await screen.findByText("Đã xác nhận"),
      ).toBeVisible();

      const cancelButton = screen.queryByRole("button", {
        name: "Hủy đặt chỗ",
      });

      if (expected) {
        expect(cancelButton).toBeVisible();
      } else {
        expect(cancelButton).toBeNull();

        expect(
          screen.getByText(
            "Chỉ được hủy khi còn ít nhất 120 phút trước giờ chiếu.",
          ),
        ).toBeVisible();
      }

      expect(api.post).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
    }
  },
);

it("prevents cancellation of an expired pending payment", async () => {
  fixture.session.user = { role: "customer" };

  api.get.mockResolvedValue(response(dto({
    status: "pending_payment",
    expiresAt: new Date(Date.now() - 60_000).toISOString(),
    tickets: [],
  })));

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  expect(
    await screen.findByText("Đơn đã hết hạn thanh toán."),
  ).toBeVisible();

  expect(
    screen.queryByRole("button", { name: "Hủy đặt chỗ" }),
  ).toBeNull();

  expect(api.post).not.toHaveBeenCalled();
});

it("lets the user check creation again when Core returns 202 without starting simulation", async () => {
  const pending = dto({ status: "pending_payment", paymentRequired: true, bookingCode: code, tickets: [] });
  api.post.mockResolvedValueOnce(response(pending))
    .mockResolvedValueOnce(response({ status: "processing", paymentId: "payment-1" }))
    .mockResolvedValueOnce(response({ status: "pending", paymentId: "payment-1" }));
  show(<CheckoutPage />);
  fillCheckout();
  fireEvent.click(await screen.findByRole("button", { name: "Thanh toán thành công" }));
  expect(await screen.findByText("Đang chuẩn bị giao dịch…")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Thanh toán thành công" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra giao dịch" }));
  expect(await screen.findByRole("button", { name: "Thanh toán thành công" })).toBeVisible();
  expect(api.post.mock.calls.some(([path]) => path.endsWith("/simulations"))).toBe(false);
});

it("shows a server validation message on the rejected contact field", async () => {
  api.post.mockRejectedValue({ response: { status: 422, data: { error: { details: [{ field: "contact.email" }] } } } });
  show(<CheckoutPage />);
  fillCheckout();
  const input = screen.getByLabelText("Email nhận vé");
  const fieldError = await screen.findByText("Máy chủ từ chối thông tin này. Vui lòng kiểm tra lại.");
  expect(input).toHaveAttribute("aria-describedby", fieldError.id);
  expect(input).toHaveAttribute("aria-invalid", "true");
});

it.each([32, 512])("sends an opaque booking code with %s characters", async length => {
  const bookingCode = ".".repeat(length);
  api.post.mockResolvedValue(response(dto()));
  show(<LookupPage />);
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: bookingCode } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));

  expect(await screen.findByText("K7M9-Q3XA")).toBeVisible();
  expect(api.post).toHaveBeenCalledWith("/bookings/lookup", { bookingCode },
    { skipAuth: true, signal: expect.any(AbortSignal) });
});

it("cancels a lookup when its form unmounts", async () => {
  api.post.mockImplementationOnce(() => new Promise(() => {}));
  const view = render(<LookupPage />);
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  await waitFor(() => expect(api.post).toHaveBeenCalled());
  const { signal } = api.post.mock.calls[0][2];
  expect(signal.aborted).toBe(false);
  view.unmount();
  expect(signal.aborted).toBe(true);
});

it.each([31, 513])("rejects a booking code with %s characters before calling Core", async length => {
  api.post.mockResolvedValue(response(dto()));
  show(<LookupPage />);
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: "B".repeat(length) } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));

  expect(await screen.findByText("Hãy sao chép đầy đủ mã tra cứu trong email xác nhận hoặc phần tổng kết đơn.")).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
});

it("explains the difference between a ticket code and a Guest lookup code", async () => {
  show(<LookupPage />);
  expect(screen.getByText(/Mã XXXX-XXXX trên vé dùng để soát vé/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: "K7M9-Q3XA" } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));

  expect(await screen.findByText("Hãy sao chép đầy đủ mã tra cứu trong email xác nhận hoặc phần tổng kết đơn.")).toBeVisible();
  expect(api.post).not.toHaveBeenCalled();
});

it("shows the Guest lookup loading and empty states", async () => {
  let finish;
  api.post.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  show(<LookupPage />);
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));

  expect(await screen.findByRole("button", { name: "Đang tra cứu…" })).toBeDisabled();
  await act(async () => { finish(response(null)); });
  expect(await screen.findByRole("status")).toHaveTextContent("Chưa có thông tin đặt chỗ");
});

it("keeps a Guest booking visible after a cancellation conflict", async () => {
  api.post.mockResolvedValueOnce(response(dto({ status: "pending_payment" }))).mockRejectedValueOnce(failure(409));
  const queries = show(<LookupPage />);
  const invalidate = vi.spyOn(queries, "invalidateQueries");
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đặt chỗ" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Dữ liệu đã thay đổi");
  expect(screen.getByText("Chờ thanh toán")).toBeVisible();
  expect(invalidate).not.toHaveBeenCalled();
});

it("keeps the newer Guest result when an older cancellation finishes", async () => {
  let finishCancellation;
  api.post.mockResolvedValueOnce(response(dto({ status: "pending_payment" })))
    .mockImplementationOnce(() => new Promise(resolve => { finishCancellation = resolve; }))
    .mockResolvedValueOnce(response(dto({
      id: "booking-2", seats: [{ seatId: "seat-2", seatLabel: "B2" }], tickets: [],
    })));
  show(<LookupPage />);
  const input = screen.getByLabelText("Mã đặt chỗ");
  fireEvent.change(input, { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đặt chỗ" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByRole("button", { name: "Đang xử lý…" })).toBeDisabled();

  fireEvent.change(input, { target: { value: "C".repeat(43) } });
  fireEvent.click(screen.getByRole("button", { name: "Tra cứu" }));
  expect(await screen.findByText("B2", { selector: ".booking-pair strong" })).toBeVisible();
  await act(async () => { finishCancellation(response({ id: "booking-1", status: "cancelled" })); });

  expect(screen.getByText("B2", { selector: ".booking-pair strong" })).toBeVisible();
  expect(screen.queryByText("A1", { selector: ".booking-pair strong" })).toBeNull();
  expect(screen.queryByText("Đã hủy")).toBeNull();
});

it("shows loading and empty states for Customer booking detail", async () => {
  fixture.session.user = { role: "customer" };
  let finish;
  api.get.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  show(<BookingDetailPage />, "/me/bookings/booking-1");

  expect(await screen.findByRole("status")).toHaveTextContent("Đang tải chi tiết");
  await act(async () => { finish(response(null)); });
  expect(await screen.findByText("Chưa có thông tin đặt chỗ.")).toBeVisible();
});

it.each(["expired", "rejected after expiry", "replaced", "cleared"])("handles a late booking response when the hold was %s", async reason => {
  const { promise, resolve, reject } = Promise.withResolvers();
  api.post.mockReturnValueOnce(promise);
  const queries = new QueryClient();
  const checkout = () => <QueryClientProvider client={queries}>
    <MemoryRouter><CheckoutPage /></MemoryRouter>
  </QueryClientProvider>;
  const { rerender } = render(checkout());
  fillCheckout();
  expect(await screen.findByRole("button", { name: "Đang tạo đơn…" })).toBeDisabled();
  const submittedHold = fixture.booking.hold;
  fixture.booking.hold = reason === "replaced" ? { ...submittedHold, id: "hold-2" } : null;
  if (reason !== "cleared") vi.spyOn(Date, "now").mockReturnValue(Date.parse(submittedHold.expiresAt) + 1);
  if (fixture.booking.hold) fixture.booking.hold.expiresAt = new Date(Date.now() + 60_000).toISOString();
  rerender(checkout());
  if (reason === "expired" || reason === "rejected after expiry") {
    expect(screen.getByText("Đang chờ kết quả đặt vé…")).toBeVisible();
  }
  await act(async () => {
    if (reason === "rejected after expiry") reject(failure(409));
    else resolve(response(dto({ bookingCode: code, paymentRequired: false })));
  });
  if (reason === "expired") {
    expect(
      await within(
        await screen.findByText("Đã xác nhận", { exact: true })
          .then(element => element.closest(".booking-review-top"))
      ).findByText(code)
    ).toBeVisible();
    expect(screen.getByText("Đã xác nhận")).toBeVisible();
  } else {
    expect(screen.queryByText(code)).toBeNull();
    expect(fixture.booking.dispatch).not.toHaveBeenCalled();
    if (reason === "replaced") expect(screen.getByRole("button", { name: "Tiếp tục thanh toán →" })).toBeEnabled();
    else expect(screen.getByText(/Chưa có ghế đang giữ/)).toBeVisible();
  }
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("keeps Checkout usable when validation details are malformed", async () => {
  api.post.mockRejectedValueOnce({ response: { status: 422, data: { error: { details: {} } } } });
  show(<CheckoutPage />);
  fillCheckout();
  expect(await screen.findByText(/Dữ liệu không hợp lệ/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Tiếp tục thanh toán →" })).toBeEnabled();
  expect(fixture.booking.dispatch).not.toHaveBeenCalled();
});

it.each([
  ["create", "BOOKING_NOT_PAYABLE", "expired", "Đã hết hạn"],
  ["simulate", "BOOKING_NOT_PAYABLE", "expired", "Đã hết hạn"],
  ["simulate", "PAYMENT_OUTCOME_CONFLICT", "confirmed", "Đã xác nhận"],
])("reads the Core result after %s returns %s", async (step, conflict, status, label) => {
  api.post.mockResolvedValueOnce(response(dto({ status: "pending_payment", paymentRequired: true, bookingCode: code, tickets: [] })));
  if (step === "simulate") api.post.mockResolvedValueOnce(response({ paymentId: "payment-1" }));
  api.post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: conflict } } } })
    .mockResolvedValueOnce(response(dto({ status })));
  show(<CheckoutPage />);
  fillCheckout();
  fireEvent.click(await screen.findByText("Thanh toán thành công"));
  expect(await screen.findByText(label)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Thanh toán thành công|Thanh toán thất bại/ })).toBeNull();
  if (status === "expired") expect(screen.getByText("Chọn ghế cho đơn mới")).toBeVisible();
  else expect(screen.getByText("K7M9-Q3XA")).toBeVisible();
});

async function prepareGuestPayment() {
  const pending = dto({ status: "pending_payment", paymentRequired: true, bookingCode: code, tickets: [] });
  api.post.mockResolvedValueOnce(response(pending)).mockResolvedValueOnce(response({ paymentId: "payment-1" }))
    .mockResolvedValueOnce(response({ status: "processing" })).mockResolvedValue(response(pending));
  show(<CheckoutPage />);
  fillCheckout();
  return screen.findByText("Thanh toán thành công");
}

it("backs off Guest payment reads, then allows a manual check without resubmitting", async () => {
  const simulate = await prepareGuestPayment();
  const reads = () => api.post.mock.calls.filter(([path]) => path === "/bookings/lookup").length;
  vi.useFakeTimers();
  try {
    fireEvent.click(simulate);
    await act(() => vi.advanceTimersByTimeAsync(10));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(reads()).toBeGreaterThan(1);
    expect(reads()).toBeLessThan(10);
    await act(() => vi.advanceTimersByTimeAsync(180_000));
    const stopped = reads();
    await act(() => vi.advanceTimersByTimeAsync(180_000));
    expect(reads()).toBe(stopped);
    api.post.mockResolvedValueOnce(response(dto()));
    fireEvent.click(screen.getByText("Kiểm tra trạng thái"));
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(reads()).toBe(stopped + 1);
    expect(screen.getByText("Đã xác nhận")).toBeVisible();
  } finally { vi.useRealTimers(); }
});

it("waits for Retry-After before checking Guest cancellation again", async () => {
  api.post.mockResolvedValueOnce(response(dto()))
    .mockResolvedValueOnce(response({ status: "cancellation_pending" }))
    .mockRejectedValueOnce({ response: { status: 429, headers: { "retry-after": "9" } } })
    .mockResolvedValueOnce(response(dto({ status: "cancelled", tickets: [] })));
  show(<LookupPage />);
  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), { target: { value: code } });
  fireEvent.click(screen.getByText("Tra cứu"));
  fireEvent.click(await screen.findByText("Hủy đặt chỗ"));
  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByText("Xác nhận hủy"));
    await act(() => vi.advanceTimersByTimeAsync(5));
    expect(screen.getByText("Đang xử lý hủy")).toBeVisible();
    expect(screen.queryByText("K7M9-Q3XA")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(api.post).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Kiểm tra trạng thái")).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByText("Đã hủy")).toBeVisible();
    expect(api.post).toHaveBeenLastCalledWith("/bookings/lookup", { bookingCode: code }, expect.objectContaining({ skipAuth: true }));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(api.post).toHaveBeenCalledTimes(4);
  } finally { vi.useRealTimers(); }
});

it("refreshes a Customer cancellation and updates history and seats on completion", async () => {
  fixture.session.user = { role: "customer" };
  api.get.mockResolvedValueOnce(response(dto())).mockResolvedValueOnce(response(dto({ status: "cancelled", tickets: [] })));
  api.post.mockResolvedValueOnce(response({ status: "cancellation_pending" }));
  const queries = show(<BookingDetailPage />, "/me/bookings/booking-1");
  fireEvent.click(await screen.findByText("Hủy đặt chỗ"));
  const invalidate = vi.spyOn(queries, "invalidateQueries");
  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByText("Xác nhận hủy"));
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(screen.getByText("Đang xử lý hủy")).toBeVisible();
    invalidate.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(screen.getByText("Đã hủy")).toBeVisible();
  } finally { vi.useRealTimers(); }
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["customer-bookings"] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["seatmap", "showtime-1"] });
  expect(screen.queryByText("Kiểm tra trạng thái")).toBeNull();
});

it("recovers when the first Guest payment lookup is throttled without Retry-After", async () => {
  const simulate = await prepareGuestPayment();
  api.post.mockRejectedValueOnce(failure(429)).mockResolvedValueOnce(response(dto()));
  vi.useFakeTimers();
  try {
    fireEvent.click(simulate);
    await act(() => vi.advanceTimersByTimeAsync(10));
    await act(() => vi.advanceTimersByTimeAsync(59_900));
    expect(screen.getByText(/đang giới hạn tra cứu/)).toBeVisible();
    expect(api.post).toHaveBeenCalledTimes(4);
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(screen.getByText("Đã xác nhận")).toBeVisible();
    expect(api.post.mock.calls.slice(3).map(([path]) => path)).toEqual(["/bookings/lookup", "/bookings/lookup"]);
  } finally { vi.useRealTimers(); }
});

it("Guest resumes payment from booking lookup", async () => {
  const pending = dto({
    status: "pending_payment",
    totalVnd: 160000,
    tickets: [],
  });

  api.post
    .mockResolvedValueOnce(response(pending))
    .mockResolvedValueOnce(response({
      paymentId: "payment-1",
      status: "pending",
    }))
    .mockResolvedValueOnce(response({
      status: "processing",
    }))
    .mockResolvedValueOnce(response(dto({
      status: "confirmed",
      totalVnd: 160000,
    })));

  show(<LookupPage />);

  fireEvent.change(screen.getByLabelText("Mã đặt chỗ"), {
    target: { value: code },
  });

  fireEvent.click(
    screen.getByRole("button", { name: "Tra cứu" }),
  );

  fireEvent.click(
    await screen.findByRole("button", {
      name: "Tiếp tục thanh toán",
    }),
  );

  expect(api.post).toHaveBeenCalledWith(
    "/bookings/booking-1/payments",
    undefined,
    {
      skipAuth: true,
      headers: { "X-Booking-Code": code },
      timeout: 35_000,
    },
  );

  fireEvent.click(
    await screen.findByRole("button", {
      name: "Mô phỏng thành công",
    }),
  );

  expect(await screen.findByText("Đã xác nhận")).toBeVisible();

  expect(await screen.findByText("K7M9-Q3XA")).toBeVisible();

  expect(
    api.post.mock.calls.some(([path]) => path === "/bookings"),
  ).toBe(false);
});

it("Customer resumes payment from booking history", async () => {
  fixture.session.user = { role: "customer" };

  const pending = dto({
    status: "pending_payment",
    totalVnd: 160000,
    tickets: [],
  });

  api.get
    .mockResolvedValueOnce(response(pending))
    .mockResolvedValueOnce(response(dto({
      status: "confirmed",
      totalVnd: 160000,
    })));

  api.post
    .mockResolvedValueOnce(response({
      paymentId: "payment-1",
      status: "pending",
    }))
    .mockResolvedValueOnce(response({
      status: "processing",
    }));

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  fireEvent.click(
    await screen.findByRole("button", {
      name: "Tiếp tục thanh toán",
    }),
  );

  expect(api.post).toHaveBeenCalledWith(
    "/bookings/booking-1/payments",
    undefined,
    {
      timeout: 35_000,
    },
  );

  fireEvent.click(
    await screen.findByRole("button", {
      name: "Mô phỏng thành công",
    }),
  );

  expect(await screen.findByText("Đã xác nhận")).toBeVisible();

  expect(await screen.findByText("K7M9-Q3XA")).toBeVisible();

  expect(
    screen.queryByRole("button", {
      name: "Tiếp tục thanh toán",
    }),
  ).toBeNull();

  expect(
    api.post.mock.calls.some(([path]) => path === "/bookings"),
  ).toBe(false);
});

it("prevents resuming payment after booking expiry", async () => {
  fixture.session.user = { role: "customer" };

  api.get.mockResolvedValue(response(dto({
    status: "pending_payment",
    totalVnd: 160000,
    expiresAt: new Date(Date.now() - 60000).toISOString(),
    tickets: [],
  })));

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  expect(
    await screen.findByText("Đơn đã hết hạn thanh toán."),
  ).toBeVisible();

  expect(
    screen.queryByRole("button", {
      name: "Tiếp tục thanh toán",
    }),
  ).toBeNull();

  expect(api.post).not.toHaveBeenCalled();
});

it.each([
  ["before creating payment", false],
  ["after creating payment", true],
])("expires checkout %s", async (_, createPayment) => {
  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);

  try {
    const pending = dto({
      status: "pending_payment",
      totalVnd: 160000,
      paymentRequired: true,
      bookingCode: code,
      expiresAt: new Date(start + 60_000).toISOString(),
      tickets: [],
    });

    api.post.mockImplementation(async path => {
      if (path === "/bookings") {
        return response(pending);
      }

      if (path.endsWith("/payments")) {
        return response({ status: "processing", paymentId: "payment-1" });
      }

      if (path === "/bookings/lookup") {
        return response({
          ...pending,
          status: "expired",
        });
      }

      throw new Error(`Unexpected request: ${path}`);
    });

    show(<CheckoutPage />);
    fillCheckout();

    const pay = await screen.findByRole("button", {
      name: "Thanh toán thành công",
    });

    expect(pay).toBeVisible();

    if (createPayment) {
      fireEvent.click(pay);

      expect(
        await screen.findByText("Đang chuẩn bị giao dịch…"),
      ).toBeVisible();

      expect(
        screen.queryByRole("button", { name: "Thanh toán thất bại" }),
      ).toBeNull();
    }

    // Giả lập thời gian vượt qua hạn thanh toán.
    clock.mockReturnValue(start + 61_000);

    expect(
      await screen.findByText(
        "Đã hết hạn",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();

    expect(screen.queryByText("Chờ thanh toán")).toBeNull();
    expect(screen.queryByRole("button", { name: /Thanh toán thành công|Thanh toán thất bại/ })).toBeNull();

    expect(
      screen.getByText("Chọn ghế cho đơn mới"),
    ).toBeVisible();

    const paths = api.post.mock.calls.map(([path]) => path);

    expect(paths.filter(path => path === "/bookings"))
      .toHaveLength(1);

    expect(paths.filter(path => path.endsWith("/payments")))
      .toHaveLength(createPayment ? 1 : 0);

    expect(paths.filter(path => path.endsWith("/simulations")))
      .toHaveLength(0);

    expect(paths).toContain("/bookings/lookup");
  } finally {
    clock.mockRestore();
  }
});
it("hides pending status while checking an expired booking", async () => {
  fixture.session.user = { role: "customer" };

  const pending = dto({
    status: "pending_payment",
    totalVnd: 160000,
    expiresAt: new Date(Date.now() - 60000).toISOString(),
    tickets: [],
  });

  const { promise, resolve } = Promise.withResolvers();

  api.get
    .mockResolvedValueOnce(response(pending))
    .mockReturnValueOnce(promise);

  show(<BookingDetailPage />, "/me/bookings/booking-1");

  expect(
    await screen.findByText("Đơn đã hết hạn thanh toán."),
  ).toBeVisible();

  expect(screen.queryByText("Chờ thanh toán")).toBeNull();
  expect(screen.queryByText("Tiếp tục thanh toán")).toBeNull();
  expect(screen.queryByText("Hủy đặt chỗ")).toBeNull();

  await waitFor(() => {
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  // Core xác nhận đơn thực sự đã hết hạn.
  await act(async () => {
    resolve(response({
      ...pending,
      status: "expired",
    }));
  });

  expect(
    await screen.findByText("Đã hết hạn"),
  ).toBeVisible();

  expect(screen.queryByText("Chờ thanh toán")).toBeNull();
  expect(api.post).not.toHaveBeenCalled();
});

it("refreshes an expired booking while cancellation confirmation is open", async () => {
  fixture.session.user = { role: "customer" };

  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);

  try {
    const pending = dto({
      status: "pending_payment",
      totalVnd: 160000,
      expiresAt: new Date(start + 60000).toISOString(),
      tickets: [],
    });

    api.get
      .mockResolvedValueOnce(response(pending))
      .mockResolvedValue(response({
        ...pending,
        status: "expired",
      }));

    show(<BookingDetailPage />, "/me/bookings/booking-1");

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Hủy đặt chỗ",
      }),
    );

    expect(
      screen.getByRole("button", {
        name: "Xác nhận hủy",
      }),
    ).toBeVisible();

    // Đơn hết hạn trong lúc chờ xác nhận hủy.
    clock.mockReturnValue(start + 61000);

    expect(
      await screen.findByText(
        "Đã hết hạn",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();

    expect(screen.queryByText("Chờ thanh toán")).toBeNull();
    expect(screen.queryByText("Xác nhận hủy")).toBeNull();
    expect(screen.queryByText("Hủy đặt chỗ")).toBeNull();
    expect(screen.queryByText("Tiếp tục thanh toán")).toBeNull();

    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.post).not.toHaveBeenCalled();
  } finally {
    clock.mockRestore();
  }
});

it("clears preparing payment status after booking expires", async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);

  try {
    const pending = dto({
      status: "pending_payment",
      totalVnd: 160000,
      paymentRequired: true,
      bookingCode: code,
      expiresAt: new Date(start + 60000).toISOString(),
      tickets: [],
    });

    api.post
      .mockResolvedValueOnce(response(pending))
      .mockResolvedValueOnce(response({
        paymentId: "payment-1",
        status: "processing",
      }))
      .mockResolvedValue(response({
        ...pending,
        status: "expired",
      }));

    show(<CheckoutPage />);
    fillCheckout();

    fireEvent.click(
      await screen.findByText("Thanh toán thành công"),
    );

    expect(
      await screen.findByText("Đang chuẩn bị giao dịch…"),
    ).toBeVisible();

    clock.mockReturnValue(start + 61000);

    expect(
      await screen.findByText(
        "Đã hết hạn",
        {},
        { timeout: 3000 },
      ),
    ).toBeVisible();

    expect(
      screen.queryByText("Đang chuẩn bị giao dịch…"),
    ).toBeNull();

    expect(screen.queryByText("Kiểm tra giao dịch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Thanh toán thành công" })).toBeNull();

    expect(
      screen.getByText("Chọn ghế cho đơn mới"),
    ).toBeVisible();

    const paths = api.post.mock.calls.map(([path]) => path);

    expect(paths.filter(path => path.endsWith("/payments")))
      .toHaveLength(1);

    expect(paths.filter(path => path.endsWith("/simulations")))
      .toHaveLength(0);

    expect(paths).toContain("/bookings/lookup");
  } finally {
    clock.mockRestore();
  }
});

it.each(["guest", "customer"])(
  "refreshes %s booking when Core rejects cancellation after expiry",
  async (actor) => {
    const pending = dto({
      status: "pending_payment",
      totalVnd: 160000,
      expiresAt: new Date(Date.now() + 60000).toISOString(),
      tickets: [],
    });

    const expired = {
      ...pending,
      status: "expired",
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    };

    const rejection = {
      response: {
        status: 409,
        data: {
          error: {
            code: "CANCELLATION_NOT_ALLOWED",
          },
        },
      },
    };

    if (actor === "customer") {
      fixture.session.user = { role: "customer" };

      api.get
        .mockResolvedValueOnce(response(pending))
        .mockResolvedValueOnce(response(expired));

      api.post.mockRejectedValueOnce(rejection);
    } else {
      api.post
        .mockResolvedValueOnce(response(pending))
        .mockRejectedValueOnce(rejection)
        .mockResolvedValueOnce(response(expired));
    }

    const queries = actor === "customer"
      ? show(<BookingDetailPage />, "/me/bookings/booking-1")
      : show(<LookupPage />);

    const invalidate = vi.spyOn(
      queries,
      "invalidateQueries",
    );

    if (actor === "guest") {
      fireEvent.change(
        screen.getByLabelText("Mã đặt chỗ"),
        { target: { value: code } },
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Tra cứu",
        }),
      );
    }

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Hủy đặt chỗ",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Xác nhận hủy",
      }),
    );

    expect(
      await screen.findByText("Đã hết hạn"),
    ).toBeVisible();

    expect(screen.queryByText("Chờ thanh toán")).toBeNull();
    expect(screen.queryByText("Xác nhận hủy")).toBeNull();
    expect(screen.queryByText("Hủy đặt chỗ")).toBeNull();
    expect(screen.queryByText("Tiếp tục thanh toán")).toBeNull();

    expect(
      screen.queryByText("Đơn đặt vé không đủ điều kiện hủy."),
    ).toBeNull();

    // Chỉ gửi đúng một yêu cầu hủy.
    const cancellations = api.post.mock.calls.filter(
      ([path]) => path.endsWith("/cancellations"),
    );

    expect(cancellations).toHaveLength(1);

    // Kiểm tra giao diện đã truy vấn lại Core.
    if (actor === "customer") {
      expect(api.get).toHaveBeenCalledTimes(2);
    } else {
      const lookups = api.post.mock.calls.filter(
        ([path]) => path === "/bookings/lookup",
      );

      expect(lookups).toHaveLength(2);
    }

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["seatmap", pending.showtimeId],
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["customer-bookings"],
    });
  },
);


it("completes checkout from 202 processing through payment ready, simulation, and confirmation", async () => {
  expect(api.defaults.timeout).toBe(8_000);
  const pending = dto({ status: "pending_payment", paymentRequired: true, bookingCode: code, tickets: [] });
  const confirmed = dto({ status: "confirmed", totalVnd: 160_000 });
  api.post
    .mockResolvedValueOnce(response(pending))
    .mockResolvedValueOnce(response({ status: "processing", paymentId: "payment-1" }))
    .mockResolvedValueOnce(response({ status: "pending", paymentId: "payment-1" }))
    .mockResolvedValueOnce(response({ status: "processing", paymentId: "payment-1" }))
    .mockResolvedValueOnce(response(confirmed));

  show(<CheckoutPage />);
  fillCheckout();

  fireEvent.click(await screen.findByRole("button", { name: "Thanh toán thành công" }));
  expect(await screen.findByText("Đang chuẩn bị giao dịch…")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra giao dịch" }));
  fireEvent.click(await screen.findByRole("button", { name: "Thanh toán thành công" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Đặt vé thành công" })).toBeVisible();
  expect(api.post).toHaveBeenCalledWith(
    "/bookings/booking-1/payments",
    undefined,
    { skipAuth: true, headers: { "X-Booking-Code": code }, timeout: 35_000 },
  );
  expect(api.post).toHaveBeenCalledWith(
    "/bookings/booking-1/payments/payment-1/simulations",
    { outcome: "succeeded" },
    { skipAuth: true, headers: { "X-Booking-Code": code }, timeout: 35_000 },
  );
});

it("shows an error alert and clears preparing state when checking payment fails with 503 PAYMENT_UNAVAILABLE", async () => {
  const pending = dto({ status: "pending_payment", paymentRequired: true, bookingCode: code, tickets: [] });
  api.post
    .mockResolvedValueOnce(response(pending))
    .mockResolvedValueOnce(response({ status: "processing", paymentId: "payment-1" }))
    .mockRejectedValueOnce({
      response: {
        status: 503,
        data: {
          message: "Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.",
          error: { code: "PAYMENT_UNAVAILABLE" },
        },
      },
    });

  show(<CheckoutPage />);
  fillCheckout();

  fireEvent.click(await screen.findByRole("button", { name: "Thanh toán thành công" }));
  expect(await screen.findByText("Đang chuẩn bị giao dịch…")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra giao dịch" }));
  expect(
    await screen.findByText("Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau."),
  ).toBeVisible();
  expect(screen.queryByText("Đang chuẩn bị giao dịch…")).toBeNull();
});

it.each([
  ["vi", 429, "PAYMENT_RETRY_COOLDOWN", "Tạo giao dịch", "Kiểm tra giao dịch",
    "Vui lòng đợi 30 giây trước khi kiểm tra lại giao dịch."],
  ["en", 429, "PAYMENT_RETRY_LIMIT", "Create transaction", "Check transaction",
    "This booking has reached its payment retry limit. Contact support or start a new booking."],
  ["en", 409, "PAYMENT_CONFLICT", "Create transaction", "Check transaction",
    "The payment transaction does not match this booking. Please contact support."],
  ["en", 503, "PAYMENT_UNAVAILABLE", "Create transaction", "Check transaction",
    "The payment service is temporarily unavailable. Please try again later."],
])("shows a localized payment error in %s for HTTP %i %s", async (language, status, code, create, check, message) => {
  await setLanguage(language);
  try {
    const booking = dto({ status: "pending_payment", paymentRequired: true, totalVnd: 160_000, tickets: [] });
    api.post.mockResolvedValueOnce(response({ paymentId: "attempt-1", status: "processing" }))
      .mockRejectedValueOnce({ response: { status, data: { error: { code } } } });
    show(<PaymentPanel booking={booking} showtimeId={booking.showtimeId} />);
    fireEvent.click(screen.getByRole("button", { name: create }));
    fireEvent.click(await screen.findByRole("button", { name: check }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/Đang chuẩn bị giao dịch|Preparing the transaction/)).toBeNull();
  } finally {
    act(() => setLanguage("vi"));
  }
});

it("blocks repeat requests and ignores a late payment response after expiry", async () => {
  const booking = dto({ status: "pending_payment", paymentRequired: true, totalVnd: 160_000, tickets: [] });
  const recovery = Promise.withResolvers();
  api.post.mockResolvedValueOnce(response({ paymentId: "attempt-1", status: "processing" }))
    .mockImplementationOnce(() => recovery.promise);
  api.get.mockResolvedValue(response({ ...booking, status: "expired" }));
  show(<PaymentPanel booking={booking} showtimeId={booking.showtimeId} />);
  fireEvent.click(screen.getByRole("button", { name: "Tạo giao dịch" }));
  const check = await screen.findByRole("button", { name: "Kiểm tra giao dịch" });
  fireEvent.click(check);
  fireEvent.click(check);
  expect(api.post).toHaveBeenCalledTimes(2);
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse(booking.expiresAt) + 1);
  try {
    await act(async () => recovery.resolve(response({ paymentId: "attempt-1", status: "pending" })));
    expect(await screen.findByText("Đã hết hạn")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mô phỏng thành công" })).toBeNull();
    expect(screen.queryByText("Đang chuẩn bị giao dịch…")).toBeNull();
    expect(api.post).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
  }
});

it.each([200, 404])(
  "looks up a Customer booking by order ID (%s)",
  async status => {
    const orderId =
      "00000000-0000-4000-8000-000000000123";

    fixture.session.user = {
      id: "customer-1",
      role: "customer",
    };

    api.get.mockImplementation(async path => {
      if (path === `/bookings/${orderId}`) {
        if (status === 404) {
          throw failure(404);
        }

        return response(dto({ id: orderId }));
      }

      return response({ items: [] });
    });

    show(<LookupPage />);

    fireEvent.change(
      screen.getByLabelText("Mã đặt chỗ"),
      { target: { value: orderId } }
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Tra cứu" })
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        `/bookings/${orderId}`,
        expect.objectContaining({
          signal: expect.anything(),
        })
      );
    });

    if (status === 200) {
      expect(
        await screen.findByRole("heading", {
          name: "Vé điện tử",
        })
      ).toBeVisible();
    } else {
      expect(
        await screen.findByRole("alert")
      ).toBeVisible();

      expect(
        screen.queryByRole("heading", {
          name: "Vé điện tử",
        })
      ).toBeNull();
    }

    expect(api.post).not.toHaveBeenCalled();
  }
);

it("requires login when looking up a Customer order ID", async () => {
  const orderId =
    "00000000-0000-4000-8000-000000000123";

  fixture.session.user = null;

  show(<LookupPage />);

  fireEvent.change(
    screen.getByLabelText("Mã đặt chỗ"),
    { target: { value: orderId } }
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Tra cứu" })
  );

  expect(
    await screen.findByRole("alert")
  ).toHaveTextContent(
    "Vui lòng đăng nhập để tra cứu bằng mã đơn hàng."
  );

  expect(api.post).not.toHaveBeenCalled();

  expect(api.get).not.toHaveBeenCalledWith(
    `/bookings/${orderId}`,
    expect.anything()
  );
});
