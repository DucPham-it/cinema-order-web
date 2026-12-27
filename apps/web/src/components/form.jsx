import { useLanguage } from "../lib/i18n.js";
import { useId, useState } from "react";
import { Input } from "./ui/input.jsx";

export function Field({ name, label, register, errors, type = "text", options, showPasswordToggle = false, ...props }) {
  const { t } = useLanguage();
  const id = useId();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const error = errors[name];
  const inputProps = { id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined, ...register(name), ...props };
  return <div className="field"><label htmlFor={id}>{t(label)}</label>
    {options ? <select {...inputProps}>{options.map(({ value, label, noTranslate }) =>
      <option key={value} value={value} data-no-translate={noTranslate ? "" : undefined}>{noTranslate ? label : t(label)}</option>
    )}</select> : type === "password" && showPasswordToggle ? (
      <div className="password-field">
        <Input type={passwordVisible ? "text" : "password"} {...inputProps} />
        <button className="password-toggle" type="button" aria-controls={id}
          aria-label={passwordVisible ? t("Ẩn mật khẩu") : t("Hiện mật khẩu")}
          onClick={() => setPasswordVisible(visible => !visible)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {passwordVisible ? (
              <path d="M2 2l20 20M10.6 5.1c.5-.1.9-.1 1.4-.1 6.4 0 10 7 10 7a16.9 16.9 0 0 1-2.3 3.2M6.2 6.2A18.6 18.6 0 0 0 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            ) : <>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </>}
          </svg>
        </button>
      </div>
    ) : <Input type={type} {...inputProps} />}
    {error && <p id={`${id}-error`} className="field-error">{t(error.message)}</p>}
  </div>;
}

export function requestMessage(error) {
  const status = error.response?.status;
  if (status >= 500 && status < 600) return "Máy chủ gặp lỗi. Vui lòng thử lại sau.";
  const code = error.response?.data?.error?.code;
  if (code === "INVALID_CREDENTIALS") return "Thông tin đăng nhập hoặc mật khẩu hiện tại không đúng.";
  if (code === "ACCOUNT_NOT_ACTIVE") return "Tài khoản chưa xác minh email hoặc đã bị khóa. Vui lòng kiểm tra email hoặc liên hệ quản trị viên.";
  return ({ 400: "Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.", 401: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.", 403: "Bạn không có quyền thực hiện thao tác này.", 404: "Không tìm thấy dữ liệu hoặc vé không hợp lệ.", 409: "Dữ liệu đã thay đổi hoặc thao tác bị trùng. Vui lòng kiểm tra lại.", 422: "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.", 429: "Bạn thao tác quá nhiều. Vui lòng thử lại sau." })[status] ?? "Chưa kết nối được dịch vụ. Vui lòng thử lại.";
}
