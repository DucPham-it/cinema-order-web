# Kế hoạch N2 Tuần 1 — Phim, cụm rạp, lịch chiếu và giá (W1-N2)

**Task ID:** `W1-N2` | **Nhánh:** `feat/catalog-fixture` | **Review:** N3 (sơ đồ ghế và giá), N5 (màn hình duyệt phim)  
**Nguồn:** `docs/notes/task-briefs/tuan-1.md#w1-n2`  
**Mục tiêu Tuần 1:** Chốt contract/mock, thiết kế README, fixture mẫu và smoke starter cho danh mục (phim, rạp, phòng, ghế, giá, combo) và báo cáo, để Tuần 2 triển khai song song. Không cài module mới, không migration đích, không chạy nghiệp vụ thật.

---

## 1. Nodes gitnexus liên quan (đã xác minh qua đồ thị)

| Node | Vai trò trong N2 Tuần 1 |
|------|-------------------------|
| `File:services/api/src/modules/catalog/routes.js` | `createCatalogRouter` khai báo 9 GET đọc: `/movies`, `/movies/suggestions`, `/movies/{movieId}`, `/genres`, `/cinemas`, `/cinemas/{cinemaId}/combos`, `/showtimes`, `/showtimes/{showtimeId}`, `/showtimes/{showtimeId}/seats`. `catalogPaths` liệt kê 10 path (thêm `/share/movies/:movieId`). |
| `File:services/api/src/modules/catalog/repository.js` | `createCatalogRepository`: `showtimesQuery` lọc `status = on_sale`, `starts_at > now()`, múi giờ `+07:00`; `listShowtimes`, `showtimeById`, `showtimeSeats` (giao giá `price_rules`, trạng thái `held`/`available` theo `hold_expires_at`). |
| `File:services/api/src/app.js` | `createCoreRoutes` gắn catalog router và build `liveSpec` từ `catalogPaths` (chỉ lấy path có trong contract). |
| `File:contracts/openapi.core.json` | 9 path đọc đã có `example`; `POST /operations/showtimes` ĐÃ có `example` (requestBody + response 201) — xác minh lại bằng lệnh trực tiếp, KHÔNG cần bổ sung. GET|POST, PUT|DELETE `/{showtimeId}`, PUT `/{showtimeId}/status` đã có. |
| `File:database/seed.sql` | Đã có suất `on_sale` tương lai (`cinema-demo:show:2`), ghế `available`, `price_rules` (cinema:1, 2D standard/vip/couple), `combos` (cinema:1). |

> Dùng `query({search_query: "<khái niệm>"})` / `context({name: "<ký hiệu>"})` / `impact({target: "<ký hiệu>"})` để tra cứu thêm trước khi sửa bất kỳ node nào.

---

## 2. Nhiệm vụ giao việc (theo tuan-1.md §N2)

### File mới — tạo README
1. `services/api/src/modules/catalog/README.md` — ERD và bảng bàn giao ID phim/rạp/phòng/ghế/giá/combo; quy ước URL trailer, giá VND, cách lọc suất theo ngày/giờ Việt Nam (`Asia/Ho_Chi_Minh`).
2. `services/api/src/modules/showtimes/README.md` — vòng đời `draft → on_sale → started → completed`; quy tắc trùng phòng; cách sinh kho ghế khi mở bán; quan hệ với giá.
3. `services/api/src/modules/reporting/README.md` — chức năng, API báo cáo, bảng dữ liệu và ca đối soát/test dự kiến.

### File đã có — đối chiếu / review
4. `contracts/openapi.core.json` — review Catalog và Operations Showtimes; đối chiếu 9 API đọc với dữ liệu thật; chốt ví dụ API quản trị (`/admin/cinemas`, `/admin/auditoriums`, `/admin/seats`, `/admin/genres`, `/admin/movies`, `/admin/price-rules`, `/admin/combos` + `/{id}`); chia sẻ hợp đồng `GET /showtimes/{showtimeId}/seats` với N3. Cập nhật ví dụ tạo/sửa phim có `trailerUrl` nếu cần.
5. `database/seed.sql` — xác nhận có suất `on_sale` tương lai, ghế còn chọn được, bảng giá đúng định dạng/loại ghế, ít nhất 1 combo cùng rạp; giữ ID đã được khối booking/payment tham chiếu.
6. `services/api/src/modules/catalog/routes.js`, `repository.js` — smoke 9 API đọc hiện có; ghi sai lệch contract vào task T2; chỉ sửa lỗi nhỏ cản trở smoke.

### API cần xong
- Đọc với seed local: 9 GET đường dẫn trên.
- Vận hành (spec/mock): `GET|POST /operations/showtimes`, `PUT|DELETE /operations/showtimes/{showtimeId}`, `PUT /operations/showtimes/{showtimeId}/status`.
- CRUD OpenAPI: 7 path admin + `/{id}` tương ứng.

---

