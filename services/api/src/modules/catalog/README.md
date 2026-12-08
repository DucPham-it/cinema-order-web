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

Chỉ trả suất `status = on_sale`, phòng và rạp `status = active`, phim không archived, `starts_at > now()`. Lọc theo múi giờ `Asia/Ho_Chi_Minh` (`+07:00`).

## 2. ERD và bàn giao ID

Nguồn chuẩn schema đích: [Database Contract](../../../../../docs/design/database-contract.md). SQL/seed trong `database/` chỉ là starter để smoke tuần 1. N2 viết baseline DDL cả ba schema và entrypoint seed ở T2; từng owner cung cấp seed nghiệp vụ, N5 chạy local/CI/Supabase. Các ID starter dưới đây không phải manifest đích.

```
cinemas 1──N auditoriums 1──N seats
cinemas 1──N combos
movies 1──N showtimes
showtimes 1──N showtime_seats (kho ghế theo suất)
showtime_seats N──1 seats
showtime_seats ... price_rules (lookup theo snapshot seat_kind + format + cinema; không FK trực tiếp)
movies N──N movie_genres N──1 genres
```

Bảng bàn giao ID (fixture cố định trong `database/seed.sql`, `md5('cinema-demo:…')::uuid`):

| Đối tượng | Key fixture | UUID thật | Liên kết |
|-----------|-------------|-----------|----------|
| Phim 1 (Mặt Trời, có trailer) | `cinema-demo:movie:1` | `08ffbd7d-a662-457e-41ae-366c6b2dda0b` | `movie_genres` → thể loại |
| Phim 2 (Đêm Mưa, trailer null) | `cinema-demo:movie:2` | `2f2e7bac-fcbe-421c-4594-61d7e4450b28` | `movie_genres` → thể loại |
| Phim 3–5 | `cinema-demo:movie:3…5` | `a9d88ca0-d908-44da-3719-e030a397a812`, `ac87430d-4b5b-4fc4-a7c7-fd559dc4fab0`, `07a29ff2-092d-4b74-702f-dda518e9c128` | `movie_genres` → thể loại |
| Thể loại 1–5 | `cinema-demo:genre:1…5` | `f082664b-22ad-410e-fcc9-5945304542cf`, `31784779-39f1-4776-72b9-c43ef5d19a27`, `91f60ba4-cf08-46ea-4f0c-5f4059467107`, `df3afb33-907f-47e9-40f5-b3c8e4192821`, `5b714e2a-549b-47fa-a8a6-eefa4f894a48` | |
| Cụm rạp 1–5 | `cinema-demo:cinema:1…5` | `47edf11c-8622-42ec-4eb2-09eae32c29ec`, `2218a95b-5f33-4c0d-e078-e6d7e9bafa9b`, `a8e3697a-a445-4375-400c-69018ecc340d`, `3908fd33-6665-4e95-8b76-a08cc656b531`, `6383191d-7578-40ca-2523-39eb99a7feaa` | `auditoriums`, `combos`, `price_rules` |
| Phòng 1–5 | `cinema-demo:room:1…5` | `4034ee11-48a4-4e44-9153-8855bef51257`, `9f71f61a-4e3f-4176-cd5c-1b1f52f6cef2`, `56fe9aa3-87b1-400b-1204-590b99110aa7`, `10ded748-e47c-4c0f-78b7-0a555409c684`, `9cb3b867-8304-41d7-210f-90c359ebbbf2` | `cinema_id`, `seats` |
| Ghế 1–5 | `cinema-demo:seat:1…5` | `0458530c-c249-4175-be79-670b1d120dc0`, `d93c7229-69c8-450a-b255-b68475ea3fda`, `7146547a-bc87-436f-4b02-49f8693f9a5c`, `229db89f-6cde-45a3-7e7d-c1fdd44b516d`, `cdf073f0-840e-4025-4b51-490ccf82a800` | `auditorium_id`, `kind` |
| Giá 1–5 | `cinema-demo:price:1…5` | `f85a9fd2-4e7a-4df5-3ea2-e8594f55fd68`, `6eca7f72-cae0-4bea-0b01-010aad89e0ec`, `c07256da-0e05-4a48-40ea-f1450ea48cc7`, `f8d8b758-6453-4d7e-bce4-abf08cfb97c8`, `46830dca-aa12-404b-3d50-debe1a3bfde6` | `cinema_id` + `format` + `seat_kind` |
| Combo 1–5 | `cinema-demo:combo:1…5` | `510bc688-ad8b-4ef4-efe1-4119bb1b3afb`, `406909cb-f130-4874-504a-77ddd756b991`, `6671ffb9-537a-4b91-a1eb-edcb38307238`, `b6b73e40-325b-4c08-2b13-ffa8b4970f93`, `affe540e-61ce-44a5-1b29-aca01aabacff` | `cinema_id` |
| Suất 1 (started, Mặt Trời) | `cinema-demo:show:1` | `d028127b-0eef-482f-2ee6-85a392904273` | `movie_id`=movie:1, `auditorium_id`=room:1, `status`=started |
| Suất 2 (on_sale, Đêm Mưa) | `cinema-demo:show:2` | `2601583a-cb88-439c-1845-19545537540f` | `movie_id`=movie:2, `auditorium_id`=room:1, `status`=on_sale |
| Suất 3–5 (draft) | `cinema-demo:show:3…5` | `99c0924b-3c9d-4cef-9fdf-fa5062c0d0da`, `c69e8887-dbd8-466c-271d-0240b80c9838`, `2f0adad4-9924-45a5-6076-01482f64e6f3` | `movie_id`, `auditorium_id`, `status`=draft |

