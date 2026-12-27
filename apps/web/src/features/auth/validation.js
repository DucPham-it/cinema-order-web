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
  ? issue.message
  : "Email không hợp lệ.");
export const fullName = formField(fullNameSchema, issue => issue.code === "too_small" ? "Nhập họ tên." : issue.message);
export const token = formField(emailTokenSchema, issue => issue.code === "too_small"
  ? "Token phải có ít nhất 32 ký tự."
  : issue.message);
export const staffSchema = createStaffSchema.omit({ phone: true }).extend({
  email, fullName, cinemaId: formField(createStaffSchema.shape.cinemaId, "Chọn rạp hợp lệ."), password,
});
