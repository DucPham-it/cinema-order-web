# Module Catalog — Phim, thể loại, rạp, combo

**Owner:** N2 | **Nhánh:** `feat/catalog-showtimes-admin` | **Mốc:** Tuần 1 (contract/mock, không cài module mới)

## 1. Chức năng

Cung cấp 9 API GET đọc danh mục và lịch chiếu (theo `contracts/openapi.core.json`, prefix `/api/v1`):

| API | Ý nghĩa |
|-----|---------|
| `GET /movies` | Tìm, lọc thể loại/trạng thái, phân trang phim |
| `GET /movies/suggestions` | Autocomplete tên phim |
| `GET /movies/{movieId}` | Chi tiết phim (kèm `trailerUrl`, thể loại) |
| `GET /genres` | Danh sách thể loại để lọc |
| `GET /cinemas` | Danh sách cụm rạp đang active |
| `GET /cinemas/{cinemaId}/combos` | Combo bán tại rạp (giá VND) |
| `GET /showtimes` | Lọc suất `on_sale` theo phim/rạp/ngày/định dạng/giờ |
| `GET /showtimes/{showtimeId}` | Thông tin một suất |
| `GET /showtimes/{showtimeId}/seats` | Sơ đồ ghế, trạng thái và giá của suất |

Chỉ trả suất `status = on_sale`, phòng và rạp `status = active`, `starts_at > now()`. Lọc theo múi giờ `Asia/Ho_Chi_Minh` (`+07:00`).

## 2. ERD và bàn giao ID (theo `database/001_init_schema.sql`)

```
cinemas 1──N auditoriums 1──N seats
cinemas 1──N combos
movies 1──N showtimes
showtimes 1──N showtime_seats (kho ghế theo suất)
showtime_seats N──1 seats
showtime_seats ── price_rules (tra giá theo kind + format + cinema; không có FK trực tiếp)
movies N──N movie_genres N──1 genres
```

Bảng bàn giao ID (fixture cố định trong `database/seed.sql`, `md5('cinema-demo:…')::uuid`):