**Lưu ý màn chi tiết phim `/movies/:id`:** `cinema-demo:movie:1` (*Mặt Trời*) có `trailerUrl` nhưng suất `show:1` đang ở trạng thái `started` (không hiển thị trên màn khách). Suất `on_sale` duy nhất là `show:2` (UUID `2601583a-cb88-439c-1845-19545537540f`), thuộc `cinema-demo:movie:2` (*Đêm Mưa*, `trailerUrl: null`). Khi kiểm thử màn `/movies/:id` với `movie:2`, `trailerUrl` trả về `null`.

## 3. Quy ước dữ liệu

- **URL trailer:** `trailerUrl` phải khớp `^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$` (xem constraint bảng `movies`). Phim không có trailer trả `trailerUrl: null`. Ví dụ: `https://www.youtube.com/watch?v=DEMO_VIDEO1` (có), `null` (không).
- **Giá VND:** số nguyên, không dùng float; `price_rules.amount_vnd >= 0`, cho phép giá 0; `combos.price_vnd >= 0`.
- **Lọc suất theo VN:** `date` là `YYYY-MM-DD`, `fromTime`/`toTime` là `HH:mm` và cần date, from < to; dùng khoảng [from,to) VN, mặc định cả ngày đến 00:00 ngày kế. Filter AND, sort startsAt/id.
- **Trạng thái ghế:** `available` / `held` (nếu `hold_expires_at <= now()` thì xem là `available`) / `sold`. Giá ghế lấy từ `price_rules` khớp `seat_kind`, `format`, `cinema_id`, `active = true`; thiếu rule trả priceVnd null, khác với giá 0. Snapshot vị trí immutable; không lộ chủ hold/booking, poll 3 giây, no-store.

## 4. Cách kiểm thử và bàn giao

### Smoke starter và mock (không phải test nghiệp vụ T2)

Chạy Core + PostgreSQL starter theo README gốc, dùng cổng 3000. Lấy ID từ bảng starter hoặc response thực tế nếu seed thay đổi; kiểm tra showtime còn mở bán tại thời điểm chạy (không coi ngày cố định trong mock là dữ liệu thật). Các lệnh dưới đây là checklist tái chạy, chưa có output đủ 9 API trên clone sạch sau closeout.

