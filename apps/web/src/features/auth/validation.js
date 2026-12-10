import { z } from "zod";
// Client form validation only; server schemas remain N1-owned.
export const password = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự.").refine(value => new TextEncoder().encode(value).length <= 72, "Mật khẩu tối đa 72 byte UTF-8.");
export const email = z.email("Email không hợp lệ.").max(254);
export const fullName = z.string().trim().min(1, "Nhập họ tên.").max(100);
export const token = z.string().min(32, "Token phải có ít nhất 32 ký tự.").max(512);
export const staffSchema = z.object({ email, fullName, role: z.enum(["staff", "manager"]), cinemaId: z.uuid("Chọn rạp hợp lệ."), password });
