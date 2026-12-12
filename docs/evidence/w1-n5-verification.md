# Minh chứng W1-N5 · 08/12/2026

W1-N5 đã hoàn tất theo xác nhận của N5. Trạng thái từng AC được quản lý tại [bảng nghiệm thu](../notes/ac-evidence.md#w1-n5-evidence); báo cáo này mô tả nguồn và giới hạn của minh chứng.

## Môi trường và phiên bản

- Commit nền: `825e94c7eaf4c56054c730e2224d8d27fc39eb2b`. Script kiểm tra, ảnh, log và tài liệu bổ sung được bàn giao trên nhánh `chore/w1-n5-closeout`; không nằm trong commit nền.
- Local: Windows, Node `v24.21.0`, PostgreSQL `17.12`, Microsoft Edge `158.0.4370.61`; viewport UI 1280×800.
- DB kiểm tra riêng: localhost:15433; Core/Payment/Notification: 3300/3301/3302; Vite: 5175. Mock: 4010/4011/4012. Đây là cổng của lần kiểm tra, README chạy thông thường vẫn dùng 15432 và 3000/3001/3002.
- Log smoke: `2026-12-08T13:20:06.938Z`–`13:20:10.478Z`; log UI: `2026-12-08T13:18:18.496Z`–`13:18:23.356Z`. Thời gian trong JSON là UTC.

## Kết quả kiểm tra tự động

| Nội dung | Kết quả và nguồn |
|---|---|
| Mock OpenAPI | [Smoke JSON](w1-n5-smoke.json), nhóm `mock`: Core 661, Payment 30, Notification 12; tổng 703 response example trên 59 path. [Runner](../../scripts/smoke-w1.mjs) so sánh status/body với example và Set-Cookie khi có. JSON lưu tổng số và một số response tiêu biểu, không lưu đủ 703 response riêng lẻ. |
| CORS và liên kết fixture | `cors` và `fixture` trong smoke JSON: OPTIONS 204, cho phép PATCH, đúng origin; liên kết ID giữa các example movie/showtime/seat/hold/booking/payment khớp. Đây là đối chiếu fixture, không phải giao dịch booking thật. |
| Database và health | `database` và ba mục `/health` trong smoke JSON: ba schema tồn tại, 3 draft/1 on_sale/1 started; cả ba health 200. Việc Compose tạo volume mới được quan sát qua terminal; JSON không chứa log khởi tạo Docker. |
| Core + seed | `local` trong smoke JSON có 14 response được ghi: 3 health, 9 API đọc, 1 tìm kiếm rỗng, 1 phim không tồn tại 404. Không gọi đây là 14 bộ test nghiệp vụ. |
| UI | [UI JSON](w1-n5-ui.json) ghi 7 ca Pass; [runner UI](../../scripts/smoke-w1-ui.mjs) kiểm danh sách, tìm kiếm, reload chi tiết, suất mở bán, rỗng, 404 và lỗi tải dữ liệu. `pageErrors` rỗng chỉ có nghĩa không bắt được lỗi JavaScript pageerror trong lượt chạy. |

Mock chọn example bằng `__status`, không thực hiện xác thực/quyền, validate request hay ghi giao dịch thật. Các kết quả này chỉ chứng minh starter/mock và UI trong phạm vi W1, không nghiệm thu nghiệp vụ W2–3.

## Ảnh UI

| Ca | Nguồn dữ liệu | Ảnh |
|---|---|---|
| Danh sách | Core + seed | [Home](w1-n5-home.png) |
| Chi tiết sau reload URL | Core + seed; trang HTML trả 200, có nút trailer; chưa kiểm phát video | [Detail](w1-n5-detail-reloaded.png) |
| Suất mở bán | Core + seed; Đêm Mưa có suất, trailerUrl null | [On sale](w1-n5-on-sale.png) |
| Tìm kiếm không có kết quả | Core + seed | [Empty](w1-n5-empty.png) |
| Phim không tồn tại | Core trả API 404 | [Not found](w1-n5-not-found.png) |
| Lỗi tải dữ liệu | Playwright chèn API response 503, không gây lỗi DB thật | [Error](w1-n5-error.png) |

Ca tìm kiếm `Mặt` có assertion chỉ còn một kết quả trong runner và UI JSON, không có ảnh riêng. Hai ảnh `home-movies.png` và `movie-detail-reloaded.png` có sẵn từ lần kiểm mock trước, không dùng làm minh chứng chính của lần chạy này.

## Test, build và CI

- Lệnh local `npm test`: 3 test starter Pass; `npm --prefix apps/web run build`: Pass, JS gzip 125,47 kB và CSS gzip 0,62 kB. Output local được quan sát trong terminal, chưa lưu thành artifact riêng. Số liệu gzip không thay thế đo hiệu năng/Lighthouse.
- [CI Smoke Starter](https://github.com/DucPham-it/cinema-order-web/actions/runs/48061470393/job/147460348293) của [run 48061470393](https://github.com/DucPham-it/cinema-order-web/actions/runs/48061470393) trên commit nền đã được đọc qua GitHub API ngày 08/12/2026: completed/success. Workflow dùng Node 22, cài hai lockfile, test, build và mock smoke.
- CI được dẫn ở trên thuộc commit nền, không phải kết quả CI của nhánh bàn giao evidence. Kết quả local Node 24 không được ghi thành kết quả local Node 22.
- [PR nền tảng N5 #2](https://github.com/DucPham-it/cinema-order-web/pull/2) là PR đã merge trước đó, không phải PR chứa bộ evidence trên nhánh `chore/w1-n5-closeout`.

## Rà tài liệu và cấu hình

AC06/18/19/22 được đánh giá qua [thiết kế N5](../design/kien-truc-nen-tang-n5.md): kiến trúc, route/Flux/state, kế hoạch tooling/seed, FR/BR và user story. Đây là rà đầu ra thiết kế, không phải test tự động hay xác nhận đã triển khai stack đích.

AC07/17 được rà từ hai env example, API client, Render và Vercel config: chỉ URL công khai ở frontend; secret backend để trống hoặc cấu hình riêng. Không dùng nhận xét này làm bằng chứng kiểm toán bảo mật toàn hệ thống.

AC21: README/workflow đã được rà. Theo phạm vi N5 xác nhận, phần phân bổ 160 giờ không cần theo dõi trong lần chốt này.

## Xác nhận ngoài lượt kiểm tra tự động

N5 xác nhận trong hội thoại ngày 08/12/2026 rằng AC01 (thống nhất runbook), AC08 (clone sạch/review), AC20 (review module/UI) đã được xác nhận. Bảng AC ghi nguồn xác nhận này; bộ artifact local không kèm link review riêng hoặc log clone sạch. Không quy ba mục này thành kết quả do runner thực hiện.

## Chạy lại

Cần dependency dự án đã cài từ hai lockfile; Docker Compose hỗ trợ `!override`. Nếu DB local đã có seed mới, dùng `node scripts/smoke-w1.mjs` với cổng mặc định 15432. Nếu muốn kiểm SQL trên volume mới riêng biệt như phiên này, PowerShell:

```powershell
New-Item -ItemType Directory -Force node_modules/.w1-tools | Out-Null
@'
services:
  db:
    ports: !override
      - '127.0.0.1:15433:5432'
'@ | Set-Content -Encoding UTF8 node_modules/.w1-tools/compose-w1.yml
docker compose -p cinema-w1-check -f docker-compose.yml -f node_modules/.w1-tools/compose-w1.yml up -d --wait
$env:W1_DB_PORT = '15433'
node scripts/smoke-w1.mjs
```

Project `cinema-w1-check` ở phiên này đã có volume. Lần kiểm SQL từ đầu tiếp theo cần tên project mới và cổng còn trống, hoặc reviewer tự dùng một môi trường sạch. Không xóa volume dữ liệu đang dùng. Nếu đổi cổng, cập nhật override cùng `W1_DB_PORT`.

UI runner tùy chọn, không thêm Playwright vào dependency app:

```powershell
npm install --prefix node_modules/.w1-tools --no-package-lock --no-save playwright
$env:W1_DB_PORT = '15433'
node scripts/smoke-w1-ui.mjs
```

Mặc định dùng Microsoft Edge đã cài; có thể đặt `W1_BROWSER_PATH` tới executable trình duyệt Chromium hoặc `W1_PLAYWRIGHT_MODULE` tới file module Playwright khác. Runner ghi đè hai JSON raw và các ảnh `w1-n5-*.png` bằng kết quả lần chạy mới. Cổng mock 4010–4012, backend 3300–3302 và Vite 5175 cần trống. Chạy hai runner tuần tự.

Sau khi lấy evidence, dừng riêng DB kiểm tra (giữ volume):

```powershell
docker compose -p cinema-w1-check -f docker-compose.yml -f node_modules/.w1-tools/compose-w1.yml stop
```