```bash
base=http://localhost:3000/api/v1
movie=2f2e7bac-fcbe-421c-4594-61d7e4450b28
cinema=47edf11c-8622-42ec-4eb2-09eae32c29ec
show=2601583a-cb88-439c-1845-19545537540f
curl -fsS "$base/movies"
curl -fsS "$base/movies/suggestions?q=Dem"
curl -fsS "$base/movies/$movie"
curl -fsS "$base/genres"
curl -fsS "$base/cinemas"
curl -fsS "$base/cinemas/$cinema/combos"
curl -fsS "$base/showtimes?movieId=$movie"
curl -fsS "$base/showtimes/$show"
curl -fsS "$base/showtimes/$show/seats"
```

Ngoài ra thử q không khớp (items rỗng), UUID không tồn tại (404), UUID sai định dạng (contract 422), trailer có/null, giá 0, combo đúng rạp. Starter có thể khác schema/validation đích; ghi sai lệch vào T2, không đổi contract theo starter. Mock cổng 4010 trả example tĩnh, không kiểm filter/auth/state; dùng ?__status=422 hoặc 404 để xem envelope lỗi. Public GET không cần cookie.

### Response mẫu OpenAPI (fixture mock, không phải output Core thật)

Suất mở bán:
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

Kho ghế:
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

Autocomplete (q trim không rỗng, pageSize tối đa 20):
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

### W1-N2-AC01 — manifest và EXPLAIN

Theo [runbook hiệu năng](../../../../../docs/runbooks/performance.md): T2 tạo `database/perf-fixture/manifest.json` (movieId, cinemaId, showtimeId, date VN, counts, fixture version/anchor). 2 rạp × 1 phòng × 60 vị trí; 30 phim, 120 suất, 7200 kho ghế; suất đo 10 sold/50 available. URL PERF-LIST-01 `GET /api/v1/movies?page=1&pageSize=20`; PERF-LIST-02 `GET /api/v1/showtimes?movieId=<movieId>&cinemaId=<cinemaId>&date=<date>&page=1&pageSize=20`; PERF-SEAT-01 `GET /api/v1/showtimes/<showtimeId>/seats`. Chạy EXPLAIN (ANALYZE, BUFFERS) cho SELECT/count thực tế của ba URL với bind/fixture thật, lưu plan, rows/index, thời gian và kiểm N+1. T1 chốt kế hoạch, chưa có số đo.

### W1-N2-AC13/14 — bàn giao FE

- Filter `/showtimes?date=2026-12-20&fromTime=18:00&toTime=22:00&format=2D` dùng giờ VN [18:00,22:00). Date/UUID sai hoặc fromTime thiếu date trả 422.
- Autocomplete `/movies/suggestions?q=Mặt&pageSize=5`; dùng items.id/title, không gọi với q rỗng.
- Chart `/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31&groupBy=day` theo [Reporting](../reporting/README.md). Totals trước pagination.
- N5/N3 xác nhận fixture starter và mock tách riêng; chưa coi checklist là output chạy thật.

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

Phân trang mặc định `page=1`, `pageSize=20` (tối đa 100).

Ví dụ theo Core OpenAPI: POST /admin/movies với trailerUrl `https://www.youtube.com/watch?v=DEMO_VIDEO1`; omit trailerUrl khi POST = null, omit khi PUT /admin/movies/{id} = giữ cũ, gửi trailerUrl:null = xóa. Các trường khác theo request schema. POST /admin/price-rules dùng cinemaId UUID, format 2D, seatKind standard, amountVnd:0, active:true; response 201 có amountVnd:0. Giá null/thiếu rule không tương đương giá 0. Xóa chỉ được áp dụng đối tượng chưa bị tham chiếu; không hard-delete dữ liệu tham chiếu.

**shortcut:** Chỉ ghi sai lệch contract vào task T2; Tuần 2 chỉ triển khai theo contract, auth sẽ được N1 bổ sung ở nhánh song song.