| Đối tượng | Key fixture | UUID thật | Liên kết |
|-----------|-------------|-----------|----------|
| Phim 1 (Mặt Trời, có trailer) | `cinema-demo:movie:1` | `08ffbd7d-a662-457e-41ae-366c6b2dda0b` | `movie_genres` → thể loại |
| Phim 2 (Đêm Mưa, trailer null) | `cinema-demo:movie:2` | `2f2e7bac-fcbe-f21c-4594-61d7e4450b28` | `movie_genres` → thể loại |
| Phim 3–5 | `cinema-demo:movie:3…5` | `a9d88ca0-d908-e4da-3719-e030a397a812`, `ac87430d-4b5b-7fc4-a7c7-fd559dc4fab0`, `07a29ff2-092d-db74-702f-dda518e9c128` | `movie_genres` → thể loại |
| Thể loại 1–5 | `cinema-demo:genre:1…5` | `f082664b-22ad-810e-fcc9-5945304542cf`, `31784779-39f1-0776-72b9-c43ef5d19a27`, `91f60ba4-cf08-f6ea-4f0c-5f4059467107`, `df3afb33-907f-77e9-40f5-b3c8e4192821`, `5b714e2a-549b-97fa-a8a6-eefa4f894a48` | |
| Cụm rạp 1–5 | `cinema-demo:cinema:1…5` | `47edf11c-8622-b2ec-4eb2-09eae32c29ec`, `2218a95b-5f33-4c0d-e078-e6d7e9bafa9b`, `a8e3697a-a445-d375-400c-69018ecc340d`, `3908fd33-6665-ae95-8b76-a08cc656b531`, `6383191d-7578-e0ca-2523-39eb99a7feaa` | `auditoriums`, `combos`, `price_rules` |
| Phòng 1–5 | `cinema-demo:room:1…5` | `4034ee11-48a4-fe44-9153-8855bef51257`, `9f71f61a-4e3f-f176-cd5c-1b1f52f6cef2`, `56fe9aa3-87b1-f00b-1204-590b99110aa7`, `10ded748-e47c-7c0f-78b7-0a555409c684`, `9cb3b867-8304-91d7-210f-90c359ebbbf2` | `cinema_id`, `seats` |
| Ghế 1–5 | `cinema-demo:seat:1…5` | `0458530c-c249-6175-be79-670b1d120dc0`, `d93c7229-69c8-250a-b255-b68475ea3fda`, `7146547a-bc87-436f-4b02-49f8693f9a5c`, `229db89f-6cde-e5a3-7e7d-c1fdd44b516d`, `cdf073f0-840e-7025-4b51-490ccf82a800` | Tất cả thuộc room:1; `kind` theo seed |
| Giá 1–5 | `cinema-demo:price:1…5` | `f85a9fd2-4e7a-9df5-3ea2-e8594f55fd68`, `6eca7f72-cae0-0bea-0b01-010aad89e0ec`, `c07256da-0e05-2a48-40ea-f1450ea48cc7`, `f8d8b758-6453-cd7e-bce4-abf08cfb97c8`, `46830dca-aa12-704b-3d50-debe1a3bfde6` | `cinema_id` + `format` + `seat_kind` |
| Combo 1–5 | `cinema-demo:combo:1…5` | `510bc688-ad8b-7ef4-efe1-4119bb1b3afb`, `406909cb-f130-3874-504a-77ddd756b991`, `6671ffb9-537a-5b91-a1eb-edcb38307238`, `b6b73e40-325b-bc08-2b13-ffa8b4970f93`, `affe540e-61ce-d4a5-1b29-aca01aabacff` | `cinema_id` |
| Suất 1 (started, Mặt Trời) | `cinema-demo:show:1` | `d028127b-0eef-e82f-2ee6-85a392904273` | `movie_id`=movie:1, `auditorium_id`=room:1, `status`=started |
| Suất 2 (on_sale, Đêm Mưa) | `cinema-demo:show:2` | `2601583a-cb88-a39c-1845-19545537540f` | `movie_id`=movie:2, `auditorium_id`=room:1, `status`=on_sale |
| Suất 3–5 (draft) | `cinema-demo:show:3…5` | `99c0924b-3c9d-ecef-9fdf-fa5062c0d0da`, `c69e8887-dbd8-566c-271d-0240b80c9838`, `2f0adad4-9924-25a5-6076-01482f64e6f3` | `movie_id`, `auditorium_id`, `status`=draft |

**Lưu ý màn chi tiết phim `/movies/:id`:** `cinema-demo:movie:1` (*Mặt Trời*) có `trailerUrl` nhưng suất `show:1` đang ở trạng thái `started` (không hiển thị trên màn khách). Suất `on_sale` duy nhất là `show:2` (UUID `2601583a-cb88-a39c-1845-19545537540f`), thuộc `cinema-demo:movie:2` (*Đêm Mưa*, `trailerUrl: null`). Khi kiểm thử màn `/movies/:id` với `movie:2`, `trailerUrl` trả về `null`.

## 3. Quy ước dữ liệu

- **URL trailer:** `trailerUrl` phải khớp `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` (xem constraint bảng `movies`). Phim không có trailer trả `trailerUrl: null`. Ví dụ: `https://www.youtube.com/watch?v=DEMO_VIDEO1` (có), `null` (không).
- **Giá VND:** số nguyên, không dùng float; `price_rules.amount_vnd >= 0`, cho phép giá 0; `combos.price_vnd >= 0`.
- **Lọc suất theo VN:** `date` là `YYYY-MM-DD`, giờ `HH:mm`, quy đổi sang `+07:00` trước khi so sánh `starts_at` (xem `showtimesQuery` trong `repository.js`).
- **Trạng thái ghế:** `available` / `held` (nếu `hold_expires_at <= now()` thì xem là `available`) / `sold`. Giá ghế lấy từ `price_rules` khớp `seat_kind`, `format`, `cinema_id`, `active = true`.

## 4. Cách kiểm thử

### Core thật + seed local

Khởi động PostgreSQL và Core theo README gốc; gọi các URL dưới đây tại `http://localhost:3000`. Các UUID trong mục này lấy từ `md5('cinema-demo:…')::uuid`, không phải UUID fixture OpenAPI. Seed dùng thời gian tương đối lúc nạp; volume cũ có thể không còn suất tương lai. Không sửa nibble UUID để ép thành v4.

**Smoke đủ 9 API đọc:**

