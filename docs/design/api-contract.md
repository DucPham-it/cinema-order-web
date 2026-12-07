# API Contract — Cinema Ticket Booking System

## 1. Quy ước chung và Kiến trúc giao tiếp

Hệ thống Cinema Ticket Booking gồm **1 Front-end SPA (React)** và **3 Dịch vụ RESTful API (Express 5, Node.js 22 LTS)** theo kiến trúc hướng dịch vụ (SOA):
- **Core API Service (`services/api`)**: Cổng nghiệp vụ chính quản lý tài khoản, danh mục, lịch chiếu, ghế, đặt vé, soát vé và báo cáo doanh thu. Base URL: `/api/v1` (Local: `http://localhost:3000/api/v1`, Cloud: qua Vercel rewrite hoặc Render HTTPS).
- **Payment Service (`services/payment`)**: Dịch vụ mô phỏng giao dịch thanh toán và hoàn tiền, phát webhook HMAC sang Core API. Base URL: `/api/v1` (Local: `http://localhost:3001/api/v1`).
- **Notification Service (`services/notification`)**: Dịch vụ nhận job gửi email xác thực tài khoản, kích hoạt nhân viên, reset mật khẩu và phát hành vé điện tử có mã QR qua SMTP/Resend. Base URL: `/api/v1` (Local: `http://localhost:3002/api/v1`).

### 1.1. Cấu trúc Response Envelope chuẩn

Mọi phản hồi JSON từ cả 3 dịch vụ theo envelope thống nhất (`packages/server/http.js`). Đây là contract đích, đối chiếu OpenAPI 3.1.0, version 0.2.0, commit [`e440e38`](https://github.com/DucPham-it/cinema-order-web/tree/e440e38ed1637c275552516afb4a09c7663f32d2/contracts); chưa phải bằng chứng endpoint đã triển khai:

**Phản hồi thành công (2xx):**
```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": { "accepted": true }
}
```

**Phản hồi lỗi (4xx / 5xx):**
```json
{
  "success": false,
  "statusCode": 409,
  "message": "Ghế đã được giữ hoặc không khả dụng",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": [
      { "field": "seatIds", "code": "CONFLICT" }
    ]
  },
  "requestId": "req_01HP8XYZ..."
}
```

**Quy ước schema và validation:**

- JSON dùng camelCase. ID theo UUID; date-time ISO 8601, thời điểm lưu UTC, lịch/ngày chiếu và báo cáo theo Asia/Ho_Chi_Minh. `date` là YYYY-MM-DD, giờ lọc HH:mm.
- `Có` nghĩa là trường phải xuất hiện. `Không` nghĩa là có thể bỏ trường. `null` chỉ hợp lệ khi kiểu cho phép null; không được đồng nhất nullable với optional. Các object request/response trong schema dưới đây không nhận trường ngoài khai báo. Với bảng lồng nhau, dấu `.` chỉ trường con, `[]` chỉ phần tử của mảng; không phải tên key JSON theo nghĩa đen.
- Tiền VND là số nguyên an toàn JSON, không dùng float; tổng booking/giá từ 0 đến 9.007.199.254.740.991; giao dịch Payment/refund > 0. Số doanh thu ròng có thể âm trong phạm vi integer an toàn theo schema báo cáo. Quantity nguyên dương int32; không cap số lượng combo nghiệp vụ.
- Phân trang mặc định page=1, pageSize=20, pageSize tối đa 100; suggestions riêng mặc định 5, tối đa 20. Danh sách hợp lệ không có dữ liệu trả 200, `items: []` và pagination tương ứng nếu endpoint có phân trang. Sort/filter theo từng API.
- Envelope thành công: `success=true`, `statusCode` bằng HTTP status cụ thể, `message` string 1–500 ký tự, `data` theo schema của endpoint; đủ bốn trường. HTTP 202 là accepted/processing, không mặc nhiên hoàn thành nghiệp vụ. Envelope lỗi dùng ErrorResponse. HTTP 400: JSON malformed; 401: xác thực không hợp lệ; 403: role/quyền không hợp lệ; 404: không tồn tại hoặc sai owner/scope theo endpoint; 409: xung đột nghiệp vụ; 413: body quá lớn; 422: dữ liệu không hợp lệ; 429: vượt rate limit; 500: lỗi hệ thống generic; 503: tạm không khả dụng theo API có khai báo. Không lộ stack/SQL/secret. `X-Request-Id` xuyên service.
- Các JSON ví dụ là fixture minh họa, không phải token/ID thật hay toàn bộ schema. Schema bảng dưới bổ sung tất cả trường và constraint của OpenAPI; rule nghiệp vụ trong từng API có thể chặt hơn validation JSON Schema.

**Shared Schemas (định nghĩa dùng chung tại mục 1.1):**

<a id="schema-errorresponse"></a>

**`ErrorResponse`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `success` | `boolean` | Có | Cố định `false` |
| `statusCode` | `integer` | Có | 400–599 |
| `message` | `string` | Có | 1–500 ký tự |
| `error` | `object` | Có | Không nhận trường ngoài schema |
| `error.code` | `string` | Có | 1–80 ký tự |
| `error.details` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `error.details[].field` | `string` | Không | 1–200 ký tự |
| `error.details[].code` | `string` | Không | 1–80 ký tự |
| `requestId` | `string` | Có | 1–128 ký tự |

<a id="schema-pagination"></a>

**`Pagination`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `page` | `integer` | Có | 1–1.000.000 |
| `pageSize` | `integer` | Có | 1–100 |
| `total` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-user"></a>

**`User`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `fullName` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `emailVerified` | `boolean` | Có | — |
| `disabled` | `boolean` | Có | — |

<a id="schema-showtime"></a>

**`Showtime`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `movieId` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `endsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `status` | `string` | Có | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |

<a id="schema-hold"></a>

**`Hold`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `holdToken` | `string hoặc null` | Có | 32–512 ký tự nếu không null |

<a id="schema-contact"></a>

**`Contact`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string` | Có | Pattern `^\+?[0-9]{8,15}$` |

<a id="schema-bookedseat"></a>

**`BookedSeat`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-bookedcombo"></a>

**`BookedCombo`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `comboId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–200 ký tự |
| `unitPriceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `quantity` | `integer` | Có | 1–2.147.483.647 |

<a id="schema-ticket"></a>

**`Ticket`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `qrToken` | `string hoặc null` | Có | canonical 8 ký tự hoặc null |

<a id="schema-bookingsummary"></a>

**`BookingSummary`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

<a id="schema-reportmetrics"></a>

**`ReportMetrics`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

<a id="schema-bookingdetail"></a>

**`BookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-guestbookingdetail"></a>

**`GuestBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-operationsbookingdetail"></a>

**`OperationsBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: `object`; tối thiểu 0, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `tickets[].id` | `string` | Có | UUID |
| `tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
| `tickets[].status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-reportrow"></a>

**`ReportRow`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupKey` | `string` | Có | 1–128 ký tự |
| `label` | `string` | Có | 1–200 ký tự |
| `movieId` | `string hoặc null` | Có | UUID nếu không null |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `date` | `string hoặc null` | Có | ISO date YYYY-MM-DD nếu không null |
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

### 1.2. Cơ chế Định danh, Xác thực & Phân quyền

| Loại Header / Cookie | Tên gọi | Phạm vi sử dụng | Ý nghĩa & Quy tắc bảo mật |
|---|---|---|---|
| **Access Token** | `Authorization: Bearer <jwt>` | Khách hàng đã đăng nhập, Nhân viên, Quản lý, Admin | JWT HS256, hạn 15 phút, chỉ lưu trong bộ nhớ (memory) của client, không lưu `localStorage`. |
| **Refresh Cookie** | `Cookie: refresh_token=<string>` | `/auth/refresh`, `/auth/logout` | Chuỗi ngẫu nhiên 32 byte băm SHA-256 lưu DB, thuộc tính `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Yêu cầu kiểm tra header `Origin`. Family hạn tuyệt đối 7 ngày, xoay vòng không gia hạn, thu hồi cả family nếu reuse. |
| **Guest Session** | `X-Guest-Session: <uuid>` | `POST /showtimes/{id}/holds` | Bắt buộc với Guest khi tạo hold, UUID ngẫu nhiên theo tab; không thay thế credential holdToken. Dùng để chống giữ ghế ảo và gắn định danh actor cho phiên giữ. |
| **Guest Hold Token** | `X-Hold-Token: <token>` | `DELETE/PATCH /holds/{id}`, `POST /bookings` | Token bảo mật 43 ký tự sinh bằng HMAC-SHA256 theo phiên bản khóa tại Core, cấp cho Guest khi giữ ghế. Bắt buộc gửi kèm để chứng minh quyền sở hữu phiên giữ khi đổi/nhả ghế hoặc tạo đơn. |
| **Guest Booking Code** | `X-Booking-Code: <token>` | `POST .../payments`, `POST .../payments/{paymentId}/simulations`, `POST .../cancellations`; tra cứu qua body `POST /bookings/lookup` | Mã đặt chỗ bí mật sinh bằng HMAC-SHA256 cấp cho Guest sau khi tạo đơn. Bắt buộc gửi qua header khi thao tác thanh toán/hủy hoặc gửi qua body khi tra cứu. |
| **Idempotency Key** | `Idempotency-Key: <key>` | Các thao tác nhạy cảm: Tạo hold, tạo booking, tạo payment, refund, notification, hủy vé | Chuỗi 1..128 ký tự `[A-Za-z0-9._:-]`. Hệ thống băm canonical request hash; nếu cùng key và cùng hash thì trả lại kết quả cũ (replay an toàn), nếu cùng key khác payload thì trả `409 IDEMPOTENCY_MISMATCH`. |
| **Service API Key** | `X-API-Key: <key>` | Giao tiếp nội bộ giữa 3 dịch vụ | Khóa bí mật tĩnh cấu hình qua biến môi trường, so sánh an toàn thời gian (`timingSafeEqual`). |
| **Service Token** | `Authorization: Bearer <ed25519_jwt>` | Core → Payment / Notification; Payment → Core webhook | Token JWT ký bằng Ed25519 (EdDSA), hạn 60 giây, kiểm tra `aud`, `iss`, `scope`, chữ ký, thời hạn chặt chẽ; gửi cùng X-API-Key, webhook còn cần chữ ký và timestamp. |
| **Webhook Signature** | `X-Webhook-Signature`, `X-Webhook-Timestamp` | Payment → Core webhook | Ký HMAC-SHA256 dạng hex trên timestamp ASCII + dấu `.` + raw body bytes bằng secret riêng. Thời gian timestamp không được lệch quá 300 giây (chống tấn công phát lại - replay attack). |


**Quy tắc áp dụng:**

- JWT người dùng: ký HS256, kiểm chữ ký/algorithm whitelist, iss/aud/exp/auth_version; role, rạp, trạng thái tài khoản hiện hành được kiểm tại Core. FE chỉ lưu access token trong memory; refresh/logout qua same-origin, Origin đúng WEB_ORIGIN. Logout thu hồi refresh family nhưng access JWT cũ có thể còn hiệu lực đến exp (tối đa 15 phút).
- Header `Authorization` là Service JWT EdDSA ở các API nội bộ, không phải access JWT người dùng. Xác minh X-API-Key timing-safe; webhook kiểm thêm chữ ký raw body và timestamp, tối đa lệch 300 giây. Browser không gọi Payment/Notification trực tiếp.
- Guest holdToken và bookingCode giữ mã HMAC-SHA256 43 ký tự base64url (API opaque 32–512) và SHA-256 hash như cũ. Ticket response/Notification request chỉ dùng qrToken canonical 8 ký tự từ HMAC-SHA256 40 bit UUID/version/nonce, lưu HMAC lookup hash bằng CORE_QR_LOOKUP_KEY độc lập. **POST /ticket-check-ins nhận input thô 8–64 ký tự** (có thể chữ thường, dấu gạch, whitespace), server uppercase/xóa `-` và whitespace rồi validate canonical; không lưu raw credential. Rotate giữ khóa cũ khi còn credential cần tái tạo. Customer không nhận Guest holdToken/bookingCode; QR chỉ trả khi hợp lệ. Token verify/reset/activation và refresh dùng ngẫu nhiên, khác cơ chế HMAC này. Xem Database Contract mục 3.2 để triển khai helper, keyring và outbox mã hóa email action token.
- Idempotency: auth trước replay; scope actor/operation/resource, canonical hash gồm method/path/resource/payload chuẩn hóa; replay giữ status/DTO/credential gốc. Cùng key khác hash 409; giữ metadata Core 7 ngày sau terminal; identity kinh tế và dedup event vẫn giữ độc lập. Không log credential/hash/key; các endpoint tra cứu/ghế/dữ liệu nhạy cảm dùng no-store theo contract.
- Nguồn chuẩn machine-readable: [Core OpenAPI](../../contracts/openapi.core.json), [Payment OpenAPI](../../contracts/openapi.payment.json), [Notification OpenAPI](../../contracts/openapi.notification.json), [Database Contract](database-contract.md). Shared Zod và generator sẽ triển khai theo kế hoạch tuần 2; tài liệu này diễn giải contract hiện có, không tạo contract mới.

---

## 2. Phân hệ Xác thực & Quản lý Người dùng (Auth & Users)

### POST `/api/v1/auth/register`

* **Chức năng:** Đăng ký
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |
| `fullName` | `string` | Có | 1–100 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123",
  "fullName": "Nguyễn Linh"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer được đăng ký; chuẩn hóa email bằng lower/trim và băm mật khẩu bcrypt.
- Email trùng vẫn trả 202, không đổi role/password của tài khoản hiện có.
- Tạo token verify_email 24 giờ và outbox trong cùng transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/email-verifications`

* **Chức năng:** Xác thực email
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token verify_email dùng một lần trong 24 giờ; khóa token/user và cập nhật email_verified_at.
- Không dùng endpoint này để kích hoạt Staff/Manager.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `verified` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "verified": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/email-verification-requests`

* **Chức năng:** Yêu cầu gửi lại email xác thực
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho Customer chưa verify, token mới 24 giờ vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-reset-requests`

* **Chức năng:** Yêu cầu đặt lại mật khẩu
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho user đã verify và không khóa.
- Token mới 30 phút vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-resets`

* **Chức năng:** Đổi mật khẩu bằng token một lần
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-pass-456"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token reset_password 30 phút, dùng một lần.
- Cập nhật mật khẩu bcrypt, tăng auth_version, thu hồi mọi refresh family và vô hiệu token reset cũ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `updated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "updated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/login`

* **Chức năng:** Đăng nhập và set cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | 1–1.024 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Sai email/password trả 401; đúng password nhưng chưa verify hoặc disabled trả 403.
- Access JWT HS256 15 phút, kiểm iss/aud/exp/auth_version; mỗi request bảo vệ kiểm role/scope/disabled/version hiện hành trong DB.
- Refresh token lưu hash, family 7 ngày; cookie Secure HttpOnly SameSite Strict.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–4.096 ký tự |
| `expiresIn` | `integer` | Có | Cố định `900` |
| `user` | [`User`](#schema-user) | Có | Object theo schema dùng chung |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token",
    "expiresIn": 900,
    "user": {
      "id": "00000000-0000-4000-8000-000000000001",
      "fullName": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000",
      "role": "customer",
      "cinemaId": null,
      "emailVerified": true,
      "disabled": false
    }
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Sai thông tin đăng nhập
- **HTTP `403`**: Tài khoản chưa kích hoạt hoặc bị khóa
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/refresh`

* **Chức năng:** Xoay cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN.
- Rotate refresh token trong transaction; reuse thu hồi toàn family và trả 401.
- TTL tuyệt đối của family 7 ngày, không gia hạn khi rotate.
- User disabled/unverified trả 401.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–500 ký tự |
| `expiresIn` | `integer` | Có | 0–2.147.483.647 |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

Cookie ví dụ dùng Max-Age=604800; khi rotate thực tế giữ TTL tuyệt đối của family, không gia hạn thêm 7 ngày.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token_2",
    "expiresIn": 900
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/logout`

* **Chức năng:** Thu hồi phiên và xóa cookie
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN; thu hồi refresh family, xóa cookie; client xóa access token trong memory.
- Access token cũ có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version và trạng thái/quyền hiện hành.
- Không yêu cầu JWT cũ trả 401 ngay chỉ vì logout.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `loggedOut` | `boolean` | Có | — |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "loggedOut": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/me`

* **Chức năng:** Đọc hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ chính chủ; fullName/email/phone dùng autofill; không trả hash hoặc token.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/me`

* **Chức năng:** Cập nhật hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `fullName` | `string` | Có | 1–100 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "fullName": "Nguyễn Linh",
  "phone": "0900000000"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ sửa fullName và phone.
- Phone hồ sơ nullable, nhưng checkout bắt buộc có phone.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/admin/users`

* **Chức năng:** Danh sách tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `role` | `query` | `string` | Không | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; filter role/cinemaId, sort created_at DESC,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`User`](#schema-user); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000002",
        "fullName": "Nhân viên",
        "email": "staff@example.test",
        "phone": null,
        "role": "staff",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "emailVerified": false,
        "disabled": false
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/users`

* **Chức năng:** Tạo Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `fullName` | `string` | Có | 1–100 ký tự |
| `role` | `string` | Có | Enum: `staff`, `manager` |
| `cinemaId` | `string` | Có | UUID |
| `phone` | `string hoặc null` | Không | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Admin tạo Staff/Manager đúng rạp active; email unique, password hash ngẫu nhiên không tiết lộ; email_verified_at null.
- Token activate_staff 24 giờ và outbox trong transaction; không trả mật khẩu hoặc token kích hoạt.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "staff",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": false,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EMAIL_ALREADY_EXISTS, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EMAIL_ALREADY_EXISTS`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EMAIL_ALREADY_EXISTS` | Email đã tồn tại khi Admin tạo nhân viên. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### PUT `/api/v1/admin/users/{userId}/access`

* **Chức năng:** Thay quyền và phạm vi rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `disabled` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "role": "manager",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "disabled": false
}
```

**Quy tắc xử lý nghiệp vụ:**

- Customer/Admin không chuyển role; Staff và Manager được chuyển qua lại, rạp phải active.
- Customer/Admin có cinemaId null; không khóa admin active cuối cùng.
- Đổi role/rạp/disabled làm auth_version tăng và thu hồi refresh.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "manager",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ROLE_TRANSITION_NOT_ALLOWED, LAST_ADMIN, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ROLE_TRANSITION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ROLE_TRANSITION_NOT_ALLOWED`, `LAST_ADMIN`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ROLE_TRANSITION_NOT_ALLOWED` | Đổi role ngoài các chuyển đổi được phép. |
  | `LAST_ADMIN` | Thao tác làm mất Admin active cuối cùng. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### POST `/api/v1/auth/staff-activations`

* **Chức năng:** Kích hoạt Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-staff-pass"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token activate_staff lưu hash, hạn 24 giờ, dùng một lần.
- Chỉ Staff/Manager chưa verify, rạp active, không khóa.
- Đặt mật khẩu và xác minh email atomic; không tự login.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `activated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "activated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED, ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`, `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

### POST `/api/v1/admin/users/{userId}/activation-requests`

* **Chức năng:** Gửi lại lời mời kích hoạt
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Staff/Manager chưa verify, không khóa, rạp active.
- Vô hiệu token cũ và phát token mới 24 giờ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ACCOUNT_NOT_ACTIVATABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

## 3. Phân hệ Danh mục & Lịch chiếu Công khai (Public Catalog & Showtimes)

### GET `/api/v1/movies`

* **Chức năng:** Tìm kiếm, lọc và phân trang phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Không | Sau trim tối đa 100 ký tự theo quy tắc nghiệp vụ |
| `genreId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `coming_soon`, `now_showing` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q trim tối đa 100 ký tự theo quy tắc nghiệp vụ; tìm contains ILIKE, escape wildcard.
- Loại phim archived; các filter kết hợp AND; sort title,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–200 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "posterUrl": "https://example.test/poster.jpg",
        "status": "now_showing"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/suggestions`

* **Chức năng:** Autocomplete tên phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Có | 1–100 ký tự |
| `pageSize` | `query` | `integer` | Không | 1–20; mặc định 5 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q sau trim không rỗng; dùng cùng cách tìm kiếm với movies, sort title,id, tối đa 20 kết quả.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời"
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/{movieId}`

* **Chức năng:** Chi tiết phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không trả phim archived; UUID sai định dạng trả 422, không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "durationMinutes": 100,
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "posterUrl": "https://example.test/poster.jpg",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "ageRating": "P",
    "status": "now_showing"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/genres`

* **Chức năng:** Thể loại để lọc
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Sort name,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas`

* **Chức năng:** Danh sách cụm rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ rạp active; sort name,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–200 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes`

* **Chức năng:** Lọc suất mở bán theo phim, rạp, ngày, định dạng và giờ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `query` | `string` | Không | UUID |
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `format` | `query` | `string` | Không | Enum: `2D`, `3D`, `IMAX` |
| `fromTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `toTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất on_sale, startsAt > now, rạp/phòng active, phim không archived.
- Filter AND; fromTime/toTime cần date, fromTime < toTime.
- Khoảng [fromTime,toTime) theo giờ Việt Nam, mặc định cả ngày; sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}`

* **Chức năng:** Thông tin suất
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất đang bán như public list; quá giờ hoặc đóng bán trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}/seats`

