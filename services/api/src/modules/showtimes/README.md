# Module Showtimes — Vòng đời suất và kho ghế

**Owner:** N2 | **Review:** N3 (sơ đồ ghế và giá) | **Mốc:** Tuần 1 (contract/mock)

## 1. Vòng đời suất

Một suất chiếu tuân theo chuỗi:

```
draft → on_sale → started → completed
                          ↘ cancelled (chỉ draft, chưa giao dịch)
```

| Trạng thái | Ý nghĩa | Thao tác cho phép |
|------------|---------|-------------------|
| `draft` | Chưa mở bán | Tạo, sửa, xóa (draft-only) |
| `on_sale` | Đang bán vé | Không sửa layout ảnh hưởng suất chưa kết thúc |
| `started` | Đã bắt đầu | — |
| `completed` | Đã kết thúc | — |
| `cancelled` | Đã hủy | Không tạo mới từ trạng thái này |

Quy tắc:
- Suất `draft` chỉ được sửa/xóa; **không hủy suất đã mở bán** (`on_sale`/`started`/`completed`).
- **Khoảng dọn phòng 15 phút:** suất mới không được trùng cùng phòng trong khoảng `[start, end+15m)` (exclusion gist trên `showtimes`), kể cả truy cập đồng thời; đúng biên hợp lệ, sớm hơn thì chặn.
- `ends_at = starts_at + duration` (snapshot khi tạo); `ends_at > starts_at`.
- Phim không được `archived`; phòng/rạp phải `active`.

## 2. Sinh kho ghế khi mở bán

Khi chuyển suất sang `on_sale`, hệ thống tạo bảng `showtime_seats` (snapshot kho ghế theo suất):

- Một dòng mỗi ghế của phòng (`showtime_id`, `seat_id`, `auditorium_id`), `status = available`.
- Không xóa hàng kho khi sửa sơ đồ phòng sau đó; chỉnh từng ghế hoặc thao tác atomic nếu cần.
- Giá ghế ghép với `price_rules` theo `seat_kind`, `format` của suất, `cinema_id`, `active = true` (xem `showtimeSeats` trong `catalog/repository.js`).
- `segment_no` đánh số đoạn ghế; `occupied_until` là `hold_expires_at` của hold đang giữ; `snapshot` là trạng thái `available`/`held`/`sold` tại thời điểm đọc.

## 3. Quan hệ với giá

Giá của một ghế trong suất được quyết định bởi `price_rules` (cinema + format + seat_kind), không lưu giá redundan trên vé nếu chưa booking. Khi booking, giá chốt xuống `booking_seats.price_vnd` (W1-N3). Giá cho phép 0 VND; ví dụ request/response không loại giá 0 (W1-N2-AC03).

## 4. Cách kiểm thử (mock)

Gọi `GET /api/v1/showtimes/{showtimeId}/seats` lấy một suất `on_sale` (`cinema-demo:show:2`), kiểm tra danh sách ghế có giá và trạng thái. Kèm 1 response suất mở bán và 1 response ghế làm bằng chứng trong PR (W1-N2-AC10). Mã lỗi lịch chồng lấn là `409 SHOWTIME_OVERLAP` (W1-N2-AC09/AC11).

## 5. Vận hành suất (Operations — Tuần 2)

| API | Ý nghĩa |
|-----|---------|
| `GET /operations/showtimes` | Liệt kê tất cả suất (admin) |
| `POST /operations/showtimes` | Tạo suất draft, kiểm tra lịch trùng |
| `PUT /operations/showtimes/{showtimeId}` | Sửa suất draft |
| `DELETE /operations/showtimes/{showtimeId}` | Xóa suất draft chưa có giao dịch |
| `PUT /operations/showtimes/{showtimeId}/status` | Chuyển trạng thái `draft → on_sale → started → completed` |

Quy tắc vận hành:
- Tạo/sửa chỉ dành cho suất draft; rạp/phòng active, phim không archived, `startsAt > now()`.
- `endsAt = startsAt + duration` (snapshot khi tạo). Khoản dọn phòng 15 phút: `[start, end+15m)` không được trùng, kể cả song song.
- `draft → on_sale` chỉ trước khi bắt đầu; tạo kho ghế `showtime_seats` atomic khi mở bán.
- `on_sale → started` khi `now >= startsAt`; `started → completed` khi `now >= endsAt`.
- Chỉ suất draft được sửa/xóa; không xóa suất đã có giao dịch.

## 6. Lưu ý tích hợp (merge sang main)

- Các endpoint `/operations/showtimes/*` đã được gắn vào `services/api/src/app.js`, nhưng **chưa có bearerAuth/middleware phân quyền** — đây là trách nhiệm của N1 trên nhánh song song. Nếu merge lên main trước khi N1 ghép auth, các endpoint operations sẽ không bảo vệ.

**shortcut:** Tuần 2 triển khai theo contract + gateway mock, auth được N1 bổ sung ở nhánh song song; tích hợp thật thuộc Tuần 3.