1. `GET /api/v1/movies`
2. `GET /api/v1/movies/suggestions?q=Mặt&pageSize=5`
3. `GET /api/v1/movies/08ffbd7d-a662-457e-41ae-366c6b2dda0b` → *Mặt Trời*, có trailer
4. `GET /api/v1/genres`
5. `GET /api/v1/cinemas`
6. `GET /api/v1/cinemas/47edf11c-8622-b2ec-4eb2-09eae32c29ec/combos`
7. `GET /api/v1/showtimes?movieId=2f2e7bac-fcbe-f21c-4594-61d7e4450b28`
8. `GET /api/v1/showtimes/2601583a-cb88-a39c-1845-19545537540f`
9. `GET /api/v1/showtimes/2601583a-cb88-a39c-1845-19545537540f/seats`

Kiểm thêm tìm kiếm `GET /api/v1/movies?q=Mặt`, query không khớp trả items rỗng, phim không tồn tại `/movies/00000000-0000-4000-8000-000000000000` trả 404, và phim Đêm Mưa `/movies/2f2e7bac-fcbe-f21c-4594-61d7e4450b28` có `trailerUrl: null`.

### Mock OpenAPI

Chạy `npm run mock`, gọi Core mock tại `http://localhost:4010`. `GET /api/v1/movies` trả fixture tĩnh; chi tiết phim dùng ID `00000000-0000-4000-8000-000000000005`. Dùng `GET /api/v1/movies/00000000-0000-4000-8000-000000000005?__status=404` để chọn example lỗi. Mock không lọc thật theo query/ID và không chứng minh dữ liệu seed.

### Response Core thật đã ghi nhận ngày 08/12/2026

Response suất `GET /api/v1/showtimes/2601583a-cb88-a39c-1845-19545537540f` (HTTP 200):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "id": "2601583a-cb88-a39c-1845-19545537540f",
    "movieId": "2f2e7bac-fcbe-f21c-4594-61d7e4450b28",
    "cinemaId": "47edf11c-8622-b2ec-4eb2-09eae32c29ec",
    "auditoriumId": "4034ee11-48a4-fe44-9153-8855bef51257",
    "startsAt": "2026-12-10T13:17:00.628Z",
    "endsAt": "2026-12-10T14:57:00.628Z",
    "format": "2D",
    "status": "on_sale"
  }
}
```

Response ghế `GET /api/v1/showtimes/2601583a-cb88-a39c-1845-19545537540f/seats` (HTTP 200):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "showtimeId": "2601583a-cb88-a39c-1845-19545537540f",
    "seats": [
      {
        "id": "0458530c-c249-6175-be79-670b1d120dc0",
        "kind": "standard",
        "x": 1,
        "y": 1,
        "label": "A1",
        "status": "available",
        "priceVnd": 95000
      },
      {
        "id": "d93c7229-69c8-250a-b255-b68475ea3fda",
        "kind": "standard",
        "x": 2,
        "y": 1,
        "label": "A2",
        "status": "available",
        "priceVnd": 95000
      },
      {
        "id": "7146547a-bc87-436f-4b02-49f8693f9a5c",
        "kind": "vip",
        "x": 3,
        "y": 1,
        "label": "A3",
        "status": "available",
        "priceVnd": 130000
      },
      {
        "id": "229db89f-6cde-e5a3-7e7d-c1fdd44b516d",
        "kind": "vip",
        "x": 4,
        "y": 1,
        "label": "A4",
        "status": "available",
        "priceVnd": 130000
      },
      {
        "id": "cdf073f0-840e-7025-4b51-490ccf82a800",
        "kind": "couple",
        "x": 5,
        "y": 1,
        "label": "A5",
        "status": "available",
        "priceVnd": 170000
      }
    ]
  }
}
```

Thời gian trên là snapshot của lần nạp seed kiểm tra, không phải lịch cố định cho mọi lần chạy. Xem [raw smoke W1-N5](../../../../../docs/evidence/w1-n5-smoke.json).

`GET /movies` là API công khai, không dùng cookie/auth. Kiểm tra tìm kiếm (`q=...`), trạng thái rỗng khi không khớp, và lỗi `404` cho `/movies/{movieId}` với ID không tồn tại (W1-N2-AC09/AC10).