## 3. Lập kế hoạch thực hiện (14 AC)

| # | AC | Nội dung | Hành động chính | Node/r yêu cầu |
|---|-----|----------|-----------------|----------------|
| 1 | W1-N2-AC01 | Kế hoạch đo hiệu năng | Chốt manifest/URL/fixture đo danh sách + kế hoạch EXPLAIN theo runbook hiệu năng | DB-07, QA-06 |
| 2 | W1-N2-AC02 | Database và DTO báo cáo | Database Contract xác định `segment_no`, `occupied_until`, `snapshot` | DB-04, DB-08 |
| 3 | W1-N2-AC03 | Database và DTO báo cáo | Contract giá cho phép giá 0 VND; ví dụ request/response không loại giá 0 | API-08 |
| 4 | W1-N2-AC04 | Database và DTO báo cáo | Report DTO `groupKey/label/movieId/cinemaId/date`, totals toàn bộ bộ lọc (trước pagination) | API-09 |
| 5 | W1-N2-AC05 | Fixture và bàn handover | Từ một phim lấy được suất `on_sale`, đúng phòng/rạp, danh sách ghế có giá, combo cùng rạp | DB-01, API-01, API-02 |
| 6 | W1-N2-AC06 | Fixture và bàn handover | Ghi lại ID tìm được và các lệnh gọi trong PR để N3 chạy lại | DB-01, REP-03 |
| 7 | W1-N2-AC07 | Trailer | Ví dụ phim có URL trailer hợp lệ (YouTube), không có trailer trả `trailerUrl: null` | API-01 |
| 8 | W1-N2-AC08 | Trailer | Mẫu POST/PUT và cách xóa trailer khớp hợp đồng hiện tại | API-08 |
| 9 | W1-N2-AC09 | README và response mẫu | README nêu giờ lọc suất VN, mã lỗi lịch chồng lấn, cách phản ánh trạng thái ghế | REP-07, API-01, DB-08 |
| 10 | W1-N2-AC10 | README và response mẫu | Kèm 1 response suất mở bán và 1 response ghế làm bằng chứng | API-01, API-02 |
| 11 | W1-N2-AC11 | ERD và lịch chiếu | ERD/contract DB-01/03/04/07/08: snapshot kho, khoảng dọn 15 phút (đúng biên, sớm hơn xung đột), draft-only sửa/xóa, không hủy suất đã mở bán, chặn layout ảnh hưởng suất chưa kết thúc | DB-01, DB-04, DB-08, API-08, REP-03 |
| 12 | W1-N2-AC12 | Báo cáo và bàn giao FE | Report theo ngày chiếu VN, ròng tổng/tách vé-combo, issued/void/active, occupancy snapshot, groupBy movie/cinema/day (mặc định day) | DB-03, DB-04, API-09 |
| 13 | W1-N2-AC13 | Báo cáo và bàn giao FE | Filter/timezone/error examples | API-01 |
| 14 | W1-N2-AC14 | Báo cáo và bàn giao FE | N5 nhận hợp đồng autocomplete, filter và biểu đồ | API-01, API-09 |

---

## 4. Thứ tự ưu tiên (khuyến nghị)

1. Tạo 3 README (`catalog`, `showtimes`, `reporting`) — cơ sở bàn giao.
2. Xác minh `database/seed.sql` đã đáp ứng W1-N2-AC05 (suất `on_sale` `show:2`, ghế `available`, giá, combo của `cinema:1`).
3. Đối chiếu `contracts/openapi.core.json`: 9 API đọc đã có `example`; bổ sung `example` cho `POST /operations/showtimes`; cập nhật ví dụ `trailerUrl` cho tạo/sửa phim.
4. Smoke 9 API đọc qua mock (`npm run mock`).
5. Ghi ID/suất và lệnh gọi vào PR (W1-N2-AC06) để N3 chạy lại.
6. Đóng 14 AC; N3 review sơ đồ ghế/giá, N5 review màn hình duyệt phim.

---

## 5. Định nghĩa xong (DoD)

- 3 module README (`catalog`, `showtimes`, `reporting`) đã tạo.
- 9 API đọc chạy được với seed local, gọi qua mock.
- `contracts/openapi.core.json` có `example` cho các path N2 phụ trách.
- `database/seed.sql` xác nhận có suất `on_sale` tương lai + ghế + giá + combo.
- PR ghi ID và lệnh gọi (W1-N2-AC06).
- 14 AC W1-N2 đều có minh chứng trong `docs/notes/ac-evidence.md#w1-n2-evidence`.

---

## 6. Không làm trong Tuần 1 (theo phạm vi)

- Không cài module mới, migration đích, shared Zod/generator/Redocly, helper HMAC/outbox, seed credential thật.
- Không chạy ca nghiệp vụ thật, không viết benchmark.
- `POST /operations/showtimes` chỉ chốt đặc tả/mock, không cài thực thi.
