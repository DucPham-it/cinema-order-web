import { fireEvent, render, screen } from "@testing-library/react";
import QRCode from "qrcode";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TicketList } from "./ticket-list.jsx";

const qrToken = "K7M9Q3XA";
const ticket = { id: "ticket-1", seatLabel: "A1", status: "valid", qrToken };
const writeText = vi.fn();

beforeEach(() => {
  vi.spyOn(QRCode, "toDataURL").mockResolvedValue("data:image/png;base64,VEVTVA==");
  writeText.mockResolvedValue(undefined);
  vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  writeText.mockReset();
});

it("encodes the canonical API token and copies the displayed 4-4 token", async () => {
  render(<TicketList booking={{ status: "confirmed", tickets: [ticket] }} />);

  expect(await screen.findByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
  expect(QRCode.toDataURL).toHaveBeenCalledWith(qrToken, { width: 160, margin: 4 });
  expect(screen.getByText("K7M9-Q3XA")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Sao chép mã vé" }));
  expect(writeText).toHaveBeenCalledWith("K7M9-Q3XA");
  expect(await screen.findByRole("status")).toHaveTextContent("Đã sao chép mã vé");
});

it.each([
  ["pending_payment", "valid", qrToken],
  ["confirmed", "checked_in", qrToken],
  ["confirmed", "void", qrToken],
  ["confirmed", "valid", "K7M9-Q3XA"],
  ["confirmed", "valid", null],
])("hides the QR and copy action for booking %s with ticket %s", (status, ticketStatus, token) => {
  render(<TicketList booking={{ status, tickets: [{ ...ticket, status: ticketStatus, qrToken: token }] }} />);

  expect(QRCode.toDataURL).not.toHaveBeenCalled();
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.queryByText("K7M9-Q3XA")).toBeNull();
  expect(screen.queryByRole("button", { name: "Sao chép mã vé" })).toBeNull();
});
it("shows and copies the customer order ID", async () => {
  render(
    <TicketList
      booking={{
        id: "order-123",
        status: "confirmed",
        tickets: [ticket],
      }}
    />
  );

  expect(screen.getByLabelText("Mã đơn hàng"))
    .toHaveTextContent("order-123");

  expect(screen.queryByLabelText("Mã dùng để tra cứu đặt chỗ"))
    .toBeNull();

  fireEvent.click(
    screen.getByRole("button", {
      name: "Sao chép mã đơn hàng",
    })
  );

  expect(writeText).toHaveBeenCalledWith("order-123");

  expect(await screen.findByRole("status"))
    .toHaveTextContent("Đã sao chép mã đơn hàng.");
});

it("shows manual copy instructions when clipboard fails", async () => {
  writeText.mockRejectedValueOnce(
    new Error("Clipboard unavailable")
  );

  render(
    <TicketList
      booking={{
        id: "order-123",
        status: "confirmed",
        tickets: [ticket],
      }}
    />
  );

  fireEvent.click(
    screen.getByRole("button", {
      name: "Sao chép mã đơn hàng",
    })
  );

  expect(await screen.findByRole("status"))
    .toHaveTextContent(
      "Hãy chọn và sao chép mã đơn hàng ở trên."
    );
});