**W1-N2-AC01 — EXPLAIN/query plan:**
```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT s.id, s.starts_at, s.ends_at, s.status, m.title, c.name, a.name
FROM showtimes s
JOIN auditoriums a ON a.id = s.auditorium_id
JOIN cinemas c ON c.id = a.cinema_id
JOIN movies m ON m.id = s.movie_id
WHERE s.status = 'on_sale' AND a.status = 'active' AND c.status = 'active' AND s.starts_at > now();
```
URL: `GET /api/v1/showtimes` (mặc định, không filter). W1 chốt URL/query và kế hoạch EXPLAIN; chưa có số đo nghiệm thu. N2 ghi output khi triển khai phép đo theo runbook ở W2–3.

**W1-N2-AC13 — ví dụ filter/timezone/error:**
- Filter ngày: `GET /api/v1/showtimes?date=2026-12-09` (khoảng nửa mở từ `00:00:00+07:00` đến `00:00:00+07:00` ngày kế tiếp; chọn ngày VN của suất thực tế)
- Filter định dạng: `GET /api/v1/showtimes?format=2D`
- Filter rạp: `GET /api/v1/showtimes?cinemaId=47edf11c-8622-b2ec-4eb2-09eae32c29ec`
- Lỗi ngày không hợp lệ: gửi `date=2026-13-99` → `422 VALIDATION_ERROR` (`z.iso.date()`)
- Lỗi ID sai: `GET /api/v1/movies/not-a-uuid` → `422 VALIDATION_ERROR` (`z.guid()` trong starter)

**W1-N2-AC14 — payload ví dụ cho FE:**
- Autocomplete: `GET /api/v1/movies/suggestions?q=Mặt&pageSize=5` → `{ "items": [{ "id": "08ffbd7d-...", "title": "Mặt Trời" }] }`
- Filter suất: `GET /api/v1/showtimes?movieId=2f2e7bac-fcbe-f21c-4594-61d7e4450b28&date=2026-12-09&format=2D`
- Chart cho FE: `GET /api/v1/operations/reports/sales?groupBy=day&fromDate=2026-12-01&toDate=2026-12-31` (xem `reporting/README.md`) — trả JSON `groupKey/label/totals`, FE vẽ biểu đồ doanh thu.

Giữ ID suất `on_sale` và lệnh gọi trong PR để N3 chạy lại (W1-N2-AC06).

## 5. API quản trị (Admin CRUD — Tuần 2)

| API | Ý nghĩa |
|-----|---------|
| `GET|POST /admin/cinemas` (+ `/{id}`) | Quản lý cụm rạp |
| `GET|POST /admin/auditoriums` (+ `/{id}`) | Quản lý phòng chiếu |
| `GET|POST /admin/seats` (+ `/{id}`) | Quản lý ghế |
| `GET|POST /admin/genres` (+ `/{id}`) | Quản lý thể loại |
| `GET|POST /admin/movies` (+ `/{id}`) | Quản lý phim (kèm `trailerUrl`, thể loại) |
| `GET|POST /admin/price-rules` (+ `/{id}`) | Quản lý bảng giá (giá cho phép 0 VND) |
| `GET|POST /admin/combos` (+ `/{id}`) | Quản lý combo |

Phân trang mặc định `page=1`, `pageSize=20` (tối đa 100). Xóa chỉ được áp dụng đối tượng chưa bị tham chiếu; không hard-delete dữ liệu tham chiếu.

**Phạm vi:** W1 chốt contract/mock và smoke API đọc starter; các API quản trị triển khai theo kế hoạch W2, không suy kết quả nghiệp vụ từ mock.

## 6. Lưu ý tích hợp (merge sang main)

- `services/api/src/app.js` đã gắn `/admin/*` (catalog admin) và `/operations/showtimes/*` vào `apiRouter`, nhưng **chưa có bearerAuth/middleware phân quyền** — đây là trách nhiệm của N1 trên nhánh song song. Nếu merge lên main trước khi N1 ghép auth, các endpoint admin và operations sẽ không bảo vệ.
- `GET|POST|PUT|DELETE /admin/*` và `GET|POST|PUT|DELETE /operations/showtimes/*` cần bearerAuth từ N1 trước khi expose production.
