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
  const response = error?.response;
  if (!response) return "Chưa kết nối được dịch vụ. Vui lòng thử lại.";

  const { status } = response;
  if (status >= 500 && status < 600) return "Máy chủ gặp lỗi. Vui lòng thử lại sau.";
  if (status === 413) return "Dữ liệu gửi lên quá lớn. Vui lòng giảm dung lượng và thử lại.";
  if (status === 415) return "Định dạng dữ liệu không được hỗ trợ. Vui lòng kiểm tra lại.";

  const code = response.data?.error?.code;
  if (code === "INVALID_CREDENTIALS") return "Thông tin đăng nhập hoặc mật khẩu hiện tại không đúng.";
  if (code === "ACCOUNT_NOT_ACTIVE") return "Tài khoản chưa xác minh email hoặc đã bị khóa. Vui lòng kiểm tra email hoặc liên hệ quản trị viên.";
  switch (status) {
    case 400: return "Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.";
    case 401: return "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.";
    case 403: return "Bạn không có quyền thực hiện thao tác này.";
    case 404: return "Không tìm thấy dữ liệu hoặc vé không hợp lệ.";
    case 409: return "Dữ liệu đã thay đổi hoặc thao tác bị trùng. Vui lòng kiểm tra lại.";
    case 422: return "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.";
    case 429: return "Bạn thao tác quá nhiều. Vui lòng thử lại sau.";
    default: return "Không thể xử lý yêu cầu. Vui lòng thử lại sau.";
  }
}
