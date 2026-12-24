import { useId } from "react";
import { Input } from "./ui/input.jsx";

export function Field({ name, label, register, errors, type = "text", options, ...props }) {
  const id = useId();
  const error = errors[name];
  const inputProps = {
    id,
    "aria-invalid": !!error,
    "aria-describedby": error ? `${id}-error` : undefined,
    ...register(name),
    ...props,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {options ? (
        <select {...inputProps}>
          {options.map(({ value, label: optionLabel }) => (
            <option key={value} value={value}>
              {optionLabel}
            </option>
          ))}
        </select>
      ) : (
        <Input type={type} {...inputProps} />
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error.message}
        </p>
      )}
    </div>
  );
}

export function requestMessage(error) {
  const status = error.response?.status;
  const code = error.response?.data?.error?.code;
  if (code === "INVALID_CREDENTIALS") return "Thông tin đăng nhập hoặc mật khẩu hiện tại không đúng.";
  if (code === "ACCOUNT_NOT_ACTIVE") return "Tài khoản chưa xác minh email hoặc đã bị khóa. Vui lòng kiểm tra email hoặc liên hệ quản trị viên.";
  return (
    {
      401: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
      403: "Bạn không có quyền thực hiện thao tác này.",
      404: "Không tìm thấy dữ liệu hoặc vé không hợp lệ.",
      409: "Dữ liệu đã thay đổi hoặc thao tác bị trùng. Vui lòng kiểm tra lại.",
      422: "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.",
      429: "Bạn thao tác quá nhiều. Vui lòng thử lại sau.",
    }[status] ?? "Chưa kết nối được dịch vụ. Vui lòng thử lại."
  );
}