* **Chức năng:** Sơ đồ và trạng thái ghế để polling
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Trả snapshot đầy đủ, sort rowLabel/segmentNo/seatNumber.
- Ghế held hết hạn được coi là available; priceVnd null nghĩa là thiếu rule, khác giá 0.
- Không lộ chủ giữ ghế; polling 3 giây và no-store.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `showtimeId` | `string` | Có | UUID |
| `seats` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `seats[].id` | `string` | Có | UUID |
| `seats[].label` | `string` | Có | 1–500 ký tự |
| `seats[].rowLabel` | `string` | Có | 1–500 ký tự |
| `seats[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `seats[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `seats[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `seats[].status` | `string` | Có | Enum: `available`, `held`, `sold` |
| `seats[].x` | `integer` | Có | 0–2.147.483.647 |
| `seats[].y` | `integer` | Có | 0–2.147.483.647 |
| `seats[].priceVnd` | `integer hoặc null` | Có | 0–9.007.199.254.740.991 nếu không null |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seats": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "label": "A1",
        "rowLabel": "A",
        "seatNumber": 1,
        "segmentNo": 1,
        "kind": "standard",
        "status": "available",
        "x": 1,
        "y": 1,
        "priceVnd": 95000
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas/{cinemaId}/combos`

* **Chức năng:** Combo được bán tại rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active, chỉ combo active thuộc rạp, giá >= 0; sort name,id.
- Rạp inactive trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 4. Phân hệ Đặt vé, Giữ ghế & Soát vé (Booking, Seat Holds & Tickets)

### POST `/api/v1/showtimes/{showtimeId}/holds`

* **Chức năng:** Giữ ghế và cấp holdToken cho guest
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Guest / Customer`
* **Xác thực thực tế:** Customer: access JWT; Guest: không cần JWT nhưng bắt buộc `X-Guest-Session` UUID và Idempotency-Key. Session không thay holdToken.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |
| `X-Guest-Session` | `header` | `string` | Có với Guest | UUID; không phải credential sở hữu hold |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000007"
  ]
}
```

**Quy tắc xử lý nghiệp vụ:**

- Guest bắt buộc X-Guest-Session UUID per tab; Customer dùng JWT.
- Session không phải credential xác thực hold.
- Tối đa một hold active hoặc booking pending còn hạn trên mỗi actor/suất, rate limit theo IP/actor.
- Idempotency-Key theo actor/suất.
- Khóa showtime trước khi ghi kho; giải phóng stale, chỉ on_sale trước start, 1–8 vị trí unique cùng suất, đủ giá (0 hợp lệ).
- Chặn ghế lẻ mới chỉ ở giữa hai vị trí không khả dụng cùng segment, không chặn mép; ghế đôi tính một vị trí.
- TTL=min(now+5 phút, startsAt), version=1.
- Guest holdToken opaque, Customer null.
- HMAC-SHA256 theo purpose hold, UUID và credential_key_version; lưu SHA-256 hash, replay tái tạo đúng mã dù rotate active key.
- Chỉ trả token cho caller chứng minh yêu cầu tạo ban đầu bằng guest session và cùng key/hash; thao tác sau cần holdToken.
- Không đưa guest session/key vào URL hoặc log; lấy DB clock_timestamp() sau khi có lock để kiểm hết hạn.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Hold`](#schema-hold) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000007"
    ],
    "version": 1,
    "expiresAt": "2026-12-20T10:05:00Z",
    "holdToken": "hold_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SEAT_UNAVAILABLE, ORPHAN_SEAT, HOLD_ALREADY_ACTIVE, SHOWTIME_NOT_BOOKABLE, PRICE_UNAVAILABLE, IDEMPOTENCY_MISMATCH
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `HOLD_ALREADY_ACTIVE`, `SHOWTIME_NOT_BOOKABLE`, `PRICE_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `HOLD_ALREADY_ACTIVE` | Actor đã có hold active hoặc booking pending còn hạn trên suất. |
  | `SHOWTIME_NOT_BOOKABLE` | Suất không đủ điều kiện đặt (không on_sale hoặc đã đến giờ chiếu). |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |


---

### DELETE `/api/v1/holds/{holdId}`

* **Chức năng:** Giải phóng phiên giữ chưa tạo đơn
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; hold active chưa booking thì nhả đúng ghế; released/expired trả trạng thái terminal; converted trả 409.
- Lấy DB clock_timestamp() sau khi có lock.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `released`, `expired` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "status": "released"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_CONVERTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_CONVERTED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_CONVERTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_CONVERTED` | Hold đã chuyển thành booking. |


---

### PATCH `/api/v1/holds/{holdId}`

* **Chức năng:** Đổi ghế atomic
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `expectedVersion` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000008"
  ],
  "expectedVersion": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; khóa showtime → hold → kho; hold active chưa booking và còn hạn.
- Cùng danh sách no-op 200; khác danh sách mà expectedVersion stale trả 409.
- Kiểm toàn bộ danh sách ghế dự kiến, ghế lẻ mới ở giữa; đổi atomic, version+1, giữ ID/TTL và token.
- Lỗi rollback giữ ghế cũ còn hiệu lực; không hồi sinh hold hết hạn.
- Kiểm clock_timestamp() sau khi có lock; không dùng hold.version làm credential key version.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000008"
    ],
    "version": 2,
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, SEAT_UNAVAILABLE, ORPHAN_SEAT, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings`

* **Chức năng:** Tạo đơn và chốt giá
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `holdId` | `string` | Có | UUID |
| `holdVersion` | `integer` | Có | 1–2.147.483.647 |
| `combos` | `array` | Không | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `combos[].comboId` | `string` | Có | UUID |
| `combos[].quantity` | `integer` | Có | 1–2.147.483.647 |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |

*Ví dụ payload gửi lên:*
```json
{
  "holdId": "00000000-0000-4000-8000-000000000011",
  "holdVersion": 1,
  "combos": [
    {
      "comboId": "00000000-0000-4000-8000-000000000010",
      "quantity": 1
    }
  ],
  "contact": {
    "name": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000"
  }
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/hold/kho, holdVersion khớp, hold active còn hạn.
- Contact đủ, combos optional mặc định [], comboId unique, quantity nguyên dương int32, combo active đúng rạp, tổng <= MAX_SAFE_INTEGER.
- Chốt snapshot giá server; hold converted.
- Tổng > 0: pending_payment, paymentRequired=true, expiresAt bằng hold expiry, ghế held gắn booking.
- Tổng = 0: confirmed/paymentRequired=false, ghế sold, phát QR và outbox atomic, không gọi Payment.
- Guest có bookingCode, Customer null; replay 7 ngày sau terminal trả kết quả tạo.
- FE xác nhận tổng mới trước payment.
- Lấy clock_timestamp() sau khi lock.
- Booking code/QR dùng HMAC purpose booking/ticket, UUID và key version; replay tái tạo credential theo version đã lưu.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed` |
| `paymentRequired` | `boolean` | Có | — |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789",
    "status": "pending_payment",
    "paymentRequired": true,
    "totalVnd": 160000,
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "expiresAt": "2026-12-20T10:05:00Z",
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "tickets": []
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, IDEMPOTENCY_MISMATCH, COMBO_UNAVAILABLE, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `IDEMPOTENCY_MISMATCH`, `COMBO_UNAVAILABLE`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `COMBO_UNAVAILABLE` | Combo không active hoặc không thuộc rạp của suất. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings/lookup`

* **Chức năng:** Tra cứu guest bằng mã trong body
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public + mã guest`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `bookingCode` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ đơn Guest có user_id null, tra SHA-256 hash của booking code bằng index; mã sai trả 404.
- Mask contact, no-store và rate limit.
- Chỉ trả `qrToken` nếu booking `confirmed` và vé `valid`; vé `checked_in`/`void` trả `null`. Ở màn tra cứu/chi tiết vé **được phép xem**, frontend hiển thị QR và đúng `qrToken` dạng văn bản có thể sao chép từ response; không phát credential mới hoặc để lộ mã ngoài phạm vi quyền.
- Tái tạo mã vé HMAC theo ticket UUID/key version/`qr_nonce`, trả canonical đúng 8 ký tự hoặc null theo trạng thái; không trả hash/version/nonce.
- Thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`GuestBookingDetail`](#schema-guestbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### GET `/api/v1/me/bookings`

* **Chức năng:** Lịch sử vé của tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ booking của Customer chính chủ; sort createdAt DESC,id; không gộp đơn Guest vào lịch sử.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn của chính chủ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer chính chủ; sai chủ trả 404.
- QR chỉ valid + confirmed; checked_in/void trả null.
- Pending quá hạn chuyển terminal.
- Tái tạo QR HMAC theo ticket ID/key version; không trả hash/version, thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`BookingDetail`](#schema-bookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### POST `/api/v1/bookings/{bookingId}/payments`

* **Chức năng:** Khởi tạo một lần thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- paymentId ở API Core là attempt UUID; không nhận amount từ FE.
- Auth/replay trước state; chỉ pending_payment, total>0, còn hạn; một attempt/booking.
- Tạo attempt/outbox atomic, gọi Payment ngoài transaction; attemptRef/key ổn định. 201 pending; 202 khi kết quả transport chưa rõ, retry cùng key, không tạo attempt mới.
- Free/terminal trả 409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `pending` |
| `checkoutPath` | `string` | Có | 1–512 ký tự |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "pending",
    "checkoutPath": "/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, IDEMPOTENCY_MISMATCH, PAYMENT_ALREADY_PENDING
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `IDEMPOTENCY_MISMATCH`, `PAYMENT_ALREADY_PENDING`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `PAYMENT_ALREADY_PENDING` | Đã có payment attempt pending, không tạo attempt khác. |


---

### POST `/api/v1/bookings/{bookingId}/payments/{paymentId}/simulations`

* **Chức năng:** Mô phỏng thao tác cổng thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code · demo only`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Core attempt ID phải thuộc booking và đã có external payment ID; chỉ DEMO_PAYMENT_ENABLED.
- Cùng outcome replay 202, khác outcome 409.
- Timeout retry transport, không tạo attempt mới; chỉ callback đã xác minh mới xác nhận booking.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, PAYMENT_NOT_READY, PAYMENT_OUTCOME_CONFLICT
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `PAYMENT_NOT_READY`, `PAYMENT_OUTCOME_CONFLICT`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `PAYMENT_NOT_READY` | Payment chưa có external ID cần thiết để mô phỏng. |
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |


---

### POST `/api/v1/bookings/{bookingId}/cancellations`

* **Chức năng:** Hủy đơn theo chính sách
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ghế ngay 200; success đến sau hoàn late_payment.
- Confirmed: ít nhất 120 phút trước start, chưa vé checked_in, void toàn bộ vé.
- Free total=0: cancelled và nhả ngay 200, không Payment.
- Paid: cancellation_pending + full refund outbox, trả 202; chỉ refund success mới cancelled và nhả ghế sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund nữa.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

### POST `/api/v1/ticket-check-ins`

* **Chức năng:** Soát vé tại rạp bằng biểu mẫu nhập hoặc dán `qrToken` có sẵn trên vé điện tử QR
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `qrToken` | `string` (input thô) | Có | Dài 8–64 ký tự, có thể chữ thường, dấu gạch `-` và whitespace; server uppercase/xóa `-`/whitespace rồi validate `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}# API Contract — Cinema Ticket Booking System

## 1. Quy ước chung và Kiến trúc giao tiếp

Hệ thống Cinema Ticket Booking gồm **1 Front-end SPA (React)** và **3 Dịch vụ RESTful API (Express 5, Node.js 22 LTS)** theo kiến trúc hướng dịch vụ (SOA):
- **Core API Service (`services/api`)**: Cổng nghiệp vụ chính quản lý tài khoản, danh mục, lịch chiếu, ghế, đặt vé, soát vé và báo cáo doanh thu. Base URL: `/api/v1` (Local: `http://localhost:3000/api/v1`, Cloud: qua Vercel rewrite hoặc Render HTTPS).
- **Payment Service (`services/payment`)**: Dịch vụ mô phỏng giao dịch thanh toán và hoàn tiền, phát webhook HMAC sang Core API. Base URL: `/api/v1` (Local: `http://localhost:3001/api/v1`).
- **Notification Service (`services/notification`)**: Dịch vụ nhận job gửi email xác thực tài khoản, kích hoạt nhân viên, reset mật khẩu và phát hành vé điện tử có mã QR qua SMTP/Resend. Base URL: `/api/v1` (Local: `http://localhost:3002/api/v1`).

### 1.1. Cấu trúc Response Envelope chuẩn

Mọi phản hồi JSON từ cả 3 dịch vụ theo envelope thống nhất (`packages/server/http.js`). Đây là contract đích, đối chiếu OpenAPI 3.1.0, version 0.2.0, commit [`e440e38`](https://github.com/DucPham-it/cinema-order-web/tree/e440e38ed1637c275552516afb4a09c7663f32d2/contracts); chưa phải bằng chứng endpoint đã triển khai:

**Phản hồi thành công (2xx):**
```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": { "accepted": true }
}
```

**Phản hồi lỗi (4xx / 5xx):**
```json
{
  "success": false,
  "statusCode": 409,
  "message": "Ghế đã được giữ hoặc không khả dụng",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": [
      { "field": "seatIds", "code": "CONFLICT" }
    ]
  },
  "requestId": "req_01HP8XYZ..."
}
```

**Quy ước schema và validation:**

- JSON dùng camelCase. ID theo UUID; date-time ISO 8601, thời điểm lưu UTC, lịch/ngày chiếu và báo cáo theo Asia/Ho_Chi_Minh. `date` là YYYY-MM-DD, giờ lọc HH:mm.
- `Có` nghĩa là trường phải xuất hiện. `Không` nghĩa là có thể bỏ trường. `null` chỉ hợp lệ khi kiểu cho phép null; không được đồng nhất nullable với optional. Các object request/response trong schema dưới đây không nhận trường ngoài khai báo. Với bảng lồng nhau, dấu `.` chỉ trường con, `[]` chỉ phần tử của mảng; không phải tên key JSON theo nghĩa đen.
- Tiền VND là số nguyên an toàn JSON, không dùng float; tổng booking/giá từ 0 đến 9.007.199.254.740.991; giao dịch Payment/refund > 0. Số doanh thu ròng có thể âm trong phạm vi integer an toàn theo schema báo cáo. Quantity nguyên dương int32; không cap số lượng combo nghiệp vụ.
- Phân trang mặc định page=1, pageSize=20, pageSize tối đa 100; suggestions riêng mặc định 5, tối đa 20. Danh sách hợp lệ không có dữ liệu trả 200, `items: []` và pagination tương ứng nếu endpoint có phân trang. Sort/filter theo từng API.
- Envelope thành công: `success=true`, `statusCode` bằng HTTP status cụ thể, `message` string 1–500 ký tự, `data` theo schema của endpoint; đủ bốn trường. HTTP 202 là accepted/processing, không mặc nhiên hoàn thành nghiệp vụ. Envelope lỗi dùng ErrorResponse. HTTP 400: JSON malformed; 401: xác thực không hợp lệ; 403: role/quyền không hợp lệ; 404: không tồn tại hoặc sai owner/scope theo endpoint; 409: xung đột nghiệp vụ; 413: body quá lớn; 422: dữ liệu không hợp lệ; 429: vượt rate limit; 500: lỗi hệ thống generic; 503: tạm không khả dụng theo API có khai báo. Không lộ stack/SQL/secret. `X-Request-Id` xuyên service.
- Các JSON ví dụ là fixture minh họa, không phải token/ID thật hay toàn bộ schema. Schema bảng dưới bổ sung tất cả trường và constraint của OpenAPI; rule nghiệp vụ trong từng API có thể chặt hơn validation JSON Schema.

**Shared Schemas (định nghĩa dùng chung tại mục 1.1):**

<a id="schema-errorresponse"></a>

**`ErrorResponse`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `success` | `boolean` | Có | Cố định `false` |
| `statusCode` | `integer` | Có | 400–599 |
| `message` | `string` | Có | 1–500 ký tự |
| `error` | `object` | Có | Không nhận trường ngoài schema |
| `error.code` | `string` | Có | 1–80 ký tự |
| `error.details` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `error.details[].field` | `string` | Không | 1–200 ký tự |
| `error.details[].code` | `string` | Không | 1–80 ký tự |
| `requestId` | `string` | Có | 1–128 ký tự |

<a id="schema-pagination"></a>

**`Pagination`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `page` | `integer` | Có | 1–1.000.000 |
| `pageSize` | `integer` | Có | 1–100 |
| `total` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-user"></a>

**`User`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `fullName` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `emailVerified` | `boolean` | Có | — |
| `disabled` | `boolean` | Có | — |

<a id="schema-showtime"></a>

**`Showtime`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `movieId` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `endsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `status` | `string` | Có | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |

<a id="schema-hold"></a>

**`Hold`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `holdToken` | `string hoặc null` | Có | 32–512 ký tự nếu không null |

<a id="schema-contact"></a>

**`Contact`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string` | Có | Pattern `^\+?[0-9]{8,15}$` |

<a id="schema-bookedseat"></a>

**`BookedSeat`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-bookedcombo"></a>

**`BookedCombo`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `comboId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–200 ký tự |
| `unitPriceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `quantity` | `integer` | Có | 1–2.147.483.647 |

<a id="schema-ticket"></a>

**`Ticket`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `qrToken` | `string hoặc null` | Có | canonical 8 ký tự hoặc null |

<a id="schema-bookingsummary"></a>

**`BookingSummary`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

<a id="schema-reportmetrics"></a>

**`ReportMetrics`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

<a id="schema-bookingdetail"></a>

**`BookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-guestbookingdetail"></a>

**`GuestBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-operationsbookingdetail"></a>

**`OperationsBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: `object`; tối thiểu 0, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `tickets[].id` | `string` | Có | UUID |
| `tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
| `tickets[].status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-reportrow"></a>

**`ReportRow`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupKey` | `string` | Có | 1–128 ký tự |
| `label` | `string` | Có | 1–200 ký tự |
| `movieId` | `string hoặc null` | Có | UUID nếu không null |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `date` | `string hoặc null` | Có | ISO date YYYY-MM-DD nếu không null |
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

### 1.2. Cơ chế Định danh, Xác thực & Phân quyền

| Loại Header / Cookie | Tên gọi | Phạm vi sử dụng | Ý nghĩa & Quy tắc bảo mật |
|---|---|---|---|
| **Access Token** | `Authorization: Bearer <jwt>` | Khách hàng đã đăng nhập, Nhân viên, Quản lý, Admin | JWT HS256, hạn 15 phút, chỉ lưu trong bộ nhớ (memory) của client, không lưu `localStorage`. |
| **Refresh Cookie** | `Cookie: refresh_token=<string>` | `/auth/refresh`, `/auth/logout` | Chuỗi ngẫu nhiên 32 byte băm SHA-256 lưu DB, thuộc tính `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Yêu cầu kiểm tra header `Origin`. Family hạn tuyệt đối 7 ngày, xoay vòng không gia hạn, thu hồi cả family nếu reuse. |
| **Guest Session** | `X-Guest-Session: <uuid>` | `POST /showtimes/{id}/holds` | Bắt buộc với Guest khi tạo hold, UUID ngẫu nhiên theo tab; không thay thế credential holdToken. Dùng để chống giữ ghế ảo và gắn định danh actor cho phiên giữ. |
| **Guest Hold Token** | `X-Hold-Token: <token>` | `DELETE/PATCH /holds/{id}`, `POST /bookings` | Token bảo mật 43 ký tự sinh bằng HMAC-SHA256 theo phiên bản khóa tại Core, cấp cho Guest khi giữ ghế. Bắt buộc gửi kèm để chứng minh quyền sở hữu phiên giữ khi đổi/nhả ghế hoặc tạo đơn. |
| **Guest Booking Code** | `X-Booking-Code: <token>` | `POST .../payments`, `POST .../payments/{paymentId}/simulations`, `POST .../cancellations`; tra cứu qua body `POST /bookings/lookup` | Mã đặt chỗ bí mật sinh bằng HMAC-SHA256 cấp cho Guest sau khi tạo đơn. Bắt buộc gửi qua header khi thao tác thanh toán/hủy hoặc gửi qua body khi tra cứu. |
| **Idempotency Key** | `Idempotency-Key: <key>` | Các thao tác nhạy cảm: Tạo hold, tạo booking, tạo payment, refund, notification, hủy vé | Chuỗi 1..128 ký tự `[A-Za-z0-9._:-]`. Hệ thống băm canonical request hash; nếu cùng key và cùng hash thì trả lại kết quả cũ (replay an toàn), nếu cùng key khác payload thì trả `409 IDEMPOTENCY_MISMATCH`. |
| **Service API Key** | `X-API-Key: <key>` | Giao tiếp nội bộ giữa 3 dịch vụ | Khóa bí mật tĩnh cấu hình qua biến môi trường, so sánh an toàn thời gian (`timingSafeEqual`). |
| **Service Token** | `Authorization: Bearer <ed25519_jwt>` | Core → Payment / Notification; Payment → Core webhook | Token JWT ký bằng Ed25519 (EdDSA), hạn 60 giây, kiểm tra `aud`, `iss`, `scope`, chữ ký, thời hạn chặt chẽ; gửi cùng X-API-Key, webhook còn cần chữ ký và timestamp. |
| **Webhook Signature** | `X-Webhook-Signature`, `X-Webhook-Timestamp` | Payment → Core webhook | Ký HMAC-SHA256 dạng hex trên timestamp ASCII + dấu `.` + raw body bytes bằng secret riêng. Thời gian timestamp không được lệch quá 300 giây (chống tấn công phát lại - replay attack). |


**Quy tắc áp dụng:**

- JWT người dùng: ký HS256, kiểm chữ ký/algorithm whitelist, iss/aud/exp/auth_version; role, rạp, trạng thái tài khoản hiện hành được kiểm tại Core. FE chỉ lưu access token trong memory; refresh/logout qua same-origin, Origin đúng WEB_ORIGIN. Logout thu hồi refresh family nhưng access JWT cũ có thể còn hiệu lực đến exp (tối đa 15 phút).
- Header `Authorization` là Service JWT EdDSA ở các API nội bộ, không phải access JWT người dùng. Xác minh X-API-Key timing-safe; webhook kiểm thêm chữ ký raw body và timestamp, tối đa lệch 300 giây. Browser không gọi Payment/Notification trực tiếp.
- Guest holdToken và bookingCode giữ mã HMAC-SHA256 43 ký tự base64url (API opaque 32–512) và SHA-256 hash như cũ. Ticket response/Notification request chỉ dùng qrToken canonical 8 ký tự từ HMAC-SHA256 40 bit UUID/version/nonce, lưu HMAC lookup hash bằng CORE_QR_LOOKUP_KEY độc lập. **POST /ticket-check-ins nhận input thô 8–64 ký tự** (có thể chữ thường, dấu gạch, whitespace), server uppercase/xóa `-` và whitespace rồi validate canonical; không lưu raw credential. Rotate giữ khóa cũ khi còn credential cần tái tạo. Customer không nhận Guest holdToken/bookingCode; QR chỉ trả khi hợp lệ. Token verify/reset/activation và refresh dùng ngẫu nhiên, khác cơ chế HMAC này. Xem Database Contract mục 3.2 để triển khai helper, keyring và outbox mã hóa email action token.
- Idempotency: auth trước replay; scope actor/operation/resource, canonical hash gồm method/path/resource/payload chuẩn hóa; replay giữ status/DTO/credential gốc. Cùng key khác hash 409; giữ metadata Core 7 ngày sau terminal; identity kinh tế và dedup event vẫn giữ độc lập. Không log credential/hash/key; các endpoint tra cứu/ghế/dữ liệu nhạy cảm dùng no-store theo contract.
- Nguồn chuẩn machine-readable: [Core OpenAPI](../../contracts/openapi.core.json), [Payment OpenAPI](../../contracts/openapi.payment.json), [Notification OpenAPI](../../contracts/openapi.notification.json), [Database Contract](database-contract.md). Shared Zod và generator sẽ triển khai theo kế hoạch tuần 2; tài liệu này diễn giải contract hiện có, không tạo contract mới.

---

## 2. Phân hệ Xác thực & Quản lý Người dùng (Auth & Users)

### POST `/api/v1/auth/register`

* **Chức năng:** Đăng ký
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |
| `fullName` | `string` | Có | 1–100 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123",
  "fullName": "Nguyễn Linh"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer được đăng ký; chuẩn hóa email bằng lower/trim và băm mật khẩu bcrypt.
- Email trùng vẫn trả 202, không đổi role/password của tài khoản hiện có.
- Tạo token verify_email 24 giờ và outbox trong cùng transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/email-verifications`

* **Chức năng:** Xác thực email
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token verify_email dùng một lần trong 24 giờ; khóa token/user và cập nhật email_verified_at.
- Không dùng endpoint này để kích hoạt Staff/Manager.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `verified` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "verified": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/email-verification-requests`

* **Chức năng:** Yêu cầu gửi lại email xác thực
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho Customer chưa verify, token mới 24 giờ vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-reset-requests`

* **Chức năng:** Yêu cầu đặt lại mật khẩu
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho user đã verify và không khóa.
- Token mới 30 phút vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-resets`

* **Chức năng:** Đổi mật khẩu bằng token một lần
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-pass-456"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token reset_password 30 phút, dùng một lần.
- Cập nhật mật khẩu bcrypt, tăng auth_version, thu hồi mọi refresh family và vô hiệu token reset cũ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `updated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "updated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/login`

* **Chức năng:** Đăng nhập và set cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | 1–1.024 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Sai email/password trả 401; đúng password nhưng chưa verify hoặc disabled trả 403.
- Access JWT HS256 15 phút, kiểm iss/aud/exp/auth_version; mỗi request bảo vệ kiểm role/scope/disabled/version hiện hành trong DB.
- Refresh token lưu hash, family 7 ngày; cookie Secure HttpOnly SameSite Strict.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–4.096 ký tự |
| `expiresIn` | `integer` | Có | Cố định `900` |
| `user` | [`User`](#schema-user) | Có | Object theo schema dùng chung |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token",
    "expiresIn": 900,
    "user": {
      "id": "00000000-0000-4000-8000-000000000001",
      "fullName": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000",
      "role": "customer",
      "cinemaId": null,
      "emailVerified": true,
      "disabled": false
    }
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Sai thông tin đăng nhập
- **HTTP `403`**: Tài khoản chưa kích hoạt hoặc bị khóa
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/refresh`

* **Chức năng:** Xoay cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN.
- Rotate refresh token trong transaction; reuse thu hồi toàn family và trả 401.
- TTL tuyệt đối của family 7 ngày, không gia hạn khi rotate.
- User disabled/unverified trả 401.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–500 ký tự |
| `expiresIn` | `integer` | Có | 0–2.147.483.647 |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

Cookie ví dụ dùng Max-Age=604800; khi rotate thực tế giữ TTL tuyệt đối của family, không gia hạn thêm 7 ngày.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token_2",
    "expiresIn": 900
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/logout`

* **Chức năng:** Thu hồi phiên và xóa cookie
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN; thu hồi refresh family, xóa cookie; client xóa access token trong memory.
- Access token cũ có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version và trạng thái/quyền hiện hành.
- Không yêu cầu JWT cũ trả 401 ngay chỉ vì logout.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `loggedOut` | `boolean` | Có | — |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "loggedOut": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/me`

* **Chức năng:** Đọc hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ chính chủ; fullName/email/phone dùng autofill; không trả hash hoặc token.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/me`

* **Chức năng:** Cập nhật hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `fullName` | `string` | Có | 1–100 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "fullName": "Nguyễn Linh",
  "phone": "0900000000"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ sửa fullName và phone.
- Phone hồ sơ nullable, nhưng checkout bắt buộc có phone.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/admin/users`

* **Chức năng:** Danh sách tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `role` | `query` | `string` | Không | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; filter role/cinemaId, sort created_at DESC,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`User`](#schema-user); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000002",
        "fullName": "Nhân viên",
        "email": "staff@example.test",
        "phone": null,
        "role": "staff",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "emailVerified": false,
        "disabled": false
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/users`

* **Chức năng:** Tạo Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `fullName` | `string` | Có | 1–100 ký tự |
| `role` | `string` | Có | Enum: `staff`, `manager` |
| `cinemaId` | `string` | Có | UUID |
| `phone` | `string hoặc null` | Không | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Admin tạo Staff/Manager đúng rạp active; email unique, password hash ngẫu nhiên không tiết lộ; email_verified_at null.
- Token activate_staff 24 giờ và outbox trong transaction; không trả mật khẩu hoặc token kích hoạt.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "staff",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": false,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EMAIL_ALREADY_EXISTS, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EMAIL_ALREADY_EXISTS`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EMAIL_ALREADY_EXISTS` | Email đã tồn tại khi Admin tạo nhân viên. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### PUT `/api/v1/admin/users/{userId}/access`

* **Chức năng:** Thay quyền và phạm vi rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `disabled` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "role": "manager",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "disabled": false
}
```

**Quy tắc xử lý nghiệp vụ:**

- Customer/Admin không chuyển role; Staff và Manager được chuyển qua lại, rạp phải active.
- Customer/Admin có cinemaId null; không khóa admin active cuối cùng.
- Đổi role/rạp/disabled làm auth_version tăng và thu hồi refresh.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "manager",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ROLE_TRANSITION_NOT_ALLOWED, LAST_ADMIN, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ROLE_TRANSITION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ROLE_TRANSITION_NOT_ALLOWED`, `LAST_ADMIN`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ROLE_TRANSITION_NOT_ALLOWED` | Đổi role ngoài các chuyển đổi được phép. |
  | `LAST_ADMIN` | Thao tác làm mất Admin active cuối cùng. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### POST `/api/v1/auth/staff-activations`

* **Chức năng:** Kích hoạt Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-staff-pass"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token activate_staff lưu hash, hạn 24 giờ, dùng một lần.
- Chỉ Staff/Manager chưa verify, rạp active, không khóa.
- Đặt mật khẩu và xác minh email atomic; không tự login.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `activated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "activated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED, ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`, `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

### POST `/api/v1/admin/users/{userId}/activation-requests`

* **Chức năng:** Gửi lại lời mời kích hoạt
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Staff/Manager chưa verify, không khóa, rạp active.
- Vô hiệu token cũ và phát token mới 24 giờ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ACCOUNT_NOT_ACTIVATABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

## 3. Phân hệ Danh mục & Lịch chiếu Công khai (Public Catalog & Showtimes)

### GET `/api/v1/movies`

* **Chức năng:** Tìm kiếm, lọc và phân trang phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Không | Sau trim tối đa 100 ký tự theo quy tắc nghiệp vụ |
| `genreId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `coming_soon`, `now_showing` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q trim tối đa 100 ký tự theo quy tắc nghiệp vụ; tìm contains ILIKE, escape wildcard.
- Loại phim archived; các filter kết hợp AND; sort title,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–200 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "posterUrl": "https://example.test/poster.jpg",
        "status": "now_showing"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/suggestions`

* **Chức năng:** Autocomplete tên phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Có | 1–100 ký tự |
| `pageSize` | `query` | `integer` | Không | 1–20; mặc định 5 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q sau trim không rỗng; dùng cùng cách tìm kiếm với movies, sort title,id, tối đa 20 kết quả.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời"
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/{movieId}`

* **Chức năng:** Chi tiết phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không trả phim archived; UUID sai định dạng trả 422, không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "durationMinutes": 100,
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "posterUrl": "https://example.test/poster.jpg",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "ageRating": "P",
    "status": "now_showing"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/genres`

* **Chức năng:** Thể loại để lọc
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Sort name,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas`

* **Chức năng:** Danh sách cụm rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ rạp active; sort name,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–200 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes`

* **Chức năng:** Lọc suất mở bán theo phim, rạp, ngày, định dạng và giờ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `query` | `string` | Không | UUID |
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `format` | `query` | `string` | Không | Enum: `2D`, `3D`, `IMAX` |
| `fromTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `toTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất on_sale, startsAt > now, rạp/phòng active, phim không archived.
- Filter AND; fromTime/toTime cần date, fromTime < toTime.
- Khoảng [fromTime,toTime) theo giờ Việt Nam, mặc định cả ngày; sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}`

* **Chức năng:** Thông tin suất
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất đang bán như public list; quá giờ hoặc đóng bán trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}/seats`

