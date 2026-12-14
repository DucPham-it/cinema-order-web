# Module Showtimes — Vòng đời suất và kho ghế

**Owner:** N2 | **Review:** N3 (sơ đồ ghế và giá) | **Mốc:** Tuần 1 (contract/mock)

## 1. Vòng đời suất

Một suất chiếu tuân theo chuỗi:

```
draft → on_sale → started → completed
```

Suất `draft` chưa có giao dịch có thể xóa bằng DELETE; API chuyển trạng thái không nhận `cancelled`.

| Trạng thái | Ý nghĩa | Thao tác cho phép |
|------------|---------|-------------------|
| `draft` | Chưa mở bán | Tạo, sửa, xóa (draft-only) |
| `on_sale` | Đang bán vé | Không sửa layout ảnh hưởng suất chưa kết thúc |
| `started` | Đã bắt đầu | — |
| `completed` | Đã kết thúc | — |

Quy tắc:
- Chỉ suất `draft` được sửa/xóa; **không hủy suất đã mở bán** (`on_sale`/`started`/`completed`).
- **Khoảng dọn phòng 15 phút:** suất mới không được trùng cùng phòng trong khoảng `[start, end+15m)` (exclusion gist trên `showtimes`), kể cả truy cập đồng thời; đúng biên hợp lệ, sớm hơn thì chặn.
- `ends_at = starts_at + duration` (snapshot khi tạo); `ends_at > starts_at`.
- Phim không được `archived`; phòng/rạp phải `active`.

## 2. Sinh kho ghế khi mở bán

Khi chuyển suất sang `on_sale`, hệ thống tạo bảng `showtime_seats` (snapshot kho ghế theo suất):

- Một dòng mỗi ghế của phòng (`showtime_id`, `seat_id`, `auditorium_id`), `status = available`.
- Snapshot kho ghế giữ nguyên sau mở bán; chặn thay đổi layout ảnh hưởng suất chưa kết thúc theo Database Contract.
- Giá ghế ghép với `price_rules` theo `seat_kind`, `format` của suất, `cinema_id`, `active = true` (xem `showtimeSeats` trong `catalog/repository.js`).
- Theo schema đích, `segment_no` đánh số đoạn hàng ghế ngăn bởi lối đi; vị trí/loại ghế được snapshot bất biến vào `showtime_seats` khi mở bán. `status` (`available`/`held`/`sold`) là trạng thái kho thay đổi theo giao dịch, còn `hold_expires_at` là hạn giữ ghế.
- `showtimes.occupied_until = ends_at + 15 phút` là thời điểm phòng hết bị chiếm để kiểm lịch chồng lấn, không phải hạn hold. Các trường/ràng buộc schema đích này được triển khai ở W2; SQL starter W1 chưa thay thế Database Contract.

## 3. Quan hệ với giá

Giá của một ghế trong suất được quyết định bởi `price_rules` (cinema + format + seat_kind). Khi booking, giá chốt xuống `booking_seats.price_vnd` (W1-N3); vé tham chiếu dữ liệu booking. Giá cho phép 0 VND; ví dụ request/response không loại giá 0 (W1-N2-AC03).

## 4. Cách kiểm thử

- **Core + seed:** gọi `http://localhost:3000/api/v1/showtimes`, lấy ID suất `on_sale` còn ở tương lai rồi gọi `/showtimes/{showtimeId}` và `/showtimes/{showtimeId}/seats`. Với seed W1, `cinema-demo:show:2` có ID `2601583a-cb88-a39c-1845-19545537540f`. Kiểm ghế có giá/trạng thái; xem response thật trong [Catalog README](../catalog/README.md) và [raw smoke W1-N5](../../../../../docs/evidence/w1-n5-smoke.json). Seed cũ có thể hết suất tương lai.
- **Mock:** chạy `npm run mock`, gọi `http://localhost:4010/api/v1/showtimes/00000000-0000-4000-8000-000000000009/seats`; kết quả là example OpenAPI, không dùng UUID mock để truy DB seed.
- Kèm response suất mở bán và ghế trong PR khi bàn giao (W1-N2-AC10). Mã lỗi lịch chồng lấn theo contract là `409 SHOWTIME_OVERLAP`; chưa nghiệm thu constraint/thao tác ghi thật bằng mock (W1-N2-AC09/AC11).

## 5. Vận hành suất (Operations — Tuần 2)

| API | Ý nghĩa |
|-----|---------|
| `GET /operations/showtimes` | Liệt kê suất theo quyền/phạm vi rạp của Staff/Manager/Admin |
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

**Phạm vi:** W1 chốt contract/mock. W2 triển khai Operations và tích hợp Auth theo kế hoạch; W3 kiểm thử hồi quy trên API thật. Vòng đời và constraint đích chưa được chứng minh bằng smoke đọc W1.

## 6. Lưu ý tích hợp (merge sang main)

- Core xác thực bearer JWT trước khi gọi router Operations. Staff chỉ được liệt kê suất trong rạp của mình. Admin và Manager được ghi, với phạm vi rạp của Manager được kiểm tra lại dưới khóa trong transaction.
- Chuyển trạng thái dùng đồng hồ PostgreSQL sau khi khóa suất. Khi mở bán, hệ thống kiểm tra giá active cho từng loại ghế active ở đúng rạp và định dạng, chấp nhận giá 0, rồi tạo snapshot ghế và cập nhật trạng thái trong cùng transaction.
