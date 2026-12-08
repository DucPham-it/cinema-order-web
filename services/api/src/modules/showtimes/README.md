# Module Showtimes — Vòng đời suất và kho ghế

**Owner:** N2 | **Review:** N3 | **Mốc:** Tuần 1 (contract/mock)

Nguồn chuẩn: [Database Contract](../../../../../docs/design/database-contract.md) và [Core OpenAPI](../../../../../contracts/openapi.core.json). SQL starter chỉ để smoke.

## 1. Vòng đời và chống chồng lịch

```
draft → on_sale → started → completed
```

- Draft-only tạo/sửa/xóa, startsAt > now, phim không archived, rạp/phòng active. Tạo/sửa draft tính ends_at = starts_at + snapshot duration; occupied_until = ends_at + 15 phút. FE không gửi endsAt. Sau on_sale không sửa phim/phòng/thời gian, không hủy/xóa.
- cancelled chỉ là trạng thái legacy, không có operation chuyển sang cancelled.
- Exclusion GiST (auditorium_id WITH =, tstzrange(starts_at,occupied_until,'[)') WITH &&) WHERE status<>'cancelled'. Đúng biên 15 phút hợp lệ; sớm hơn trả 409 SHOWTIME_TIME_CONFLICT, kể cả concurrent.
- occupied_until là hạn chiếm phòng gồm dọn phòng, không phải hold_expires_at. Hold expiry thuộc kho ghế/hold.

## 2. Endpoint và phân quyền

| API | Quy tắc |
|---|---|
| GET /operations/showtimes | Theo quyền/scope OpenAPI |
| POST /operations/showtimes | Tạo draft |
| PUT /operations/showtimes/{showtimeId} | Sửa draft, tính lại thời gian |
| DELETE /operations/showtimes/{showtimeId} | Xóa draft chưa giao dịch |
| PUT /operations/showtimes/{showtimeId}/status | Manager đúng rạp/Admin; draft→on_sale trước start, on_sale→started khi now>=start, started→completed khi now>=end; same status no-op |

Không bán sau startsAt dù status còn on_sale. Mở bán phải có đủ active price cho mọi kind (0 hợp lệ), phòng/rạp active/phim hợp lệ. 409 INVALID_SHOWTIME_TRANSITION, SHOWTIME_TIME_CONFLICT, PRICE_UNAVAILABLE, RESOURCE_INACTIVE theo contract.

## 3. Kho ghế và giá

Trong cùng transaction lock showtime, kiểm tài nguyên/bảng giá, tạo một dòng showtime_seats cho mỗi ghế phòng và đổi on_sale. PK(showtime_id,seat_id), FK ghép theo Database Contract; snapshot immutable row_label, seat_number, segment_no, seat_kind, x, y, auditorium_id. Không chỉnh hoặc xóa snapshot khi thay layout; chặn sửa layout ảnh hưởng suất chưa kết thúc. Lock order nghiệp vụ thống nhất N3: showtime trước, sau đó hold/booking/ghế liên quan theo contract; không lock đảo chiều. available: hold/expiry/booking null; held: hold+expiry nonnull, booking nullable; sold: booking nonnull, hold/expiry null. Giá lookup active price theo cinema/format/snapshot kind; thiếu rule khác 0. Chốt giá booking_seats.price_vnd ở Booking; không đổi snapshot đã chốt.

## 4. Kiểm thử

T1 dùng mock và starter tách biệt, xem [Catalog](../catalog/README.md) cho URL/response mẫu. T2 kiểm overlap đúng biên/sớm hơn, concurrent create, draft edit recompute, sale thiếu giá/giá 0, rollback kho khi lỗi, transition sớm/late/same status, layout immutable, scope, giữ ghế đua mở bán. T3 kiểm tích hợp thật. Không báo đã chạy test nghiệp vụ trong T1.
