# N5 · Kiểm tra tích hợp trước phát hành

<a id="n5-catalog-acceptance"></a>
## W3-N5 · Tích hợp thử Catalog và Operations ngày 25/12/2026

### Nguồn và cách tái hiện

Lượt Compose `481e81ff-fb2b-443f-854f-8122e18398d2` dùng chung cho cả bốn nhóm. Mã lượt chạy và SHA nền nằm trong JSON. SHA N2 và cây Git bên dưới được đối chiếu riêng tại checkout tạm.

Trong checkout tạm tại [360e614](https://github.com/DucPham-it/cinema-order-web/commit/360e6144329008e928138b933027e0bbc93f851d), ghép [#60 tại f7ec2f2](https://github.com/DucPham-it/cinema-order-web/commit/f7ec2f221b771939488b53a234589043752afe53) bằng `git merge --no-commit --no-ff f7ec2f2`. Giữ các dòng W3-N5-AC22–26 của N5 trong khối xung đột duy nhất ở ac-evidence.md và giữ các thay đổi N2 ngoài khối đó. Cây Git trước và sau bốn nhóm là `6e5a896998e222ad363f31ab2792784817ebb29d`. Không ghép #61 hay #63 vào lượt này.

- **AC02.** Chạy [quy trình preview](#n5-w3-handoff) trên bản ghép. Registry thử dùng metadata cho 85/85 operation, cả ba spec khớp khi chạy lại với `--check`. Redocly còn ba cảnh báo URL localhost, không lỗi. Metadata N2 đạt 3/3. Chạy lại riêng bộ contracts đã bổ sung sau khi kết thúc Compose, đạt 18/18 với module N2 thật. GET /operations/showtimes yêu cầu auditoriumName kiểu chuỗi không rỗng và example có tên phòng. Ba spec chính thức vẫn dùng 36/85 operation từ metadata, 49 từ baseline. Sau khi #60 merge cần đăng ký module, sinh lại spec và đối chiếu inventory trước khi công bố.
- **AC03, AC08, AC15.** Trên Edge và Core thật, đăng nhập lần lượt Staff, Manager, Admin. Tải lại /operations/showtimes ở 360, 768 và 1280 px cho mỗi vai trò. Tại từng kích thước, so khớp tên phòng của 2, 2 và 5 dòng với PostgreSQL theo auditoriumId. Mở Khán giả ở dòng đầu, kiểm tra HTTP 200, tiêu đề có tên phòng và trang không tràn ngang. Đạt 9/9 tổ hợp. Staff và Manager không gọi danh mục phòng Admin. Bộ RTL Operations đạt 25/25, gồm tên phòng thật và nhãn dự phòng khi thiếu tên.
- **AC21.** Chạy [runner N5](../../tests/e2e/README.md#running-all-compose-suites) với Edge, bốn DB tạm độc lập và cùng run ID. [Tóm tắt đã quét](w3-n5-catalog-compose.json) ghi Auth Customer 3/3, Auth Staff 2/2, Booking 10/10, Operations 2/2. Health đạt cả bốn nhóm, không lỗi, bỏ qua, flaky hay retry. Các suite nghiệp vụ do N1, N2 và N4 bàn giao. Đây là lượt tích hợp local có `dirty: true`. Chạy lại trên SHA phát hành sạch và đối chiếu đủ năm luồng trước khi chốt.
- **AC23.** Kiểm tra ngoại tuyến [Render](../../render.yaml) đạt với ba service Core, Payment và Notification, health /health và cấu hình TLS. [Vercel](../../apps/web/vercel.json) giữ thứ tự API, share, SPA nhưng hai rewrite đầu vẫn dùng replace-with-core. Còn thiếu SHA migration Supabase đã triển khai, project được xác nhận, URL và cấu hình thật. Xem [điều kiện trước deploy](../runbooks/n5-cloud-readiness.md#n5-catalog-cloud). Chưa chạy migration, webhook hoặc email trên cloud.

### AC18, AC19, AC24 · CI của PR #64

[PR #64](https://github.com/DucPham-it/cinema-order-web/pull/64) tại [f1e54df](https://github.com/DucPham-it/cinema-order-web/commit/f1e54df2d26ba24f7db048fe83a0ca13290e4f04) đạt 5/5 kiểm tra. Đọc lại bốn ZIP của [run 51747568308](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308), CRC đều đạt. [API coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17832828091) đạt 2.175/2.513 dòng (86,54%, ngưỡng 60%). [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17833653298) đạt 104/104, không skip hoặc flaky. [Foundation](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17832219790) và [API perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51747568308/artifacts/17833341987) thuộc cùng run. Cần quyền đọc GitHub Actions và artifact có thời hạn. Các số liệu này chỉ áp dụng cho #64, chưa bao gồm nhánh này hoặc bản ghép #60.

### AC01, AC26 · Review và phụ thuộc

- N2 #60 chuyển từ [yêu cầu sửa d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6498288577) sang [approve f7ec2f2](https://github.com/DucPham-it/cinema-order-web/pull/60#pullrequestreview-6505590278) sau khi kiểm tra tên phòng, phân quyền, UI và bàn giao DB. N4 còn yêu cầu thay đổi tại mốc kiểm tra.
- [Approve #63 tại c8570db](https://github.com/DucPham-it/cinema-order-web/pull/63#pullrequestreview-6505618649) trong lượt riêng. Nạp SQL hai lần giữ 25 phim, 12 thể loại, 59 liên kết, 5 suất và 8 booking. Cả 20 phim TMDB xuất hiện ngay trên danh sách và SSR. Poster và oEmbed đạt 20/20, chưa xác nhận phát hết video. Phim mẫu không có suất hiện thông báo và không có liên kết chọn ghế. Đã đề nghị sửa mô tả PR.
- [#62](https://github.com/DucPham-it/cinema-order-web/pull/62) đã merge vào main tại 844e37b. [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) còn conflict và [#64](https://github.com/DucPham-it/cinema-order-web/pull/64) còn chờ review tại thời điểm kiểm tra. Các mục bên dưới ghi kết quả lịch sử theo từng SHA.

<a id="n5-compose-acceptance"></a>
## N5 · Nghiệm thu Compose ngày 25/12/2026

### AC17, AC22 · Clone từ remote

Clone bằng `git clone --depth 1 --single-branch --branch chore/w3-n5-deployment-readiness https://github.com/DucPham-it/cinema-order-web.git`. Kiểm tra `git rev-parse HEAD` đúng [dfc4961](https://github.com/DucPham-it/cinema-order-web/commit/dfc4961ec235433a45a2485473744092e133f2ca). Không chép file local, .env hoặc node_modules vào clone. Kiểm tra project cinema-sandbox và hai cổng 4182, 8028 trống trước khi chạy.

```sh
docker compose up -d --build --wait --wait-timeout 180
docker compose ps -a
docker compose exec -T db psql -U cinema_test -d cinema_w2_test -c "select system_identifier from pg_control_system(); select (select count(*) from cinema_core.schema_migrations), (select count(*) from cinema_core.users), (select count(*) from cinema_core.movies);"
docker compose down
docker compose up -d --wait --wait-timeout 180
```

- Docker Compose chọn compose.yaml, có cảnh báo vì còn docker-compose.yml cho DB cũ. Ba job kết thúc mã 0, cả sáu dịch vụ healthy. Chạy lại truy vấn sau khi tạo lại container, định danh cụm PostgreSQL không đổi, hai lượt đều có 5 migration, 7 tài khoản và 5 phim.
- Kiểm tra từ bên ngoài clone. Bộ sandbox có bật HTTP đạt 11/11, gồm health Core, Swagger, tài nguyên JS, OpenAPI và SPA. Edge đăng nhập Staff, reload khôi phục phiên, logout đều trả 200 ở cả hai lượt. Sau logout, không còn cookie refresh, truy cập đường dẫn soát vé quay về login và refresh trả 401. Git vẫn sạch.
- Đã hạ riêng project và volume thử sau khi xác minh. Đây là kết quả tại SHA nhánh N5. Cần chạy lại trên SHA phát hành và chờ reviewer xác nhận.

### AC03, AC11, AC15, AC18, AC20 · Kiểm tra mới trên nền dfc4961

[Job Compose](../../.github/workflows/verify.yml) chạy một project riêng cho mỗi lượt GitHub Actions. [Bài kiểm tra trình duyệt](../../scripts/n5-compose-acceptance.mjs) dùng Chromium, HTTP thật và tài khoản Staff tạm. Log chỉ nêu bước và kết quả, không xuất mật khẩu, nội dung vé, ảnh hay trace. Xem [cách chạy lại](../../tests/e2e/README.md#n5-compose-acceptance).

- Local với Chromium và Edge, mỗi lượt đạt 11/11 kiểm thử sandbox và 5/5 [kiểm thử hồi quy](../../test/n5-compose-acceptance.test.js). Kiểm tra Tab, focus, nhãn và thông báo lỗi khi gửi trống trên trang đăng nhập và soát vé ở 360, 768, 1280 px. Sáu mẫu sau validation không tràn ngang và axe-core 4.14.1 không báo vi phạm tự động WCAG 2.0/2.1 A, AA. Chưa kết luận toàn bộ WCAG hoặc giao diện bản cuối.
- Form chặn mã sai định dạng trước khi gửi, quan sát 0 POST. Cả sáu yêu cầu gốc phải là POST và chỉ chứa trường qrToken giữ nguyên chữ thường, khoảng trắng và dấu gạch ngang. Để kiểm tra giao diện nhận 422, Playwright chỉ thay body của 5 POST đầu thành mã không hợp lệ. Core thật trả 5 lần 422 VALIDATION_ERROR. Không giả lập phản hồi. [Giới hạn của Core](../../services/api/src/modules/auth/check-in-limiter.js) tính 5 lỗi trong 5 phút. POST thứ sáu đi nguyên trạng và nhận 429 RATE_LIMITED cùng Retry-After là số giây nguyên từ 1 đến 300. Giao diện giữ nguyên mã đã nhập, hiển thị đúng lỗi, không báo thành công và xóa cảnh báo khi sửa. Đây là kiểm tra xử lý lỗi, chưa thay thế [minh chứng N2](w3-n2-local.md) về DB và các ca vé hợp lệ.
- Lượt Edge ban đầu có lỗi khi kiểm tra logout. Đã chờ phản hồi logout hoàn tất trước khi xác minh cookie và kiểm tra lại đường dẫn bảo vệ. Cả Edge và Chromium đều đạt sau khi sửa. Test chạy trên stack mới để tránh dùng chung giới hạn tài khoản. Không tính nhóm này vào năm luồng nghiệp vụ của AC21.
- Kiểm tra aria-invalid, aria-describedby và thông báo hiển thị của từng trường. Các ca hồi quy bao gồm mất hoặc gắn nhầm mô tả lỗi mật khẩu, sai dữ liệu gửi đi và Retry-After sai định dạng hoặc ngoài giới hạn. Kiểm thử hướng dẫn Bash mô phỏng các lệnh bên ngoài để xác nhận dọn dẹp khi thành công, khi khởi động hoặc kiểm thử thất bại và tránh tác động project đã có container.

### AC01, AC19, AC24 · Đối chiếu phát hành

| Nguồn | Kết quả và phần còn chờ |
|---|---|
| Local trên nền dfc4961 | `npm audit` ở gốc và `npm --prefix apps/web audit` đều 0 tại lần kiểm tra. [Kết quả trước khi push](#n5-deployment-readiness) gồm Vitest 243/243, mock 126/126 và preview 82/82. Chưa có run verify trên dfc4961 hoặc thay đổi CI mới. |
| [PR #62 tại 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) | [Run 51689542271](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271) thành công. Đã tải lại [artifact API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810089324) và đọc coverage-summary.json, 2.175/2.513 dòng trên 47 file, đạt 86,54%. Chỉ dùng cho SHA này, cần đo lại trên CI cuối. |
| Tích hợp | [#60](https://github.com/DucPham-it/cinema-order-web/pull/60) còn yêu cầu sửa về tên phòng và DB. [#61](https://github.com/DucPham-it/cinema-order-web/pull/61) còn conflict. #62 chờ review. Còn thiếu kết quả năm luồng API thật trên bản cuối, URL cloud, webhook, email demo và xác nhận của reviewer. |

<a id="n5-deployment-readiness"></a>
## N5 · Kiểm tra triển khai local ngày 25/12/2026

Nền [5a3db47](https://github.com/DucPham-it/cinema-order-web/commit/5a3db470826b5d84805a5f5b15a2c90adaa2ac7c) cộng thay đổi local. Chưa có SHA phát hành hay CI cho phần mới.

### AC18 và AC22 · Hồi quy cấu hình sandbox

- Thử riêng với Docker Compose trên thay đổi local. Ba job guard, keys và initialize hoàn tất. Sáu dịch vụ healthy khi chạy mới, chạy lại và tạo lại container sau `down` giữ volume. Staff đăng nhập, refresh và logout qua Edge sau khi tạo lại. Gắn dữ liệu PostgreSQL chỉ đọc cho guard mà không gắn khóa gốc khiến guard dừng với mã 1, đúng dự kiến.
- Qua localhost cổng 4182, /docs chuyển đến /docs/ và Edge hiển thị 81 khối thao tác Swagger. /openapi.json trả đặc tả chứa GET /movies, /health trả JSON của Core với database ready. /login vẫn trả SPA. Đây là kiểm tra đường dẫn, chưa chốt độ phủ hợp đồng OpenAPI.
- [Regression test](../../test/n5-sandbox.test.js) bao gồm mất master, cấu hình không đồng bộ, khóa không hợp lệ, biến thừa hoặc thiếu và định tuyến Nginx. [Workflow](../../.github/workflows/verify.yml) chạy nhóm offline. Dùng [hướng dẫn local](../../README.md) với N5_SANDBOX_LIVE=1 cho kiểm tra HTTP thật.

### AC10, AC12 và AC18

- `npm --prefix apps/web audit` ghi nhận một moderate trên Axios 1.21.1 ([GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r)). Sau khi cập nhật dependency trực tiếp và cài lại từ lockfile với Axios 1.23.0, audit trả 0. Không thay ngưỡng CI.
- Node 22 và Edge. Vitest frontend 243/243, trong đó [API client](../../apps/web/src/api/client.test.js) 30/30. Kiểm tra giữ body, header và thay access token khi retry cùng tài khoản, không refresh hoặc replay sau 422/429. Playwright mock 126/126 và preview 82/82 với axe bật, không retry. Scanner kiểm tra 40 tệp và mục trong archive báo cáo trình duyệt.
- Với Core thật qua SPA local, Staff đăng nhập 200, tải lại trang khôi phục phiên 200, logout 200. Không còn cookie refresh. Mở lại đường dẫn soát vé sau logout trả về login, refresh 401. Không lưu nội dung request, cookie hoặc ảnh đăng nhập.

### AC14 và AC04

- [Booking Context](../../apps/web/src/app/providers.jsx) lưu hold theo suất và trạng thái đổi ghế. [Checkout](../../apps/web/src/features/checkout/checkout-page.jsx) giữ số lượng combo theo khóa gồm ID và phiên bản hold. [Test tích hợp của N5](../../apps/web/src/app/providers.test.jsx) dùng Checkout thật với HTTP giả lập. Cùng ID, đổi version từ 1 sang 2 làm số lượng về 0 sau khi chọn 2. Reducer bỏ qua kết quả đặt vé cũ và xóa trạng thái PATCH khi reset. Không thêm nguồn lưu combo thứ hai.
- [N3 AC11](w3-n3-local.md) ghi nhận mã vé của Guest và Customer khi đơn confirmed, vé valid và không trả mã sau soát. [Test hiển thị của N4](../../apps/web/src/features/tickets/ticket-list.test.jsx) kiểm QR, sao chép và ẩn mã khi checked_in hoặc void. [Kịch bản Compose](../../tests/e2e-compose/booking-flow.spec.js) có kiểm tra QR, văn bản, clipboard và khác chủ. [Template email N1](../../services/notification/src/modules/jobs/templates.js) dùng cùng qrToken cho ảnh và mã chữ chia nhóm bốn ký tự. Đây là đối chiếu source và minh chứng hiện có. Chưa xác nhận thư đến thật hoặc chạy đủ năm luồng trên SHA cuối.

### AC17, AC22, AC23 và AC24

Theo [hướng dẫn chạy local](../../README.md), chạy hai lượt trên cùng project, sau đó lặp lại trên clone riêng của nền trên có chép các thay đổi ứng dụng và cấu hình chưa commit, không chép node_modules hay .env. Docker Compose v5.5.1 chọn compose.yaml, có cảnh báo vì giữ file docker-compose.yml cho DB phát triển cũ.

| Kiểm tra | Kết quả local |
|---|---|
| `docker compose up -d --build --wait` | keys và initialize hoàn tất. PostgreSQL, Core, Payment, Notification, Mailpit và SPA healthy |
| Chạy lại `docker compose up -d --wait` | 5 migration, 7 tài khoản, 5 phim ở cả hai lần. Đăng nhập Admin, Manager, Staff qua proxy trả 200 đúng vai trò |
| Clone riêng | Cùng số liệu DB và đăng nhập. Web trả 200 cho /, /login và /api/v1/movies. Trong container Core, /health, /docs/ và /openapi.json trả 200 |
| `node scripts/cloud-smoke.mjs blueprint` | Đạt kiểm tra cấu trúc ngoại tuyến |
| `node scripts/check-cloud.mjs web` | Hai rewrite API và share trong apps/web/vercel.json còn dùng URL mẫu |
| Kiểm tra profile core, payment, notification | Shell local chưa có đủ cấu hình production, gồm kết nối DB/TLS, origin, khóa dịch vụ và email. Không suy ra trạng thái biến môi trường trên Render |

Đã hạ các project thử và volume do lượt này tạo. Cấu hình mặc định dùng runner test tuần 3, PostgreSQL cô lập và cùng tài khoản DB thử cho ba dịch vụ. Không dùng để chứng minh phân quyền DB production hoặc thay thế demo của #60. Cần kiểm tra lại clone sạch trên SHA phát hành, URL HTTPS thật, webhook, email, quyền truy cập và kết quả CI trước khi chốt.

<a id="n5-acceptance"></a>
## N5 · Kiểm tra form và clone sạch ngày 25/12/2026

Nền [d786e5a](https://github.com/DucPham-it/cinema-order-web/commit/d786e5a2df9767055ccfb3a65afbf14eac02f4ba). Phần UI dùng thay đổi local trên nền này. Phần Compose dùng clone sạch đúng SHA trên. Xem [bảng AC](../notes/ac-evidence.md#w3-n5-evidence) để đối chiếu trạng thái.

### AC03, AC11, AC15 và AC20

[Playwright](../../tests/e2e/n5-acceptance.spec.js) trên bản build SPA với HTTP mô phỏng, Node 22 và Edge. Chạy sau khi cài dependency theo [README](../../README.md). Trong phiên PowerShell riêng, dùng thư mục tạm cho axe-core để giữ nguyên lockfile của dự án.

```powershell
$tools = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
npm install --prefix $tools --ignore-scripts axe-core@4.14.1
$env:NODE_PATH = Join-Path $tools "node_modules"
$env:N5_AXE = "1"
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:CI = "true"
node node_modules/@playwright/test/cli.js test --config playwright.n5-preview.config.js
```

- Preview đạt 82/82, không retry. Trong đó có 18 ca bàn phím và 4 ca kiểm tra phản hồi check-in. Mặc định không có `N5_AXE=1` thì chỉ chạy các assertion Playwright.
- Guest đăng nhập, Staff soát vé, Customer và Manager đổi mật khẩu, Admin tạo và reset nhân viên. Tại 360, 768 và 1280 px, kiểm tra nhãn, dùng Tab để vào form và đi đến nút gửi, Shift+Tab trở về ô đầu, Enter khi form trống, focus trở lại ô lỗi đầu tiên, mô tả lỗi và tràn ngang. Quét trước và sau khi gửi, tổng cộng 36 mẫu. Axe-core không báo vi phạm tự động theo các nhóm WCAG 2.0/2.1 A và AA, gồm kiểm tra tương phản. Vẫn cần kiểm tra thủ công và chạy lại trên bản cuối.
- Khi HTTP 422 hoặc 429, kiểm tra toàn bộ thông báo đúng với từng lỗi, giữ nguyên chữ thường, dấu gạch và khoảng trắng, không báo thành công. Với 422, sửa mã rồi gửi. Với 429, người dùng chủ động thử lại cùng mã. Dùng Playwright Clock cho thời gian trình duyệt tiến thêm 3 giây sau lỗi và 3 giây sau khi nhận 201. Hai lần bấm tạo đúng hai POST và cảnh báo biến mất. Hai ca khác gửi bằng Enter rồi chỉ sửa mã. Sau 3 giây mô phỏng vẫn chỉ có một POST trong mỗi ca. Cần N2 đối chiếu hai lỗi với Core thật và trạng thái DB trước khi chốt AC11.

Kiểm tra đối chứng trong bản sao tạm trên preview, tách khỏi bộ test chính. Cả 9 ca đều phát hiện lỗi được đưa vào có chủ đích. Ba ca đặt `tabIndex=-1` trên ô Email của trang đăng nhập ở ba kích thước. Bốn ca thêm POST sau 1.200 ms kể từ lần gửi đầu tiên ở hai kịch bản 422 và 429. Một ca thêm POST sau lần gửi thứ hai ở kịch bản 429. Ca cuối thay thông báo 429 bằng lỗi sai mật khẩu có cùng cụm “thử lại sau”.

Bộ mock riêng trên dev server đạt 126/126 với `--retries=0`. Cả hai lượt Playwright không có ca flaky hoặc bỏ qua. Lệnh `python scripts/check-artifacts.py playwright-report test-results` quét 40 tệp và mục trong archive, không phát hiện mẫu bị chặn. Bộ Node N5, contracts và secret hygiene đạt 113/113. Bộ Python kiểm tra scanner đạt 12/12. Đây là kết quả local, chưa có CI cho thay đổi này.

### AC17, AC22 và AC24

Từ clone sạch, dùng tên project Compose riêng chưa tồn tại và cổng 15432 trống. Chỉ hạ project tạm được tạo cho lần kiểm tra này.

```sh
docker compose -p n5ac22d786 config --services
docker compose -p n5ac22d786 up -d --wait --wait-timeout 80
docker compose -p n5ac22d786 ps
docker compose -p n5ac22d786 exec -T db psql -U cinema_local -d cinema_local -c "select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema');"
docker compose -p n5ac22d786 down -v
npm ci
node scripts/demo-compose.mjs check
```

Kết quả local của cấu hình mặc định chỉ có `db` (PostgreSQL 17, healthy), truy vấn trả 26. Không có SPA hoặc ba API để chạy smoke. Đã hạ stack và volume tạm. Kiểm tra demo trả `PASS demo configuration only`. Cặp runner test tuần 3 đã có. Hai runner demo mặc định chỉ có trên [#60 tại d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60). Sau khi nhận runner, vẫn cần xác minh riêng lệnh Compose mặc định có đủ dịch vụ, migration, seed và health trên bản phát hành. Chưa chốt AC22, URL cloud, quyền người chấm hay năm luồng API thật.

<a id="n5-w3-handoff"></a>
## W3-N5 · Thử bàn giao ngày 25/12/2026

Nền [a3ae7da](https://github.com/DucPham-it/cinema-order-web/commit/a3ae7da30d3edf009ca4554a043ade3995370110) kế thừa #62. Hai phép thử bên dưới dùng bản sao tạm riêng. Kết quả chưa thay thế nghiệm thu trên SHA phát hành.

### AC02 · Registry và đặc tả

N5 ghép thử [#60 tại d6d9b1d](https://github.com/DucPham-it/cinema-order-web/pull/60) với nền trên bằng git merge-tree và giải nén cây kết quả. Chỉ bổ sung công cụ và kiểm thử của N5. Không nhập schema N2 vào nhánh N5. Trên checkout đã có metadata N2, chạy từ thư mục gốc sau khi cài dependency.

~~~sh
npm run contracts:generate -- --catalog-preview
npm run contracts:check -- --catalog-preview
npx redocly lint packages/contracts/dist/catalog-preview/openapi.core.json packages/contracts/dist/catalog-preview/openapi.payment.json packages/contracts/dist/catalog-preview/openapi.notification.json
node --test test/contracts.test.js
npx vitest run packages/contracts/test/catalog-metadata.test.js
~~~

Preview chỉ ghi vào `packages/contracts/dist/catalog-preview/`, tách khỏi ba spec công bố và hai thư mục báo cáo trình duyệt. Nếu đã dùng bản thử cũ, kiểm tra xem `test-results/n5-catalog-preview/` còn chứa spec mẫu hay không trước khi quét báo cáo. Không tải các spec thử lên cùng artifact Playwright. Giữ nguyên quy tắc quét.

Lệnh từ chối cờ không hỗ trợ, cờ lặp và kết hợp `--catalog-preview` với `--output`. Khi thiếu metadata N2, lệnh preview phải thất bại. Trên nhánh chưa có #60, kiểm thử dùng ví dụ baseline để kiểm tra công cụ, không dùng fixture đó làm minh chứng nghiệm thu schema N2. Khi Catalog đã đăng ký, generator kiểm tra đủ tập route và so sánh đặc tả sinh từ cả hai bản. Nếu khác nhau, cần đối chiếu bàn giao trước khi tiếp tục.

| Nội dung | Kết quả |
|---|---|
| Registry mặc định trên nhánh N5 | 36/85 operation dùng metadata, còn 49 operation lấy từ baseline. |
| Preview có export catalogModule của N2 | 85/85 dùng metadata, gồm Core 81, Payment 3, Notification 1. Không còn operation lấy nguyên từ baseline. |
| So sánh ba JSON với bản đang công bố | Core thay đổi. Payment và Notification giữ nguyên. Kiểm tra drift trong thư mục preview khớp cả ba spec. Chèn một khoảng trắng vào Core thử nghiệm làm lệnh kiểm tra trả mã 1. Khôi phục thì đạt. |
| Redocly | Không lỗi, còn ba cảnh báo URL localhost. Schema Showtime được giữ khi còn tham chiếu và bỏ khi không dùng. |
| Kiểm thử | 17/17 ca contracts trên từng bản N5 và ghép thử. Hai ca metadata của N2 đạt trên bản ghép. |

Sau khi N2 bàn giao, kiểm tra lại tên phòng trong GET /operations/showtimes, hướng dẫn migration và minh chứng DB. Khi được tích hợp chính thức, đăng ký module trong registry, sinh lại đặc tả, đối chiếu thay đổi và cập nhật inventory được duyệt. Không dùng kết quả preview để đánh dấu AC05 tuần 2 hoàn tất.

### AC17, AC22 và AC23 · Demo và hạ tầng

Dùng bản ghép #60, Docker Desktop cục bộ, DB tạm cinema_demo và mật khẩu seed sinh ngẫu nhiên. Chạy theo [hướng dẫn demo](../../README.md#n5-demo-handoff). Kết quả kiểm tra ngày 25/12/2026 như sau.

- Initialize thoát mã 0. PostgreSQL có 5 migration, 5 phim và 7 người dùng. Cả Core, Payment và Notification trả HTTP 200 tại /health.
- Qua cổng 4181, / và /login trả HTML của SPA. GET /api/v1/movies, /api/v1/cinemas và /api/v1/showtimes trả 200 với lần lượt 5, 5 và 1 mục. Đăng nhập qua SPA bằng bốn vai trò mẫu trả 200.
- Chạy database/verify-w3-roles.sql trong transaction chỉ đọc từ từng container dịch vụ, đối chiếu bằng hàm isolated của N5. Mỗi runtime login đạt ma trận 9 cặp role/schema. Đã hạ stack bằng lệnh down của demo.
- Rà soát liên kết tệp trong README gốc, runbook cloud và hướng dẫn E2E. Đường dẫn tệp đều tồn tại. Chưa xác nhận quyền truy cập của người chấm.
- Trên nhánh N5, cloud-smoke.mjs blueprint đạt cho ba dịch vụ Render. Kiểm tra origins và check-cloud.mjs web chưa đạt vì chưa có bộ origin thật và hai rewrite Vercel còn dùng replace-with-core.onrender.com. Cần cấu hình URL và bí mật riêng từng service, kiểm tra role trên Supabase bằng đúng runtime login, rồi xác minh HTTPS, Swagger, SSR, webhook và email demo. Không chuyển mật khẩu hay URI của DB demo lên cloud.

Đây là stack do scripts/demo-compose.mjs tạo với hai runner từ #60. Vẫn cần xác minh docker compose up từ clone sạch theo đề bài. Chưa triển khai cloud.

### AC03, AC15 và AC20 · Thử tương thích giao diện

Bản ghép [#61 tại 73272ac](https://github.com/DucPham-it/cinema-order-web/pull/61) có bốn xung đột. Thử giữ phiên bản N5 của app/router.jsx, features/operations/reports.jsx, features/operations/workspace.css và styles.css trong apps/web/src. Các file còn lại theo kết quả tự ghép. Chạy preview HTTP mock bằng Edge.

1. Lần đầu dừng ở ngưỡng 5 lỗi, 51 đạt, 1 bị ngắt, 3 chưa chạy. Trang chủ mất ô tìm kiếm do #61 chuyển MovieSearch lên router. Việc giữ nguyên router N5 bỏ mất điểm gắn mới.
2. Chỉ trong bản thử, gắn lại MovieSearch ở route trang chủ, giữ CinemaShell và các guard N5. Chọn thẻ phim theo mục danh sách, dùng nhãn chính xác cho mật khẩu mới. Lần này đạt 58/60. Bộ test N5 cuối nhận diện poster theo thẻ danh sách và điền thêm ô xác nhận nếu có. Chạy lại đạt 59/60, gồm menu, logout Admin/Manager và bàn phím chọn poster. Trên nhánh N5 riêng, preview đạt 60/60. Sau khi sửa công cụ preview, bộ Node gồm N5, contracts và secret hygiene đạt 113/113. Playwright mock với CI=true và không retry đạt 104/104. Bộ quét kiểm tra 38 tệp và mục trong archive của báo cáo trình duyệt, không phát hiện mẫu bị chặn. Đây là kết quả local.
3. Ở 360 px, liên kết phim đầu tiên không nằm trọn trong màn hình ban đầu. Cần kiểm tra bố cục sau khi hợp nhất CSS, giữ kiểm tra vùng nhìn thấy. Ca hai tab có kết quả khác nhau giữa hai lượt. Kiểm tra riêng trên preview ghép thử bằng Customer cho thấy bấm Đổi mật khẩu ngay khi liên kết hiện ra thì vào /account/password rồi về / sau 1,3 giây. Nếu chờ 1,1 giây trước khi bấm thì vẫn ở /account/password sau cùng khoảng quan sát. LoginPage của #61 hẹn navigate sau 900 ms. Cần hủy điều hướng trễ khi người dùng đã chuyển trang và giữ kiểm tra không gửi lại yêu cầu của tài khoản A bằng phiên B.

Kết quả này chỉ áp dụng cho phương án ghép thử. Chờ N3 giải quyết xung đột rồi chạy lại trên commit đã tích hợp.

<a id="n5-role-verification"></a>
## W3-N5 · Kiểm tra sau khi tích hợp #59 · 25/12/2026

Phạm vi gồm bản [7e00f08](https://github.com/DucPham-it/cinema-order-web/commit/7e00f0881a23a437c10d17fd70beb3f49656955f) của #62 và các kiểm thử giao diện bổ sung tại local. [Bảng AC](../notes/ac-evidence.md#w3-n5-evidence) theo dõi các điều kiện còn thiếu. Cần chạy lại trên SHA phát hành.

### AC01, AC02, AC18, AC19 và AC24 · Đối chiếu GitHub

| PR và SHA đầu nhánh | Kết quả verify trên SHA đó | Phạm vi |
|---|---|---|
| [#53 · 82d044c](https://github.com/DucPham-it/cinema-order-web/pull/53) | [Không đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51575073611) | Kiểm tra readiness và các bước quét artifact thất bại. Kết quả trước đó trên d411f64 chỉ áp dụng cho commit đó. |
| [#58 · 92c4a84](https://github.com/DucPham-it/cinema-order-web/pull/58) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51581942808) | Khôi phục minh chứng DB AC21–23 và kiểm tra liên kết. |
| [#59 · 6598f25](https://github.com/DucPham-it/cinema-order-web/pull/59) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51614877190) | Quản lý người dùng và xử lý khi API chưa trả tên phòng. Đã merge vào main tại a4f0753. |
| [#62 · 7e00f08](https://github.com/DucPham-it/cinema-order-web/pull/62) | [Đạt](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271) | 3 job verify và 2 check Vercel thành công. Đang chờ review tại thời điểm kiểm tra. |

Đã tải và kiểm tra CRC của cả bốn ZIP trên run 51689542271. Các đường dẫn artifact cần quyền đọc GitHub Actions và có thời hạn lưu.

- [Contracts, unit, RTL và build](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313870) có [foundation-results](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810207413) gồm bản build và kết quả Vitest, frontend 238/238. [api-coverage](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810089324) ghi nhận 2.175/2.513 dòng trên 47 file của services/api, đạt 86,54% so với ngưỡng 60%. [api-perf](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17810601465) có results.json, cần N2 xác nhận số đo cuối.
- [Playwright mock smoke](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313523) và [playwright-results](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/artifacts/17809174095) khớp 101/101, không skip, flaky hay lỗi.
- [Dependency security gate](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313957) dùng npm audit với ngưỡng high. Backend 0 cảnh báo. Frontend còn 1 cảnh báo moderate của Axios [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r). Cần kiểm tra lại dependency trước phát hành.

<a id="n5-role-core"></a>
### AC05, AC09, AC10 và AC12 · SPA với Core thật

Chạy hai nhóm Auth của N1 theo [quy trình Compose](../../tests/e2e/README.md#running-all-compose-suites) trên hai DB tạm độc lập, cùng UUID, worktree sạch tại 7e00f08. [Tóm tắt hai nhóm](w3-n5-auth-ui.json) đã quét thông tin xác thực. [Kiểm thử N5](../../test/n5-release.test.js) xác minh riêng hai nhóm Auth theo SHA của #62. Không gộp với bốn nhóm lịch sử hoặc tính là năm luồng E2E phát hành.

| Nguồn | Kết quả | Điều đã xác minh |
|---|---|---|
| [N1 Staff](../../tests/e2e-compose/auth-staff.spec.js) | 2/2 | Admin tạo Staff và Manager bằng form, Core trả 201 đúng role và cinemaId, đăng nhập trực tiếp. Kiểm tra qua HTTP gồm email trùng 409, dữ liệu sai 422 và truy cập ngoài quyền 403. Staff tự đổi mật khẩu 200 rồi về login. Admin reset 200, kiểm tra thu hồi phiên Staff cũ. |
| [N1 Customer](../../tests/e2e-compose/auth-customer.spec.js) | 3/3 | Logout từ SPA trả 200, cookie refresh bị xóa, refresh khi thiếu phiên trả 401. [Ca PostgreSQL của N1](../../services/api/test/auth-postgres.integration.test.js#L1413) xác minh cả hai bản ghi phiên đã thu hồi và dùng lại cookie tại thời điểm logout trả 401. [CI #62](https://github.com/DucPham-it/cinema-order-web/actions/runs/51689542271/job/159784313870) đạt 49/49 ca của file này. |

Kiểm tra bổ sung bằng Edge trên stack tạm thứ ba, cùng mã SPA và Core, không chặn HTTP. Có thể tái hiện bằng tài khoản Admin seed của stack và email thử mới.

1. Tại /admin/users/new, gửi form trống. Email có aria-invalid và không gửi POST. Điền đủ trường, chọn rạp và tạo Staff. Core trả 201, ô mật khẩu trống lại. Điền lại mật khẩu và gửi cùng email, Core trả 409 và form báo trùng.
2. Tại /admin/users/password, reset cho Staff vừa tạo. PUT trả 200, ô mật khẩu trống, Admin vẫn có nút Đăng xuất và vào được /account/password.
3. Nhập sai mật khẩu hiện tại của Admin. PUT trả 401 INVALID_CREDENTIALS, hiện cảnh báo, không phát sinh refresh và phiên Admin vẫn hoạt động.
4. Đăng xuất trả 200, trình duyệt về /login, không còn cookie refresh_token. Truy cập trực tiếp /admin/users lại chuyển về /login.

<a id="n5-role-preview"></a>
### AC03, AC15 và AC20 · Kiểm tra bản build với HTTP mô phỏng

Dùng Node 22, Edge và [cấu hình preview](../../playwright.n5-preview.config.js) trên bản build của 7e00f08 với ba ca kiểm tra poster bổ sung local. Chạy từ thư mục gốc với cổng 4010 và 4173 còn trống. Playwright tự build vào apps/web/test-results/n5-preview trước khi mở preview. Bản build dùng /api/v1 và proxy đến mock cục bộ trên cổng 4010. Nếu build lỗi, preview dừng.

~~~
npx playwright test --config playwright.n5-preview.config.js
~~~

Kết quả preview 60/60, không retry. Đã thử với VITE_API_BASE_URL và CORE_DEV_ORIGIN bên ngoài trỏ tới cổng local không phục vụ, cấu hình preview vẫn dùng mock. Trên cùng nhánh local, Playwright mock dùng dev server đạt 104/104 với CI=true và không retry, Node N5 đạt 92/92, Python đạt 12/12. Các lượt này không thay đổi kết quả CI của #62. [Responsive](../../tests/e2e/n5-responsive.spec.js) kiểm 360/768/1280 px, nhãn form, tương phản trang login, bàn phím, focus, tràn ngang và poster trang trí có alt rỗng cạnh liên kết tên phim. Từ nút Tìm phim, Tab đến liên kết đầu tiên rồi Enter phải mở đúng URL và tiêu đề phim. [Operations](../../tests/e2e/n5-operations-routes.spec.js) kiểm menu khi còn thay đổi chưa lưu và khi đang ghi. [Catalog](../../tests/e2e/n5-catalog.spec.js) và [Session](../../tests/e2e/n5-session.spec.js) kiểm tìm kiếm và phiên giữa các tab. Đây là kiểm tra có chọn lọc. Chưa xác nhận WCAG AA toàn trang hoặc nghiệm thu API thật trên bản phát hành.

## PR #53 · 24/12/2026

[PR #53](https://github.com/DucPham-it/cinema-order-web/pull/53) đã đồng bộ main sau [góp ý của N3 trên e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53#pullrequestreview-6491670781). Kết quả hiện tại dùng [21927a2](https://github.com/DucPham-it/cinema-order-web/commit/21927a2adce922c8f295993dbee529c80484f117).

| Phạm vi | Kết quả |
|---|---|
| GitHub trên `21927a2` | 5/5 kiểm tra đạt, gồm [3 job Actions](https://github.com/DucPham-it/cinema-order-web/actions/runs/51543584201) và 2 kiểm tra Vercel. Playwright mock 82/82. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51543584201/artifacts/17750677641) đạt 2.175/2.513 dòng (86,54%). |
| Compose local trên `21927a2` sạch | [17/17](w3-n5-compose.json) trên bốn stack mới, auth-staff 2/2, auth-customer 3/3, operations 2/2, booking 10/10. Không bỏ qua, flaky hoặc retry. |
| Local có thay đổi sau review, chưa chạy CI | Node 22 và Edge. Vitest frontend 219/219, Node N5 67/67, Playwright mock 82/82 với `--retries=0`. Ba spec OpenAPI khớp, build production, kiểm tra secret và quét bundle, báo cáo mock đều đạt. |

<a name="n5-admin-cancel"></a>
### W3-N5-AC06 · Admin hủy đơn đã thanh toán

[Ca Compose](../../tests/e2e-compose/n5-admin-cancel.spec.js) dùng [lệnh admin-cancel](../../tests/e2e/README.md#ac06-admin-cancellation) trên stack riêng. Khách thanh toán bằng mô phỏng của dịch vụ Payment và nhận QR. Trong phiên trình duyệt khác, Admin nhập lý do và xác nhận hủy. Core nhận đúng một POST, trả HTTP 202 với `cancellation_pending`. Sau GET tự động, bấm **Kiểm tra lại trạng thái** tạo GET mới cho đúng đơn. Khi Core trả `cancelled`, danh sách và chi tiết cùng hiện **Đã hủy**, không còn nút gửi hủy hoặc thông báo đang xử lý.

- Hai lượt độc lập trên bản local có thay đổi đều đạt 1/1, không retry. Mã lượt chạy `3a3d10bf-a2c6-4114-8f71-7cc52c1501da` và [`2095259e-8901-41b1-bb43-8ce7ff267d3f`](w3-n5-admin-cancel.json). Cả hai nằm ngoài tổng 17 ca trên SHA sạch.
- [Regression RTL](../../apps/web/src/features/operations/bookings.test.jsx) giữ GET đầu ở `cancellation_pending` để kiểm tra giao diện chưa báo thành công và không cho gửi lại. Chỉ chuyển sang **Đã hủy** sau khi đọc lại kết quả cuối.
- Kết quả xác minh trạng thái đơn trong môi trường test. Chưa xác minh tiền về tài khoản khách. Giữ AC06 chờ N3 đối chiếu.

## Mốc kiểm tra trước PR #53

Ngày 23/12/2026, nhánh `test/w3-n5-integration-readiness` dựa trên [7dd0d03](https://github.com/DucPham-it/cinema-order-web/commit/7dd0d03). Các lần chạy local dưới đây dùng thay đổi chưa commit. Trạng thái nghiệm thu nằm ở [AC01 và AC24](../notes/ac-evidence.md#w3-n5-evidence).

<a id="n5-w3-readiness"></a>
## Kiểm tra trước phát hành · 24/12/2026

Sau khi đồng bộ [PR #59 tại c97f823](https://github.com/DucPham-it/cinema-order-web/commit/c97f8234fdfc8f93a5d5deb441b2db127f4b6e45) vào `cc066ae`, N5 kiểm tra local trước khi commit trên Node 22 và Edge.

- Node N5 88/88, Python 12/12, Vitest 223/223 và Playwright mock 100/100 với `--retries=0`, không bỏ qua hoặc flaky. Ba spec OpenAPI khớp. Build production đạt, entry gzip 150,72 kB. Đã quét bản build và báo cáo kiểm thử.
- Hai tệp lịch sử [21927a2](w3-n5-compose.json) và [ab226bf](w3-n5-db-compose.json) đều ghi nhận 17/17 trên checkout sạch. Kiểm tra `--release` đạt với từng SHA gốc và từ chối dùng kết quả của 21927a2 cho c97f823. Chưa chạy lại Compose cho bản đồng bộ.
- Blueprint đạt ngoại tuyến. Kiểm tra `origins` chưa đạt, cấu hình rewrite vẫn dùng URL mẫu. Chưa xác minh triển khai thật.

### Kết quả trước khi đồng bộ PR #59

Nhánh `test/w3-n5-release-readiness` dùng [UI 5e575a0](https://github.com/DucPham-it/cinema-order-web/commit/5e575a0) trên [#53](https://github.com/DucPham-it/cinema-order-web/pull/53). Các kết quả sau chạy local với thay đổi chưa commit. Các liên kết CI của #52 và #53 nằm ở [mục UI](#n5-role-ui).

| Kiểm tra | Kết quả và giới hạn |
|---|---|
| Node N5, Python scanner | 76/76 và 12/12. Chạy `node --test test/n5-*.test.js` và `python test/n5-artifacts.py`. |
| Vitest | 203/203. Đổi tài khoản khi PATCH đang chờ và nhận action cũ khi đã đổi suất. Combo do Checkout N4 quản lý. |
| Playwright mock Edge | 96/96, không retry, skipped hoặc flaky. Kiểm form chưa lưu, resize, điều hướng khi lưu, loading, lỗi và thử lại, bảng trống, chuỗi dài, nhiều lỗi validation và trả focus ở 360/640/768/1280 px. |
| Bản build | Dùng [lệnh ở mục UI](#n5-role-ui). Entry gzip 150,35 kB. Ba spec OpenAPI khớp. Đã quét bản build và báo cáo trình duyệt. |
| Giao diện bản build với HTTP mô phỏng | axe-core theo quy trình ở mục UI, 18 mẫu và 12 trạng thái menu không ghi nhận vi phạm tự động hoặc tràn ngang. Ở Edge dùng hồ sơ tạm với zoom tab 200%, chiều rộng từ 1254 xuống 627 CSS px. Admin mở Danh mục, Suất chiếu, Soát vé, Doanh thu, Đơn đặt vé và Tạo nhân viên. Không tràn ngang toàn trang khi menu đóng và mở. Chưa kết luận WCAG AA toàn bộ. |
| Compose | Quét và kiểm tra lại hai tệp lịch sử. [7dd0d03](https://github.com/DucPham-it/cinema-order-web/blob/cc066aef53a75d7554244b39894e837e39bf1cc2/docs/evidence/w3-n5-compose.json) có thay đổi local, [ab226bf trên nhánh #52](https://github.com/DucPham-it/cinema-order-web/blob/e217dc8696884a6385bd0ecca5c7b3ab559dd32f/docs/evidence/w3-n5-db-compose.json) ghi nhận checkout sạch. Mỗi tệp có 17 test thuộc bốn nhóm. Không chạy lại Compose trong lượt này. |
| Cloud | Blueprint đạt ngoại tuyến. Lệnh `origins` từ chối cấu hình chưa có đủ URL thật. Chưa kiểm tra dịch vụ đang chạy. |

Các ca [kiểm tra minh chứng](../../test/n5-release.test.js) từ chối khóa trùng kể cả khi viết bằng Unicode escape và kiểm biên lệch giờ 5 phút. [Kiểm tra origin](../../test/n5-cloud-origins.test.js) và [kiểm tra cấu hình từng dịch vụ](../../test/n5-readiness.test.js) đối chiếu dấu / cuối theo từng client. Các ca này chạy ngoại tuyến.

[Hướng dẫn xác minh](../../README.md#xác-minh-minh-chứng-tuần-3) yêu cầu SHA độc lập để đối chiếu bản sạch. Kết quả chỉ kiểm tính nhất quán của các trường đã lưu. Trước khi chốt cần đối chiếu nguồn artifact, CI trên SHA cuối, năm luồng API thật của nhóm, Compose demo từ clone sạch và URL triển khai.

<a id="n5-admin-directory"></a>
## Quản lý người dùng và tên phòng · 24/12/2026

Kiểm tra local với thay đổi chưa commit trên [PR #59 tại c97f823](https://github.com/DucPham-it/cinema-order-web/commit/c97f8234fdfc8f93a5d5deb441b2db127f4b6e45), theo [góp ý N1](https://github.com/DucPham-it/cinema-order-web/pull/59#issuecomment-8033392465). Phạm vi W3-N5-AC04 và AC10. N1 giữ bộ E2E nghiệp vụ tài khoản.

- Edge với Core và PostgreSQL trong Compose test riêng, dùng migration và seed tuần 3. Bổ sung tài khoản tạm qua API Admin để có hơn 12 dòng. Từ `/admin/users`, Admin sang trang 2, lọc Staff, chọn nhân viên để đặt mật khẩu, vẫn giữ phiên Admin, khóa rồi mở khóa, chuyển sang Manager tại rạp khác và tìm lại theo vai trò và rạp mới. Danh sách không tràn ngang toàn trang ở 360, 768 và 1280 px.
- Staff và Manager mở trực tiếp `/admin/users` đều bị chặn. Khi xem lịch, mỗi vai trò nhận hai suất, cả hai đều thiếu `auditoriumName`. Không có request tới API Admin. Bảng hiện “Chưa có tên phòng”. Cần N2 bổ sung tên vào danh sách và contract, sau đó kiểm tra tên thật trên Core. [Truy vấn danh sách trên main](https://github.com/DucPham-it/cinema-order-web/blob/9e02b96/services/api/src/modules/showtimes/repository.js#L55-L70) chỉ có ID phòng, dù truy vấn chi tiết đã có tên.
- [RTL tài khoản](../../apps/web/src/features/admin/users.test.jsx) và [Operations](../../apps/web/src/features/operations/workspace.test.jsx) nằm trong 234/234 Vitest đạt. [Playwright mock](../../tests/e2e/n5-responsive.spec.js) chạy cùng bộ 95/95 trên Edge, không retry hoặc bỏ qua. Kiểm tra tên phòng có dữ liệu trong RTL dùng phản hồi giả lập. Bản build và báo cáo đã qua quét artifact.

<a id="n5-role-ui"></a>
## Giao diện theo vai trò · 24/12/2026

N5 kiểm tra local trên nền [#53 · e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53), có thay đổi chưa commit. [Góp ý N1](https://github.com/DucPham-it/cinema-order-web/pull/51#pullrequestreview-6480973000) thuộc [#51 đã merge](https://github.com/DucPham-it/cinema-order-web/commit/d4f31a59756f562657be5558f1d411a549351665).

| Bản kiểm tra | Kết quả |
|---|---|
| [#52 · e217dc8](https://github.com/DucPham-it/cinema-order-web/pull/52) | [CI](https://github.com/DucPham-it/cinema-order-web/actions/runs/51474377452) và Vercel đạt 5/5. Phần DB có nhánh riêng. |
| [#53 · e063b86](https://github.com/DucPham-it/cinema-order-web/pull/53) | [CI](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905) và Vercel đạt 5/5. [Coverage Core](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905/artifacts/17722557523) 2.107/2.490 dòng, 84,61% trên 47 file. [Playwright](https://github.com/DucPham-it/cinema-order-web/actions/runs/51475807905/artifacts/17722287764). |
| Local sau thay đổi UI | Node 22.24.0, Edge. Vitest 201/201, Node N5 67/67, Playwright mock 90/90, không retry, flaky hoặc bỏ qua. Đối chiếu 3 spec, quét bản build và report đạt. |

### Cách kiểm tra lại

1. Cài dependency theo hai lockfile tại gốc và apps/web. Chạy `node --test test/n5-*.test.js`, `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` và `npm run contracts:check`.
2. Đặt `CI=true`, `GITHUB_ACTIONS=true`, `PLAYWRIGHT_CHANNEL=msedge` trên máy có Edge. Chạy `python scripts/check-artifacts.py --run node node_modules/@playwright/test/cli.js test --retries=0`. [Test điều hướng](../../tests/e2e/n5-responsive.spec.js) kiểm năm vai trò, Escape, focus, menu và chuyển kích thước. Sáu ca mới kiểm lần bấm đầu ngoài menu ở 360 và 768 px, tiêu điểm khi chuyển trang và đổi kích thước, URL viết hoa hoặc có dấu gạch chéo cuối. [Test hủy đơn](../../apps/web/src/features/operations/bookings.test.jsx) kiểm thông báo trung lập khi trạng thái vẫn là `cancellation_pending` sau HTTP 202 và xác nhận việc đọc lại đơn không gửi thêm yêu cầu hủy. [Test nghiệp vụ](../../tests/e2e/n5-operations-routes.spec.js) kiểm truy cập trực tiếp, đổi tài khoản, form, bảng và biểu đồ.
3. Chạy `npm --prefix apps/web run build -- --manifest` và `node scripts/check-secrets.mjs`. Vite báo entry JS gzip 150,35 kB, module báo cáo 2,92 kB và biểu đồ tải riêng 120,95 kB. N1 đo lại tổng tải ban đầu, Lighthouse và CSR/SSR trên bản bàn giao.
4. Kiểm tra bổ sung thủ công bằng Playwright trên preview của bản build với HTTP mô phỏng theo ví dụ Core, nạp axe-core 4.14.1 ngoài repo. Quét wcag2a, wcag2aa, wcag21a và wcag21aa ở 360, 768 và 1280 px, cao 850 px. Admin mở Doanh thu, Danh mục và Tạo nhân viên. Manager mở Suất chiếu và Đơn đặt vé. Staff mở Soát vé. Mở thêm Menu ở hai kích thước nhỏ. Sau khi gạch chân liên kết Trang chủ, không phát hiện vi phạm tự động hoặc tràn ngang toàn trang trong 18 mẫu và 12 trạng thái mở menu. Header đóng cao 56 px ở 360/768 và 64 px ở 1280. Vẫn cần nghiệm thu WCAG thủ công trên bản phát hành và API thật.

### Kịch bản demo cá nhân N5

- Trước khi quay, đối chiếu từng mục với STT trong sheet Tasks. Bật webcam, dùng caption ngắn theo STT đã xác nhận. Chỉ dùng tài khoản và dữ liệu demo, không quay thông tin đăng nhập, mã vé hoặc dữ liệu khách hàng.
- **Điều hướng và phân quyền** · Mở giao diện khách, đăng nhập từng vai trò, minh họa Menu trên điện thoại và thanh bên trên desktop. Dùng Tab, Enter, Escape. Từ Staff thử mở thẳng trang doanh thu để minh họa chặn truy cập.
- **Vận hành** · Tìm phim trong trang suất chiếu, lọc ngày, chuyển trang và soát vé demo. Với Manager, xem đơn và đối chiếu bảng với báo cáo. Với Admin, đổi rạp và nhóm báo cáo, mở form nhân sự. Sau HTTP 202 chỉ trình bày trạng thái đang xử lý tới khi có kết quả xác minh.
- **SeatMap** · Minh họa chọn, giữ và đổi ghế, kiểm tra giao diện chỉ chuyển sang Checkout khi hold đã xác nhận. N4 phụ trách Checkout, combo và thanh toán.
- **Minh chứng** · Truy cập GitHub trực tiếp, mở thống kê đóng góp, commit quan trọng từng tuần, PR liên quan, Issue nếu có và các lượt CI phía trên. Không dùng ảnh chụp sẵn. Chỉ ghi nhận phần UI mới khi có commit thực tế.

<a name="n5-frontend-acceptance"></a>
## Kiểm tra frontend trên nền PR #51

Ngày 23/12/2026. [CI #51](https://github.com/DucPham-it/cinema-order-web/actions/runs/51351369078) trên `3d3c77c` đạt 5/5, gồm 69 test mock và coverage API 2.107/2.490 dòng (84,61%). Các kết quả sau đo trên thay đổi local sau commit đó.

- Node 22 và Edge. Chạy `node --test test/n5-*.test.js` (66/66), `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` (190/190) và Playwright mock với `CI=true`, `--retries=0` (78/78). Đã quét báo cáo trình duyệt. Các ca mới kiểm tra chuyển vai trò, hết phiên, dán mã vé, lỗi check-in, PATCH trả về sau đổi suất hoặc logout, bàn phím và lỗi tải biểu đồ. Khi gửi mã vé gặp 401, hai ca mock xác nhận không phát lại POST nếu cookie hết hạn hoặc phiên mới thuộc Staff khác.
- Build bằng `npm --prefix apps/web run build -- --manifest`. JS entry gzip 148.535 byte so với 148.533 byte trước thay đổi. Module báo cáo từ 123,18 kB gzip tách thành phần giao diện 2,92 kB và biểu đồ 120,95 kB. Quan sát request khi mở trang trên build production xác nhận biểu đồ chỉ tải khi có dòng báo cáo. Tổng tải khi có dữ liệu tăng nhẹ. Chờ N1 đo hiệu năng trên bản bàn giao.
- Trên bản build production với API mô phỏng, giữ phản hồi module biểu đồ đến sau khi nhấn Enter để tới bảng. Ở chiều rộng 360 px và chiều cao 568, 640, 700, 850 px, bảng giữ focus và không dịch chuyển sau khi module tải xong. Chặn lần tải đầu rồi chọn **Thử lại biểu đồ** khôi phục biểu đồ ngay trên trang. Playwright kiểm tra riêng tổng kỳ và số liệu từng dòng trước và sau khi thử lại.
- Trên bản build với API mô phỏng, dùng axe-core 4.14.1 (WCAG 2.0/2.1 A và AA) tại 360, 768, 1280 px cho Danh mục, Suất chiếu, Đơn đặt vé, Soát vé và Doanh thu (trống và có dữ liệu). Không thấy lỗi tự động hoặc tràn ngang trang trong 18 mẫu. Axe chưa kết luận tương phản nhãn SVG. Đối chiếu màu chữ trục mẫu `#666666` trên nền `#ffffff` đạt khoảng 5,74:1. Cần kiểm tra các trạng thái khác và bản phát hành trước khi kết luận WCAG AA.
- Trên stack Compose test mới, Admin và Manager có biểu đồ, bảy chỉ số và bảng khớp Core theo ngày, rạp và phim ở ba kích thước (18/18 tổ hợp). Kiểm tra logout hai vai trò và tải lại trang phim SSR khi tắt JavaScript. Đây là kiểm tra UI có chọn mẫu, chưa chạy lại bốn nhóm Compose trên SHA phát hành sạch.
- Đối chiếu [minh chứng N3 AC08 và AC11](w3-n3-local.md) về vé đã hủy và đã soát với [review N4](https://github.com/DucPham-it/cinema-order-web/pull/43#pullrequestreview-6480603221) về assertion QR, mã 4-4 và clipboard. Còn xác minh UI và email thật theo từng chủ vé.
- `node scripts/demo-compose.mjs check` và `node scripts/cloud-smoke.mjs blueprint` đạt ở mức cấu hình. `node scripts/check-cloud.mjs web` từ chối hai rewrite mẫu. Cần origin thật và runner demo trước khi kiểm tra triển khai. Chưa gọi dịch vụ cloud.

## Phân biệt CI và local trên nền PR #50

- [CI của #50](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013) trên `7dd0d03` có 3 job Actions và 2 kiểm tra Vercel đạt. [Coverage API](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/artifacts/17658919206) đạt 2.100/2.478 dòng (84,74%, 47 file). [Playwright mock](https://github.com/DucPham-it/cinema-order-web/actions/runs/51325135013/job/158557967717) đạt 69/69. Cần chạy CI trên SHA phát hành.
- Local dùng Node 22 và Edge. `npm run contracts:check` khớp 3 spec. `npm run contracts:lint` còn 3 cảnh báo URL máy chủ mẫu. `node --test test/n5-compose.test.js test/n5-readiness.test.js test/n5-deployment.test.js` đạt 49/49.
- `node apps/web/node_modules/vitest/vitest.mjs run --root apps/web --maxWorkers=2` đạt 187/187. Playwright mock với `--retries=0` đạt 69/69. Đã quét báo cáo mock và bundle bằng `scripts/check-artifacts.py`. `npm --prefix apps/web run build` và `node scripts/check-secrets.mjs` đạt. Chunk reports 423,65 kB (gzip 123,18 kB). N1 đo hiệu năng web trên build bàn giao.
- Chạy [bốn nhóm Compose](../../tests/e2e/README.md#running-all-compose-suites) trên bốn stack mới. Tóm tắt của lượt cũ đã được thay bằng kết quả PR #53 ở đầu trang. Mỗi bản tóm tắt ghi UUID chung của lượt chạy, SHA nền, thời gian và kết quả từng nhóm. Runner kiểm tra Mailpit cho cả hai nhóm Auth và yêu cầu ID Playwright duy nhất. Lệnh `summary` chỉ nhận đủ bốn nhóm cùng UUID, SHA và trạng thái Git. Với `dirty: true`, kết quả chỉ dùng để kiểm tra local, cần chạy lại trên bản phát hành sạch. Lần đầu gộp Auth bị 429 khi Staff đăng nhập sau Customer. Tách stack giữ nguyên giới hạn 10 lần đăng nhập/IP/15 phút của Core.

| Nhóm | Đạt | Phạm vi |
|---|---:|---|
| auth-staff | 2/2 | N1 tạo Staff/Manager, đăng nhập trực tiếp và vòng đời mật khẩu |
| auth-customer | 3/3 | N1 xác minh email, profile, đăng xuất và tách tài khoản |
| operations | 2/2 | N2 dùng API quản trị và form soát vé |
| booking | 10/10 | Booking Flow, tích hợp thanh toán và Catalog smoke |

Không có test bị bỏ qua, flaky hay retry trong bốn lượt tách biệt. Chưa đủ căn cứ chốt cả năm luồng. Vẫn cần N2 nghiệm thu CRUD qua giao diện, vận hành suất và danh sách khán giả. Chỉ lưu bản tóm tắt đã quét, giữ riêng trace, ảnh và dữ liệu đăng nhập.

## Đối chiếu giao diện với Core thật

Dùng bản build trong Compose test mới. Mỗi lần mở trực tiếp và tải lại `/operations/reports`, thử Admin và Manager tại 360, 768 và 1280 px. Chọn kỳ từ đầu tháng đến 14 ngày sau ngày chạy để bao gồm suất đã seed. So sánh từng phản hồi GET sales với giao diện sau khi áp dụng bộ lọc.

| Nhóm | Số dòng ở trang đầu của từng vai trò | Kết quả |
|---|---:|---|
| day | 2 | Khớp |
| cinema | 1 | Khớp |
| movie | 2 | Khớp |

Cả 18 tổ hợp đều hiển thị biểu đồ. Bảy chỉ số tổng và từng ô bảng khớp dữ liệu Core theo định dạng Việt Nam. Manager không gửi bộ lọc rạp. Nhấn Enter trên liên kết dưới tiêu đề biểu đồ chuyển tiêu điểm đến bảng. Không đo kích thước từng cột biểu đồ. Kiểm tra tải lỗi, thử lại và phân trang bằng RTL với dữ liệu mô phỏng.

- Đã kiểm tra tràn ngang trang ở ba kích thước trên Dashboard, Suất chiếu, Đơn đặt vé và Catalog Admin. Trang chia sẻ phim trả 200, hiện tên phim khi tắt JavaScript và tải lại được. Còn kiểm tra WCAG AA trên bản cuối.
- Logout Admin và Manager trả 200, cookie HttpOnly của phiên biến mất và truy cập trực tiếp báo cáo chuyển về login. Việc thu hồi refresh family cần đối chiếu bằng chứng N1.
- Sau mỗi lượt, hạ project test bằng lệnh trong hướng dẫn. Không dùng DB demo hoặc cloud.

## Trước khi phát hành

1. Từ clone sạch trên SHA cuối, chạy hướng dẫn [README](../../README.md). `node scripts/demo-compose.mjs check` chỉ xác nhận cấu hình. Chờ N2 bàn giao runner migrate/seed demo. Compose test dùng DB tạm và không chứng minh lệnh `docker compose up` khởi chạy đủ dịch vụ.
2. Theo [runbook](../runbooks/n5-cloud-readiness.md), xác minh quyền DB, cấu hình riêng từng service và secret. Thay cả hai rewrite API và share trong [Vercel](../../apps/web/vercel.json) khi có origin Core thật. Kiểm tra lại origin SPA trước khi triển khai.
3. Kiểm tra HTTPS, `/health` của cả ba dịch vụ, Swagger, SPA, SSR, webhook và email demo. Ghi URL thật, SHA, thời điểm, kết quả và quyền truy cập trong AC23. Chưa triển khai hoặc xác minh cloud ở lượt này.
4. Lưu liên kết CI và artifact cuối trong AC18/19, ghép bằng chứng của từng chủ sở hữu ở AC24 và chờ reviewer xác nhận.
