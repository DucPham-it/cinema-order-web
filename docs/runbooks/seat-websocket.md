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

Client gộp sự kiện dồn, rồi đọc lại đúng SeatMap qua `GET /api/v1/showtimes/{showtimeId}/seats`. Client đọc lại khi kết nối thành công, thử kết nối lại sau 1, 2, 4, 8 giây và tăng tới tối đa 30 giây. Polling 3 giây vẫn hoạt động khi socket đã mở, bị ngắt hoặc bị tắt. PostgreSQL quản lý tồn kho và cơ chế chống double booking.

## Cấu hình Vercel và Render

- Trên Core Render, đặt `SEAT_WS_ENABLED=true`. Đặt `WEB_ORIGIN` thành origin HTTPS chính xác của SPA. `SEAT_WS_MAX_CONNECTIONS` nhận số nguyên từ 1 tới 5000.
- Trên Vercel, đặt `VITE_SEAT_WS_URL=wss://<core-api-domain>/ws/seats` khi build. Trình duyệt mở WSS trực tiếp tới Core Render. Hai rewrite REST và share tiếp tục dùng HTTPS. [WebSockets on Render](https://render.com/docs/websocket)
- Kết nối được lưu trong bộ nhớ Core, nên broadcast chỉ tới các client cùng một Core instance. Khi chạy nhiều instance cần shared event bus. Sự kiện được gửi theo khả năng kết nối, không lưu để phát lại. Reconnect và lần đọc REST tiếp theo đồng bộ lại SeatMap.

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

Chờ `pg_isready` báo sẵn sàng trước khi chạy migration. Các kịch bản giữ và thả ghế cần Core, PostgreSQL và web. Core cần cấu hình client Payment và Notification khi khởi động. Trong terminal web riêng, cấu hình Vite rồi mở đúng origin `http://localhost:5173`.

```powershell
$env:CORE_DEV_ORIGIN = 'http://localhost:3000'
$env:VITE_API_BASE_URL = '/api/v1'
$env:VITE_DATA_SOURCE = 'api'
$env:VITE_SEAT_WS_URL = 'ws://localhost:3000/ws/seats'
npm.cmd --prefix apps/web run dev
```

### Kiểm tra với hai trình duyệt

Đăng nhập bằng `admin@cinema.example` với `W3_SEED_PASSWORD`. Vào **Vận hành → Suất chiếu**, tạo một suất 2D trong phòng của suất đang bán, chọn thời điểm tương lai không trùng lịch và chuyển suất mới sang mở bán để tạo sơ đồ ghế từ phòng. Sau đó mở hai profile guest độc lập A và B vào suất mới.

Trong DevTools, vào **Network → WS → Messages**, chọn kết nối `/ws/seats` và kiểm tra HTTP 101. Tab Network cũng hiển thị GET SeatMap sau frame. Chọn ghế trống ở mép dãy nếu A1 không khả dụng.

1. **Giữ ghế.** Mở cùng một suất ở A và B. A giữ ghế A1. B nhận frame `seats.updated` đúng UUID và thấy A1 hết trống mà không tải lại trang.
2. **Giải phóng.** Với hold guest, lấy `id` và `holdToken` từ response POST giữ ghế trong DevTools của A. Gọi lệnh dưới đây từ Console của A. B nhận frame và thấy A1 trống. Mở lại SeatMap của A nếu cần bỏ phiên giữ ghế cũ trong UI.

   ```js
   await fetch("/api/v1/holds/<id>", {
     method: "DELETE",
     headers: { "X-Hold-Token": "<holdToken>" },
   });
   ```

3. **Cách ly suất.** B mở suất đang bán có sẵn trong seed. A giữ ghế ở suất mới. WS của B không nhận frame của suất A.
4. **Giữ đồng thời.** Mở lại cùng suất, chọn cùng ghế trống và bấm **Giữ ghế** gần đồng thời trong hai profile. Kiểm tra chỉ một yêu cầu thành công. Nếu cả hai request đã được gửi, yêu cầu còn lại nhận lỗi xung đột. REST và WS phản ánh kết quả đã commit.
5. **Mất WebSocket.** Dừng Core, đặt `SEAT_WS_ENABLED=false` và khởi động lại Core với cùng DB. Sau khi REST hoạt động lại, giữ hoặc thả ghế và quan sát B cập nhật qua GET định kỳ dù handshake WS thất bại. Bật lại cờ, khởi động Core và chờ B tự nối lại, nhận HTTP 101 rồi đọc lại SeatMap.
6. **Hết hạn.** Để hold của A hết thời gian. B thấy ghế trống trong lần polling kế tiếp ngay cả khi chưa có giao dịch dọn ghế. Nếu một giao dịch sau đó thực sự dọn hàng tồn kho, Core phát sự kiện sau commit.

Kết thúc bằng cách dừng hai tiến trình local và chạy `docker stop cinema-seat-local-pg` để bỏ DB test tạm.