* **Chức năng:** Sơ đồ và trạng thái ghế để polling
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Trả snapshot đầy đủ, sort rowLabel/segmentNo/seatNumber.
- Ghế held hết hạn được coi là available; priceVnd null nghĩa là thiếu rule, khác giá 0.
- Không lộ chủ giữ ghế; polling 3 giây và no-store.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `showtimeId` | `string` | Có | UUID |
| `seats` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `seats[].id` | `string` | Có | UUID |
| `seats[].label` | `string` | Có | 1–500 ký tự |
| `seats[].rowLabel` | `string` | Có | 1–500 ký tự |
| `seats[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `seats[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `seats[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `seats[].status` | `string` | Có | Enum: `available`, `held`, `sold` |
| `seats[].x` | `integer` | Có | 0–2.147.483.647 |
| `seats[].y` | `integer` | Có | 0–2.147.483.647 |
| `seats[].priceVnd` | `integer hoặc null` | Có | 0–9.007.199.254.740.991 nếu không null |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seats": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "label": "A1",
        "rowLabel": "A",
        "seatNumber": 1,
        "segmentNo": 1,
        "kind": "standard",
        "status": "available",
        "x": 1,
        "y": 1,
        "priceVnd": 95000
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas/{cinemaId}/combos`

* **Chức năng:** Combo được bán tại rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active, chỉ combo active thuộc rạp, giá >= 0; sort name,id.
- Rạp inactive trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 4. Phân hệ Đặt vé, Giữ ghế & Soát vé (Booking, Seat Holds & Tickets)

### POST `/api/v1/showtimes/{showtimeId}/holds`

* **Chức năng:** Giữ ghế và cấp holdToken cho guest
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Guest / Customer`
* **Xác thực thực tế:** Customer: access JWT; Guest: không cần JWT nhưng bắt buộc `X-Guest-Session` UUID và Idempotency-Key. Session không thay holdToken.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |
| `X-Guest-Session` | `header` | `string` | Có với Guest | UUID; không phải credential sở hữu hold |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000007"
  ]
}
```

**Quy tắc xử lý nghiệp vụ:**

- Guest bắt buộc X-Guest-Session UUID per tab; Customer dùng JWT.
- Session không phải credential xác thực hold.
- Tối đa một hold active hoặc booking pending còn hạn trên mỗi actor/suất, rate limit theo IP/actor.
- Idempotency-Key theo actor/suất.
- Khóa showtime trước khi ghi kho; giải phóng stale, chỉ on_sale trước start, 1–8 vị trí unique cùng suất, đủ giá (0 hợp lệ).
- Chặn ghế lẻ mới chỉ ở giữa hai vị trí không khả dụng cùng segment, không chặn mép; ghế đôi tính một vị trí.
- TTL=min(now+5 phút, startsAt), version=1.
- Guest holdToken opaque, Customer null.
- HMAC-SHA256 theo purpose hold, UUID và credential_key_version; lưu SHA-256 hash, replay tái tạo đúng mã dù rotate active key.
- Chỉ trả token cho caller chứng minh yêu cầu tạo ban đầu bằng guest session và cùng key/hash; thao tác sau cần holdToken.
- Không đưa guest session/key vào URL hoặc log; lấy DB clock_timestamp() sau khi có lock để kiểm hết hạn.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Hold`](#schema-hold) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000007"
    ],
    "version": 1,
    "expiresAt": "2026-12-20T10:05:00Z",
    "holdToken": "hold_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SEAT_UNAVAILABLE, ORPHAN_SEAT, HOLD_ALREADY_ACTIVE, SHOWTIME_NOT_BOOKABLE, PRICE_UNAVAILABLE, IDEMPOTENCY_MISMATCH
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `HOLD_ALREADY_ACTIVE`, `SHOWTIME_NOT_BOOKABLE`, `PRICE_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `HOLD_ALREADY_ACTIVE` | Actor đã có hold active hoặc booking pending còn hạn trên suất. |
  | `SHOWTIME_NOT_BOOKABLE` | Suất không đủ điều kiện đặt (không on_sale hoặc đã đến giờ chiếu). |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |


---

### DELETE `/api/v1/holds/{holdId}`

* **Chức năng:** Giải phóng phiên giữ chưa tạo đơn
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; hold active chưa booking thì nhả đúng ghế; released/expired trả trạng thái terminal; converted trả 409.
- Lấy DB clock_timestamp() sau khi có lock.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `released`, `expired` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "status": "released"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_CONVERTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_CONVERTED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_CONVERTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_CONVERTED` | Hold đã chuyển thành booking. |


---

### PATCH `/api/v1/holds/{holdId}`

* **Chức năng:** Đổi ghế atomic
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `expectedVersion` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000008"
  ],
  "expectedVersion": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; khóa showtime → hold → kho; hold active chưa booking và còn hạn.
- Cùng danh sách no-op 200; khác danh sách mà expectedVersion stale trả 409.
- Kiểm toàn bộ danh sách ghế dự kiến, ghế lẻ mới ở giữa; đổi atomic, version+1, giữ ID/TTL và token.
- Lỗi rollback giữ ghế cũ còn hiệu lực; không hồi sinh hold hết hạn.
- Kiểm clock_timestamp() sau khi có lock; không dùng hold.version làm credential key version.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000008"
    ],
    "version": 2,
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, SEAT_UNAVAILABLE, ORPHAN_SEAT, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings`

* **Chức năng:** Tạo đơn và chốt giá
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `holdId` | `string` | Có | UUID |
| `holdVersion` | `integer` | Có | 1–2.147.483.647 |
| `combos` | `array` | Không | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `combos[].comboId` | `string` | Có | UUID |
| `combos[].quantity` | `integer` | Có | 1–2.147.483.647 |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |

*Ví dụ payload gửi lên:*
```json
{
  "holdId": "00000000-0000-4000-8000-000000000011",
  "holdVersion": 1,
  "combos": [
    {
      "comboId": "00000000-0000-4000-8000-000000000010",
      "quantity": 1
    }
  ],
  "contact": {
    "name": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000"
  }
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/hold/kho, holdVersion khớp, hold active còn hạn.
- Contact đủ, combos optional mặc định [], comboId unique, quantity nguyên dương int32, combo active đúng rạp, tổng <= MAX_SAFE_INTEGER.
- Chốt snapshot giá server; hold converted.
- Tổng > 0: pending_payment, paymentRequired=true, expiresAt bằng hold expiry, ghế held gắn booking.
- Tổng = 0: confirmed/paymentRequired=false, ghế sold, phát QR và outbox atomic, không gọi Payment.
- Guest có bookingCode, Customer null; replay 7 ngày sau terminal trả kết quả tạo.
- FE xác nhận tổng mới trước payment.
- Lấy clock_timestamp() sau khi lock.
- Booking code/QR dùng HMAC purpose booking/ticket, UUID và key version; replay tái tạo credential theo version đã lưu.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed` |
| `paymentRequired` | `boolean` | Có | — |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789",
    "status": "pending_payment",
    "paymentRequired": true,
    "totalVnd": 160000,
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "expiresAt": "2026-12-20T10:05:00Z",
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "tickets": []
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, IDEMPOTENCY_MISMATCH, COMBO_UNAVAILABLE, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `IDEMPOTENCY_MISMATCH`, `COMBO_UNAVAILABLE`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `COMBO_UNAVAILABLE` | Combo không active hoặc không thuộc rạp của suất. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings/lookup`

* **Chức năng:** Tra cứu guest bằng mã trong body
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public + mã guest`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `bookingCode` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ đơn Guest có user_id null, tra SHA-256 hash của booking code bằng index; mã sai trả 404.
- Mask contact, no-store và rate limit.
- Chỉ trả `qrToken` nếu booking `confirmed` và vé `valid`; vé `checked_in`/`void` trả `null`. Ở màn tra cứu/chi tiết vé **được phép xem**, frontend hiển thị QR và đúng `qrToken` dạng văn bản có thể sao chép từ response; không phát credential mới hoặc để lộ mã ngoài phạm vi quyền.
- Tái tạo mã vé HMAC theo ticket UUID/key version/`qr_nonce`, trả canonical đúng 8 ký tự hoặc null theo trạng thái; không trả hash/version/nonce.
- Thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`GuestBookingDetail`](#schema-guestbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### GET `/api/v1/me/bookings`

* **Chức năng:** Lịch sử vé của tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ booking của Customer chính chủ; sort createdAt DESC,id; không gộp đơn Guest vào lịch sử.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn của chính chủ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer chính chủ; sai chủ trả 404.
- QR chỉ valid + confirmed; checked_in/void trả null.
- Pending quá hạn chuyển terminal.
- Tái tạo QR HMAC theo ticket ID/key version; không trả hash/version, thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`BookingDetail`](#schema-bookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### POST `/api/v1/bookings/{bookingId}/payments`

* **Chức năng:** Khởi tạo một lần thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- paymentId ở API Core là attempt UUID; không nhận amount từ FE.
- Auth/replay trước state; chỉ pending_payment, total>0, còn hạn; một attempt/booking.
- Tạo attempt/outbox atomic, gọi Payment ngoài transaction; attemptRef/key ổn định. 201 pending; 202 khi kết quả transport chưa rõ, retry cùng key, không tạo attempt mới.
- Free/terminal trả 409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `pending` |
| `checkoutPath` | `string` | Có | 1–512 ký tự |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "pending",
    "checkoutPath": "/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, IDEMPOTENCY_MISMATCH, PAYMENT_ALREADY_PENDING
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `IDEMPOTENCY_MISMATCH`, `PAYMENT_ALREADY_PENDING`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `PAYMENT_ALREADY_PENDING` | Đã có payment attempt pending, không tạo attempt khác. |


---

### POST `/api/v1/bookings/{bookingId}/payments/{paymentId}/simulations`

* **Chức năng:** Mô phỏng thao tác cổng thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code · demo only`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Core attempt ID phải thuộc booking và đã có external payment ID; chỉ DEMO_PAYMENT_ENABLED.
- Cùng outcome replay 202, khác outcome 409.
- Timeout retry transport, không tạo attempt mới; chỉ callback đã xác minh mới xác nhận booking.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, PAYMENT_NOT_READY, PAYMENT_OUTCOME_CONFLICT
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `PAYMENT_NOT_READY`, `PAYMENT_OUTCOME_CONFLICT`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `PAYMENT_NOT_READY` | Payment chưa có external ID cần thiết để mô phỏng. |
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |


---

### POST `/api/v1/bookings/{bookingId}/cancellations`

* **Chức năng:** Hủy đơn theo chính sách
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ghế ngay 200; success đến sau hoàn late_payment.
- Confirmed: ít nhất 120 phút trước start, chưa vé checked_in, void toàn bộ vé.
- Free total=0: cancelled và nhả ngay 200, không Payment.
- Paid: cancellation_pending + full refund outbox, trả 202; chỉ refund success mới cancelled và nhả ghế sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund nữa.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

### POST `/api/v1/ticket-check-ins`

* **Chức năng:** Soát vé tại rạp bằng biểu mẫu nhập hoặc dán `qrToken` có sẵn trên vé điện tử QR
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
; sai trả 422. |

*Ví dụ payload gửi lên:*
```json
{
  "qrToken": " k7m2 - 9qxa "
}
```

**Quy tắc xử lý nghiệp vụ:**

- N2 Zod check-in nhận input thô 8–64 ký tự; kiểm giới hạn trước, uppercase/xóa `-`/whitespace rồi mới kiểm regex canonical. Không dùng schema Ticket/Notification canonical cho request thô.
- Tra HMAC-SHA256 lookup QR với CORE_QR_LOOKUP_KEY; sai mã/rạp 404.
- Booking confirmed, vé valid, suất on_sale/started; startsAt−30 phút <= now <= startsAt+30 phút và now < endsAt.
- Khóa showtime/booking/ticket; insert check-in unique và đổi checked_in atomic.
- Staff/Manager/Admin nhập hoặc dán `qrToken` vào biểu mẫu, gửi nguyên giá trị tới `POST /api/v1/ticket-check-ins`; không cấp token/key/credential mới, giữ nguyên phân quyền rạp, transaction/locking và 404/409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `ticketId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–500 ký tự |
| `checkedInAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "ticketId": "00000000-0000-4000-8000-000000000019",
    "seatLabel": "A1",
    "checkedInAt": "2026-12-20T12:15:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CHECK_IN_WINDOW_CLOSED, TICKET_ALREADY_USED, TICKET_NOT_VALID
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CHECK_IN_WINDOW_CLOSED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CHECK_IN_WINDOW_CLOSED`, `TICKET_ALREADY_USED`, `TICKET_NOT_VALID`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CHECK_IN_WINDOW_CLOSED` | Không trong cửa sổ check-in hoặc trạng thái suất không cho phép. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `TICKET_NOT_VALID` | Vé/booking không đủ điều kiện check-in. |


---

### GET `/api/v1/operations/showtimes/{showtimeId}/attendees`

* **Chức năng:** Danh sách khách và trạng thái soát
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Đúng rạp; chỉ vé valid/checked_in, không raw QR hoặc contact đầy đủ; sort seatLabel,ticketId.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].ticketId` | `string` | Có | UUID |
| `items[].seatLabel` | `string` | Có | 1–40 ký tự |
| `items[].status` | `string` | Có | Enum: `valid`, `checked_in` |
| `items[].contactNameMasked` | `string` | Có | 1–100 ký tự |
| `items[].checkedInAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "ticketId": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "contactNameMasked": "Nguyễn L***",
        "checkedInAt": null
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/operations/bookings`

* **Chức năng:** Danh sách đơn quản lý theo rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `showtimeId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Manager bị ép scope rạp; query rạp khác 403, resource khác rạp 404.
- Sort createdAt DESC,id; không trả booking code/PII.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/operations/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn trong phạm vi quản lý
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Scope rạp; mask contact, không raw QR/booking code.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`OperationsBookingDetail`](#schema-operationsbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/operations/bookings/{bookingId}/cancellations`

* **Chức năng:** Admin hủy hỗ trợ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `reason` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "reason": "customer_request"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ngay 200, success muộn hoàn late_payment.
- Confirmed: >=120 phút trước start, chưa vé checked_in, void tất cả.
- Free: cancelled/nhả ngay 200, không Payment.
- Paid: cancellation_pending và full refund outbox 202; refund success mới cancelled/nhả sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund mới.
- Admin lưu actor/reason và không override policy.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

## 5. Phân hệ Quản trị Suất chiếu & Báo cáo Doanh thu (Operations & Reports)

### GET `/api/v1/operations/showtimes`

* **Chức năng:** Danh sách suất vận hành
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `status` | `query` | `string` | Không | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Staff/Manager chỉ đúng rạp; query rạp khác 403.
- Staff chỉ GET; ngày Việt Nam, sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/operations/showtimes`

* **Chức năng:** Tạo suất, kiểm tra lịch trùng
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `movieId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |

*Ví dụ payload gửi lên:*
```json
{
  "movieId": "00000000-0000-4000-8000-000000000005",
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "startsAt": "2026-12-20T12:30:00Z",
  "format": "2D"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Scope phòng, rạp/phòng active, phim không archived, startsAt > now. endsAt=startsAt+duration snapshot; chỉ draft được sửa.
- Chặn trùng khoảng [startsAt,endsAt+15 phút), kể cả concurrent.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "draft"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_OVERLAP, SHOWTIME_NOT_DRAFT, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_OVERLAP",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_OVERLAP`, `SHOWTIME_NOT_DRAFT`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_OVERLAP` | Khoảng chiếm phòng chồng lấn suất khác (gồm 15 phút dọn). |
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### PUT `/api/v1/operations/showtimes/{showtimeId}`

* **Chức năng:** Cập nhật thông tin suất ở draft
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `movieId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |

*Ví dụ payload gửi lên:*
```json
{
  "movieId": "00000000-0000-4000-8000-000000000005",
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "startsAt": "2026-12-20T12:30:00Z",
  "format": "2D"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Scope phòng, rạp/phòng active, phim không archived, startsAt > now.
- Tính lại endsAt từ duration snapshot; chỉ sửa draft; chặn trùng khoảng [startsAt,endsAt+15 phút), kể cả concurrent.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "draft"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_OVERLAP, SHOWTIME_NOT_DRAFT, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_OVERLAP",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_OVERLAP`, `SHOWTIME_NOT_DRAFT`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_OVERLAP` | Khoảng chiếm phòng chồng lấn suất khác (gồm 15 phút dọn). |
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### DELETE `/api/v1/operations/showtimes/{showtimeId}`

* **Chức năng:** Xóa suất draft chưa có giao dịch
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ draft chưa tham chiếu; không hủy/xóa suất đã mở bán.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_NOT_DRAFT, RESOURCE_REFERENCED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_NOT_DRAFT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_NOT_DRAFT`, `RESOURCE_REFERENCED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |


---

### PUT `/api/v1/operations/showtimes/{showtimeId}/status`

* **Chức năng:** Chuyển trạng thái suất hợp lệ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `status` | `string` | Có | Enum: `on_sale`, `started`, `completed` |

*Ví dụ payload gửi lên:*
```json
{
  "status": "on_sale"
}
```

**Quy tắc xử lý nghiệp vụ:**

- draft → on_sale trước start, đủ active price (0 hợp lệ), tạo snapshot kho atomic. on_sale → started khi now >= start; started → completed khi now >= end.
- Cùng status no-op.
- Không bán sau start dù chưa chuyển trạng thái.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: INVALID_SHOWTIME_TRANSITION, SHOWTIME_TIME_CONFLICT, PRICE_UNAVAILABLE, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "INVALID_SHOWTIME_TRANSITION",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `INVALID_SHOWTIME_TRANSITION`, `SHOWTIME_TIME_CONFLICT`, `PRICE_UNAVAILABLE`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `INVALID_SHOWTIME_TRANSITION` | Chuyển trạng thái ngoài chuỗi cho phép. |
  | `SHOWTIME_TIME_CONFLICT` | Thời điểm chuyển trạng thái không đáp ứng quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### GET `/api/v1/operations/reports/sales`

* **Chức năng:** Báo cáo doanh thu, vé, lấp đầy
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `fromDate` | `query` | `string` | Có | ISO date YYYY-MM-DD |
| `toDate` | `query` | `string` | Có | ISO date YYYY-MM-DD |
| `cinemaId` | `query` | `string` | Không | UUID |
| `movieId` | `query` | `string` | Không | UUID |
| `groupBy` | `query` | `string` | Không | Enum: `movie`, `cinema`, `day`; mặc định `day` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- fromDate <= toDate, inclusive ngày chiếu Việt Nam, tối đa 366 ngày; ép scope.
- Một groupBy, chiều khác null.
- Net revenue = thu success − refund success; tách vé/combo theo snapshot, mismatch không tính.
- Free tiền 0 nhưng vẫn đếm vé. issued=mọi vé; cancelled=void; active=valid+checked_in; ticketCount alias active. soldSeatCount=active; capacity snapshot; occupancy=active/capacity hoặc 0 nếu capacity=0, ghế đôi=1.
- Aggregate trước join; totals toàn bộ filter trước paginate, occupancy có trọng số; sort groupKey.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupBy` | `string` | Có | Enum: `movie`, `cinema`, `day` |
| `items` | `array` | Có | Phần tử: [`ReportRow`](#schema-reportrow); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `totals` | [`ReportMetrics`](#schema-reportmetrics) | Có | Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "groupBy": "movie",
    "items": [
      {
        "groupKey": "00000000-0000-4000-8000-000000000005",
        "label": "Mặt Trời",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": null,
        "date": null,
        "netRevenueVnd": 160000,
        "ticketRevenueVnd": 95000,
        "comboRevenueVnd": 65000,
        "issuedTicketCount": 1,
        "cancelledTicketCount": 0,
        "activeTicketCount": 1,
        "ticketCount": 1,
        "soldSeatCount": 1,
        "capacity": 100,
        "occupancyRate": 0.01
      }
    ],
    "totals": {
      "netRevenueVnd": 160000,
      "ticketRevenueVnd": 95000,
      "comboRevenueVnd": 65000,
      "issuedTicketCount": 1,
      "cancelledTicketCount": 0,
      "activeTicketCount": 1,
      "ticketCount": 1,
      "soldSeatCount": 1,
      "capacity": 100,
      "occupancyRate": 0.01
    },
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 6. Phân hệ Quản trị Danh mục Hệ thống (Admin Catalog Management)

### GET `/api/v1/admin/cinemas`

* **Chức năng:** Liệt kê cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `items[].status` | `string` | Có | Enum: `active`, `inactive` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM",
        "status": "active"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/cinemas`

* **Chức năng:** Tạo cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Cinema Quận 1",
  "address": "Quận 1, TP HCM",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Đọc chi tiết cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Cập nhật cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Cinema Quận 1",
  "address": "Quận 1, TP HCM",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/auditoriums`

* **Chức năng:** Liệt kê auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].status` | `string` | Có | Enum: `active`, `inactive` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000004",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "name": "Phòng 1",
        "status": "active"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/auditoriums`

* **Chức năng:** Tạo auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Phòng 1",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Đọc chi tiết auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Cập nhật auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Phòng 1",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/seats`

* **Chức năng:** Liệt kê seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `auditoriumId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].auditoriumId` | `string` | Có | UUID |
| `items[].rowLabel` | `string` | Có | 1–500 ký tự |
| `items[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `items[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `items[].x` | `integer` | Có | 0–2.147.483.647 |
| `items[].y` | `integer` | Có | 0–2.147.483.647 |
| `items[].isActive` | `boolean` | Có | — |
| `items[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "rowLabel": "A",
        "seatNumber": 1,
        "kind": "standard",
        "x": 1,
        "y": 1,
        "isActive": true,
        "segmentNo": 1
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/seats`

* **Chức năng:** Tạo seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "rowLabel": "A",
  "seatNumber": 1,
  "kind": "standard",
  "x": 1,
  "y": 1,
  "isActive": true,
  "segmentNo": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/seats/{id}`

* **Chức năng:** Đọc chi tiết seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/seats/{id}`

* **Chức năng:** Cập nhật seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "rowLabel": "A",
  "seatNumber": 1,
  "kind": "standard",
  "x": 1,
  "y": 1,
  "isActive": true,
  "segmentNo": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/seats/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/genres`

* **Chức năng:** Liệt kê genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/genres`

* **Chức năng:** Tạo genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Phiêu lưu"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/genres/{id}`

* **Chức năng:** Đọc chi tiết genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/genres/{id}`

* **Chức năng:** Cập nhật genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Phiêu lưu"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/genres/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/movies`

* **Chức năng:** Liệt kê movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |
| `items[].slug` | `string` | Có | 1–500 ký tự |
| `items[].synopsis` | `string` | Có | 0–10.000 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `items[].ageRating` | `string` | Có | 1–500 ký tự |
| `items[].releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `items[].genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `items[].trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "slug": "mat-troi",
        "synopsis": "Phim mẫu",
        "posterUrl": "https://example.test/poster.jpg",
        "durationMinutes": 100,
        "ageRating": "P",
        "releaseDate": "2026-12-20",
        "genreIds": [
          "00000000-0000-4000-8000-000000000006"
        ],
        "status": "now_showing",
        "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/movies`

* **Chức năng:** Tạo movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Không | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

*Ví dụ payload gửi lên:*
```json
{
  "title": "Mặt Trời",
  "slug": "mat-troi",
  "synopsis": "Phim mẫu",
  "posterUrl": "https://example.test/poster.jpg",
  "durationMinutes": 100,
  "ageRating": "P",
  "releaseDate": "2026-12-20",
  "genreIds": [
    "00000000-0000-4000-8000-000000000006"
  ],
  "status": "now_showing",
  "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/movies/{id}`

* **Chức năng:** Đọc chi tiết movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/movies/{id}`

* **Chức năng:** Cập nhật movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Không | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

*Ví dụ payload gửi lên:*
```json
{
  "title": "Mặt Trời",
  "slug": "mat-troi",
  "synopsis": "Phim mẫu",
  "posterUrl": "https://example.test/poster.jpg",
  "durationMinutes": 100,
  "ageRating": "P",
  "releaseDate": "2026-12-20",
  "genreIds": [
    "00000000-0000-4000-8000-000000000006"
  ],
  "status": "now_showing",
  "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/movies/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/price-rules`

* **Chức năng:** Liệt kê price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `items[].seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `items[].amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `items[].active` | `boolean` | Có | — |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000020",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "format": "2D",
        "seatKind": "standard",
        "amountVnd": 95000,
        "active": true
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/price-rules`

* **Chức năng:** Tạo price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "format": "2D",
  "seatKind": "standard",
  "amountVnd": 95000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Đọc chi tiết price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Cập nhật price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "format": "2D",
  "seatKind": "standard",
  "amountVnd": 95000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/combos`

* **Chức năng:** Liệt kê combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `items[].active` | `boolean` | Có | — |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000,
        "active": true
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/combos`

* **Chức năng:** Tạo combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Combo Bắp Nước",
  "priceVnd": 65000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/combos/{id}`

* **Chức năng:** Đọc chi tiết combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/combos/{id}`

* **Chức năng:** Cập nhật combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Combo Bắp Nước",
  "priceVnd": 65000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/combos/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

## 7. Phân hệ Giao tiếp Nội bộ Liên Dịch vụ (Inter-service REST & Webhooks)

### POST `/api/v1/internal/payment-events`

* **Chức năng:** Nhận webhook thanh toán hoặc hoàn tiền
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Payment service · payment-events:write`
* **Xác thực thực tế:** Đồng thời `X-API-Key`, `Authorization: Bearer <service_jwt>` (EdDSA), `X-Webhook-Signature` và `X-Webhook-Timestamp`; không dùng access JWT.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `X-Webhook-Timestamp` | `header` | `integer` | Có | Epoch seconds |

**Request Body (`application/json`):**

Body bắt buộc, phải khớp đúng một trong hai schema (oneOf):

**Sự kiện thanh toán: payment.succeeded/payment.failed**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `eventId` | `string` | Có | UUID |
| `paymentId` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `occurredAt` | `string` | Có | ISO 8601 date-time |
| `type` | `string` | Có | Enum: `payment.succeeded`, `payment.failed` |

**Sự kiện hoàn tiền: refund.succeeded/refund.failed**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `eventId` | `string` | Có | UUID |
| `paymentId` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `occurredAt` | `string` | Có | ISO 8601 date-time |
| `type` | `string` | Có | Enum: `refund.succeeded`, `refund.failed` |
| `refundId` | `string` | Có | UUID |
| `refundRef` | `string` | Có | UUID |
| `reason` | `string` | Có | Enum: `booking_cancellation`, `late_payment`, `duplicate_payment` |

*Ví dụ payload gửi lên:*
```json
{
  "eventId": "00000000-0000-4000-8000-000000000017",
  "paymentId": "00000000-0000-4000-8000-000000000014",
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "occurredAt": "2026-12-20T10:02:00Z",
  "type": "payment.succeeded"
}
```

*Ví dụ refund.succeeded (refund.failed có cùng schema, đổi type):*
```json
{
  "eventId": "00000000-0000-4000-8000-000000000019",
  "paymentId": "00000000-0000-4000-8000-000000000014",
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "occurredAt": "2026-12-20T10:03:00Z",
  "type": "refund.succeeded",
  "refundId": "00000000-0000-4000-8000-000000000020",
  "refundRef": "00000000-0000-4000-8000-000000000021",
  "reason": "booking_cancellation"
}
```

*Payment.failed dùng cùng schema payment.succeeded, đổi type thành `payment.failed`.*

**Quy tắc xử lý nghiệp vụ:**

- X-API-Key + EdDSA Service JWT + HMAC-SHA256 hex(timestamp ASCII + '.' + raw body), timestamp epoch seconds lệch tối đa 300 giây.
- Retry timestamp mới nhưng giữ raw body/eventId.
- Correlate attemptRef Core, paymentId Payment, bookingRef, amount/currency; refund identity/reason bắt buộc.
- Mismatch 409, không confirm, không ghi processed event/doanh thu, log cảnh báo đã mask.
- Cùng eventId/body 200, khác 409; dedup economic success.
- Khóa showtime/booking/attempt; event+state+ticket/outbox atomic.
- Fail khi pending terminal nhả ghế; success còn hạn và đủ ghế confirm; late/thừa full refund, không cấp vé.
- Refund success booking_cancellation mới nhả sold và cancelled; refund fail giữ trạng thái.
- Economic success trùng identity/dữ liệu nhất quán trả 200 no-op dù eventId mới; mismatch 409.
- Callback trước response tạo Payment được bind external id nếu attemptRef/bookingRef/amount khớp và external ID null.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EVENT_PAYLOAD_MISMATCH, PAYMENT_RECONCILIATION_REQUIRED, REFUND_RECONCILIATION_REQUIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EVENT_PAYLOAD_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EVENT_PAYLOAD_MISMATCH`, `PAYMENT_RECONCILIATION_REQUIRED`, `REFUND_RECONCILIATION_REQUIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EVENT_PAYLOAD_MISMATCH` | Event ID đã dùng với body khác. |
  | `PAYMENT_RECONCILIATION_REQUIRED` | Payment identity/reference/amount/currency hoặc dữ liệu kinh tế không nhất quán; cần đối soát. |
  | `REFUND_RECONCILIATION_REQUIRED` | Refund identity/reference/reason/amount hoặc dữ liệu kinh tế không nhất quán; cần đối soát. |


---

### POST `/api/v1/internal/payments`

* **Chức năng:** Core yêu cầu tạo giao dịch
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:create`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

*Ví dụ payload gửi lên:*
```json
{
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "expiresAt": "2026-12-20T10:05:00Z"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ amount >0; free không gọi Payment. attemptRef UNIQUE, key/hash; replay cùng key/hash trả kết quả tạo, khác 409; expiry mới >now.
- Không gọi Core trong transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `status` | `string` | Có | Enum: `pending`, `succeeded`, `failed`, `refunded` |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000014",
    "attemptRef": "00000000-0000-4000-8000-000000000013",
    "bookingRef": "00000000-0000-4000-8000-000000000012",
    "amountVnd": 160000,
    "currency": "VND",
    "status": "pending",
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: IDEMPOTENCY_MISMATCH, ATTEMPT_ALREADY_EXISTS, PAYMENT_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "IDEMPOTENCY_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `IDEMPOTENCY_MISMATCH`, `ATTEMPT_ALREADY_EXISTS`, `PAYMENT_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `ATTEMPT_ALREADY_EXISTS` | AttemptRef đã có giao dịch, không tạo giao dịch thứ hai. |
  | `PAYMENT_EXPIRED` | Payment/expiry không đủ điều kiện thực hiện thao tác. |


---

### POST `/api/v1/internal/payments/{paymentId}/simulations`

* **Chức năng:** Core yêu cầu mô phỏng kết quả
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:simulate · demo only`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Khóa row pending → succeeded/failed trước expiry; cùng outcome replay 202, khác 409.
- Ghi event occurredAt và delivery atomic. 202 chưa xác nhận booking; demo only.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000014",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: PAYMENT_OUTCOME_CONFLICT, PAYMENT_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "PAYMENT_OUTCOME_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `PAYMENT_OUTCOME_CONFLICT`, `PAYMENT_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |
  | `PAYMENT_EXPIRED` | Payment/expiry không đủ điều kiện thực hiện thao tác. |


---

### POST `/api/v1/internal/payments/{paymentId}/refunds`

* **Chức năng:** Core yêu cầu hoàn tiền giả lập
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:refund`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `paymentId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `refundRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `reason` | `string` | Có | Enum: `booking_cancellation`, `late_payment`, `duplicate_payment` |

*Ví dụ payload gửi lên:*
```json
{
  "refundRef": "00000000-0000-4000-8000-000000000016",
  "amountVnd": 160000,
  "reason": "booking_cancellation"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Mock tự refund, có fixture lỗi.
- Một full refund/payment; khóa payment, amount bằng toàn bộ tiền đã thu, refundRef/key/hash ổn định.
- Replay cùng key/hash trả kết quả cũ, khác 409.
- Worker lần đầu + 3 retry; success cập nhật payment/refund và webhook; hết retry failed và event refund.failed.
- Operator retry cùng refundRef, không tạo refund thứ hai.
- Lệnh vận hành Payment: `npm run jobs:retry -- --kind refund --id <refundRef>`; lock failed, kiểm chưa hoàn thành, reset attempt counter và next_attempt_at, giữ identity; không public API.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `refundId` | `string` | Có | UUID |
| `refundRef` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending`, `succeeded`, `failed` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "refundId": "00000000-0000-4000-8000-000000000015",
    "refundRef": "00000000-0000-4000-8000-000000000016",
    "status": "pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: IDEMPOTENCY_MISMATCH, REFUND_NOT_ALLOWED, REFUND_ALREADY_EXISTS
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "IDEMPOTENCY_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `IDEMPOTENCY_MISMATCH`, `REFUND_NOT_ALLOWED`, `REFUND_ALREADY_EXISTS`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `REFUND_NOT_ALLOWED` | Payment hoặc số tiền không đáp ứng policy full refund. |
  | `REFUND_ALREADY_EXISTS` | Đã có refund cho payment, không tạo refund thứ hai. |


---

### POST `/api/v1/internal/notifications`

* **Chức năng:** Đưa email vào hàng gửi theo mẫu
* **Dịch vụ tiếp nhận:** Notification Service
* **Quyền hạn truy cập:** `Core service · notifications:send`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

Body bắt buộc, phải khớp đúng một trong hai schema (oneOf):

**Email có actionUrl: verify_email/reset_password/staff_activation**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `template` | `string` | Có | Enum: `verify_email`, `reset_password`, `staff_activation` |
| `recipient` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `data` | `object` | Có | Không nhận trường ngoài schema |
| `data.actionUrl` | `string` | Có | URI; tối đa 2.048 ký tự |

**Email vé: ticket_issued**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `template` | `string` | Có | Cố định `ticket_issued` |
| `recipient` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `data` | `object` | Có | Không nhận trường ngoài schema |
| `data.bookingId` | `string` | Có | UUID |
| `data.bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `data.tickets` | `array` | Có | Phần tử: `object`; tối thiểu 1, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `data.tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
| `data.tickets[].qrToken` | `string` | Có | **Canonical** 8 ký tự regex `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}# API Contract — Cinema Ticket Booking System

## 1. Quy ước chung và Kiến trúc giao tiếp

Hệ thống Cinema Ticket Booking gồm **1 Front-end SPA (React)** và **3 Dịch vụ RESTful API (Express 5, Node.js 22 LTS)** theo kiến trúc hướng dịch vụ (SOA):
- **Core API Service (`services/api`)**: Cổng nghiệp vụ chính quản lý tài khoản, danh mục, lịch chiếu, ghế, đặt vé, soát vé và báo cáo doanh thu. Base URL: `/api/v1` (Local: `http://localhost:3000/api/v1`, Cloud: qua Vercel rewrite hoặc Render HTTPS).
- **Payment Service (`services/payment`)**: Dịch vụ mô phỏng giao dịch thanh toán và hoàn tiền, phát webhook HMAC sang Core API. Base URL: `/api/v1` (Local: `http://localhost:3001/api/v1`).
- **Notification Service (`services/notification`)**: Dịch vụ nhận job gửi email xác thực tài khoản, kích hoạt nhân viên, reset mật khẩu và phát hành vé điện tử có mã QR qua SMTP/Resend. Base URL: `/api/v1` (Local: `http://localhost:3002/api/v1`).

### 1.1. Cấu trúc Response Envelope chuẩn

Mọi phản hồi JSON từ cả 3 dịch vụ theo envelope thống nhất (`packages/server/http.js`). Đây là contract đích, đối chiếu OpenAPI 3.1.0, version 0.2.0, commit [`e440e38`](https://github.com/DucPham-it/cinema-order-web/tree/e440e38ed1637c275552516afb4a09c7663f32d2/contracts); chưa phải bằng chứng endpoint đã triển khai:

**Phản hồi thành công (2xx):**
```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": { "accepted": true }
}
```

**Phản hồi lỗi (4xx / 5xx):**
```json
{
  "success": false,
  "statusCode": 409,
  "message": "Ghế đã được giữ hoặc không khả dụng",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": [
      { "field": "seatIds", "code": "CONFLICT" }
    ]
  },
  "requestId": "req_01HP8XYZ..."
}
```

**Quy ước schema và validation:**

- JSON dùng camelCase. ID theo UUID; date-time ISO 8601, thời điểm lưu UTC, lịch/ngày chiếu và báo cáo theo Asia/Ho_Chi_Minh. `date` là YYYY-MM-DD, giờ lọc HH:mm.
- `Có` nghĩa là trường phải xuất hiện. `Không` nghĩa là có thể bỏ trường. `null` chỉ hợp lệ khi kiểu cho phép null; không được đồng nhất nullable với optional. Các object request/response trong schema dưới đây không nhận trường ngoài khai báo. Với bảng lồng nhau, dấu `.` chỉ trường con, `[]` chỉ phần tử của mảng; không phải tên key JSON theo nghĩa đen.
- Tiền VND là số nguyên an toàn JSON, không dùng float; tổng booking/giá từ 0 đến 9.007.199.254.740.991; giao dịch Payment/refund > 0. Số doanh thu ròng có thể âm trong phạm vi integer an toàn theo schema báo cáo. Quantity nguyên dương int32; không cap số lượng combo nghiệp vụ.
- Phân trang mặc định page=1, pageSize=20, pageSize tối đa 100; suggestions riêng mặc định 5, tối đa 20. Danh sách hợp lệ không có dữ liệu trả 200, `items: []` và pagination tương ứng nếu endpoint có phân trang. Sort/filter theo từng API.
- Envelope thành công: `success=true`, `statusCode` bằng HTTP status cụ thể, `message` string 1–500 ký tự, `data` theo schema của endpoint; đủ bốn trường. HTTP 202 là accepted/processing, không mặc nhiên hoàn thành nghiệp vụ. Envelope lỗi dùng ErrorResponse. HTTP 400: JSON malformed; 401: xác thực không hợp lệ; 403: role/quyền không hợp lệ; 404: không tồn tại hoặc sai owner/scope theo endpoint; 409: xung đột nghiệp vụ; 413: body quá lớn; 422: dữ liệu không hợp lệ; 429: vượt rate limit; 500: lỗi hệ thống generic; 503: tạm không khả dụng theo API có khai báo. Không lộ stack/SQL/secret. `X-Request-Id` xuyên service.
- Các JSON ví dụ là fixture minh họa, không phải token/ID thật hay toàn bộ schema. Schema bảng dưới bổ sung tất cả trường và constraint của OpenAPI; rule nghiệp vụ trong từng API có thể chặt hơn validation JSON Schema.

**Shared Schemas (định nghĩa dùng chung tại mục 1.1):**

<a id="schema-errorresponse"></a>

**`ErrorResponse`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `success` | `boolean` | Có | Cố định `false` |
| `statusCode` | `integer` | Có | 400–599 |
| `message` | `string` | Có | 1–500 ký tự |
| `error` | `object` | Có | Không nhận trường ngoài schema |
| `error.code` | `string` | Có | 1–80 ký tự |
| `error.details` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `error.details[].field` | `string` | Không | 1–200 ký tự |
| `error.details[].code` | `string` | Không | 1–80 ký tự |
| `requestId` | `string` | Có | 1–128 ký tự |

<a id="schema-pagination"></a>

**`Pagination`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `page` | `integer` | Có | 1–1.000.000 |
| `pageSize` | `integer` | Có | 1–100 |
| `total` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-user"></a>

**`User`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `fullName` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `emailVerified` | `boolean` | Có | — |
| `disabled` | `boolean` | Có | — |

<a id="schema-showtime"></a>

**`Showtime`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `movieId` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `endsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `status` | `string` | Có | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |

<a id="schema-hold"></a>

**`Hold`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `holdToken` | `string hoặc null` | Có | 32–512 ký tự nếu không null |

<a id="schema-contact"></a>

**`Contact`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string` | Có | Pattern `^\+?[0-9]{8,15}$` |

<a id="schema-bookedseat"></a>

**`BookedSeat`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-bookedcombo"></a>

**`BookedCombo`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `comboId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–200 ký tự |
| `unitPriceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `quantity` | `integer` | Có | 1–2.147.483.647 |

<a id="schema-ticket"></a>

**`Ticket`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `qrToken` | `string hoặc null` | Có | canonical 8 ký tự hoặc null |

<a id="schema-bookingsummary"></a>

**`BookingSummary`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

<a id="schema-reportmetrics"></a>

**`ReportMetrics`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

<a id="schema-bookingdetail"></a>

**`BookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-guestbookingdetail"></a>

**`GuestBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-operationsbookingdetail"></a>

**`OperationsBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: `object`; tối thiểu 0, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `tickets[].id` | `string` | Có | UUID |
| `tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
| `tickets[].status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-reportrow"></a>

**`ReportRow`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupKey` | `string` | Có | 1–128 ký tự |
| `label` | `string` | Có | 1–200 ký tự |
| `movieId` | `string hoặc null` | Có | UUID nếu không null |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `date` | `string hoặc null` | Có | ISO date YYYY-MM-DD nếu không null |
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

### 1.2. Cơ chế Định danh, Xác thực & Phân quyền

| Loại Header / Cookie | Tên gọi | Phạm vi sử dụng | Ý nghĩa & Quy tắc bảo mật |
|---|---|---|---|
| **Access Token** | `Authorization: Bearer <jwt>` | Khách hàng đã đăng nhập, Nhân viên, Quản lý, Admin | JWT HS256, hạn 15 phút, chỉ lưu trong bộ nhớ (memory) của client, không lưu `localStorage`. |
| **Refresh Cookie** | `Cookie: refresh_token=<string>` | `/auth/refresh`, `/auth/logout` | Chuỗi ngẫu nhiên 32 byte băm SHA-256 lưu DB, thuộc tính `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Yêu cầu kiểm tra header `Origin`. Family hạn tuyệt đối 7 ngày, xoay vòng không gia hạn, thu hồi cả family nếu reuse. |
| **Guest Session** | `X-Guest-Session: <uuid>` | `POST /showtimes/{id}/holds` | Bắt buộc với Guest khi tạo hold, UUID ngẫu nhiên theo tab; không thay thế credential holdToken. Dùng để chống giữ ghế ảo và gắn định danh actor cho phiên giữ. |
| **Guest Hold Token** | `X-Hold-Token: <token>` | `DELETE/PATCH /holds/{id}`, `POST /bookings` | Token bảo mật 43 ký tự sinh bằng HMAC-SHA256 theo phiên bản khóa tại Core, cấp cho Guest khi giữ ghế. Bắt buộc gửi kèm để chứng minh quyền sở hữu phiên giữ khi đổi/nhả ghế hoặc tạo đơn. |
| **Guest Booking Code** | `X-Booking-Code: <token>` | `POST .../payments`, `POST .../payments/{paymentId}/simulations`, `POST .../cancellations`; tra cứu qua body `POST /bookings/lookup` | Mã đặt chỗ bí mật sinh bằng HMAC-SHA256 cấp cho Guest sau khi tạo đơn. Bắt buộc gửi qua header khi thao tác thanh toán/hủy hoặc gửi qua body khi tra cứu. |
| **Idempotency Key** | `Idempotency-Key: <key>` | Các thao tác nhạy cảm: Tạo hold, tạo booking, tạo payment, refund, notification, hủy vé | Chuỗi 1..128 ký tự `[A-Za-z0-9._:-]`. Hệ thống băm canonical request hash; nếu cùng key và cùng hash thì trả lại kết quả cũ (replay an toàn), nếu cùng key khác payload thì trả `409 IDEMPOTENCY_MISMATCH`. |
| **Service API Key** | `X-API-Key: <key>` | Giao tiếp nội bộ giữa 3 dịch vụ | Khóa bí mật tĩnh cấu hình qua biến môi trường, so sánh an toàn thời gian (`timingSafeEqual`). |
| **Service Token** | `Authorization: Bearer <ed25519_jwt>` | Core → Payment / Notification; Payment → Core webhook | Token JWT ký bằng Ed25519 (EdDSA), hạn 60 giây, kiểm tra `aud`, `iss`, `scope`, chữ ký, thời hạn chặt chẽ; gửi cùng X-API-Key, webhook còn cần chữ ký và timestamp. |
| **Webhook Signature** | `X-Webhook-Signature`, `X-Webhook-Timestamp` | Payment → Core webhook | Ký HMAC-SHA256 dạng hex trên timestamp ASCII + dấu `.` + raw body bytes bằng secret riêng. Thời gian timestamp không được lệch quá 300 giây (chống tấn công phát lại - replay attack). |


**Quy tắc áp dụng:**

- JWT người dùng: ký HS256, kiểm chữ ký/algorithm whitelist, iss/aud/exp/auth_version; role, rạp, trạng thái tài khoản hiện hành được kiểm tại Core. FE chỉ lưu access token trong memory; refresh/logout qua same-origin, Origin đúng WEB_ORIGIN. Logout thu hồi refresh family nhưng access JWT cũ có thể còn hiệu lực đến exp (tối đa 15 phút).
- Header `Authorization` là Service JWT EdDSA ở các API nội bộ, không phải access JWT người dùng. Xác minh X-API-Key timing-safe; webhook kiểm thêm chữ ký raw body và timestamp, tối đa lệch 300 giây. Browser không gọi Payment/Notification trực tiếp.
- Guest holdToken và bookingCode giữ mã HMAC-SHA256 43 ký tự base64url (API opaque 32–512) và SHA-256 hash như cũ. Ticket response/Notification request chỉ dùng qrToken canonical 8 ký tự từ HMAC-SHA256 40 bit UUID/version/nonce, lưu HMAC lookup hash bằng CORE_QR_LOOKUP_KEY độc lập. **POST /ticket-check-ins nhận input thô 8–64 ký tự** (có thể chữ thường, dấu gạch, whitespace), server uppercase/xóa `-` và whitespace rồi validate canonical; không lưu raw credential. Rotate giữ khóa cũ khi còn credential cần tái tạo. Customer không nhận Guest holdToken/bookingCode; QR chỉ trả khi hợp lệ. Token verify/reset/activation và refresh dùng ngẫu nhiên, khác cơ chế HMAC này. Xem Database Contract mục 3.2 để triển khai helper, keyring và outbox mã hóa email action token.
- Idempotency: auth trước replay; scope actor/operation/resource, canonical hash gồm method/path/resource/payload chuẩn hóa; replay giữ status/DTO/credential gốc. Cùng key khác hash 409; giữ metadata Core 7 ngày sau terminal; identity kinh tế và dedup event vẫn giữ độc lập. Không log credential/hash/key; các endpoint tra cứu/ghế/dữ liệu nhạy cảm dùng no-store theo contract.
- Nguồn chuẩn machine-readable: [Core OpenAPI](../../contracts/openapi.core.json), [Payment OpenAPI](../../contracts/openapi.payment.json), [Notification OpenAPI](../../contracts/openapi.notification.json), [Database Contract](database-contract.md). Shared Zod và generator sẽ triển khai theo kế hoạch tuần 2; tài liệu này diễn giải contract hiện có, không tạo contract mới.

---

## 2. Phân hệ Xác thực & Quản lý Người dùng (Auth & Users)

### POST `/api/v1/auth/register`

* **Chức năng:** Đăng ký
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |
| `fullName` | `string` | Có | 1–100 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123",
  "fullName": "Nguyễn Linh"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer được đăng ký; chuẩn hóa email bằng lower/trim và băm mật khẩu bcrypt.
- Email trùng vẫn trả 202, không đổi role/password của tài khoản hiện có.
- Tạo token verify_email 24 giờ và outbox trong cùng transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/email-verifications`

* **Chức năng:** Xác thực email
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token verify_email dùng một lần trong 24 giờ; khóa token/user và cập nhật email_verified_at.
- Không dùng endpoint này để kích hoạt Staff/Manager.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `verified` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "verified": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/email-verification-requests`

* **Chức năng:** Yêu cầu gửi lại email xác thực
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho Customer chưa verify, token mới 24 giờ vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-reset-requests`

* **Chức năng:** Yêu cầu đặt lại mật khẩu
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho user đã verify và không khóa.
- Token mới 30 phút vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-resets`

* **Chức năng:** Đổi mật khẩu bằng token một lần
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-pass-456"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token reset_password 30 phút, dùng một lần.
- Cập nhật mật khẩu bcrypt, tăng auth_version, thu hồi mọi refresh family và vô hiệu token reset cũ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `updated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "updated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/login`

* **Chức năng:** Đăng nhập và set cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | 1–1.024 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Sai email/password trả 401; đúng password nhưng chưa verify hoặc disabled trả 403.
- Access JWT HS256 15 phút, kiểm iss/aud/exp/auth_version; mỗi request bảo vệ kiểm role/scope/disabled/version hiện hành trong DB.
- Refresh token lưu hash, family 7 ngày; cookie Secure HttpOnly SameSite Strict.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–4.096 ký tự |
| `expiresIn` | `integer` | Có | Cố định `900` |
| `user` | [`User`](#schema-user) | Có | Object theo schema dùng chung |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token",
    "expiresIn": 900,
    "user": {
      "id": "00000000-0000-4000-8000-000000000001",
      "fullName": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000",
      "role": "customer",
      "cinemaId": null,
      "emailVerified": true,
      "disabled": false
    }
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Sai thông tin đăng nhập
- **HTTP `403`**: Tài khoản chưa kích hoạt hoặc bị khóa
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/refresh`

* **Chức năng:** Xoay cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN.
- Rotate refresh token trong transaction; reuse thu hồi toàn family và trả 401.
- TTL tuyệt đối của family 7 ngày, không gia hạn khi rotate.
- User disabled/unverified trả 401.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–500 ký tự |
| `expiresIn` | `integer` | Có | 0–2.147.483.647 |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

Cookie ví dụ dùng Max-Age=604800; khi rotate thực tế giữ TTL tuyệt đối của family, không gia hạn thêm 7 ngày.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token_2",
    "expiresIn": 900
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/logout`

* **Chức năng:** Thu hồi phiên và xóa cookie
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN; thu hồi refresh family, xóa cookie; client xóa access token trong memory.
- Access token cũ có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version và trạng thái/quyền hiện hành.
- Không yêu cầu JWT cũ trả 401 ngay chỉ vì logout.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `loggedOut` | `boolean` | Có | — |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "loggedOut": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/me`

* **Chức năng:** Đọc hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ chính chủ; fullName/email/phone dùng autofill; không trả hash hoặc token.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/me`

* **Chức năng:** Cập nhật hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `fullName` | `string` | Có | 1–100 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "fullName": "Nguyễn Linh",
  "phone": "0900000000"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ sửa fullName và phone.
- Phone hồ sơ nullable, nhưng checkout bắt buộc có phone.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/admin/users`

* **Chức năng:** Danh sách tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `role` | `query` | `string` | Không | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; filter role/cinemaId, sort created_at DESC,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`User`](#schema-user); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000002",
        "fullName": "Nhân viên",
        "email": "staff@example.test",
        "phone": null,
        "role": "staff",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "emailVerified": false,
        "disabled": false
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/users`

* **Chức năng:** Tạo Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `fullName` | `string` | Có | 1–100 ký tự |
| `role` | `string` | Có | Enum: `staff`, `manager` |
| `cinemaId` | `string` | Có | UUID |
| `phone` | `string hoặc null` | Không | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Admin tạo Staff/Manager đúng rạp active; email unique, password hash ngẫu nhiên không tiết lộ; email_verified_at null.
- Token activate_staff 24 giờ và outbox trong transaction; không trả mật khẩu hoặc token kích hoạt.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "staff",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": false,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EMAIL_ALREADY_EXISTS, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EMAIL_ALREADY_EXISTS`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EMAIL_ALREADY_EXISTS` | Email đã tồn tại khi Admin tạo nhân viên. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### PUT `/api/v1/admin/users/{userId}/access`

* **Chức năng:** Thay quyền và phạm vi rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `disabled` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "role": "manager",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "disabled": false
}
```

**Quy tắc xử lý nghiệp vụ:**

- Customer/Admin không chuyển role; Staff và Manager được chuyển qua lại, rạp phải active.
- Customer/Admin có cinemaId null; không khóa admin active cuối cùng.
- Đổi role/rạp/disabled làm auth_version tăng và thu hồi refresh.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "manager",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ROLE_TRANSITION_NOT_ALLOWED, LAST_ADMIN, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ROLE_TRANSITION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ROLE_TRANSITION_NOT_ALLOWED`, `LAST_ADMIN`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ROLE_TRANSITION_NOT_ALLOWED` | Đổi role ngoài các chuyển đổi được phép. |
  | `LAST_ADMIN` | Thao tác làm mất Admin active cuối cùng. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### POST `/api/v1/auth/staff-activations`

* **Chức năng:** Kích hoạt Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-staff-pass"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token activate_staff lưu hash, hạn 24 giờ, dùng một lần.
- Chỉ Staff/Manager chưa verify, rạp active, không khóa.
- Đặt mật khẩu và xác minh email atomic; không tự login.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `activated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "activated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED, ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`, `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

### POST `/api/v1/admin/users/{userId}/activation-requests`

* **Chức năng:** Gửi lại lời mời kích hoạt
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Staff/Manager chưa verify, không khóa, rạp active.
- Vô hiệu token cũ và phát token mới 24 giờ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ACCOUNT_NOT_ACTIVATABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

## 3. Phân hệ Danh mục & Lịch chiếu Công khai (Public Catalog & Showtimes)

### GET `/api/v1/movies`

* **Chức năng:** Tìm kiếm, lọc và phân trang phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Không | Sau trim tối đa 100 ký tự theo quy tắc nghiệp vụ |
| `genreId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `coming_soon`, `now_showing` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q trim tối đa 100 ký tự theo quy tắc nghiệp vụ; tìm contains ILIKE, escape wildcard.
- Loại phim archived; các filter kết hợp AND; sort title,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–200 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "posterUrl": "https://example.test/poster.jpg",
        "status": "now_showing"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/suggestions`

* **Chức năng:** Autocomplete tên phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Có | 1–100 ký tự |
| `pageSize` | `query` | `integer` | Không | 1–20; mặc định 5 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q sau trim không rỗng; dùng cùng cách tìm kiếm với movies, sort title,id, tối đa 20 kết quả.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời"
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/{movieId}`

* **Chức năng:** Chi tiết phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không trả phim archived; UUID sai định dạng trả 422, không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "durationMinutes": 100,
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "posterUrl": "https://example.test/poster.jpg",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "ageRating": "P",
    "status": "now_showing"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/genres`

* **Chức năng:** Thể loại để lọc
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Sort name,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas`

* **Chức năng:** Danh sách cụm rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ rạp active; sort name,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–200 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes`

* **Chức năng:** Lọc suất mở bán theo phim, rạp, ngày, định dạng và giờ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `query` | `string` | Không | UUID |
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `format` | `query` | `string` | Không | Enum: `2D`, `3D`, `IMAX` |
| `fromTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `toTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất on_sale, startsAt > now, rạp/phòng active, phim không archived.
- Filter AND; fromTime/toTime cần date, fromTime < toTime.
- Khoảng [fromTime,toTime) theo giờ Việt Nam, mặc định cả ngày; sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}`

* **Chức năng:** Thông tin suất
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất đang bán như public list; quá giờ hoặc đóng bán trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}/seats`

* **Chức năng:** Sơ đồ và trạng thái ghế để polling
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Trả snapshot đầy đủ, sort rowLabel/segmentNo/seatNumber.
- Ghế held hết hạn được coi là available; priceVnd null nghĩa là thiếu rule, khác giá 0.
- Không lộ chủ giữ ghế; polling 3 giây và no-store.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `showtimeId` | `string` | Có | UUID |
| `seats` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `seats[].id` | `string` | Có | UUID |
| `seats[].label` | `string` | Có | 1–500 ký tự |
| `seats[].rowLabel` | `string` | Có | 1–500 ký tự |
| `seats[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `seats[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `seats[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `seats[].status` | `string` | Có | Enum: `available`, `held`, `sold` |
| `seats[].x` | `integer` | Có | 0–2.147.483.647 |
| `seats[].y` | `integer` | Có | 0–2.147.483.647 |
| `seats[].priceVnd` | `integer hoặc null` | Có | 0–9.007.199.254.740.991 nếu không null |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seats": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "label": "A1",
        "rowLabel": "A",
        "seatNumber": 1,
        "segmentNo": 1,
        "kind": "standard",
        "status": "available",
        "x": 1,
        "y": 1,
        "priceVnd": 95000
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas/{cinemaId}/combos`

* **Chức năng:** Combo được bán tại rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active, chỉ combo active thuộc rạp, giá >= 0; sort name,id.
- Rạp inactive trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 4. Phân hệ Đặt vé, Giữ ghế & Soát vé (Booking, Seat Holds & Tickets)

### POST `/api/v1/showtimes/{showtimeId}/holds`

* **Chức năng:** Giữ ghế và cấp holdToken cho guest
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Guest / Customer`
* **Xác thực thực tế:** Customer: access JWT; Guest: không cần JWT nhưng bắt buộc `X-Guest-Session` UUID và Idempotency-Key. Session không thay holdToken.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |
| `X-Guest-Session` | `header` | `string` | Có với Guest | UUID; không phải credential sở hữu hold |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000007"
  ]
}
```

**Quy tắc xử lý nghiệp vụ:**

- Guest bắt buộc X-Guest-Session UUID per tab; Customer dùng JWT.
- Session không phải credential xác thực hold.
- Tối đa một hold active hoặc booking pending còn hạn trên mỗi actor/suất, rate limit theo IP/actor.
- Idempotency-Key theo actor/suất.
- Khóa showtime trước khi ghi kho; giải phóng stale, chỉ on_sale trước start, 1–8 vị trí unique cùng suất, đủ giá (0 hợp lệ).
- Chặn ghế lẻ mới chỉ ở giữa hai vị trí không khả dụng cùng segment, không chặn mép; ghế đôi tính một vị trí.
- TTL=min(now+5 phút, startsAt), version=1.
- Guest holdToken opaque, Customer null.
- HMAC-SHA256 theo purpose hold, UUID và credential_key_version; lưu SHA-256 hash, replay tái tạo đúng mã dù rotate active key.
- Chỉ trả token cho caller chứng minh yêu cầu tạo ban đầu bằng guest session và cùng key/hash; thao tác sau cần holdToken.
- Không đưa guest session/key vào URL hoặc log; lấy DB clock_timestamp() sau khi có lock để kiểm hết hạn.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Hold`](#schema-hold) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000007"
    ],
    "version": 1,
    "expiresAt": "2026-12-20T10:05:00Z",
    "holdToken": "hold_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SEAT_UNAVAILABLE, ORPHAN_SEAT, HOLD_ALREADY_ACTIVE, SHOWTIME_NOT_BOOKABLE, PRICE_UNAVAILABLE, IDEMPOTENCY_MISMATCH
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `HOLD_ALREADY_ACTIVE`, `SHOWTIME_NOT_BOOKABLE`, `PRICE_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `HOLD_ALREADY_ACTIVE` | Actor đã có hold active hoặc booking pending còn hạn trên suất. |
  | `SHOWTIME_NOT_BOOKABLE` | Suất không đủ điều kiện đặt (không on_sale hoặc đã đến giờ chiếu). |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |


---

### DELETE `/api/v1/holds/{holdId}`

* **Chức năng:** Giải phóng phiên giữ chưa tạo đơn
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; hold active chưa booking thì nhả đúng ghế; released/expired trả trạng thái terminal; converted trả 409.
- Lấy DB clock_timestamp() sau khi có lock.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `released`, `expired` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "status": "released"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_CONVERTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_CONVERTED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_CONVERTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_CONVERTED` | Hold đã chuyển thành booking. |


---

### PATCH `/api/v1/holds/{holdId}`

* **Chức năng:** Đổi ghế atomic
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `expectedVersion` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000008"
  ],
  "expectedVersion": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; khóa showtime → hold → kho; hold active chưa booking và còn hạn.
- Cùng danh sách no-op 200; khác danh sách mà expectedVersion stale trả 409.
- Kiểm toàn bộ danh sách ghế dự kiến, ghế lẻ mới ở giữa; đổi atomic, version+1, giữ ID/TTL và token.
- Lỗi rollback giữ ghế cũ còn hiệu lực; không hồi sinh hold hết hạn.
- Kiểm clock_timestamp() sau khi có lock; không dùng hold.version làm credential key version.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000008"
    ],
    "version": 2,
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, SEAT_UNAVAILABLE, ORPHAN_SEAT, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings`

* **Chức năng:** Tạo đơn và chốt giá
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `holdId` | `string` | Có | UUID |
| `holdVersion` | `integer` | Có | 1–2.147.483.647 |
| `combos` | `array` | Không | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `combos[].comboId` | `string` | Có | UUID |
| `combos[].quantity` | `integer` | Có | 1–2.147.483.647 |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |

*Ví dụ payload gửi lên:*
```json
{
  "holdId": "00000000-0000-4000-8000-000000000011",
  "holdVersion": 1,
  "combos": [
    {
      "comboId": "00000000-0000-4000-8000-000000000010",
      "quantity": 1
    }
  ],
  "contact": {
    "name": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000"
  }
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/hold/kho, holdVersion khớp, hold active còn hạn.
- Contact đủ, combos optional mặc định [], comboId unique, quantity nguyên dương int32, combo active đúng rạp, tổng <= MAX_SAFE_INTEGER.
- Chốt snapshot giá server; hold converted.
- Tổng > 0: pending_payment, paymentRequired=true, expiresAt bằng hold expiry, ghế held gắn booking.
- Tổng = 0: confirmed/paymentRequired=false, ghế sold, phát QR và outbox atomic, không gọi Payment.
- Guest có bookingCode, Customer null; replay 7 ngày sau terminal trả kết quả tạo.
- FE xác nhận tổng mới trước payment.
- Lấy clock_timestamp() sau khi lock.
- Booking code/QR dùng HMAC purpose booking/ticket, UUID và key version; replay tái tạo credential theo version đã lưu.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed` |
| `paymentRequired` | `boolean` | Có | — |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789",
    "status": "pending_payment",
    "paymentRequired": true,
    "totalVnd": 160000,
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "expiresAt": "2026-12-20T10:05:00Z",
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "tickets": []
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, IDEMPOTENCY_MISMATCH, COMBO_UNAVAILABLE, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `IDEMPOTENCY_MISMATCH`, `COMBO_UNAVAILABLE`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `COMBO_UNAVAILABLE` | Combo không active hoặc không thuộc rạp của suất. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings/lookup`

* **Chức năng:** Tra cứu guest bằng mã trong body
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public + mã guest`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `bookingCode` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ đơn Guest có user_id null, tra SHA-256 hash của booking code bằng index; mã sai trả 404.
- Mask contact, no-store và rate limit.
- Chỉ trả `qrToken` nếu booking `confirmed` và vé `valid`; vé `checked_in`/`void` trả `null`. Ở màn tra cứu/chi tiết vé **được phép xem**, frontend hiển thị QR và đúng `qrToken` dạng văn bản có thể sao chép từ response; không phát credential mới hoặc để lộ mã ngoài phạm vi quyền.
- Tái tạo mã vé HMAC theo ticket UUID/key version/`qr_nonce`, trả canonical đúng 8 ký tự hoặc null theo trạng thái; không trả hash/version/nonce.
- Thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`GuestBookingDetail`](#schema-guestbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### GET `/api/v1/me/bookings`

* **Chức năng:** Lịch sử vé của tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ booking của Customer chính chủ; sort createdAt DESC,id; không gộp đơn Guest vào lịch sử.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn của chính chủ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer chính chủ; sai chủ trả 404.
- QR chỉ valid + confirmed; checked_in/void trả null.
- Pending quá hạn chuyển terminal.
- Tái tạo QR HMAC theo ticket ID/key version; không trả hash/version, thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`BookingDetail`](#schema-bookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### POST `/api/v1/bookings/{bookingId}/payments`

* **Chức năng:** Khởi tạo một lần thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- paymentId ở API Core là attempt UUID; không nhận amount từ FE.
- Auth/replay trước state; chỉ pending_payment, total>0, còn hạn; một attempt/booking.
- Tạo attempt/outbox atomic, gọi Payment ngoài transaction; attemptRef/key ổn định. 201 pending; 202 khi kết quả transport chưa rõ, retry cùng key, không tạo attempt mới.
- Free/terminal trả 409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `pending` |
| `checkoutPath` | `string` | Có | 1–512 ký tự |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "pending",
    "checkoutPath": "/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, IDEMPOTENCY_MISMATCH, PAYMENT_ALREADY_PENDING
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `IDEMPOTENCY_MISMATCH`, `PAYMENT_ALREADY_PENDING`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `PAYMENT_ALREADY_PENDING` | Đã có payment attempt pending, không tạo attempt khác. |


---

### POST `/api/v1/bookings/{bookingId}/payments/{paymentId}/simulations`

* **Chức năng:** Mô phỏng thao tác cổng thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code · demo only`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Core attempt ID phải thuộc booking và đã có external payment ID; chỉ DEMO_PAYMENT_ENABLED.
- Cùng outcome replay 202, khác outcome 409.
- Timeout retry transport, không tạo attempt mới; chỉ callback đã xác minh mới xác nhận booking.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, PAYMENT_NOT_READY, PAYMENT_OUTCOME_CONFLICT
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `PAYMENT_NOT_READY`, `PAYMENT_OUTCOME_CONFLICT`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `PAYMENT_NOT_READY` | Payment chưa có external ID cần thiết để mô phỏng. |
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |


---

### POST `/api/v1/bookings/{bookingId}/cancellations`

* **Chức năng:** Hủy đơn theo chính sách
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ghế ngay 200; success đến sau hoàn late_payment.
- Confirmed: ít nhất 120 phút trước start, chưa vé checked_in, void toàn bộ vé.
- Free total=0: cancelled và nhả ngay 200, không Payment.
- Paid: cancellation_pending + full refund outbox, trả 202; chỉ refund success mới cancelled và nhả ghế sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund nữa.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

### POST `/api/v1/ticket-check-ins`

* **Chức năng:** Soát vé tại rạp bằng biểu mẫu nhập hoặc dán `qrToken` có sẵn trên vé điện tử QR
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `qrToken` | `string` (input thô) | Có | Dài 8–64 ký tự, có thể chữ thường, dấu gạch `-` và whitespace; server uppercase/xóa `-`/whitespace rồi validate `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}# API Contract — Cinema Ticket Booking System

## 1. Quy ước chung và Kiến trúc giao tiếp

Hệ thống Cinema Ticket Booking gồm **1 Front-end SPA (React)** và **3 Dịch vụ RESTful API (Express 5, Node.js 22 LTS)** theo kiến trúc hướng dịch vụ (SOA):
- **Core API Service (`services/api`)**: Cổng nghiệp vụ chính quản lý tài khoản, danh mục, lịch chiếu, ghế, đặt vé, soát vé và báo cáo doanh thu. Base URL: `/api/v1` (Local: `http://localhost:3000/api/v1`, Cloud: qua Vercel rewrite hoặc Render HTTPS).
- **Payment Service (`services/payment`)**: Dịch vụ mô phỏng giao dịch thanh toán và hoàn tiền, phát webhook HMAC sang Core API. Base URL: `/api/v1` (Local: `http://localhost:3001/api/v1`).
- **Notification Service (`services/notification`)**: Dịch vụ nhận job gửi email xác thực tài khoản, kích hoạt nhân viên, reset mật khẩu và phát hành vé điện tử có mã QR qua SMTP/Resend. Base URL: `/api/v1` (Local: `http://localhost:3002/api/v1`).

### 1.1. Cấu trúc Response Envelope chuẩn

Mọi phản hồi JSON từ cả 3 dịch vụ theo envelope thống nhất (`packages/server/http.js`). Đây là contract đích, đối chiếu OpenAPI 3.1.0, version 0.2.0, commit [`e440e38`](https://github.com/DucPham-it/cinema-order-web/tree/e440e38ed1637c275552516afb4a09c7663f32d2/contracts); chưa phải bằng chứng endpoint đã triển khai:

**Phản hồi thành công (2xx):**
```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": { "accepted": true }
}
```

**Phản hồi lỗi (4xx / 5xx):**
```json
{
  "success": false,
  "statusCode": 409,
  "message": "Ghế đã được giữ hoặc không khả dụng",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": [
      { "field": "seatIds", "code": "CONFLICT" }
    ]
  },
  "requestId": "req_01HP8XYZ..."
}
```

**Quy ước schema và validation:**

- JSON dùng camelCase. ID theo UUID; date-time ISO 8601, thời điểm lưu UTC, lịch/ngày chiếu và báo cáo theo Asia/Ho_Chi_Minh. `date` là YYYY-MM-DD, giờ lọc HH:mm.
- `Có` nghĩa là trường phải xuất hiện. `Không` nghĩa là có thể bỏ trường. `null` chỉ hợp lệ khi kiểu cho phép null; không được đồng nhất nullable với optional. Các object request/response trong schema dưới đây không nhận trường ngoài khai báo. Với bảng lồng nhau, dấu `.` chỉ trường con, `[]` chỉ phần tử của mảng; không phải tên key JSON theo nghĩa đen.
- Tiền VND là số nguyên an toàn JSON, không dùng float; tổng booking/giá từ 0 đến 9.007.199.254.740.991; giao dịch Payment/refund > 0. Số doanh thu ròng có thể âm trong phạm vi integer an toàn theo schema báo cáo. Quantity nguyên dương int32; không cap số lượng combo nghiệp vụ.
- Phân trang mặc định page=1, pageSize=20, pageSize tối đa 100; suggestions riêng mặc định 5, tối đa 20. Danh sách hợp lệ không có dữ liệu trả 200, `items: []` và pagination tương ứng nếu endpoint có phân trang. Sort/filter theo từng API.
- Envelope thành công: `success=true`, `statusCode` bằng HTTP status cụ thể, `message` string 1–500 ký tự, `data` theo schema của endpoint; đủ bốn trường. HTTP 202 là accepted/processing, không mặc nhiên hoàn thành nghiệp vụ. Envelope lỗi dùng ErrorResponse. HTTP 400: JSON malformed; 401: xác thực không hợp lệ; 403: role/quyền không hợp lệ; 404: không tồn tại hoặc sai owner/scope theo endpoint; 409: xung đột nghiệp vụ; 413: body quá lớn; 422: dữ liệu không hợp lệ; 429: vượt rate limit; 500: lỗi hệ thống generic; 503: tạm không khả dụng theo API có khai báo. Không lộ stack/SQL/secret. `X-Request-Id` xuyên service.
- Các JSON ví dụ là fixture minh họa, không phải token/ID thật hay toàn bộ schema. Schema bảng dưới bổ sung tất cả trường và constraint của OpenAPI; rule nghiệp vụ trong từng API có thể chặt hơn validation JSON Schema.

**Shared Schemas (định nghĩa dùng chung tại mục 1.1):**

<a id="schema-errorresponse"></a>

**`ErrorResponse`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `success` | `boolean` | Có | Cố định `false` |
| `statusCode` | `integer` | Có | 400–599 |
| `message` | `string` | Có | 1–500 ký tự |
| `error` | `object` | Có | Không nhận trường ngoài schema |
| `error.code` | `string` | Có | 1–80 ký tự |
| `error.details` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `error.details[].field` | `string` | Không | 1–200 ký tự |
| `error.details[].code` | `string` | Không | 1–80 ký tự |
| `requestId` | `string` | Có | 1–128 ký tự |

<a id="schema-pagination"></a>

**`Pagination`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `page` | `integer` | Có | 1–1.000.000 |
| `pageSize` | `integer` | Có | 1–100 |
| `total` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-user"></a>

**`User`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `fullName` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `emailVerified` | `boolean` | Có | — |
| `disabled` | `boolean` | Có | — |

<a id="schema-showtime"></a>

**`Showtime`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `movieId` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `endsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `status` | `string` | Có | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |

<a id="schema-hold"></a>

**`Hold`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `holdToken` | `string hoặc null` | Có | 32–512 ký tự nếu không null |

<a id="schema-contact"></a>

**`Contact`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–100 ký tự |
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `phone` | `string` | Có | Pattern `^\+?[0-9]{8,15}$` |

<a id="schema-bookedseat"></a>

**`BookedSeat`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |

<a id="schema-bookedcombo"></a>

**`BookedCombo`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `comboId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–200 ký tự |
| `unitPriceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `quantity` | `integer` | Có | 1–2.147.483.647 |

<a id="schema-ticket"></a>

**`Ticket`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–40 ký tự |
| `status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `qrToken` | `string hoặc null` | Có | canonical 8 ký tự hoặc null |

<a id="schema-bookingsummary"></a>

**`BookingSummary`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

<a id="schema-reportmetrics"></a>

**`ReportMetrics`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

<a id="schema-bookingdetail"></a>

**`BookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-guestbookingdetail"></a>

**`GuestBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-operationsbookingdetail"></a>

**`OperationsBookingDetail`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `createdAt` | `string` | Có | ISO 8601 date-time |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `showtime` | [`Showtime`](#schema-showtime) | Có | Object theo schema dùng chung |
| `contact` | `object` | Có | Không nhận trường ngoài schema |
| `contact.name` | `string` | Có | 1–100 ký tự |
| `contact.email` | `string` | Có | 1–254 ký tự |
| `contact.phone` | `string` | Có | 1–30 ký tự |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `tickets` | `array` | Có | Phần tử: `object`; tối thiểu 0, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `tickets[].id` | `string` | Có | UUID |
| `tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
| `tickets[].status` | `string` | Có | Enum: `valid`, `checked_in`, `void` |
| `confirmedAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `cancelledAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |

<a id="schema-reportrow"></a>

**`ReportRow`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupKey` | `string` | Có | 1–128 ký tự |
| `label` | `string` | Có | 1–200 ký tự |
| `movieId` | `string hoặc null` | Có | UUID nếu không null |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `date` | `string hoặc null` | Có | ISO date YYYY-MM-DD nếu không null |
| `netRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `ticketRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `comboRevenueVnd` | `integer` | Có | −9.007.199.254.740.991 đến 9.007.199.254.740.991 |
| `issuedTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `cancelledTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `activeTicketCount` | `integer` | Có | 0–2.147.483.647 |
| `ticketCount` | `integer` | Có | 0–2.147.483.647 |
| `soldSeatCount` | `integer` | Có | 0–2.147.483.647 |
| `capacity` | `integer` | Có | 0–2.147.483.647 |
| `occupancyRate` | `number` | Có | 0–1 |

### 1.2. Cơ chế Định danh, Xác thực & Phân quyền

| Loại Header / Cookie | Tên gọi | Phạm vi sử dụng | Ý nghĩa & Quy tắc bảo mật |
|---|---|---|---|
| **Access Token** | `Authorization: Bearer <jwt>` | Khách hàng đã đăng nhập, Nhân viên, Quản lý, Admin | JWT HS256, hạn 15 phút, chỉ lưu trong bộ nhớ (memory) của client, không lưu `localStorage`. |
| **Refresh Cookie** | `Cookie: refresh_token=<string>` | `/auth/refresh`, `/auth/logout` | Chuỗi ngẫu nhiên 32 byte băm SHA-256 lưu DB, thuộc tính `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Yêu cầu kiểm tra header `Origin`. Family hạn tuyệt đối 7 ngày, xoay vòng không gia hạn, thu hồi cả family nếu reuse. |
| **Guest Session** | `X-Guest-Session: <uuid>` | `POST /showtimes/{id}/holds` | Bắt buộc với Guest khi tạo hold, UUID ngẫu nhiên theo tab; không thay thế credential holdToken. Dùng để chống giữ ghế ảo và gắn định danh actor cho phiên giữ. |
| **Guest Hold Token** | `X-Hold-Token: <token>` | `DELETE/PATCH /holds/{id}`, `POST /bookings` | Token bảo mật 43 ký tự sinh bằng HMAC-SHA256 theo phiên bản khóa tại Core, cấp cho Guest khi giữ ghế. Bắt buộc gửi kèm để chứng minh quyền sở hữu phiên giữ khi đổi/nhả ghế hoặc tạo đơn. |
| **Guest Booking Code** | `X-Booking-Code: <token>` | `POST .../payments`, `POST .../payments/{paymentId}/simulations`, `POST .../cancellations`; tra cứu qua body `POST /bookings/lookup` | Mã đặt chỗ bí mật sinh bằng HMAC-SHA256 cấp cho Guest sau khi tạo đơn. Bắt buộc gửi qua header khi thao tác thanh toán/hủy hoặc gửi qua body khi tra cứu. |
| **Idempotency Key** | `Idempotency-Key: <key>` | Các thao tác nhạy cảm: Tạo hold, tạo booking, tạo payment, refund, notification, hủy vé | Chuỗi 1..128 ký tự `[A-Za-z0-9._:-]`. Hệ thống băm canonical request hash; nếu cùng key và cùng hash thì trả lại kết quả cũ (replay an toàn), nếu cùng key khác payload thì trả `409 IDEMPOTENCY_MISMATCH`. |
| **Service API Key** | `X-API-Key: <key>` | Giao tiếp nội bộ giữa 3 dịch vụ | Khóa bí mật tĩnh cấu hình qua biến môi trường, so sánh an toàn thời gian (`timingSafeEqual`). |
| **Service Token** | `Authorization: Bearer <ed25519_jwt>` | Core → Payment / Notification; Payment → Core webhook | Token JWT ký bằng Ed25519 (EdDSA), hạn 60 giây, kiểm tra `aud`, `iss`, `scope`, chữ ký, thời hạn chặt chẽ; gửi cùng X-API-Key, webhook còn cần chữ ký và timestamp. |
| **Webhook Signature** | `X-Webhook-Signature`, `X-Webhook-Timestamp` | Payment → Core webhook | Ký HMAC-SHA256 dạng hex trên timestamp ASCII + dấu `.` + raw body bytes bằng secret riêng. Thời gian timestamp không được lệch quá 300 giây (chống tấn công phát lại - replay attack). |


**Quy tắc áp dụng:**

- JWT người dùng: ký HS256, kiểm chữ ký/algorithm whitelist, iss/aud/exp/auth_version; role, rạp, trạng thái tài khoản hiện hành được kiểm tại Core. FE chỉ lưu access token trong memory; refresh/logout qua same-origin, Origin đúng WEB_ORIGIN. Logout thu hồi refresh family nhưng access JWT cũ có thể còn hiệu lực đến exp (tối đa 15 phút).
- Header `Authorization` là Service JWT EdDSA ở các API nội bộ, không phải access JWT người dùng. Xác minh X-API-Key timing-safe; webhook kiểm thêm chữ ký raw body và timestamp, tối đa lệch 300 giây. Browser không gọi Payment/Notification trực tiếp.
- Guest holdToken và bookingCode giữ mã HMAC-SHA256 43 ký tự base64url (API opaque 32–512) và SHA-256 hash như cũ. Ticket response/Notification request chỉ dùng qrToken canonical 8 ký tự từ HMAC-SHA256 40 bit UUID/version/nonce, lưu HMAC lookup hash bằng CORE_QR_LOOKUP_KEY độc lập. **POST /ticket-check-ins nhận input thô 8–64 ký tự** (có thể chữ thường, dấu gạch, whitespace), server uppercase/xóa `-` và whitespace rồi validate canonical; không lưu raw credential. Rotate giữ khóa cũ khi còn credential cần tái tạo. Customer không nhận Guest holdToken/bookingCode; QR chỉ trả khi hợp lệ. Token verify/reset/activation và refresh dùng ngẫu nhiên, khác cơ chế HMAC này. Xem Database Contract mục 3.2 để triển khai helper, keyring và outbox mã hóa email action token.
- Idempotency: auth trước replay; scope actor/operation/resource, canonical hash gồm method/path/resource/payload chuẩn hóa; replay giữ status/DTO/credential gốc. Cùng key khác hash 409; giữ metadata Core 7 ngày sau terminal; identity kinh tế và dedup event vẫn giữ độc lập. Không log credential/hash/key; các endpoint tra cứu/ghế/dữ liệu nhạy cảm dùng no-store theo contract.
- Nguồn chuẩn machine-readable: [Core OpenAPI](../../contracts/openapi.core.json), [Payment OpenAPI](../../contracts/openapi.payment.json), [Notification OpenAPI](../../contracts/openapi.notification.json), [Database Contract](database-contract.md). Shared Zod và generator sẽ triển khai theo kế hoạch tuần 2; tài liệu này diễn giải contract hiện có, không tạo contract mới.

---

## 2. Phân hệ Xác thực & Quản lý Người dùng (Auth & Users)

### POST `/api/v1/auth/register`

* **Chức năng:** Đăng ký
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |
| `fullName` | `string` | Có | 1–100 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123",
  "fullName": "Nguyễn Linh"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer được đăng ký; chuẩn hóa email bằng lower/trim và băm mật khẩu bcrypt.
- Email trùng vẫn trả 202, không đổi role/password của tài khoản hiện có.
- Tạo token verify_email 24 giờ và outbox trong cùng transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/email-verifications`

* **Chức năng:** Xác thực email
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token verify_email dùng một lần trong 24 giờ; khóa token/user và cập nhật email_verified_at.
- Không dùng endpoint này để kích hoạt Staff/Manager.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `verified` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "verified": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/email-verification-requests`

* **Chức năng:** Yêu cầu gửi lại email xác thực
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho Customer chưa verify, token mới 24 giờ vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-reset-requests`

* **Chức năng:** Yêu cầu đặt lại mật khẩu
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Luôn trả 202; chỉ gửi cho user đã verify và không khóa.
- Token mới 30 phút vô hiệu token cũ; tạo outbox atomic.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/password-resets`

* **Chức năng:** Đổi mật khẩu bằng token một lần
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-pass-456"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token reset_password 30 phút, dùng một lần.
- Cập nhật mật khẩu bcrypt, tăng auth_version, thu hồi mọi refresh family và vô hiệu token reset cũ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `updated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "updated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |


---

### POST `/api/v1/auth/login`

* **Chức năng:** Đăng nhập và set cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `password` | `string` | Có | 1–1.024 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "email": "linh@example.test",
  "password": "demo-pass-123"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Sai email/password trả 401; đúng password nhưng chưa verify hoặc disabled trả 403.
- Access JWT HS256 15 phút, kiểm iss/aud/exp/auth_version; mỗi request bảo vệ kiểm role/scope/disabled/version hiện hành trong DB.
- Refresh token lưu hash, family 7 ngày; cookie Secure HttpOnly SameSite Strict.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–4.096 ký tự |
| `expiresIn` | `integer` | Có | Cố định `900` |
| `user` | [`User`](#schema-user) | Có | Object theo schema dùng chung |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token",
    "expiresIn": 900,
    "user": {
      "id": "00000000-0000-4000-8000-000000000001",
      "fullName": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000",
      "role": "customer",
      "cinemaId": null,
      "emailVerified": true,
      "disabled": false
    }
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Sai thông tin đăng nhập
- **HTTP `403`**: Tài khoản chưa kích hoạt hoặc bị khóa
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/refresh`

* **Chức năng:** Xoay cookie refresh
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN.
- Rotate refresh token trong transaction; reuse thu hồi toàn family và trả 401.
- TTL tuyệt đối của family 7 ngày, không gia hạn khi rotate.
- User disabled/unverified trả 401.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accessToken` | `string` | Có | 1–500 ký tự |
| `expiresIn` | `integer` | Có | 0–2.147.483.647 |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=mock_refresh_token; Path=/api/v1/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
```

Cookie ví dụ dùng Max-Age=604800; khi rotate thực tế giữ TTL tuyệt đối của family, không gia hạn thêm 7 ngày.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accessToken": "mock_access_token_2",
    "expiresIn": 900
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/auth/logout`

* **Chức năng:** Thu hồi phiên và xóa cookie
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Refresh cookie`
* **Xác thực thực tế:** Cookie `refresh_token` và header `Origin` bắt buộc; Origin khớp WEB_ORIGIN.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Origin` | `header` | `string` | Có | Khớp WEB_ORIGIN |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Origin phải khớp WEB_ORIGIN; thu hồi refresh family, xóa cookie; client xóa access token trong memory.
- Access token cũ có thể còn hiệu lực đến exp (tối đa 15 phút), vẫn kiểm auth_version và trạng thái/quyền hiện hành.
- Không yêu cầu JWT cũ trả 401 ngay chỉ vì logout.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `loggedOut` | `boolean` | Có | — |

**Response header HTTP `200`:** `Set-Cookie` (string). Ví dụ trong OpenAPI:

```http
Set-Cookie: refresh_token=; Path=/api/v1/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
```

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "loggedOut": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/me`

* **Chức năng:** Đọc hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ chính chủ; fullName/email/phone dùng autofill; không trả hash hoặc token.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/me`

* **Chức năng:** Cập nhật hồ sơ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `User`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `fullName` | `string` | Có | 1–100 ký tự |
| `phone` | `string hoặc null` | Có | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "fullName": "Nguyễn Linh",
  "phone": "0900000000"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ sửa fullName và phone.
- Phone hồ sơ nullable, nhưng checkout bắt buộc có phone.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000001",
    "fullName": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000",
    "role": "customer",
    "cinemaId": null,
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/admin/users`

* **Chức năng:** Danh sách tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `role` | `query` | `string` | Không | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; filter role/cinemaId, sort created_at DESC,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`User`](#schema-user); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000002",
        "fullName": "Nhân viên",
        "email": "staff@example.test",
        "phone": null,
        "role": "staff",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "emailVerified": false,
        "disabled": false
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/users`

* **Chức năng:** Tạo Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `email` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `fullName` | `string` | Có | 1–100 ký tự |
| `role` | `string` | Có | Enum: `staff`, `manager` |
| `cinemaId` | `string` | Có | UUID |
| `phone` | `string hoặc null` | Không | Pattern `^\+?[0-9]{8,15}$` nếu không null |

*Ví dụ payload gửi lên:*
```json
{
  "email": "staff@example.test",
  "fullName": "Nhân viên",
  "role": "staff",
  "cinemaId": "00000000-0000-4000-8000-000000000003"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Admin tạo Staff/Manager đúng rạp active; email unique, password hash ngẫu nhiên không tiết lộ; email_verified_at null.
- Token activate_staff 24 giờ và outbox trong transaction; không trả mật khẩu hoặc token kích hoạt.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "staff",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": false,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EMAIL_ALREADY_EXISTS, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EMAIL_ALREADY_EXISTS`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EMAIL_ALREADY_EXISTS` | Email đã tồn tại khi Admin tạo nhân viên. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### PUT `/api/v1/admin/users/{userId}/access`

* **Chức năng:** Thay quyền và phạm vi rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `role` | `string` | Có | Enum: `customer`, `staff`, `manager`, `admin` |
| `cinemaId` | `string hoặc null` | Có | UUID nếu không null |
| `disabled` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "role": "manager",
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "disabled": false
}
```

**Quy tắc xử lý nghiệp vụ:**

- Customer/Admin không chuyển role; Staff và Manager được chuyển qua lại, rạp phải active.
- Customer/Admin có cinemaId null; không khóa admin active cuối cùng.
- Đổi role/rạp/disabled làm auth_version tăng và thu hồi refresh.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`User`](#schema-user) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000002",
    "fullName": "Nhân viên",
    "email": "staff@example.test",
    "phone": null,
    "role": "manager",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "emailVerified": true,
    "disabled": false
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ROLE_TRANSITION_NOT_ALLOWED, LAST_ADMIN, CINEMA_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ROLE_TRANSITION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ROLE_TRANSITION_NOT_ALLOWED`, `LAST_ADMIN`, `CINEMA_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ROLE_TRANSITION_NOT_ALLOWED` | Đổi role ngoài các chuyển đổi được phép. |
  | `LAST_ADMIN` | Thao tác làm mất Admin active cuối cùng. |
  | `CINEMA_INACTIVE` | Rạp được gán không active. |


---

### POST `/api/v1/auth/staff-activations`

* **Chức năng:** Kích hoạt Staff/Manager
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `token` | `string` | Có | 32–512 ký tự |
| `newPassword` | `string` | Có | Tối thiểu 8 ký tự, tối đa 72 ký tự theo JSON Schema và 72 byte UTF-8 theo Zod refinement |

*Ví dụ payload gửi lên:*
```json
{
  "token": "demo_abcdefghijklmnopqrstuvwxyz0123456789",
  "newPassword": "demo-staff-pass"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Token activate_staff lưu hash, hạn 24 giờ, dùng một lần.
- Chỉ Staff/Manager chưa verify, rạp active, không khóa.
- Đặt mật khẩu và xác minh email atomic; không tự login.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `activated` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "activated": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `409`**: TOKEN_INVALID_OR_EXPIRED, ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "TOKEN_INVALID_OR_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `TOKEN_INVALID_OR_EXPIRED`, `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `TOKEN_INVALID_OR_EXPIRED` | Token sai, hết hạn hoặc đã dùng. |
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

### POST `/api/v1/admin/users/{userId}/activation-requests`

* **Chức năng:** Gửi lại lời mời kích hoạt
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `userId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Staff/Manager chưa verify, không khóa, rạp active.
- Vô hiệu token cũ và phát token mới 24 giờ.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: ACCOUNT_NOT_ACTIVATABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "ACCOUNT_NOT_ACTIVATABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `ACCOUNT_NOT_ACTIVATABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `ACCOUNT_NOT_ACTIVATABLE` | Tài khoản không đủ điều kiện kích hoạt/gửi lại lời mời. |


---

## 3. Phân hệ Danh mục & Lịch chiếu Công khai (Public Catalog & Showtimes)

### GET `/api/v1/movies`

* **Chức năng:** Tìm kiếm, lọc và phân trang phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Không | Sau trim tối đa 100 ký tự theo quy tắc nghiệp vụ |
| `genreId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `coming_soon`, `now_showing` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q trim tối đa 100 ký tự theo quy tắc nghiệp vụ; tìm contains ILIKE, escape wildcard.
- Loại phim archived; các filter kết hợp AND; sort title,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–200 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "posterUrl": "https://example.test/poster.jpg",
        "status": "now_showing"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/suggestions`

* **Chức năng:** Autocomplete tên phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `q` | `query` | `string` | Có | 1–100 ký tự |
| `pageSize` | `query` | `integer` | Không | 1–20; mặc định 5 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- q sau trim không rỗng; dùng cùng cách tìm kiếm với movies, sort title,id, tối đa 20 kết quả.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời"
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/movies/{movieId}`

* **Chức năng:** Chi tiết phim
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không trả phim archived; UUID sai định dạng trả 422, không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "durationMinutes": 100,
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "posterUrl": "https://example.test/poster.jpg",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "ageRating": "P",
    "status": "now_showing"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/genres`

* **Chức năng:** Thể loại để lọc
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Sort name,id; danh sách rỗng trả 200.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas`

* **Chức năng:** Danh sách cụm rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ rạp active; sort name,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–200 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes`

* **Chức năng:** Lọc suất mở bán theo phim, rạp, ngày, định dạng và giờ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `movieId` | `query` | `string` | Không | UUID |
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `format` | `query` | `string` | Không | Enum: `2D`, `3D`, `IMAX` |
| `fromTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `toTime` | `query` | `string` | Không | HH:mm; pattern `^(?:[01]\d\|2[0-3]):[0-5]\d$` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất on_sale, startsAt > now, rạp/phòng active, phim không archived.
- Filter AND; fromTime/toTime cần date, fromTime < toTime.
- Khoảng [fromTime,toTime) theo giờ Việt Nam, mặc định cả ngày; sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}`

* **Chức năng:** Thông tin suất
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ suất đang bán như public list; quá giờ hoặc đóng bán trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/showtimes/{showtimeId}/seats`

* **Chức năng:** Sơ đồ và trạng thái ghế để polling
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Trả snapshot đầy đủ, sort rowLabel/segmentNo/seatNumber.
- Ghế held hết hạn được coi là available; priceVnd null nghĩa là thiếu rule, khác giá 0.
- Không lộ chủ giữ ghế; polling 3 giây và no-store.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `showtimeId` | `string` | Có | UUID |
| `seats` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `seats[].id` | `string` | Có | UUID |
| `seats[].label` | `string` | Có | 1–500 ký tự |
| `seats[].rowLabel` | `string` | Có | 1–500 ký tự |
| `seats[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `seats[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `seats[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `seats[].status` | `string` | Có | Enum: `available`, `held`, `sold` |
| `seats[].x` | `integer` | Có | 0–2.147.483.647 |
| `seats[].y` | `integer` | Có | 0–2.147.483.647 |
| `seats[].priceVnd` | `integer hoặc null` | Có | 0–9.007.199.254.740.991 nếu không null |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seats": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "label": "A1",
        "rowLabel": "A",
        "seatNumber": 1,
        "segmentNo": 1,
        "kind": "standard",
        "status": "available",
        "x": 1,
        "y": 1,
        "priceVnd": 95000
      }
    ]
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/cinemas/{cinemaId}/combos`

* **Chức năng:** Combo được bán tại rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active, chỉ combo active thuộc rạp, giá >= 0; sort name,id.
- Rạp inactive trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `pagination` | `object` | Có | Không nhận trường ngoài schema |
| `pagination.page` | `integer` | Có | 1–1.000.000 |
| `pagination.pageSize` | `integer` | Có | 1–100 |
| `pagination.total` | `integer` | Có | 0–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 4. Phân hệ Đặt vé, Giữ ghế & Soát vé (Booking, Seat Holds & Tickets)

### POST `/api/v1/showtimes/{showtimeId}/holds`

* **Chức năng:** Giữ ghế và cấp holdToken cho guest
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Guest / Customer`
* **Xác thực thực tế:** Customer: access JWT; Guest: không cần JWT nhưng bắt buộc `X-Guest-Session` UUID và Idempotency-Key. Session không thay holdToken.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |
| `X-Guest-Session` | `header` | `string` | Có với Guest | UUID; không phải credential sở hữu hold |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000007"
  ]
}
```

**Quy tắc xử lý nghiệp vụ:**

- Guest bắt buộc X-Guest-Session UUID per tab; Customer dùng JWT.
- Session không phải credential xác thực hold.
- Tối đa một hold active hoặc booking pending còn hạn trên mỗi actor/suất, rate limit theo IP/actor.
- Idempotency-Key theo actor/suất.
- Khóa showtime trước khi ghi kho; giải phóng stale, chỉ on_sale trước start, 1–8 vị trí unique cùng suất, đủ giá (0 hợp lệ).
- Chặn ghế lẻ mới chỉ ở giữa hai vị trí không khả dụng cùng segment, không chặn mép; ghế đôi tính một vị trí.
- TTL=min(now+5 phút, startsAt), version=1.
- Guest holdToken opaque, Customer null.
- HMAC-SHA256 theo purpose hold, UUID và credential_key_version; lưu SHA-256 hash, replay tái tạo đúng mã dù rotate active key.
- Chỉ trả token cho caller chứng minh yêu cầu tạo ban đầu bằng guest session và cùng key/hash; thao tác sau cần holdToken.
- Không đưa guest session/key vào URL hoặc log; lấy DB clock_timestamp() sau khi có lock để kiểm hết hạn.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Hold`](#schema-hold) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000007"
    ],
    "version": 1,
    "expiresAt": "2026-12-20T10:05:00Z",
    "holdToken": "hold_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SEAT_UNAVAILABLE, ORPHAN_SEAT, HOLD_ALREADY_ACTIVE, SHOWTIME_NOT_BOOKABLE, PRICE_UNAVAILABLE, IDEMPOTENCY_MISMATCH
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `HOLD_ALREADY_ACTIVE`, `SHOWTIME_NOT_BOOKABLE`, `PRICE_UNAVAILABLE`, `IDEMPOTENCY_MISMATCH`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `HOLD_ALREADY_ACTIVE` | Actor đã có hold active hoặc booking pending còn hạn trên suất. |
  | `SHOWTIME_NOT_BOOKABLE` | Suất không đủ điều kiện đặt (không on_sale hoặc đã đến giờ chiếu). |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |


---

### DELETE `/api/v1/holds/{holdId}`

* **Chức năng:** Giải phóng phiên giữ chưa tạo đơn
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; hold active chưa booking thì nhả đúng ghế; released/expired trả trạng thái terminal; converted trả 409.
- Lấy DB clock_timestamp() sau khi có lock.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `released`, `expired` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "status": "released"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_CONVERTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_CONVERTED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_CONVERTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_CONVERTED` | Hold đã chuyển thành booking. |


---

### PATCH `/api/v1/holds/{holdId}`

* **Chức năng:** Đổi ghế atomic
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `holdId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `expectedVersion` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "seatIds": [
    "00000000-0000-4000-8000-000000000008"
  ],
  "expectedVersion": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- Xác thực trước; khóa showtime → hold → kho; hold active chưa booking và còn hạn.
- Cùng danh sách no-op 200; khác danh sách mà expectedVersion stale trả 409.
- Kiểm toàn bộ danh sách ghế dự kiến, ghế lẻ mới ở giữa; đổi atomic, version+1, giữ ID/TTL và token.
- Lỗi rollback giữ ghế cũ còn hiệu lực; không hồi sinh hold hết hạn.
- Kiểm clock_timestamp() sau khi có lock; không dùng hold.version làm credential key version.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `showtimeId` | `string` | Có | UUID |
| `seatIds` | `array` | Có | Phần tử: `string`; tối thiểu 1, tối đa 8 phần tử; không trùng; UUID |
| `version` | `integer` | Có | 1–2.147.483.647 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000011",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "seatIds": [
      "00000000-0000-4000-8000-000000000008"
    ],
    "version": 2,
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, SEAT_UNAVAILABLE, ORPHAN_SEAT, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `SEAT_UNAVAILABLE`, `ORPHAN_SEAT`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `SEAT_UNAVAILABLE` | Có vị trí ghế yêu cầu không khả dụng. |
  | `ORPHAN_SEAT` | Thao tác tạo ghế lẻ mới ở giữa segment theo quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings`

* **Chức năng:** Tạo đơn và chốt giá
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ hold / Guest X-Hold-Token`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Hold-Token`; không dùng Guest Session thay token.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `holdId` | `string` | Có | UUID |
| `holdVersion` | `integer` | Có | 1–2.147.483.647 |
| `combos` | `array` | Không | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `combos[].comboId` | `string` | Có | UUID |
| `combos[].quantity` | `integer` | Có | 1–2.147.483.647 |
| `contact` | [`Contact`](#schema-contact) | Có | Object theo schema dùng chung |

*Ví dụ payload gửi lên:*
```json
{
  "holdId": "00000000-0000-4000-8000-000000000011",
  "holdVersion": 1,
  "combos": [
    {
      "comboId": "00000000-0000-4000-8000-000000000010",
      "quantity": 1
    }
  ],
  "contact": {
    "name": "Nguyễn Linh",
    "email": "linh@example.test",
    "phone": "0900000000"
  }
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/hold/kho, holdVersion khớp, hold active còn hạn.
- Contact đủ, combos optional mặc định [], comboId unique, quantity nguyên dương int32, combo active đúng rạp, tổng <= MAX_SAFE_INTEGER.
- Chốt snapshot giá server; hold converted.
- Tổng > 0: pending_payment, paymentRequired=true, expiresAt bằng hold expiry, ghế held gắn booking.
- Tổng = 0: confirmed/paymentRequired=false, ghế sold, phát QR và outbox atomic, không gọi Payment.
- Guest có bookingCode, Customer null; replay 7 ngày sau terminal trả kết quả tạo.
- FE xác nhận tổng mới trước payment.
- Lấy clock_timestamp() sau khi lock.
- Booking code/QR dùng HMAC purpose booking/ticket, UUID và key version; replay tái tạo credential theo version đã lưu.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `status` | `string` | Có | Enum: `pending_payment`, `confirmed` |
| `paymentRequired` | `boolean` | Có | — |
| `totalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `ticketSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `comboSubtotalVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `expiresAt` | `string` | Có | ISO 8601 date-time |
| `seats` | `array` | Có | Phần tử: [`BookedSeat`](#schema-bookedseat); tối thiểu 1, tối đa 8 phần tử; Object theo schema dùng chung |
| `combos` | `array` | Có | Phần tử: [`BookedCombo`](#schema-bookedcombo); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `tickets` | `array` | Có | Phần tử: [`Ticket`](#schema-ticket); tối thiểu 0, tối đa 8 phần tử; Object theo schema dùng chung |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789",
    "status": "pending_payment",
    "paymentRequired": true,
    "totalVnd": 160000,
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "expiresAt": "2026-12-20T10:05:00Z",
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "tickets": []
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: HOLD_EXPIRED, HOLD_NOT_ACTIVE, HOLD_VERSION_CONFLICT, IDEMPOTENCY_MISMATCH, COMBO_UNAVAILABLE, PRICE_UNAVAILABLE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "HOLD_EXPIRED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `HOLD_EXPIRED`, `HOLD_NOT_ACTIVE`, `HOLD_VERSION_CONFLICT`, `IDEMPOTENCY_MISMATCH`, `COMBO_UNAVAILABLE`, `PRICE_UNAVAILABLE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `HOLD_EXPIRED` | Hold đã hết hạn. |
  | `HOLD_NOT_ACTIVE` | Hold không ở trạng thái active đủ điều kiện. |
  | `HOLD_VERSION_CONFLICT` | Version không khớp trong thao tác yêu cầu version (PATCH cùng danh sách là no-op). |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `COMBO_UNAVAILABLE` | Combo không active hoặc không thuộc rạp của suất. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |


---

### POST `/api/v1/bookings/lookup`

* **Chức năng:** Tra cứu guest bằng mã trong body
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Public + mã guest`
* **Xác thực thực tế:** Public: không yêu cầu access JWT; nếu là lookup/kích hoạt/reset, credential trong body vẫn bắt buộc theo schema.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `bookingCode` | `string` | Có | 32–512 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ đơn Guest có user_id null, tra SHA-256 hash của booking code bằng index; mã sai trả 404.
- Mask contact, no-store và rate limit.
- Chỉ trả `qrToken` nếu booking `confirmed` và vé `valid`; vé `checked_in`/`void` trả `null`. Ở màn tra cứu/chi tiết vé **được phép xem**, frontend hiển thị QR và đúng `qrToken` dạng văn bản có thể sao chép từ response; không phát credential mới hoặc để lộ mã ngoài phạm vi quyền.
- Tái tạo mã vé HMAC theo ticket UUID/key version/`qr_nonce`, trả canonical đúng 8 ký tự hoặc null theo trạng thái; không trả hash/version/nonce.
- Thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`GuestBookingDetail`](#schema-guestbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: Xung đột trạng thái
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### GET `/api/v1/me/bookings`

* **Chức năng:** Lịch sử vé của tài khoản
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ booking của Customer chính chủ; sort createdAt DESC,id; không gộp đơn Guest vào lịch sử.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn của chính chủ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ Customer chính chủ; sai chủ trả 404.
- QR chỉ valid + confirmed; checked_in/void trả null.
- Pending quá hạn chuyển terminal.
- Tái tạo QR HMAC theo ticket ID/key version; không trả hash/version, thiếu key trả 503.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`BookingDetail`](#schema-bookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn Linh",
      "email": "linh@example.test",
      "phone": "0900000000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "qrToken": "K7M29QXA"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

---

### POST `/api/v1/bookings/{bookingId}/payments`

* **Chức năng:** Khởi tạo một lần thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- paymentId ở API Core là attempt UUID; không nhận amount từ FE.
- Auth/replay trước state; chỉ pending_payment, total>0, còn hạn; một attempt/booking.
- Tạo attempt/outbox atomic, gọi Payment ngoài transaction; attemptRef/key ổn định. 201 pending; 202 khi kết quả transport chưa rõ, retry cùng key, không tạo attempt mới.
- Free/terminal trả 409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `pending` |
| `checkoutPath` | `string` | Có | 1–512 ký tự |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "pending",
    "checkoutPath": "/api/v1/bookings/00000000-0000-4000-8000-000000000012/payments/00000000-0000-4000-8000-000000000013/simulations"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, IDEMPOTENCY_MISMATCH, PAYMENT_ALREADY_PENDING
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `IDEMPOTENCY_MISMATCH`, `PAYMENT_ALREADY_PENDING`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `PAYMENT_ALREADY_PENDING` | Đã có payment attempt pending, không tạo attempt khác. |


---

### POST `/api/v1/bookings/{bookingId}/payments/{paymentId}/simulations`

* **Chức năng:** Mô phỏng thao tác cổng thanh toán
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code · demo only`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Core attempt ID phải thuộc booking và đã có external payment ID; chỉ DEMO_PAYMENT_ENABLED.
- Cùng outcome replay 202, khác outcome 409.
- Timeout retry transport, không tạo attempt mới; chỉ callback đã xác minh mới xác nhận booking.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `paymentId` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "paymentId": "00000000-0000-4000-8000-000000000013",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: BOOKING_NOT_PAYABLE, PAYMENT_NOT_READY, PAYMENT_OUTCOME_CONFLICT
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "BOOKING_NOT_PAYABLE",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Dịch vụ tạm thời không khả dụng

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `BOOKING_NOT_PAYABLE`, `PAYMENT_NOT_READY`, `PAYMENT_OUTCOME_CONFLICT`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `BOOKING_NOT_PAYABLE` | Booking không đủ điều kiện thanh toán/mô phỏng theo trạng thái, giá hoặc expiry. |
  | `PAYMENT_NOT_READY` | Payment chưa có external ID cần thiết để mô phỏng. |
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |


---

### POST `/api/v1/bookings/{bookingId}/cancellations`

* **Chức năng:** Hủy đơn theo chính sách
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Customer chủ đơn / Guest X-Booking-Code`
* **Xác thực thực tế:** Một trong hai: Customer chính chủ với access JWT hoặc Guest với `X-Booking-Code`.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ghế ngay 200; success đến sau hoàn late_payment.
- Confirmed: ít nhất 120 phút trước start, chưa vé checked_in, void toàn bộ vé.
- Free total=0: cancelled và nhả ngay 200, không Payment.
- Paid: cancellation_pending + full refund outbox, trả 202; chỉ refund success mới cancelled và nhả ghế sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund nữa.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

### POST `/api/v1/ticket-check-ins`

* **Chức năng:** Soát vé tại rạp bằng biểu mẫu nhập hoặc dán `qrToken` có sẵn trên vé điện tử QR
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
; sai trả 422. |

*Ví dụ payload gửi lên:*
```json
{
  "qrToken": " k7m2 - 9qxa "
}
```

**Quy tắc xử lý nghiệp vụ:**

- N2 Zod check-in nhận input thô 8–64 ký tự; kiểm giới hạn trước, uppercase/xóa `-`/whitespace rồi mới kiểm regex canonical. Không dùng schema Ticket/Notification canonical cho request thô.
- Tra HMAC-SHA256 lookup QR với CORE_QR_LOOKUP_KEY; sai mã/rạp 404.
- Booking confirmed, vé valid, suất on_sale/started; startsAt−30 phút <= now <= startsAt+30 phút và now < endsAt.
- Khóa showtime/booking/ticket; insert check-in unique và đổi checked_in atomic.
- Staff/Manager/Admin nhập hoặc dán `qrToken` vào biểu mẫu, gửi nguyên giá trị tới `POST /api/v1/ticket-check-ins`; không cấp token/key/credential mới, giữ nguyên phân quyền rạp, transaction/locking và 404/409.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `ticketId` | `string` | Có | UUID |
| `seatLabel` | `string` | Có | 1–500 ký tự |
| `checkedInAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "ticketId": "00000000-0000-4000-8000-000000000019",
    "seatLabel": "A1",
    "checkedInAt": "2026-12-20T12:15:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CHECK_IN_WINDOW_CLOSED, TICKET_ALREADY_USED, TICKET_NOT_VALID
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CHECK_IN_WINDOW_CLOSED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CHECK_IN_WINDOW_CLOSED`, `TICKET_ALREADY_USED`, `TICKET_NOT_VALID`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CHECK_IN_WINDOW_CLOSED` | Không trong cửa sổ check-in hoặc trạng thái suất không cho phép. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `TICKET_NOT_VALID` | Vé/booking không đủ điều kiện check-in. |


---

### GET `/api/v1/operations/showtimes/{showtimeId}/attendees`

* **Chức năng:** Danh sách khách và trạng thái soát
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Đúng rạp; chỉ vé valid/checked_in, không raw QR hoặc contact đầy đủ; sort seatLabel,ticketId.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].ticketId` | `string` | Có | UUID |
| `items[].seatLabel` | `string` | Có | 1–40 ký tự |
| `items[].status` | `string` | Có | Enum: `valid`, `checked_in` |
| `items[].contactNameMasked` | `string` | Có | 1–100 ký tự |
| `items[].checkedInAt` | `string hoặc null` | Có | ISO 8601 date-time nếu không null |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "ticketId": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid",
        "contactNameMasked": "Nguyễn L***",
        "checkedInAt": null
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/operations/bookings`

* **Chức năng:** Danh sách đơn quản lý theo rạp
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `showtimeId` | `query` | `string` | Không | UUID |
| `status` | `query` | `string` | Không | Enum: `pending_payment`, `confirmed`, `expired`, `payment_failed`, `cancellation_pending`, `cancelled` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Manager bị ép scope rạp; query rạp khác 403, resource khác rạp 404.
- Sort createdAt DESC,id; không trả booking code/PII.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`BookingSummary`](#schema-bookingsummary); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000012",
        "showtimeId": "00000000-0000-4000-8000-000000000009",
        "status": "confirmed",
        "totalVnd": 160000,
        "createdAt": "2026-12-20T10:00:00Z",
        "expiresAt": "2026-12-20T10:05:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### GET `/api/v1/operations/bookings/{bookingId}`

* **Chức năng:** Chi tiết đơn trong phạm vi quản lý
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Scope rạp; mask contact, không raw QR/booking code.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`OperationsBookingDetail`](#schema-operationsbookingdetail) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "showtimeId": "00000000-0000-4000-8000-000000000009",
    "status": "confirmed",
    "totalVnd": 160000,
    "createdAt": "2026-12-20T10:00:00Z",
    "expiresAt": "2026-12-20T10:05:00Z",
    "showtime": {
      "id": "00000000-0000-4000-8000-000000000009",
      "movieId": "00000000-0000-4000-8000-000000000005",
      "cinemaId": "00000000-0000-4000-8000-000000000003",
      "auditoriumId": "00000000-0000-4000-8000-000000000004",
      "startsAt": "2026-12-20T12:30:00Z",
      "endsAt": "2026-12-20T14:10:00Z",
      "format": "2D",
      "status": "on_sale"
    },
    "contact": {
      "name": "Nguyễn L***",
      "email": "l***@example.test",
      "phone": "******0000"
    },
    "seats": [
      {
        "seatId": "00000000-0000-4000-8000-000000000007",
        "seatLabel": "A1",
        "seatKind": "standard",
        "priceVnd": 95000
      }
    ],
    "combos": [
      {
        "comboId": "00000000-0000-4000-8000-000000000010",
        "name": "Combo Bắp Nước",
        "unitPriceVnd": 65000,
        "quantity": 1
      }
    ],
    "ticketSubtotalVnd": 95000,
    "comboSubtotalVnd": 65000,
    "tickets": [
      {
        "id": "00000000-0000-4000-8000-000000000019",
        "seatLabel": "A1",
        "status": "valid"
      }
    ],
    "confirmedAt": "2026-12-20T10:02:00Z",
    "cancelledAt": null
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/operations/bookings/{bookingId}/cancellations`

* **Chức năng:** Admin hủy hỗ trợ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `bookingId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `reason` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "reason": "customer_request"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Auth/replay trước state; khóa showtime/booking/tickets.
- Pending: cancelled, nhả ngay 200, success muộn hoàn late_payment.
- Confirmed: >=120 phút trước start, chưa vé checked_in, void tất cả.
- Free: cancelled/nhả ngay 200, không Payment.
- Paid: cancellation_pending và full refund outbox 202; refund success mới cancelled/nhả sold.
- Hết retry giữ cancellation_pending; operator retry cùng refundRef.
- Replay 7 ngày không tạo refund mới.
- Admin lưu actor/reason và không override policy.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancelled` |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `cancellation_pending` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancelled"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000012",
    "status": "cancellation_pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần xác thực hợp lệ
- **HTTP `403`**: Không có quyền
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: CANCELLATION_NOT_ALLOWED, TICKET_ALREADY_USED, IDEMPOTENCY_MISMATCH, CANCELLATION_ALREADY_REQUESTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `CANCELLATION_NOT_ALLOWED`, `TICKET_ALREADY_USED`, `IDEMPOTENCY_MISMATCH`, `CANCELLATION_ALREADY_REQUESTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `CANCELLATION_NOT_ALLOWED` | Đơn không đáp ứng policy hủy. |
  | `TICKET_ALREADY_USED` | Vé đã được check-in. |
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `CANCELLATION_ALREADY_REQUESTED` | Đã có yêu cầu hủy, không tạo refund mới. |


---

## 5. Phân hệ Quản trị Suất chiếu & Báo cáo Doanh thu (Operations & Reports)

### GET `/api/v1/operations/showtimes`

* **Chức năng:** Danh sách suất vận hành
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Staff@rạp / Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `date` | `query` | `string` | Không | ISO date YYYY-MM-DD |
| `status` | `query` | `string` | Không | Enum: `draft`, `on_sale`, `started`, `completed`, `cancelled` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Staff/Manager chỉ đúng rạp; query rạp khác 403.
- Staff chỉ GET; ngày Việt Nam, sort startsAt,id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: [`Showtime`](#schema-showtime); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000009",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "startsAt": "2026-12-20T12:30:00Z",
        "endsAt": "2026-12-20T14:10:00Z",
        "format": "2D",
        "status": "on_sale"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/operations/showtimes`

* **Chức năng:** Tạo suất, kiểm tra lịch trùng
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `movieId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |

*Ví dụ payload gửi lên:*
```json
{
  "movieId": "00000000-0000-4000-8000-000000000005",
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "startsAt": "2026-12-20T12:30:00Z",
  "format": "2D"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Scope phòng, rạp/phòng active, phim không archived, startsAt > now. endsAt=startsAt+duration snapshot; chỉ draft được sửa.
- Chặn trùng khoảng [startsAt,endsAt+15 phút), kể cả concurrent.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "draft"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_OVERLAP, SHOWTIME_NOT_DRAFT, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_OVERLAP",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_OVERLAP`, `SHOWTIME_NOT_DRAFT`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_OVERLAP` | Khoảng chiếm phòng chồng lấn suất khác (gồm 15 phút dọn). |
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### PUT `/api/v1/operations/showtimes/{showtimeId}`

* **Chức năng:** Cập nhật thông tin suất ở draft
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `movieId` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `startsAt` | `string` | Có | ISO 8601 date-time |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |

*Ví dụ payload gửi lên:*
```json
{
  "movieId": "00000000-0000-4000-8000-000000000005",
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "startsAt": "2026-12-20T12:30:00Z",
  "format": "2D"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Scope phòng, rạp/phòng active, phim không archived, startsAt > now.
- Tính lại endsAt từ duration snapshot; chỉ sửa draft; chặn trùng khoảng [startsAt,endsAt+15 phút), kể cả concurrent.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "draft"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_OVERLAP, SHOWTIME_NOT_DRAFT, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_OVERLAP",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_OVERLAP`, `SHOWTIME_NOT_DRAFT`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_OVERLAP` | Khoảng chiếm phòng chồng lấn suất khác (gồm 15 phút dọn). |
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### DELETE `/api/v1/operations/showtimes/{showtimeId}`

* **Chức năng:** Xóa suất draft chưa có giao dịch
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Chỉ draft chưa tham chiếu; không hủy/xóa suất đã mở bán.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: SHOWTIME_NOT_DRAFT, RESOURCE_REFERENCED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "SHOWTIME_NOT_DRAFT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `SHOWTIME_NOT_DRAFT`, `RESOURCE_REFERENCED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `SHOWTIME_NOT_DRAFT` | Thao tác chỉ dành cho draft nhưng suất không còn draft. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |


---

### PUT `/api/v1/operations/showtimes/{showtimeId}/status`

* **Chức năng:** Chuyển trạng thái suất hợp lệ
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `showtimeId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `status` | `string` | Có | Enum: `on_sale`, `started`, `completed` |

*Ví dụ payload gửi lên:*
```json
{
  "status": "on_sale"
}
```

**Quy tắc xử lý nghiệp vụ:**

- draft → on_sale trước start, đủ active price (0 hợp lệ), tạo snapshot kho atomic. on_sale → started khi now >= start; started → completed khi now >= end.
- Cùng status no-op.
- Không bán sau start dù chưa chuyển trạng thái.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

Dùng schema [`Showtime`](#schema-showtime) tại mục 1.1.

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000009",
    "movieId": "00000000-0000-4000-8000-000000000005",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "startsAt": "2026-12-20T12:30:00Z",
    "endsAt": "2026-12-20T14:10:00Z",
    "format": "2D",
    "status": "on_sale"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: INVALID_SHOWTIME_TRANSITION, SHOWTIME_TIME_CONFLICT, PRICE_UNAVAILABLE, RESOURCE_INACTIVE
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "INVALID_SHOWTIME_TRANSITION",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `INVALID_SHOWTIME_TRANSITION`, `SHOWTIME_TIME_CONFLICT`, `PRICE_UNAVAILABLE`, `RESOURCE_INACTIVE`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `INVALID_SHOWTIME_TRANSITION` | Chuyển trạng thái ngoài chuỗi cho phép. |
  | `SHOWTIME_TIME_CONFLICT` | Thời điểm chuyển trạng thái không đáp ứng quy tắc. |
  | `PRICE_UNAVAILABLE` | Thiếu quy tắc giá bắt buộc; không đồng nhất với giá 0. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |


---

### GET `/api/v1/operations/reports/sales`

* **Chức năng:** Báo cáo doanh thu, vé, lấp đầy
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Manager@rạp / Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `fromDate` | `query` | `string` | Có | ISO date YYYY-MM-DD |
| `toDate` | `query` | `string` | Có | ISO date YYYY-MM-DD |
| `cinemaId` | `query` | `string` | Không | UUID |
| `movieId` | `query` | `string` | Không | UUID |
| `groupBy` | `query` | `string` | Không | Enum: `movie`, `cinema`, `day`; mặc định `day` |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- fromDate <= toDate, inclusive ngày chiếu Việt Nam, tối đa 366 ngày; ép scope.
- Một groupBy, chiều khác null.
- Net revenue = thu success − refund success; tách vé/combo theo snapshot, mismatch không tính.
- Free tiền 0 nhưng vẫn đếm vé. issued=mọi vé; cancelled=void; active=valid+checked_in; ticketCount alias active. soldSeatCount=active; capacity snapshot; occupancy=active/capacity hoặc 0 nếu capacity=0, ghế đôi=1.
- Aggregate trước join; totals toàn bộ filter trước paginate, occupancy có trọng số; sort groupKey.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `groupBy` | `string` | Có | Enum: `movie`, `cinema`, `day` |
| `items` | `array` | Có | Phần tử: [`ReportRow`](#schema-reportrow); tối thiểu 0 phần tử; Object theo schema dùng chung |
| `totals` | [`ReportMetrics`](#schema-reportmetrics) | Có | Object theo schema dùng chung |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "groupBy": "movie",
    "items": [
      {
        "groupKey": "00000000-0000-4000-8000-000000000005",
        "label": "Mặt Trời",
        "movieId": "00000000-0000-4000-8000-000000000005",
        "cinemaId": null,
        "date": null,
        "netRevenueVnd": 160000,
        "ticketRevenueVnd": 95000,
        "comboRevenueVnd": 65000,
        "issuedTicketCount": 1,
        "cancelledTicketCount": 0,
        "activeTicketCount": 1,
        "ticketCount": 1,
        "soldSeatCount": 1,
        "capacity": 100,
        "occupancyRate": 0.01
      }
    ],
    "totals": {
      "netRevenueVnd": 160000,
      "ticketRevenueVnd": 95000,
      "comboRevenueVnd": 65000,
      "issuedTicketCount": 1,
      "cancelledTicketCount": 0,
      "activeTicketCount": 1,
      "ticketCount": 1,
      "soldSeatCount": 1,
      "capacity": 100,
      "occupancyRate": 0.01
    },
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

## 6. Phân hệ Quản trị Danh mục Hệ thống (Admin Catalog Management)

### GET `/api/v1/admin/cinemas`

* **Chức năng:** Liệt kê cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].address` | `string` | Có | 1–500 ký tự |
| `items[].status` | `string` | Có | Enum: `active`, `inactive` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "Cinema Quận 1",
        "address": "Quận 1, TP HCM",
        "status": "active"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/cinemas`

* **Chức năng:** Tạo cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Cinema Quận 1",
  "address": "Quận 1, TP HCM",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Đọc chi tiết cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Cập nhật cinemas
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Cinema Quận 1",
  "address": "Quận 1, TP HCM",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `address` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "name": "Cinema Quận 1",
    "address": "Quận 1, TP HCM",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/cinemas/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Không inactive nếu còn suất chưa hoàn tất.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000003",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/auditoriums`

* **Chức năng:** Liệt kê auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].status` | `string` | Có | Enum: `active`, `inactive` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000004",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "name": "Phòng 1",
        "status": "active"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/auditoriums`

* **Chức năng:** Tạo auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Phòng 1",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Đọc chi tiết auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Cập nhật auditoriums
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Phòng 1",
  "status": "active"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `status` | `string` | Có | Enum: `active`, `inactive` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Phòng 1",
    "status": "active"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/auditoriums/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Rạp active; không chuyển rạp của phòng referenced; không inactive nếu còn suất chưa hoàn tất.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000004",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/seats`

* **Chức năng:** Liệt kê seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `auditoriumId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].auditoriumId` | `string` | Có | UUID |
| `items[].rowLabel` | `string` | Có | 1–500 ký tự |
| `items[].seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `items[].kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `items[].x` | `integer` | Có | 0–2.147.483.647 |
| `items[].y` | `integer` | Có | 0–2.147.483.647 |
| `items[].isActive` | `boolean` | Có | — |
| `items[].segmentNo` | `integer` | Có | 1–2.147.483.647 |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000007",
        "auditoriumId": "00000000-0000-4000-8000-000000000004",
        "rowLabel": "A",
        "seatNumber": 1,
        "kind": "standard",
        "x": 1,
        "y": 1,
        "isActive": true,
        "segmentNo": 1
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/seats`

* **Chức năng:** Tạo seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "rowLabel": "A",
  "seatNumber": 1,
  "kind": "standard",
  "x": 1,
  "y": 1,
  "isActive": true,
  "segmentNo": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/seats/{id}`

* **Chức năng:** Đọc chi tiết seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/seats/{id}`

* **Chức năng:** Cập nhật seats
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

*Ví dụ payload gửi lên:*
```json
{
  "auditoriumId": "00000000-0000-4000-8000-000000000004",
  "rowLabel": "A",
  "seatNumber": 1,
  "kind": "standard",
  "x": 1,
  "y": 1,
  "isActive": true,
  "segmentNo": 1
}
```

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `auditoriumId` | `string` | Có | UUID |
| `rowLabel` | `string` | Có | 1–500 ký tự |
| `seatNumber` | `integer` | Có | 1–2.147.483.647 |
| `kind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `x` | `integer` | Có | 0–2.147.483.647 |
| `y` | `integer` | Có | 0–2.147.483.647 |
| `isActive` | `boolean` | Có | — |
| `segmentNo` | `integer` | Có | 1–2.147.483.647 |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "auditoriumId": "00000000-0000-4000-8000-000000000004",
    "rowLabel": "A",
    "seatNumber": 1,
    "kind": "standard",
    "x": 1,
    "y": 1,
    "isActive": true,
    "segmentNo": 1
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/seats/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- segmentNo là đoạn hàng; unique (room,row,seatNumber) và (room,x,y); chặn sửa layout ảnh hưởng suất chưa kết thúc; không chuyển phòng khi referenced.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000007",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/genres`

* **Chức năng:** Liệt kê genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000006",
        "name": "Phiêu lưu"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/genres`

* **Chức năng:** Tạo genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Phiêu lưu"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/genres/{id}`

* **Chức năng:** Đọc chi tiết genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/genres/{id}`

* **Chức năng:** Cập nhật genres
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `name` | `string` | Có | 1–500 ký tự |

*Ví dụ payload gửi lên:*
```json
{
  "name": "Phiêu lưu"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "name": "Phiêu lưu"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/genres/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Tên unique, không xóa khi movie_genres tham chiếu.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000006",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/movies`

* **Chức năng:** Liệt kê movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].title` | `string` | Có | 1–500 ký tự |
| `items[].slug` | `string` | Có | 1–500 ký tự |
| `items[].synopsis` | `string` | Có | 0–10.000 ký tự |
| `items[].posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `items[].durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `items[].ageRating` | `string` | Có | 1–500 ký tự |
| `items[].releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `items[].genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `items[].status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `items[].trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000005",
        "title": "Mặt Trời",
        "slug": "mat-troi",
        "synopsis": "Phim mẫu",
        "posterUrl": "https://example.test/poster.jpg",
        "durationMinutes": 100,
        "ageRating": "P",
        "releaseDate": "2026-12-20",
        "genreIds": [
          "00000000-0000-4000-8000-000000000006"
        ],
        "status": "now_showing",
        "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/movies`

* **Chức năng:** Tạo movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Không | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

*Ví dụ payload gửi lên:*
```json
{
  "title": "Mặt Trời",
  "slug": "mat-troi",
  "synopsis": "Phim mẫu",
  "posterUrl": "https://example.test/poster.jpg",
  "durationMinutes": 100,
  "ageRating": "P",
  "releaseDate": "2026-12-20",
  "genreIds": [
    "00000000-0000-4000-8000-000000000006"
  ],
  "status": "now_showing",
  "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/movies/{id}`

* **Chức năng:** Đọc chi tiết movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/movies/{id}`

* **Chức năng:** Cập nhật movies
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Không | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

*Ví dụ payload gửi lên:*
```json
{
  "title": "Mặt Trời",
  "slug": "mat-troi",
  "synopsis": "Phim mẫu",
  "posterUrl": "https://example.test/poster.jpg",
  "durationMinutes": 100,
  "ageRating": "P",
  "releaseDate": "2026-12-20",
  "genreIds": [
    "00000000-0000-4000-8000-000000000006"
  ],
  "status": "now_showing",
  "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `title` | `string` | Có | 1–500 ký tự |
| `slug` | `string` | Có | 1–500 ký tự |
| `synopsis` | `string` | Có | 0–10.000 ký tự |
| `posterUrl` | `string hoặc null` | Có | URI nếu không null |
| `durationMinutes` | `integer` | Có | 1–2.147.483.647 |
| `ageRating` | `string` | Có | 1–500 ký tự |
| `releaseDate` | `string` | Có | ISO date YYYY-MM-DD |
| `genreIds` | `array` | Có | Phần tử: `string`; tối thiểu 0 phần tử; không trùng; UUID |
| `status` | `string` | Có | Enum: `coming_soon`, `now_showing`, `archived` |
| `trailerUrl` | `string hoặc null` | Có | URI; nếu không null: `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "title": "Mặt Trời",
    "slug": "mat-troi",
    "synopsis": "Phim mẫu",
    "posterUrl": "https://example.test/poster.jpg",
    "durationMinutes": 100,
    "ageRating": "P",
    "releaseDate": "2026-12-20",
    "genreIds": [
      "00000000-0000-4000-8000-000000000006"
    ],
    "status": "now_showing",
    "trailerUrl": "https://www.youtube.com/watch?v=DEMO_VIDEO1"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/movies/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Slug unique, genreIds unique và tồn tại.
- Trailer omit POST=null, PUT giữ giá trị cũ, null xóa; không archive khi còn suất chưa kết thúc; duration không hồi tố.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000005",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/price-rules`

* **Chức năng:** Liệt kê price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `items[].seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `items[].amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `items[].active` | `boolean` | Có | — |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000020",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "format": "2D",
        "seatKind": "standard",
        "amountVnd": 95000,
        "active": true
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/price-rules`

* **Chức năng:** Tạo price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "format": "2D",
  "seatKind": "standard",
  "amountVnd": 95000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Đọc chi tiết price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Cập nhật price-rules
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "format": "2D",
  "seatKind": "standard",
  "amountVnd": 95000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `format` | `string` | Có | Enum: `2D`, `3D`, `IMAX` |
| `seatKind` | `string` | Có | Enum: `standard`, `vip`, `couple` |
| `amountVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "format": "2D",
    "seatKind": "standard",
    "amountVnd": 95000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/price-rules/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- amountVnd >=0; active unique cinema/format/kind; thay giá nguyên tử, không bỏ giá cuối đang cần; không đổi snapshot.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000020",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/combos`

* **Chức năng:** Liệt kê combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `cinemaId` | `query` | `string` | Không | UUID |
| `page` | `query` | `integer` | Không | 1–1.000.000; mặc định 1 |
| `pageSize` | `query` | `integer` | Không | 1–100; mặc định 20 |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin gồm cả inactive/archived nếu có; filter AND, sort id.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `items` | `array` | Có | Phần tử: `object`; tối thiểu 0 phần tử; Không nhận trường ngoài schema |
| `items[].id` | `string` | Có | UUID |
| `items[].cinemaId` | `string` | Có | UUID |
| `items[].name` | `string` | Có | 1–500 ký tự |
| `items[].priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `items[].active` | `boolean` | Có | — |
| `pagination` | [`Pagination`](#schema-pagination) | Có | Object theo schema dùng chung |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "items": [
      {
        "id": "00000000-0000-4000-8000-000000000010",
        "cinemaId": "00000000-0000-4000-8000-000000000003",
        "name": "Combo Bắp Nước",
        "priceVnd": 65000,
        "active": true
      }
    ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 1
    }
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### POST `/api/v1/admin/combos`

* **Chức năng:** Tạo combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Combo Bắp Nước",
  "priceVnd": 65000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### GET `/api/v1/admin/combos/{id}`

* **Chức năng:** Đọc chi tiết combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- Admin toàn hệ thống; ID không tồn tại trả 404.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

---

### PUT `/api/v1/admin/combos/{id}`

* **Chức năng:** Cập nhật combos
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

*Ví dụ payload gửi lên:*
```json
{
  "cinemaId": "00000000-0000-4000-8000-000000000003",
  "name": "Combo Bắp Nước",
  "priceVnd": 65000,
  "active": true
}
```

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- FK không tồn tại 404, duplicate 409; chỉ nhận trường trong schema.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `cinemaId` | `string` | Có | UUID |
| `name` | `string` | Có | 1–500 ký tự |
| `priceVnd` | `integer` | Có | 0–9.007.199.254.740.991 |
| `active` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "cinemaId": "00000000-0000-4000-8000-000000000003",
    "name": "Combo Bắp Nước",
    "priceVnd": 65000,
    "active": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_CONFLICT, RESOURCE_REFERENCED, RESOURCE_INACTIVE, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_CONFLICT`, `RESOURCE_REFERENCED`, `RESOURCE_INACTIVE`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_INACTIVE` | Tài nguyên liên quan không active hoặc không đủ điều kiện. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

### DELETE `/api/v1/admin/combos/{id}`

* **Chức năng:** Xóa nếu chưa tham chiếu hoặc trả 409
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Admin`
* **Xác thực thực tế:** `Authorization: Bearer <access_jwt>` bắt buộc; kiểm quyền và scope đúng mục Quyền hạn truy cập.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `id` | `path` | `string` | Có | UUID |

**Request Body:** Không có.

**Quy tắc xử lý nghiệp vụ:**

- priceVnd >=0, unique cinema/name, không chuyển rạp nếu referenced; inactive ngừng bán, không quản kho.
- Chỉ hard-delete chưa tham chiếu và không ảnh hưởng suất chưa kết thúc; dùng inactive/archive qua PUT nếu có status.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `deleted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000010",
    "deleted": true
  }
}
  ```
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: RESOURCE_REFERENCED, RESOURCE_CONFLICT, LAYOUT_LOCKED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "RESOURCE_REFERENCED",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `RESOURCE_REFERENCED`, `RESOURCE_CONFLICT`, `LAYOUT_LOCKED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `RESOURCE_REFERENCED` | Tài nguyên đã được tham chiếu, thao tác không được phép. |
  | `RESOURCE_CONFLICT` | Trùng dữ liệu unique hoặc xung đột trạng thái tài nguyên theo operation. |
  | `LAYOUT_LOCKED` | Sửa/xóa layout ảnh hưởng suất chưa kết thúc. |


---

## 7. Phân hệ Giao tiếp Nội bộ Liên Dịch vụ (Inter-service REST & Webhooks)

### POST `/api/v1/internal/payment-events`

* **Chức năng:** Nhận webhook thanh toán hoặc hoàn tiền
* **Dịch vụ tiếp nhận:** Core Service
* **Quyền hạn truy cập:** `Payment service · payment-events:write`
* **Xác thực thực tế:** Đồng thời `X-API-Key`, `Authorization: Bearer <service_jwt>` (EdDSA), `X-Webhook-Signature` và `X-Webhook-Timestamp`; không dùng access JWT.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `X-Webhook-Timestamp` | `header` | `integer` | Có | Epoch seconds |

**Request Body (`application/json`):**

Body bắt buộc, phải khớp đúng một trong hai schema (oneOf):

**Sự kiện thanh toán: payment.succeeded/payment.failed**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `eventId` | `string` | Có | UUID |
| `paymentId` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `occurredAt` | `string` | Có | ISO 8601 date-time |
| `type` | `string` | Có | Enum: `payment.succeeded`, `payment.failed` |

**Sự kiện hoàn tiền: refund.succeeded/refund.failed**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `eventId` | `string` | Có | UUID |
| `paymentId` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `occurredAt` | `string` | Có | ISO 8601 date-time |
| `type` | `string` | Có | Enum: `refund.succeeded`, `refund.failed` |
| `refundId` | `string` | Có | UUID |
| `refundRef` | `string` | Có | UUID |
| `reason` | `string` | Có | Enum: `booking_cancellation`, `late_payment`, `duplicate_payment` |

*Ví dụ payload gửi lên:*
```json
{
  "eventId": "00000000-0000-4000-8000-000000000017",
  "paymentId": "00000000-0000-4000-8000-000000000014",
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "occurredAt": "2026-12-20T10:02:00Z",
  "type": "payment.succeeded"
}
```

*Ví dụ refund.succeeded (refund.failed có cùng schema, đổi type):*
```json
{
  "eventId": "00000000-0000-4000-8000-000000000019",
  "paymentId": "00000000-0000-4000-8000-000000000014",
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "occurredAt": "2026-12-20T10:03:00Z",
  "type": "refund.succeeded",
  "refundId": "00000000-0000-4000-8000-000000000020",
  "refundRef": "00000000-0000-4000-8000-000000000021",
  "reason": "booking_cancellation"
}
```

*Payment.failed dùng cùng schema payment.succeeded, đổi type thành `payment.failed`.*

**Quy tắc xử lý nghiệp vụ:**

- X-API-Key + EdDSA Service JWT + HMAC-SHA256 hex(timestamp ASCII + '.' + raw body), timestamp epoch seconds lệch tối đa 300 giây.
- Retry timestamp mới nhưng giữ raw body/eventId.
- Correlate attemptRef Core, paymentId Payment, bookingRef, amount/currency; refund identity/reason bắt buộc.
- Mismatch 409, không confirm, không ghi processed event/doanh thu, log cảnh báo đã mask.
- Cùng eventId/body 200, khác 409; dedup economic success.
- Khóa showtime/booking/attempt; event+state+ticket/outbox atomic.
- Fail khi pending terminal nhả ghế; success còn hạn và đủ ghế confirm; late/thừa full refund, không cấp vé.
- Refund success booking_cancellation mới nhả sold và cancelled; refund fail giữ trạng thái.
- Economic success trùng identity/dữ liệu nhất quán trả 200 no-op dù eventId mới; mismatch 409.
- Callback trước response tạo Payment được bind external id nếu attemptRef/bookingRef/amount khớp và external ID null.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `accepted` | `boolean` | Có | — |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "accepted": true
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: EVENT_PAYLOAD_MISMATCH, PAYMENT_RECONCILIATION_REQUIRED, REFUND_RECONCILIATION_REQUIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "EVENT_PAYLOAD_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `EVENT_PAYLOAD_MISMATCH`, `PAYMENT_RECONCILIATION_REQUIRED`, `REFUND_RECONCILIATION_REQUIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `EVENT_PAYLOAD_MISMATCH` | Event ID đã dùng với body khác. |
  | `PAYMENT_RECONCILIATION_REQUIRED` | Payment identity/reference/amount/currency hoặc dữ liệu kinh tế không nhất quán; cần đối soát. |
  | `REFUND_RECONCILIATION_REQUIRED` | Refund identity/reference/reason/amount hoặc dữ liệu kinh tế không nhất quán; cần đối soát. |


---

### POST `/api/v1/internal/payments`

* **Chức năng:** Core yêu cầu tạo giao dịch
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:create`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

*Ví dụ payload gửi lên:*
```json
{
  "attemptRef": "00000000-0000-4000-8000-000000000013",
  "bookingRef": "00000000-0000-4000-8000-000000000012",
  "amountVnd": 160000,
  "currency": "VND",
  "expiresAt": "2026-12-20T10:05:00Z"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Chỉ amount >0; free không gọi Payment. attemptRef UNIQUE, key/hash; replay cùng key/hash trả kết quả tạo, khác 409; expiry mới >now.
- Không gọi Core trong transaction.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `201` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `attemptRef` | `string` | Có | UUID |
| `bookingRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `currency` | `string` | Có | Cố định `VND` |
| `status` | `string` | Có | Enum: `pending`, `succeeded`, `failed`, `refunded` |
| `expiresAt` | `string` | Có | ISO 8601 date-time |

- **HTTP `201`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 201,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000014",
    "attemptRef": "00000000-0000-4000-8000-000000000013",
    "bookingRef": "00000000-0000-4000-8000-000000000012",
    "amountVnd": 160000,
    "currency": "VND",
    "status": "pending",
    "expiresAt": "2026-12-20T10:05:00Z"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: IDEMPOTENCY_MISMATCH, ATTEMPT_ALREADY_EXISTS, PAYMENT_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "IDEMPOTENCY_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `IDEMPOTENCY_MISMATCH`, `ATTEMPT_ALREADY_EXISTS`, `PAYMENT_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `ATTEMPT_ALREADY_EXISTS` | AttemptRef đã có giao dịch, không tạo giao dịch thứ hai. |
  | `PAYMENT_EXPIRED` | Payment/expiry không đủ điều kiện thực hiện thao tác. |


---

### POST `/api/v1/internal/payments/{paymentId}/simulations`

* **Chức năng:** Core yêu cầu mô phỏng kết quả
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:simulate · demo only`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `paymentId` | `path` | `string` | Có | UUID |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `outcome` | `string` | Có | 1–500 ký tự; enum `succeeded`, `failed` |

*Ví dụ payload gửi lên:*
```json
{
  "outcome": "succeeded"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Khóa row pending → succeeded/failed trước expiry; cùng outcome replay 202, khác 409.
- Ghi event occurredAt và delivery atomic. 202 chưa xác nhận booking; demo only.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000014",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: PAYMENT_OUTCOME_CONFLICT, PAYMENT_EXPIRED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "PAYMENT_OUTCOME_CONFLICT",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `PAYMENT_OUTCOME_CONFLICT`, `PAYMENT_EXPIRED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `PAYMENT_OUTCOME_CONFLICT` | Outcome khác outcome đã chốt. |
  | `PAYMENT_EXPIRED` | Payment/expiry không đủ điều kiện thực hiện thao tác. |


---

### POST `/api/v1/internal/payments/{paymentId}/refunds`

* **Chức năng:** Core yêu cầu hoàn tiền giả lập
* **Dịch vụ tiếp nhận:** Payment Service
* **Quyền hạn truy cập:** `Core service · payments:refund`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `paymentId` | `path` | `string` | Có | UUID |
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `refundRef` | `string` | Có | UUID |
| `amountVnd` | `integer` | Có | 1–9.007.199.254.740.991 |
| `reason` | `string` | Có | Enum: `booking_cancellation`, `late_payment`, `duplicate_payment` |

*Ví dụ payload gửi lên:*
```json
{
  "refundRef": "00000000-0000-4000-8000-000000000016",
  "amountVnd": 160000,
  "reason": "booking_cancellation"
}
```

**Quy tắc xử lý nghiệp vụ:**

- Mock tự refund, có fixture lỗi.
- Một full refund/payment; khóa payment, amount bằng toàn bộ tiền đã thu, refundRef/key/hash ổn định.
- Replay cùng key/hash trả kết quả cũ, khác 409.
- Worker lần đầu + 3 retry; success cập nhật payment/refund và webhook; hết retry failed và event refund.failed.
- Operator retry cùng refundRef, không tạo refund thứ hai.
- Lệnh vận hành Payment: `npm run jobs:retry -- --kind refund --id <refundRef>`; lock failed, kiểm chưa hoàn thành, reset attempt counter và next_attempt_at, giữ identity; không public API.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `refundId` | `string` | Có | UUID |
| `refundRef` | `string` | Có | UUID |
| `status` | `string` | Có | Enum: `pending`, `succeeded`, `failed` |

- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "refundId": "00000000-0000-4000-8000-000000000015",
    "refundRef": "00000000-0000-4000-8000-000000000016",
    "status": "pending"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: IDEMPOTENCY_MISMATCH, REFUND_NOT_ALLOWED, REFUND_ALREADY_EXISTS
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "IDEMPOTENCY_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `IDEMPOTENCY_MISMATCH`, `REFUND_NOT_ALLOWED`, `REFUND_ALREADY_EXISTS`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `REFUND_NOT_ALLOWED` | Payment hoặc số tiền không đáp ứng policy full refund. |
  | `REFUND_ALREADY_EXISTS` | Đã có refund cho payment, không tạo refund thứ hai. |


---

### POST `/api/v1/internal/notifications`

* **Chức năng:** Đưa email vào hàng gửi theo mẫu
* **Dịch vụ tiếp nhận:** Notification Service
* **Quyền hạn truy cập:** `Core service · notifications:send`
* **Xác thực thực tế:** Đồng thời `X-API-Key` và `Authorization: Bearer <service_jwt>` (EdDSA), đúng caller/audience/scope.

**Tham số Headers / Query / Path:**

| Tên tham số | Vị trí | Kiểu | Bắt buộc | Mô tả & Ràng buộc |
|---|---|---|---|---|
| `Idempotency-Key` | `header` | `string` | Có | Pattern `^[A-Za-z0-9._:-]{1,128}$` |

**Request Body (`application/json`):**

Body bắt buộc, phải khớp đúng một trong hai schema (oneOf):

**Email có actionUrl: verify_email/reset_password/staff_activation**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `template` | `string` | Có | Enum: `verify_email`, `reset_password`, `staff_activation` |
| `recipient` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `data` | `object` | Có | Không nhận trường ngoài schema |
| `data.actionUrl` | `string` | Có | URI; tối đa 2.048 ký tự |

**Email vé: ticket_issued**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `template` | `string` | Có | Cố định `ticket_issued` |
| `recipient` | `string` | Có | Email hợp lệ; tối đa 254 ký tự |
| `data` | `object` | Có | Không nhận trường ngoài schema |
| `data.bookingId` | `string` | Có | UUID |
| `data.bookingCode` | `string hoặc null` | Có | 32–512 ký tự nếu không null |
| `data.tickets` | `array` | Có | Phần tử: `object`; tối thiểu 1, tối đa 8 phần tử; Không nhận trường ngoài schema |
| `data.tickets[].seatLabel` | `string` | Có | 1–40 ký tự |
, không chấp nhận dạng nhóm 4-4, lowercase/whitespace tại Notification REST. |

*Ví dụ payload gửi lên:*
```json
{
  "template": "ticket_issued",
  "recipient": "linh@example.test",
  "data": {
    "bookingId": "00000000-0000-4000-8000-000000000012",
    "bookingCode": "booking_abcdefghijklmnopqrstuvwxyz0123456789",
    "tickets": [
      {
        "seatLabel": "A1",
        "qrToken": "K7M29QXA"
      }
    ]
  }
}
```

*Ví dụ payload `verify_email` (URL minh họa; thực tế phải khớp MAIL_ACTION_ORIGIN và route FE):*
```json
{
  "template": "verify_email",
  "recipient": "linh@example.test",
  "data": {
    "actionUrl": "https://example.test/verify_email?token=demo_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
```

*Ví dụ payload `reset_password` (URL minh họa; thực tế phải khớp MAIL_ACTION_ORIGIN và route FE):*
```json
{
  "template": "reset_password",
  "recipient": "linh@example.test",
  "data": {
    "actionUrl": "https://example.test/reset_password?token=demo_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
```

*Ví dụ payload `staff_activation` (URL minh họa; thực tế phải khớp MAIL_ACTION_ORIGIN và route FE):*
```json
{
  "template": "staff_activation",
  "recipient": "linh@example.test",
  "data": {
    "actionUrl": "https://example.test/staff_activation?token=demo_abcdefghijklmnopqrstuvwxyz0123456789"
  }
}
```

**Quy tắc xử lý nghiệp vụ:**

- Bốn template; actionUrl đúng MAIL_ACTION_ORIGIN, HTTPS cloud, không userinfo; demo recipient allowlist.
- Idempotency key/hash; sent replay 200, processing 202, provider fail 503.
- Core outbox retry lần đầu + 3 retry cùng key/payload, lease 60s > timeout; backoff 5/30/120 giây theo DB-06; provider replay window 23 giờ, sau đó reconcile.
- Không log credential, không hứa exactly-once SMTP.
- Core tái tạo QR/bookingCode HMAC từ immutable ticket/booking reference; link verify/reset/activation dùng random token đã bảo vệ trong Core outbox.
- Notification không có Core keyring, không lưu raw mã/link/payload chứa credential; `requestHash` là HMAC-SHA256 trên toàn payload canonical gồm tickets[].qrToken bằng `NOTIFICATION_REQUEST_HASH_KEY` riêng. Khóa validate startup, **ổn định qua restart/deploy khi còn job cần idempotency replay**. Cùng key/cùng payload replay; khác qrToken trả 409.
- Retry cùng key/payload; 202 không tính là sent.

**Phản hồi (Responses):**

**Schema dữ liệu trả về (`data` trong envelope):**

**HTTP `200` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `sent` |
| `providerMessageId` | `string hoặc null` | Có | 1–255 ký tự nếu không null |

**HTTP `202` — `data`**

| Trường dữ liệu | Kiểu | Bắt buộc | Ràng buộc & Ghi chú |
|---|---|---|---|
| `id` | `string` | Có | UUID |
| `status` | `string` | Có | Cố định `processing` |

- **HTTP `200`**: Thành công
  ```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000018",
    "status": "sent",
    "providerMessageId": "demo-provider-message-id"
  }
}
  ```
- **HTTP `202`**: Đã tiếp nhận / đang xử lý (không mặc nhiên hoàn thành nghiệp vụ)
  ```json
{
  "success": true,
  "statusCode": 202,
  "message": "OK",
  "data": {
    "id": "00000000-0000-4000-8000-000000000018",
    "status": "processing"
  }
}
  ```
- **HTTP `400`**: JSON không hợp lệ
- **HTTP `401`**: Cần thông tin xác thực hợp lệ
- **HTTP `403`**: Không có quyền thực hiện thao tác
- **HTTP `404`**: Không tìm thấy tài nguyên
- **HTTP `409`**: IDEMPOTENCY_MISMATCH, DELIVERY_RETRY_EXHAUSTED
  ```json
{
  "success": false,
  "statusCode": 409,
  "message": "Xung đột trạng thái",
  "error": {
    "code": "IDEMPOTENCY_MISMATCH",
    "details": []
  },
  "requestId": "req_demo"
}
  ```
- **HTTP `413`**: Nội dung gửi quá lớn
- **HTTP `422`**: Dữ liệu không hợp lệ
- **HTTP `429`**: Quá nhiều yêu cầu
- **HTTP `500`**: Lỗi hệ thống
- **HTTP `503`**: Gửi email thất bại; retry cùng key/payload

* **Mã lỗi nghiệp vụ (`error.code`):**
  - HTTP `409`: `IDEMPOTENCY_MISMATCH`, `DELIVERY_RETRY_EXHAUSTED`

  | Mã lỗi | Điều kiện phát sinh theo contract |
  |---|---|
  | `IDEMPOTENCY_MISMATCH` | Cùng scope/key nhưng hash request khác. |
  | `DELIVERY_RETRY_EXHAUSTED` | Đã hết số lượt gửi tự động theo DB-06. |


---
