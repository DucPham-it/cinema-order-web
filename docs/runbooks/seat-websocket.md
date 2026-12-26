# Cập nhật ghế theo thời gian thực

<a id="giao-thuc"></a>
## Giao thức

- Kết nối tới `/ws/seats?showtimeId=<UUID>` trên cổng HTTP của Core API. Dùng `ws://` khi phát triển qua HTTP và `wss://` cho production.
- Mỗi kết nối theo dõi một suất chiếu. Query chỉ nhận đúng một tham số `showtimeId` có UUID hợp lệ. Header `Origin` phải xuất hiện đúng một lần và khớp chính xác `WEB_ORIGIN`.
- Điều kiện công khai dùng chung với REST SeatMap. Suất phải đang mở bán, chưa tới giờ chiếu, rạp và phòng phải active. Core kiểm tra lại khi gửi sự kiện. Suất không công khai hoặc đường dẫn sai nhận HTTP 404. Query sai nhận 400, origin sai hoặc thiếu nhận 403, và quá giới hạn kết nối nhận 503.
- Client chỉ nhận sự kiện, không gửi thông điệp ứng dụng. Server giới hạn payload client ở 1 KiB, đóng kết nối khi nhận thông điệp không hỗ trợ, dùng ping/pong mỗi 30 giây và loại socket chậm tích lũy từ 64 KiB dữ liệu chờ gửi. Giới hạn kết nối mặc định là 500, gồm cả các yêu cầu đang chờ kiểm tra suất. Core dọn socket và heartbeat khi dừng.

```json
{"type":"seats.updated","showtimeId":"e0000000-0000-4000-8000-000000000001"}
```

Hai trường bắt buộc là `type` với giá trị `seats.updated` và `showtimeId` là UUID dạng chữ thường. Client không gửi token hay thông tin xác thực trong URL hoặc thông điệp. Sự kiện chỉ chứa hai trường trên.

Core phát tối đa một sự kiện cho mỗi suất thay đổi trong một giao dịch đã commit. Các thay đổi gồm giữ, đổi và giải phóng ghế, xác nhận ghế đã bán, và các nhánh thanh toán, hủy, hoàn tiền hoặc dọn hết hạn có sửa tồn kho. Chuyển hold sang booking chờ thanh toán giữ nguyên trạng thái ghế công khai. Việc đọc SeatMap chỉ suy ra trạng thái ghế quá hạn.

## Đồng bộ trạng thái ghế

Client gộp các sự kiện liên tiếp rồi đọc lại đúng SeatMap qua `GET /api/v1/showtimes/{showtimeId}/seats`. Client không cập nhật trực tiếp trạng thái ghế từ nội dung sự kiện WebSocket.

REST polling mỗi 3 giây vẫn hoạt động kể cả khi WebSocket đã kết nối thành công. Đây là cơ chế dự phòng được duy trì có chủ đích nhằm:

- Phát hiện ghế đã hết hạn giữ dù chưa có giao dịch dọn tồn kho.
- Đồng bộ lại trạng thái khi client bỏ lỡ sự kiện WebSocket.
- Phát hiện thay đổi trạng thái suất chiếu từ Operations.
- Duy trì hoạt động khi WebSocket bị ngắt, bị từ chối hoặc không được cấu hình.

PostgreSQL vẫn là nguồn dữ liệu chính quản lý tồn kho và bảo đảm cơ chế chống double booking.

## Kết nối lại và polling fallback

Client đọc lại SeatMap ngay sau khi WebSocket kết nối thành công.

Khi kết nối thất bại hoặc bị ngắt, client sử dụng exponential backoff với khoảng thời gian thử lại lần lượt là 1, 2, 4, 8, 16 giây và tối đa 30 giây.

- Nếu 5 lần kết nối ban đầu liên tiếp thất bại và client chưa từng kết nối thành công, client dừng reconnect và chuyển sang chế độ cập nhật định kỳ.
- Nếu client đã từng kết nối thành công, client tiếp tục thử reconnect khi kết nối bị ngắt.
- Khi kết nối thành công, bộ đếm lỗi và thời gian backoff được đặt lại.
- Khi chuyển sang suất chiếu khác hoặc mở lại SeatMap, vòng đời kết nối mới được khởi tạo.
- REST polling tiếp tục hoạt động trong tất cả các trạng thái kết nối.

Giao diện hiển thị một trong ba trạng thái:

| Trạng thái | Ý nghĩa |
|---|---|
| Cập nhật trực tiếp | WebSocket đã kết nối thành công. |
| Đang kết nối lại | Client đang thử khôi phục kết nối WebSocket. |
| Cập nhật định kỳ | Client sử dụng REST polling khi WebSocket không khả dụng hoặc đã vượt giới hạn kết nối thất bại ban đầu. |

## Giới hạn hiện tại

