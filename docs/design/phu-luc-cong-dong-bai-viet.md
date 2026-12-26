# Phụ lục mở rộng — Tính năng Cộng đồng (Bài viết, Cảm xúc & Bình luận)

> **Trạng thái:** `ĐÃ CHỐT & TRIỂN KHAI (7 cảm xúc, migration 008_community_posts.sql)`  
> **Mục tiêu:** Mở rộng hệ thống Cinema Ticket Booking thêm không gian cộng đồng (tương tự Facebook ở mức tinh gọn: đăng bài, thả cảm xúc, bình luận), gắn kết với danh mục phim nhưng **tách biệt hoàn toàn** với 26 bảng và 85 endpoint nghiệp vụ cốt lõi (Auth, Catalog, Booking, Payment, Notification, Operations).

---

## 1. Nguyên tắc thiết kế & Không phá vỡ đặc tả gốc

1. **Cô lập nghiệp vụ cũ:** Không sửa cấu trúc bảng, ràng buộc, state machine hoặc endpoint hiện có của Auth, Catalog, Showtimes, Booking, Payment, Notification và Operations.
2. **Tái sử dụng hạ tầng Core:**
   * Tái sử dụng bảng `cinema_core.users` làm khóa ngoại tác giả (`author_id` / `user_id`).
   * Tái sử dụng `cinema_core.movies` (khóa ngoại `movie_id` tùy chọn) để người dùng có thể gắn thẻ phim vào bài viết review/thảo luận.
   * Tái sử dụng middleware `auth.authenticate`, `auth.optional` (nếu hỗ trợ nhận diện `viewerReaction` khi đã đăng nhập), `createHttpSecurity()`, `AppError`, `send()`, Knex pool và `SessionContext` / TanStack Query ở Frontend.
3. **Ẩn thông tin nhạy cảm (SEC-08):** API công khai của tính năng cộng đồng **chỉ** trả thông tin tác giả tối thiểu (`id`, `fullName`, `role`), tuyệt đối không trả `email`, `phone`, `password_hash`, `disabled_at` hay token.
4. **Hạ tầng Free-tier (Render + Vercel + Supabase):** Server Express trên Render Free có ổ đĩa tạm (ephemeral), bị xóa mỗi lần restart/deploy. Do đó, giai đoạn đầu không lưu file ảnh upload trực tiếp trên ổ đĩa backend.

---

## 2. Các điểm cần thành viên duyệt trước khi code (Review Checklist)

| # | Hạng mục cần chốt | Đề xuất mặc định trong phụ lục | Thành viên duyệt | Trạng thái |
|---|---|---|---|---|
| **R1** | Quyền đăng bài & tương tác | Mọi user đang hoạt động (`customer`, `staff`, `manager`, `admin`) đã đăng nhập đều được đăng bài, thả cảm xúc, bình luận; Guest chưa đăng nhập chỉ được xem. | N1, Cả nhóm | Chờ duyệt |
| **R2** | Quyền sửa & xóa / kiểm duyệt | Chỉ **chính chủ** được sửa bài/bình luận; **chính chủ hoặc `admin`** được xóa mềm (`deleted_at`) bài viết/bình luận vi phạm. | N1, N5 | Chờ duyệt |
| **R3** | Cấu trúc bình luận | Hỗ trợ bình luận **tối đa 1 cấp trả lời** (`parentCommentId`, reply của reply không lồng thêm cấp 2). | N3, N5 | Chờ duyệt |
| **R4** | Ảnh đính kèm bài viết | Hỗ trợ **Signed Upload URL** (`POST /api/v1/posts/upload-url` → upload trực tiếp lên Supabase Storage, JPG/PNG/WebP `<= 5 MB`, có fallback local dev) và dán link `imageUrl` (`https://...`). | N5, Cả nhóm | Đã chốt |
| **R5** | Tác động OpenAPI & CI (`verify.yml`) | Chọn **Phương án A** (mount router trực tiếp tại `services/api/src/app.js`, không sửa OpenAPI gốc 85 endpoint). | N5, Cả nhóm | Đã chốt (Phương án A) |
| **R6** | Migration & Coverage | Tạo file mới `database/008_community_posts.sql` (không sửa `001`–`007`); viết đủ unit/integration test cho module mới để giữ coverage `services/api` `>= 60%`. | N2, N3, N5 | Đã chốt |

