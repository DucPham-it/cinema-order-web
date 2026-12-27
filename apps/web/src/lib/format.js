const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

export const formatVnd = value => vnd.format(value);
export const cinemaTimeZone = "Asia/Ho_Chi_Minh";
