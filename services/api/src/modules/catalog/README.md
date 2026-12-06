# Module Catalog — Phim, thể loại, rạp, combo

**Owner:** N2 | **Nhánh:** `feat/catalog-fixture` | **Mốc:** Tuần 1 (contract/mock, không cài module mới)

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
showtime_seats N──1 price_rules (giá theo kind + format + cinéma)
movies N──N movie_genres N──1 genres
```

Bảng bàn giao ID (fixture cố định trong `database/seed.sql`, `md5('cinema-demo:…')`):

| Đối tượng | ID mẫu | Liên kết |
|-----------|--------|----------|
| Phim | `cinema-demo:movie:1` … `movie:5` | `movie_genres` → thể loại |
| Thể loại | `cinema-demo:genre:1` … `genre:5` | |
| Cụm rạp | `cinema-demo:cinema:1` … `cinema:5` | `auditoriums`, `combos`, `price_rules` |
| Phòng | `cinema-demo:room:1` … `room:5` | `cinema_id`, `seats` |
| Ghế | `cinema-demo:seat:1` … `seat:5` | `auditorium_id`, `kind` |
| Giá | `cinema-demo:price:1` … `price:5` | `cinema_id` + `format` + `seat_kind` |
| Combo | `cinema-demo:combo:1` … `combo:5` | `cinema_id` |
| Suất | `cinema-demo:show:1` … `show:5` | `movie_id`, `auditorium_id`, `status` |

## 3. Quy ước dữ liệu

- **URL trailer:** `trailerUrl` phải khớp `^https://www.youtube.com/watch?v=[A-Za-z0-9_-]{11}$` (xem constraint bảng `movies`). Phim không có trailer trả `trailerUrl: null`. Ví dụ: `https://www.youtube.com/watch?v=DEMO_VIDEO1` (có), `null` (không).
- **Giá VND:** số nguyên, không dùng float; `price_rules.amount_vnd >= 0`, cho phép giá 0; `combos.price_vnd >= 0`.
- **Lọc suất theo VN:** `date` là `YYYY-MM-DD`, giờ `HH:mm`, quy đổi sang `+07:00` trước khi so sánh `starts_at` (xem `showtimesQuery` trong `repository.js`).
- **Trạng thái ghế:** `available` / `held` (nếu `hold_expires_at <= now()` thì xem là `available`) / `sold`. Giá ghế lấy từ `price_rules` khớp `seat_kind`, `format`, `cinema_id`, `active = true`.

## 4. Cách kiểm thử (mock)

Chạy `npm run mock`, sau đó gọi `GET /api/v1/movies` và cùng URL kèm `?__status=401` để kiểm tra mã HTTP, envelope và header cookie (xem W1-N2-AC09/AC10). Giữ ID suất `on_sale` và lệnh gọi trong PR để N3 chạy lại (W1-N2-AC06).

**shortcut:** Chỉ ghi sai lệch contract vào task T2; Tuần 1 chỉ sửa lỗi nhỏ cản trở smoke.
