# Community Module — Bài viết, Cảm xúc, Bình luận & Tải ảnh

## 1. Phạm vi & Kiến trúc

Module Community nằm trong Core API Service (`services/api/src/modules/community`), cung cấp chức năng bình luận/bài viết theo phim, thả 7 loại cảm xúc (`like`, `love`, `haha`, `wow`, `sad`, `angry`, `dizzy`), bình luận lồng tối đa 1 cấp và tải ảnh qua Signed URL.

| Thành phần | Đường dẫn | Vai trò |
|---|---|---|
| Shared Zod schemas & OpenAPI metadata | `packages/contracts/schemas/community.js`, `packages/contracts/schemas/community.metadata.js` | Nguồn chuẩn duy nhất cho validation và sinh `contracts/openapi.core.json` |
| Router & validation | `services/api/src/modules/community/routes.js`, `schemas.js` | Định tuyến API bài viết, cảm xúc, bình luận và kiểm duyệt và re-export schema từ contracts |
| Nghiệp vụ & phân quyền | `services/api/src/modules/community/service.js` | Kiểm tra quyền tác giả/admin, độ sâu bình luận 1 cấp, kiểm tra `imageUrl` hợp lệ |
| Truy vấn PostgreSQL | `services/api/src/modules/community/repository.js` | Knex queries trên `posts`, `post_reactions`, `post_comments`, phân trang theo bình luận gốc |
| Upload ảnh | `services/api/src/modules/community/uploads.js` | Cấp Signed Upload URL (Supabase Storage / local dev fallback), kiểm tra magic bytes, dung lượng thực, single-use token, URL allowlist và timeout |
| Giao diện SPA | `apps/web/src/features/community/` | `MovieCommentsSection`, `PostComposer`, `PostCard`, `ReactionBar`, `CommentSection` |

## 2. Danh sách API (`/api/v1`)

| Method | Endpoint | Quyền | Thành công | Ghi chú |
|---|---|---|---|---|
| `POST` | `/posts/upload-url` | User (Bearer) | `201` | Cấp Signed PUT URL (`image/jpeg`, `image/png`, `image/webp`, tối đa 5 MB) |
| `GET` | `/posts` | Public (optional Bearer) | `200` | Lọc theo `movieId`, `authorId`; trả `viewerReaction` theo tài khoản hiện tại |
| `GET` | `/posts/{postId}` | Public (optional Bearer) | `200` | Chi tiết bài viết, số cảm xúc, số bình luận |
| `POST` | `/posts` | User (Bearer) | `201` | Tạo bài viết mới; `imageUrl` phải thuộc nguồn lưu trữ được phép |
| `PATCH` | `/posts/{postId}` | Tác giả | `200` | Cập nhật `content`, `movieId`, `imageUrl` |
| `DELETE` | `/posts/{postId}` | Tác giả / Admin | `200` | Xóa mềm bài viết (`deleted_at`) |
| `PUT` | `/posts/{postId}/reaction` | User (Bearer) | `200` | Upsert cảm xúc (idempotent theo `(post_id, user_id)`) |
| `DELETE` | `/posts/{postId}/reaction` | User (Bearer) | `200` | Gỡ cảm xúc của tài khoản hiện tại |
| `GET` | `/posts/{postId}/comments` | Public | `200` | Phân trang theo **bình luận gốc** kèm toàn bộ phản hồi cấp 1 thuộc trang đó |
| `POST` | `/posts/{postId}/comments` | User (Bearer) | `201` | Tạo bình luận gốc hoặc phản hồi cấp 1 (cấp 2 trả `409 INVALID_COMMENT_PARENT`) |
| `PATCH` | `/comments/{commentId}` | Tác giả | `200` | Sửa nội dung bình luận đang hoạt động |
| `DELETE` | `/comments/{commentId}` | Tác giả / Admin | `200` | Xóa mềm bình luận; nếu bình luận gốc còn phản hồi thì hiển thị placeholder đã xóa |

> **Lưu ý:** Trong môi trường `NODE_ENV=development` khi chưa cấu hình Supabase Storage, router bật thêm 2 route fallback cục bộ `PUT/GET /api/v1/posts/uploads/:filename` (không đưa vào OpenAPI production).