---

## 3. Tóm tắt kiến trúc bổ sung theo từng lớp

| Lớp | Thành phần mới (dự kiến) | Tác động lên phần cũ |
|---|---|---|
| **Database** ([Database Contract §7](database-contract.md#phụ-lục-a--csdl-cộng-đồng-mở-rộng)) | 3 bảng mới trong schema `cinema_core`: `posts`, `post_reactions`, `post_comments` qua `008_community_posts.sql`. | Không sửa 26 bảng gốc; FK chỉ trỏ tới `users(id)` và `movies(id)` trong cùng schema `cinema_core`. |
| **Backend** ([API Contract §7](api-contract.md#phụ-lục-a--api-cộng-đồng-mở-rộng)) | Module `services/api/src/modules/community/` (`routes.js`, `service.js`, `repository.js`, `schemas.js`), mount vào `apiRouter` trong `services/api/src/app.js`. | Không sửa Auth/Catalog/Booking/Operations; thêm rate limit riêng cho thao tác ghi cộng đồng. |
| **Frontend** ([Kiến trúc N5 §5](kien-truc-nen-tang-n5.md#phụ-lục-a--front-end-cho-tính-năng-cộng-đồng)) | Feature `apps/web/src/features/community/`, lazy route `/community` (và tùy chọn `/community/:postId`), dùng chung `api/client.js`, `SessionContext`, `QueryClient`. | Giữ nguyên toàn bộ link/nhãn trong thanh `Điều hướng chính` và `BookingContext` để không ảnh hưởng E2E cũ. |
| **Kiểm thử & CI** ([Yêu cầu & Nghiệm thu §8](yeu-cau-bat-buoc-va-nghiem-thu.md#phụ-lục-a--tiêu-chí-nghiệm-thu-tính-năng-cộng-đồng)) | Unit/integration test backend (`services/api/test/community*.test.js`), RTL component test, cập nhật OpenAPI nếu chọn Phương án B. | Duy trì `npm test`, `npm run coverage:check` (`>= 60%`), `npm run test:web`, `npm run check:secrets`. |

---

## 4. Kịch bản luồng người dùng chính

1. **Xem bảng tin (Guest & User đã đăng nhập):** Truy cập `/community` (hoặc lọc bài viết theo một bộ phim từ trang chi tiết phim). Tải danh sách bài viết phân trang kèm bộ đếm từng loại cảm xúc, tổng số bình luận và trạng thái `viewerReaction` (nếu đã đăng nhập).
2. **Đăng / Sửa / Xóa bài viết (User đã đăng nhập):** Nhập nội dung (1–5000 ký tự), tùy chọn gắn thẻ 1 phim và 1 URL ảnh hợp lệ (`https://`). Sau khi lưu, cập nhật cache TanStack Query (`["community", "posts"]`). Chỉ tác giả được sửa; tác giả hoặc Admin được xóa (soft delete).
3. **Thả / Đổi / Gỡ cảm xúc (User đã đăng nhập):** Chọn 1 trong 7 cảm xúc (`like`, `love`, `haha`, `wow`, `sad`, `angry`, `dizzy` 😵‍💫). Gọi `PUT /api/v1/posts/:postId/reaction` (upsert) hoặc `DELETE /api/v1/posts/:postId/reaction` (gỡ). Bảo đảm mỗi user tối đa 1 cảm xúc/bài viết ở mức constraint DB.
4. **Bình luận & Trả lời (User đã đăng nhập):** Gửi bình luận (1–2000 ký tự) hoặc trả lời một bình luận gốc (`parentCommentId`). Chỉ tác giả được sửa; tác giả hoặc Admin được xóa (khi xóa bình luận gốc, ẩn/xóa luôn hoặc giữ xử lý nhất quán cho các bình luận con cùng nhánh — quy định chi tiết ở Database & API Contract).
