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

**shortcut:** Tuần 1 chỉ chốt đặc tả/mock vận hành (`GET|POST /operations/showtimes`, `PUT|DELETE /{id}`, `PUT /{id}/status`), không cài thực thi nghiệp vụ thật.
