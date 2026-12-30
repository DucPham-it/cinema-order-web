# Community

`MovieCommentsSection` nằm trong trang `/movies/:movieId`. `PostComposer`, `PostCard`, `ReactionBar`, `CommentSection` và `DeleteConfirmDialog` phụ trách bài viết, bình luận, cảm xúc và xác nhận xóa. Trang `/admin/comments` có bộ lọc và thao tác kiểm duyệt dành cho Admin.

TanStack Query quản lý bài viết, bình luận, phản ứng và cache. Component lưu nội dung đang nhập, trạng thái chỉnh sửa và hộp thoại. Client đọc `/api/v1/posts` theo phim và gọi các endpoint bài viết, bình luận, phản ứng, tải ảnh. Session hiện tại cấp token cho thao tác ghi. Xem [quyền và hợp đồng API](../../../../../services/api/src/modules/community/README.md).

Chạy `npm --prefix apps/web run test -- src/features/community/community.test.jsx src/features/admin/comments.test.jsx`.
