# Quản trị

`AdminUsers`, `StaffCreatePage`, `StaffPasswordPage`, `CatalogAdmin` và `AdminComments` phục vụ `/admin/users`, `/admin/users/new`, `/admin/users/password`, `/admin/catalog` và `/admin/comments`.

## API và trạng thái

Gọi `/admin/users`, các route danh mục `/admin/*` và API kiểm duyệt bình luận. Dữ liệu được đọc lại sau mutation. Core xác thực quyền Admin.

## Kiểm thử

`npm --prefix apps/web run test -- src/features/admin`