- Các thao tác thay đổi trạng thái suất chiếu từ Operations hiện chưa phát sự kiện WebSocket. Client phát hiện các thay đổi này thông qua REST polling.
- Việc hết hạn giữ ghế theo thời gian không tự phát sinh sự kiện WebSocket nếu chưa có giao dịch thực sự thay đổi tồn kho.
- WebSocket chỉ đóng vai trò thông báo thay đổi, không thay thế REST API hoặc cơ chế kiểm soát tồn kho của PostgreSQL.
- Không loại bỏ REST polling khi WebSocket hoạt động.

## Cấu hình Vercel và Render

- Trên Core Render, đặt `SEAT_WS_ENABLED=true`. Đặt `WEB_ORIGIN` thành origin HTTPS chính xác của SPA. `SEAT_WS_MAX_CONNECTIONS` nhận số nguyên từ 1 tới 5000.
- Trên Vercel, đặt `VITE_SEAT_WS_URL=wss://<core-api-domain>/ws/seats` khi build. Trình duyệt mở WSS trực tiếp tới Core Render. Hai rewrite REST và share tiếp tục dùng HTTPS. [WebSockets on Render](https://render.com/docs/websocket)
- Kết nối được lưu trong bộ nhớ Core, nên broadcast chỉ tới các client cùng một Core instance. Khi chạy nhiều instance cần shared event bus.
- Sự kiện được gửi theo khả năng kết nối, không lưu để phát lại. Reconnect và lần đọc REST tiếp theo đồng bộ lại SeatMap.

## Chạy local bằng Windows PowerShell

Dùng Node 22, Docker Desktop và cài phụ thuộc từ gốc dự án.

```powershell
npm.cmd ci
npm.cmd --prefix apps/web ci
```

Trong terminal Core, tạo một PostgreSQL test riêng. Cổng 55439 chỉ mở trên loopback. Các biến và khóa dưới đây dành cho stack test này.

```powershell
docker run --rm --detach --name cinema-seat-local-pg --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=seat-local-fixture -e POSTGRES_DB=cinema_seat_local_test -p 127.0.0.1:55439:5432 postgres:17-alpine

docker exec cinema-seat-local-pg pg_isready -h 127.0.0.1 -U postgres

$env:DATABASE_URL = 'postgresql://postgres:seat-local-fixture@127.0.0.1:55439/cinema_seat_local_test'
$env:NODE_ENV = 'test'
$env:W3_SEED_PASSWORD = 'seat-local-demo'

foreach ($name in 'JWT_ACCESS_SECRET', 'CORE_CREDENTIAL_KEY', 'CORE_OUTBOX_KEY', 'TICKET_SECRET') {
    Set-Item -Path "Env:$name" -Value (node -p "require('node:crypto').randomBytes(32).toString('base64')")
}

node database/migrate-w3.mjs
node database/seed-w3.mjs

$env:CORE_DATABASE_URL = $env:DATABASE_URL
$env:API_PORT = '3000'
$env:WEB_ORIGIN = 'http://localhost:5173'
$env:SEAT_WS_ENABLED = 'true'

$env:PAYMENT_BASE_URL = 'http://localhost:3001/api/v1'
$env:NOTIFICATION_BASE_URL = 'http://localhost:3002/api/v1'

$env:CORE_TO_PAYMENT_API_KEY = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:CORE_TO_NOTIFICATION_API_KEY = node -p "require('node:crypto').randomBytes(32).toString('hex')"

$env:CORE_SERVICE_PRIVATE_KEY = (node -p "require('node:crypto').generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'})") -join "`n"

node services/api/src/server.js
```

Chờ `pg_isready` báo sẵn sàng trước khi chạy migration. Các kịch bản giữ và thả ghế cần Core, PostgreSQL và web. Core cần cấu hình client Payment và Notification khi khởi động.

Trong terminal web riêng, cấu hình Vite rồi mở đúng origin `http://localhost:5173`.

```powershell
$env:CORE_DEV_ORIGIN = 'http://localhost:3000'
$env:VITE_API_BASE_URL = '/api/v1'
$env:VITE_DATA_SOURCE = 'api'
$env:VITE_SEAT_WS_URL = 'ws://localhost:3000/ws/seats'

npm.cmd --prefix apps/web run dev
```

### Kiểm thử tự động

Backend WebSocket:

```powershell
npx.cmd vitest run services/api/test/seat-websocket.test.js
```

Frontend WebSocket hook:

```powershell
npm.cmd --prefix apps/web run test -- src/features/seatmap/use-seat-websocket.test.jsx
```

PostgreSQL integration:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:seat-local-fixture@127.0.0.1:55439/cinema_seat_local_test'

npx.cmd vitest run --no-file-parallelism services/api/test/booking-core.postgres.test.js services/api/test/week3-n3.postgres.test.js
```

Các test PostgreSQL yêu cầu database test riêng trên localhost, có tên kết thúc bằng `_test` và đã chạy migration. Không sử dụng database production.

### Kiểm tra với hai trình duyệt

Đăng nhập bằng `admin@cinema.example` với `W3_SEED_PASSWORD`.

Vào **Vận hành → Suất chiếu**, tạo một suất 2D trong phòng của suất đang bán, chọn thời điểm tương lai không trùng lịch và chuyển suất mới sang mở bán để tạo sơ đồ ghế từ phòng.

Sau đó mở hai profile guest độc lập A và B vào suất mới.

Trong DevTools, vào **Network → WS → Messages**, chọn kết nối `/ws/seats` và kiểm tra HTTP 101. Tab Network cũng hiển thị GET SeatMap sau frame và các request polling định kỳ. Chọn ghế trống ở mép dãy nếu A1 không khả dụng.

#### 1. Giữ ghế

Mở cùng một suất ở A và B.

A giữ ghế A1. B nhận frame `seats.updated` đúng UUID và thấy A1 hết trống mà không tải lại trang.

#### 2. Giải phóng ghế

Với hold guest, lấy `id` và `holdToken` từ response POST giữ ghế trong DevTools của A.

Gọi lệnh dưới đây từ Console của A:

```javascript
await fetch("/api/v1/holds/<id>", {
  method: "DELETE",
  headers: { "X-Hold-Token": "<holdToken>" },
});
```

B nhận frame và thấy A1 trống. Mở lại SeatMap của A nếu cần bỏ phiên giữ ghế cũ trong UI.

#### 3. Cách ly suất chiếu

B mở suất đang bán có sẵn trong seed. A giữ ghế ở suất mới.

WebSocket của B không nhận frame của suất A.

#### 4. Giữ ghế đồng thời

Mở lại cùng suất, chọn cùng ghế trống và bấm **Giữ ghế** gần đồng thời trong hai profile.

Kiểm tra chỉ một yêu cầu thành công. Nếu cả hai request đã được gửi, yêu cầu còn lại nhận lỗi xung đột.

REST và WebSocket phản ánh kết quả đã commit.

#### 5. Mất kết nối WebSocket

Đảm bảo A và B đã kết nối WebSocket thành công.

Dừng Core, đặt `SEAT_WS_ENABLED=false` và khởi động lại Core với cùng DB.

Sau khi REST hoạt động lại, giữ hoặc thả ghế và quan sát B cập nhật qua GET định kỳ dù handshake WebSocket thất bại.

Bật lại cờ, khởi động Core và chờ B tự reconnect, nhận HTTP 101 rồi đọc lại SeatMap.

#### 6. Hết hạn giữ ghế

Để hold của A hết thời gian.

B thấy ghế trống trong lần polling kế tiếp ngay cả khi chưa có giao dịch dọn ghế.

Nếu một giao dịch sau đó thực sự dọn hàng tồn kho, Core phát sự kiện sau commit.

#### 7. Kết nối WebSocket thất bại ban đầu

Khởi động Core với `SEAT_WS_ENABLED=false` nhưng giữ nguyên `VITE_SEAT_WS_URL` trên frontend.

Mở SeatMap trong một tab mới chưa từng kết nối WebSocket thành công.

Kiểm tra:

- Client thử kết nối tối đa 5 lần, tính cả lần kết nối đầu tiên.
- Giao diện chuyển từ "Đang kết nối lại" sang "Cập nhật định kỳ".
- Client không tiếp tục gửi yêu cầu kết nối WebSocket sau khi vượt giới hạn.
- REST polling mỗi 3 giây vẫn hoạt động.
- Trạng thái ghế cập nhật bình thường thông qua REST API.

Sau đó bật lại `SEAT_WS_ENABLED=true`, khởi động Core và mở lại SeatMap.

Kiểm tra client khởi tạo kết nối mới, nhận HTTP 101 và chuyển sang trạng thái "Cập nhật trực tiếp".

#### 8. Thay đổi trạng thái suất chiếu từ Operations

Mở một suất chiếu đang bán trên trình duyệt guest.

Đăng nhập bằng tài khoản có quyền vận hành trên trình duyệt khác và thay đổi trạng thái suất chiếu bằng thao tác được phép.

Kiểm tra client guest nhận biết thay đổi thông qua REST polling và không tiếp tục đặt ghế trên suất chiếu không còn công khai.

Trường hợp này không yêu cầu Operations phát sự kiện WebSocket.

### Kết thúc kiểm thử

Dừng hai tiến trình local và chạy:

```powershell
docker stop cinema-seat-local-pg
```

Container sử dụng `--rm` và `--tmpfs`, nên database test tạm sẽ bị xóa khi container dừng.
