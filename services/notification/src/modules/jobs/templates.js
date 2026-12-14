import QRCode from "qrcode";

const actions = {
  verify_email: {
    subject: "Xác thực email Cinema",
    title: "Xác thực địa chỉ email",
    description: "Cảm ơn bạn đã đăng ký Cinema. Hãy xác thực email để đăng nhập và đặt vé.",
    button: "Xác thực email",
    lifetime: "24 giờ",
  },
  reset_password: {
    subject: "Đặt lại mật khẩu Cinema",
    title: "Đặt lại mật khẩu",
    description: "Cinema đã nhận yêu cầu đặt lại mật khẩu. Dùng liên kết dưới đây để chọn mật khẩu mới.",
    button: "Đặt mật khẩu mới",
    lifetime: "30 phút",
  },
};

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function layout(title, body) {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#f3f4f6;color:#202638;font:16px/1.5 Arial,sans-serif">
      <div style="max-width:540px;margin:0 auto;background:#fff;padding:24px">
        <div style="color:#ad293e;font-weight:bold;letter-spacing:3px">CINEMA</div>
        <h1 style="font-size:24px;line-height:1.25">${title}</h1>
        ${body}
      </div>
    </body></html>`;
}

function renderAction(action, to, url) {
  const { subject, title, description, button, lifetime } = action;
  const link = escapeHtml(url);
  const expiry = `Liên kết chỉ dùng được một lần, có hiệu lực trong ${lifetime} kể từ khi yêu cầu.`;
  const notice = "Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email và không chia sẻ liên kết.";
  return {
    to,
    subject,
    text: [title, description, button, url, expiry, notice].join("\n\n"),
    html: layout(title, `
      <p>${description}</p>
      <p><a href="${link}" style="display:inline-block;background:#ad293e;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:6px">${button}</a></p>
      <p>${expiry}</p>
      <p style="font-size:14px">Nếu nút trên không hoạt động, hãy sao chép liên kết này vào trình duyệt.<br>
      <a href="${link}" style="color:#ad293e;word-break:break-all">${link}</a></p>
      <p style="color:#515870;font-size:14px">${notice}</p>`),
  };
}

async function renderTickets(to, { bookingCode, tickets }) {
  const subject = "Vé điện tử Cinema";
  const instructions = "Khi vào rạp, hãy xuất trình mã QR hoặc đọc mã vé tương ứng với từng ghế.";
  const booking = bookingCode == null
    ? "Bạn có thể xem lại vé trong tài khoản Cinema."
    : `Mã đặt vé: ${bookingCode}`;
  const notice = "Mỗi vé chỉ dùng một lần. Hãy giữ kín mã vé và hình QR.";
  const parts = await Promise.all(tickets.map(async ({ qrToken, seatLabel }, index) => {
    const code = qrToken.slice(0, 4) + "-" + qrToken.slice(4);
    const cid = `ticket-${index + 1}@cinema`;
    const filename = `ve-${index + 1}.png`;
    const seat = escapeHtml(seatLabel);
    return {
      text: `Ghế ${seatLabel} · Mã vé ${code} · ${filename}`,
      html: `<tr>
        <td width="44%" style="border-top:1px dashed #afb5c2;padding:12px 0">
          <img src="cid:${cid}" alt="QR ghế ${seat}" width="160" style="display:block;width:100%;max-width:160px;height:auto">
        </td>
        <td style="border-top:1px dashed #afb5c2;padding:12px 0 12px 8px;word-break:break-word">
          <strong>Ghế ${seat}</strong><br>Mã vé<br>
          <strong style="font:700 18px monospace;white-space:nowrap">${escapeHtml(code)}</strong>
        </td></tr>`,
      attachment: {
        filename, cid, contentType: "image/png", contentDisposition: "inline",
        content: await QRCode.toBuffer(qrToken, { width: 320, errorCorrectionLevel: "M" }),
      },
    };
  }));
  return {
    to,
    subject,
    text: [subject, booking, instructions, ...parts.map((p) => p.text), notice].join("\n\n"),
    html: layout(subject, `<p style="word-break:break-all">${escapeHtml(booking)}</p>
      <p>${instructions}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${parts.map((p) => p.html).join("")}
      </table>
      <p style="color:#515870;font-size:14px">${notice}</p>`),
    attachments: parts.map((p) => p.attachment),
  };
}

export async function renderMail({ template, recipient, data }) {
  if (template === "ticket_issued") return renderTickets(recipient, data);
  if (!Object.hasOwn(actions, template)) throw new TypeError("Unknown notification template");
  return renderAction(actions[template], recipient, data.actionUrl);
}