Admin dùng `GET /admin/comments`, `POST /admin/comments/bulk-delete`, `POST /admin/comments/bulk-moderation` và các route `PATCH .../moderation` cho bài viết và bình luận. Dữ liệu kiểm duyệt lưu trong `cinema_core.moderation_items`.

## 3. Quy tắc nghiệp vụ quan trọng

### 3.1. Phân trang bình luận & bình luận cha bị xóa
- `GET /posts/{postId}/comments` phân trang theo **bình luận gốc** (`parent_comment_id IS NULL`), sau đó nạp toàn bộ phản hồi cấp 1 của các bình luận gốc trên trang đó. Nhờ vậy phản hồi không bị tách trang hay rơi mất trên UI.
- Khi xóa mềm một bình luận cha (`DELETE /comments/{commentId}`), các phản hồi con **không bị xóa theo**. Nếu bình luận cha vẫn còn ít nhất 1 phản hồi đang hoạt động, API trả bình luận cha với `isDeleted: true`, `author: null`, `content: null` để UI hiển thị *"Bình luận này đã bị xóa."* và giữ nguyên các phản hồi bên dưới. Khi tất cả phản hồi con đều đã xóa, bình luận cha bị ẩn hoàn toàn khỏi danh sách.

### 3.2. Kiểm chứng upload ảnh phía server & storage
- **MIME type & Magic bytes:** Kiểm tra cả header `Content-Type` và chữ ký nhị phân thực tế (JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF....WEBP`).
- **Dung lượng thực tế:** Tối đa 5 MB (`MAX_IMAGE_BYTES`) và không vượt quá `fileSize` đã khai báo khi xin token (`422 FILE_SIZE_EXCEEDED`).
- **Giới hạn URL ảnh (`imageUrl`):** `createPost` và `updatePost` chỉ chấp nhận URL thuộc bucket Supabase Storage đã cấu hình, đường dẫn fallback local (chỉ ở `development`), hoặc danh sách origin khai báo qua `COMMUNITY_ALLOWED_IMAGE_ORIGINS`. Từ chối URL chứa thông tin đăng nhập, path traversal (`..`) hoặc nguồn ngoài (`422 INVALID_IMAGE_URL`).
- **Upload token:** Ký HMAC-SHA256 tách domain, giới hạn thời hạn 120 giây, gắn `actorId` và `jti` dùng một lần (tái sử dụng trả `409 UPLOAD_TOKEN_USED`).
- **Timeout:** Request ký URL sang Supabase Storage dùng `AbortSignal.timeout` (mặc định 10 giây, trả `504 STORAGE_UPLOAD_TIMEOUT` khi quá hạn). Client upload cũng áp dụng timeout 30 giây.

### 3.3. Biến môi trường

| Biến | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `SUPABASE_URL` | Production | — | URL project Supabase Storage |
| `SUPABASE_SERVICE_ROLE_KEY` | Production | — | Service role key để gọi Storage Sign API (chỉ phía server) |
| `SUPABASE_COMMUNITY_BUCKET` | Không | `community-images` | Tên bucket lưu ảnh bài viết |
| `COMMUNITY_UPLOAD_SECRET` | Không | Dẫn xuất từ `CORE_CREDENTIAL_KEY` / `JWT_ACCESS_SECRET` | Secret ký token upload local dev |
| `COMMUNITY_ALLOWED_IMAGE_ORIGINS` | Không | — | Danh sách origin ảnh bổ sung, phân tách bằng dấu phẩy |
| `COMMUNITY_UPLOAD_TIMEOUT_MS` | Không | `10000` | Timeout (ms, 500–60000) khi gọi Storage Sign API |

## 4. Chạy kiểm thử

```bash
# Unit & HTTP tests của module Community
npx vitest run services/api/test/community.test.js

# Integration test với PostgreSQL thật (yêu cầu TEST_DATABASE_URL trỏ tới DB *_test cục bộ)
TEST_DATABASE_URL="postgresql://cinema_test:local-test-only@127.0.0.1:55432/cinema_w2_test" \
  npx vitest run services/api/test/community.postgres.test.js

# Kiểm tra OpenAPI contract & metadata
npx vitest run packages/contracts/test/community-metadata.test.js
npm run contracts:check
npm run contracts:lint

# Kiểm tra Frontend RTL (bao gồm cache viewerReaction, phân trang, accessibility)
npm run test:web
```
