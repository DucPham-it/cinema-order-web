import {
  createStaffSchema, fullNameSchema, loginPasswordSchema, passwordSchema, userSchema,
} from "../../../../../packages/contracts/schemas/users.js";
import { emailTokenSchema } from "../../../../../packages/contracts/schemas/auth.js";
import { formField } from "../../lib/form-schema.js";

export const password = formField(passwordSchema, issue => issue.code === "too_small"
  ? "Mật khẩu cần ít nhất 8 ký tự."
  : "Mật khẩu tối đa 72 byte UTF-8.");
export const currentPassword = label => formField(loginPasswordSchema, issue => issue.code === "too_big"
  ? "Kiểm tra giá trị."
  : label);
// The form historically validates emails as entered. Core owns normalization.
export const email = formField(userSchema.shape.email, issue => issue.code === "too_big"
  ? "Email tối đa 254 ký tự."
  : "Email không hợp lệ.");
export const fullName = formField(fullNameSchema, issue => issue.code === "too_big" ? "Họ tên tối đa 100 ký tự." : "Nhập họ tên.");
export const token = formField(emailTokenSchema, issue => issue.code === "too_small"
  ? "Mã xác nhận phải có ít nhất 32 ký tự."
  : "Mã xác nhận tối đa 512 ký tự.");
export const staffSchema = createStaffSchema.omit({ phone: true }).extend({
  email, fullName, cinemaId: formField(createStaffSchema.shape.cinemaId, "Chọn rạp hợp lệ."), password,
});
