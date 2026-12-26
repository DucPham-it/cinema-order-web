import { useEffect, useState } from "react";

const STORAGE_KEY = "starlight-language";

// Vietnamese -> English dictionary adapted from docs/design/prototype.html
// plus phrases used by the React SPA.
export const translations = {
  "Trạng thái UI": "UI states",
  "Vai trò:": "Role:",
  "Khách vãng lai": "Guest",
  "Trang chủ": "Home",
  "Lịch chiếu": "Showtimes",
  "Đặt vé": "Book tickets",
  "Tra cứu vé": "Find tickets",
  "Tra cứu đặt chỗ": "Find booking",
  "Đăng nhập": "Sign in",
  "Đăng ký": "Sign up",
  "Đặt vé ngay": "Book now",
  "Đặt vé ngay →": "Book now →",
  "Chi tiết phim": "Movie details",
  "Phiêu lưu": "Adventure",
  "Tâm lý": "Drama",
  "Gia đình": "Family",
  "Hành động": "Action",
  "Lãng mạn": "Romance",
  "Bí ẩn": "Mystery",
  "phút": "min",
  "Đặt vé nhanh": "Quick booking",
  "Chọn suất chiếu của bạn": "Choose your showtime",
  "Chọn phim": "Choose movie",
  "Rạp": "Cinema",
  "Chọn rạp": "Choose cinema",
  "Starlight Quận 1": "Starlight District 1",
  "Starlight Quận 7": "Starlight District 7",
  "Ngày chiếu": "Date",
  "Chọn ngày": "Choose date",
  "Giờ chiếu": "Time",
  "Chọn giờ": "Choose time",
  "Chọn ghế": "Select seats",
  "Chọn ghế →": "Select seats →",
  "Phim tại rạp": "Movies in cinemas",
  "Phim đang chiếu": "Now showing",
  "Phim sắp chiếu": "Coming soon",
  "Tất cả thể loại": "All genres",
  "Tra cứu vé đã đặt": "Find your booking",
  "Tra cứu vé →": "Find tickets →",
  "Kiểm tra thông tin đơn và vé điện tử bằng mã đặt chỗ.": "View your booking and e-tickets using your booking code.",
  "Khám phá các bộ phim tại rạp, xem lịch chiếu và đặt ghế trực tuyến.": "Explore movies in cinemas, check showtimes and reserve seats online.",
  "Trải nghiệm điện ảnh, theo cách của bạn.": "Experience cinema your way.",
  "Hệ thống vận hành rạp chiếu phim": "Cinema operations workspace",
  "Chọn rạp, ngày chiếu và bộ phim để xem các suất đang mở bán.": "Choose a cinema, date and movie to see available showtimes.",
  "Chọn rạp, ngày chiếu và bộ phim để xem các suất còn mở bán.": "Choose a cinema, date and movie to see available showtimes.",
  "Tất cả rạp": "All cinemas",
  "Tất cả ngày": "All dates",
  "Hôm nay": "Today",
  "Ngày mai": "Tomorrow",
  "Tất cả phim": "All movies",
  "Định dạng": "Format",
  "Tất cả định dạng": "All formats",
  "Từ giờ": "From time",
  "Đến giờ": "To time",
  "Khung giờ": "Time range",
  "Tất cả giờ": "All times",
  "Trước 12:00": "Before 12:00",
  "Sau 18:00": "After 18:00",
  "Chọn suất chiếu": "Select showtime",
  "Thông tin & combo": "Contact & snacks",
  "Thanh toán": "Payment",
  "Vé điện tử": "E-tickets",
  "Chọn phim và suất chiếu phù hợp để bắt đầu chọn ghế.": "Choose a movie and showtime to start selecting seats.",
  "Chọn phim và suất chiếu phù hợp để bắt đầu.": "Choose a movie and showtime to get started.",
  "Chọn phim và suất chiếu": "Choose movie and showtime",
  "Đang chiếu": "Now showing",
  "Sắp chiếu": "Coming soon",
  "Chia sẻ phim": "Share movie",
  "Trang chia sẻ phim": "Movie share page",
  "Danh sách phim": "Movie list",
  "← Danh sách phim": "← Movie list",
  "Về danh sách phim": "Back to movie list",
  "Lọc suất chiếu": "Filter showtimes",
  "Xóa bộ lọc": "Clear filters",
  "Suất chiếu mở bán": "Available showtimes",
  "Chưa có suất chiếu mở bán.": "No showtimes are currently on sale.",
  "Chưa có suất chiếu mở bán cho lựa chọn này.": "No showtimes available for this selection.",
  "Không có suất chiếu phù hợp với bộ lọc hiện tại.": "No showtimes match the current filters.",
  "Không có phim phù hợp.": "No matching movies.",
  "Rạp chưa xác định": "Unknown cinema",
  "Xem trailer": "Watch trailer",
  "Đóng trailer": "Close trailer",
  "Mở trên YouTube": "Open on YouTube",
  "Tối đa 8 vị trí ghế mỗi lần giữ.": "Up to 8 seat positions per hold.",
  "Chưa có ghế cho suất này.": "No seats available for this showtime.",
  "Sơ đồ phòng chiếu": "Seating map",
  "Sơ đồ ghế": "Seat map",
  "Chú giải ghế": "Seat legend",
  "MÀN HÌNH": "SCREEN",
  "Thường": "Standard",
  "VIP": "VIP",
  "Đôi": "Couple",
  "Đã bán": "Sold",
  "Đang chọn": "Selected",
  "Giữ ghế": "Hold seats",
  "Đang giữ ghế…": "Holding seats…",
  "Đổi ghế": "Change seats",
  "Đang đổi ghế…": "Changing seats…",
  "Thử lại đổi ghế": "Retry seat change",
  "Tiếp tục đặt vé": "Continue to checkout",
  "Tiếp tục →": "Continue →",
  "Chưa xác nhận được kết quả. Hãy thử lại với cùng lựa chọn.": "The result could not be confirmed. Try again with the same selection.",
  "Đã chọn": "Selected",
  "vị trí ghế.": "seat positions.",
  "giữ ghế": "remaining",
  "Còn": "Time left:",
  "Đang tải sơ đồ ghế…": "Loading seat map…",
  "Tài khoản vận hành không thể đặt vé.": "Operations accounts cannot book tickets.",
  "Tài khoản này không thể đặt vé.": "This account cannot book tickets.",
  "Chưa có ghế đang giữ hoặc đã hết thời gian giữ ghế.": "No active seat hold or the reservation has expired.",
  "Đã hết thời gian giữ ghế.": "Seat reservation expired.",
  "Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.": "Seat reservation expired. Please select and hold seats again.",
  "Phiên giữ ghế đã hết hiệu lực. Vui lòng chọn lại ghế.": "Seat hold expired. Please select your seats again.",
  "Thông tin đặt vé": "Booking details",
  "Tiến trình đặt vé": "Booking progress",
  "Đường dẫn": "Breadcrumb",
  "Kiểm tra thông tin liên hệ và lựa chọn đồ ăn, thức uống.": "Review your contact details and choose snacks or drinks.",
  "Chọn phim và suất chiếu phù hợp để bắt đầu.": "Choose a movie and showtime to get started.",
  "Chọn tối đa 8 ghế. Thời hạn giữ ghế là 5 phút.": "Select up to 8 seats. Holds last 5 minutes.",
  "Sơ đồ phòng chiếu": "Auditorium seating",
  "Giữ ghế:": "Seat hold:",
  "Thời hạn không đặt lại khi đổi ghế.": "Changing seats does not extend your hold.",
  "Thông tin suất chiếu": "Showtime details",
  "Thông tin liên hệ": "Contact information",
  "Số ghế đang giữ": "Seats held",
  "Combo đã chọn": "Selected combos",
  "Đang chờ kết quả đặt vé…": "Waiting for booking confirmation…",
  "Đang tải đơn đặt vé…": "Loading booking…",
  "Đang tải combo…": "Loading combos…",
  "Rạp chưa có combo.": "No combos available for this cinema.",
  "Tổng tiền do máy chủ xác nhận sau khi tạo đơn.": "Final total is confirmed by the server after booking creation.",
  "Xác nhận đặt vé": "Confirm booking",
  "Đang tạo đơn…": "Creating booking…",
  "Mã dùng để tra cứu đặt chỗ": "Booking lookup code",
  "Combo bắp nước": "Snack combos",
  "Không chọn combo.": "No snacks selected.",
  "Tùy chọn · có thể bỏ qua": "Optional",
  "Email nhận vé": "Ticket email",
  "Vé điện tử sẽ được gửi tới email này.": "Your e-tickets will be sent to this address.",
  "Số lượng": "Quantity",
  "Vé đã chọn": "Selected tickets",
  "Đặt vé thành công": "Booking confirmed",
  "Vé điện tử của bạn đã sẵn sàng.": "Your e-tickets are ready.",
  "Đơn đã xác nhận. Bạn có thể xem vé điện tử bên dưới.": "Your booking is confirmed. View your e-tickets below.",
  "Kiểm tra thông tin đơn hàng trước khi thanh toán.": "Review your order before paying.",
  "Thanh toán mô phỏng": "Simulated payment",
  "Số tiền thanh toán": "Payment amount",
  "Kết quả thanh toán": "Payment result",
  "Kiểm tra trạng thái đơn đặt vé của bạn.": "Check the status of your booking.",
  "Hợp lệ": "Valid",
  "Tổng kết đơn hàng": "Order summary",
  "Theo dõi trạng thái và quản lý các đơn đặt vé.": "Track the status of your bookings and manage them here.",
  "Danh sách đơn đặt vé": "Booking list",
  "Về Vé của tôi": "Back to My tickets",
  "Trạng thái đơn": "Booking status",
  "Tất cả trạng thái": "All statuses",
  "Lọc đơn": "Filter bookings",
  "Không có đơn phù hợp.": "No bookings match.",
  "Suất chiếu": "Showtimes",
  "Phòng chiếu": "Auditorium",
  "Phòng": "Room",
  "Chưa nhập": "Not entered",
  "Số điện thoại": "Phone number",
  "Điện thoại": "Phone",
  "Tổng tiền": "Total amount",
  "Tiền vé": "Ticket price",
  "Tiền combo": "Snack total",
  "Mã đặt chỗ": "Booking code",
  "Nhập mã đặt chỗ đã nhận qua email để xem đơn.": "Enter the booking code from your email to view the order.",
  "Tra cứu": "Look up",
  "Đang tra cứu…": "Searching…",
  "Tra cứu đơn": "Find booking",
  "Chờ thanh toán": "Pending payment",
  "Đang xử lý thanh toán": "Processing payment",
  "Đã xác nhận": "Confirmed",
  "Thanh toán thất bại": "Payment failed",
  "Đã hết hạn": "Expired",
  "Đã hủy": "Cancelled",
  "Chào mừng bạn trở lại Starlight.": "Welcome back to Starlight.",
  "Tạo tài khoản để quản lý vé của bạn.": "Create an account to manage your tickets.",
  "Xác thực email": "Verify email",
  "Mở liên kết xác thực được gửi vào hộp thư của bạn.": "Open the verification link sent to your inbox.",
  "Mã xác thực": "Verification code",
  "Email đã xác thực. Bạn có thể đăng nhập.": "Email verified. You can sign in now.",
  "Gửi lại email xác thực": "Resend verification email",
  "Gửi lại xác thực": "Resend verification",
  "Nếu tài khoản phù hợp, bạn sẽ nhận được email xác thực.": "If the account matches, a verification email will be sent.",
  "Nếu tài khoản phù hợp, bạn sẽ nhận được email đặt lại mật khẩu.": "If the account matches, a password reset email will be sent.",
  "Yêu cầu đã được tiếp nhận. Kiểm tra email để xác thực tài khoản.": "Request received. Check your email to verify your account.",
  "Nhập địa chỉ email của tài khoản.": "Enter your account email address.",
  "Quên mật khẩu?": "Forgot password?",
  "Quên mật khẩu": "Forgot password",
  "Nhập email để nhận liên kết đặt lại mật khẩu.": "Enter your email to receive a password reset link.",
  "Đặt lại mật khẩu": "Reset password",
  "Chọn mật khẩu mới cho tài khoản.": "Choose a new password for your account.",
  "Mã đặt lại mật khẩu": "Password reset code",
  "Mật khẩu mới": "New password",
  "Mật khẩu hiện tại": "Current password",
  "Mật khẩu": "Password",
  "Đã đặt lại mật khẩu. Vui lòng đăng nhập.": "Password reset. Please sign in.",
  "Sau khi đổi mật khẩu, bạn cần đăng nhập lại.": "You will need to sign in again after changing your password.",
  "Chưa có tài khoản?": "Don't have an account?",
  "Quay lại đăng nhập": "Back to sign in",
  "Đăng nhập bằng mật khẩu": "Sign in with password",
  "Lần đầu đăng ký bằng Google sẽ tạo tài khoản mới.": "First-time Google sign-up creates a new account.",
  "Email đã có tài khoản. Vui lòng đăng nhập bằng mật khẩu.": "This email already has an account. Please sign in with your password.",
  "Tài khoản này không hỗ trợ đăng nhập bằng Google.": "This account does not support Google sign-in.",
  "Không thể xác thực tài khoản Google.": "Could not verify the Google account.",
  "Không nhận được thông tin từ Google.": "No credential received from Google.",
  "Đăng nhập Google thất bại.": "Google sign-in failed.",
  "Đăng ký Google thất bại.": "Google sign-up failed.",
  "Thử lại Google Login": "Retry Google Login",
  "Thử lại đăng ký Google": "Retry Google sign-up",
  "Đang đăng nhập Google…": "Signing in with Google…",
  "Đang xác thực tài khoản Google…": "Verifying Google account…",
  "Đang chuẩn bị đăng nhập Google…": "Preparing Google sign-in…",
  "Đang chuẩn bị đăng ký Google…": "Preparing Google sign-up…",
  "Đang tải Google Sign-In…": "Loading Google Sign-In…",
  "Đang xử lý phiên đăng nhập…": "Processing sign-in session…",
  "Đang kiểm tra phiên…": "Checking session…",
  "Đang xử lý…": "Processing…",
  "Đang đăng xuất…": "Signing out…",
  "Thử lại đăng xuất": "Retry sign out",
  "Đã xóa phiên trên thiết bị, nhưng chưa xác nhận đăng xuất với máy chủ.": "Session cleared on this device, but server sign-out was not confirmed.",
  "hoặc": "or",
  "Xác nhận": "Confirm",
  "Hồ sơ": "Profile",
  "Đang tải hồ sơ…": "Loading profile…",
  "Đổi mật khẩu": "Change password",
  "Vé của tôi": "My tickets",
  "Đăng xuất": "Sign out",
  "Vận hành": "Operations",
  "Soát vé": "Check-in",
  "Đơn đặt vé": "Bookings",
  "Doanh thu": "Revenue",
  "Báo cáo": "Reports",
  "Đặt mật khẩu theo ID": "Reset password by ID",
  "Danh mục": "Catalog",
  "Quản trị dữ liệu nền của toàn bộ hệ thống.": "Manage the system catalog.",
  "Nhóm danh mục": "Catalog categories",
  "Danh sách ghế": "Seat list",
  "Phòng chưa có ghế.": "This auditorium has no seats.",
  "Quản lý quyền, phạm vi rạp và trạng thái tài khoản.": "Manage access, cinema assignments, and account status.",
  "Bộ lọc người dùng": "User filters",
  "Báo cáo doanh thu": "Revenue report",
  "Toàn hệ thống": "All cinemas",
  "Vé còn hiệu lực": "Active tickets",
  "Lịch vận hành": "Operations schedule",
  "Suất hôm nay": "Today's showtimes",
  "Thống kê suất chiếu hôm nay": "Today's showtime metrics",
  "Theo dõi đơn, tình trạng thanh toán và hoàn tiền.": "Track bookings, payments, and refunds.",
  "Nhập hoặc dán mã QR 8 ký tự. Không cần camera.": "Enter or paste the eight-character ticket code. No camera needed.",
  "Kiểm tra vé điện tử": "Check an e-ticket",
  "Quy trình soát vé": "Ticket check-in steps",
  "Nhập mã và kiểm tra quyền tại rạp.": "Enter the code and verify cinema access.",
  "Kiểm tra thời gian, trạng thái suất chiếu và vé.": "Check the time, showtime status, and ticket status.",
  "Xác nhận kết quả trên màn hình trước khi cho khách vào rạp.": "Confirm the result on screen before admitting the guest.",
  "Tài khoản Staff/Manager hoạt động ngay sau khi tạo.": "Staff and Manager accounts are active immediately after creation.",
  "Người dùng": "Users",
  "Tạo nhân viên": "Create staff",
  "Reset nhân viên": "Reset staff",
  "Nghiệp vụ rạp": "Cinema operations",
  "Điều hướng chính": "Main navigation",
  "Đến nội dung chính": "Skip to main content",
  "Tiến trình đặt vé": "Booking progress",
  "Quản trị viên": "Admin",
  "Quản lý rạp": "Cinema manager",
  "Nhân viên": "Staff",
  "Khách hàng": "Customer",
  "Menu": "Menu",
  "Menu tài khoản": "Account menu",
  "Tài khoản": "Account",
  "Hồ sơ cá nhân": "Personal profile",
  "Quản lý hồ sơ và bảo mật.": "Manage your profile and security.",
  "Ảnh đại diện": "Profile picture",
  "Chọn ảnh": "Choose photo",
  "Xóa ảnh": "Remove photo",
  "Thông tin cá nhân": "Personal information",
  "Họ và tên": "Full name",
  "Lưu thay đổi": "Save changes",
  "Đã lưu hồ sơ.": "Profile saved.",
  "JPG, PNG hoặc WebP · tối đa 2 MB.": "JPG, PNG or WebP · up to 2 MB.",
  "Ảnh hiển thị trong phiên trình duyệt này.": "Your photo appears in this browser session.",
  "Vui lòng chọn ảnh JPG, PNG hoặc WebP không quá 2 MB.": "Choose a JPG, PNG or WebP photo up to 2 MB.",
  "Không thể đọc ảnh. Vui lòng thử lại.": "Could not read the photo. Try again.",
  "Tìm phim": "Search movies",
  "Tên phim": "Movie title",
  "Tìm tên phim...": "Search by movie title...",
  "Thể loại phim": "Movie genre",
  "Đang tải thể loại…": "Loading genres…",
  "Chưa tải được thể loại": "Could not load genres",
  "Thể loại không có trong danh sách": "Genre unavailable",
  "Đang tìm gợi ý…": "Loading suggestions…",
  "Gợi ý phim": "Movie suggestions",
  "Không có gợi ý.": "No suggestions.",
  "Chưa tải được gợi ý. Bạn vẫn có thể tìm phim.": "Could not load suggestions. You can still search.",
  "Kết quả tìm phim": "Movie search results",
  "Phân trang": "Pagination",
  "Phân trang suất chiếu": "Showtime pagination",
  "Trang trước": "Previous",
  "Trang sau": "Next",
  "Trang": "Page",
  "Đang tải suất chiếu…": "Loading showtimes…",
  "Đang tải rạp…": "Loading cinemas…",
  "Đang tải ngày…": "Loading dates…",
  "Đang tải phim…": "Loading movies…",
  "Đang tải dữ liệu…": "Loading data…",
  "Không tìm thấy trang": "Page not found",
  "Chưa tải được dữ liệu": "Could not load data",
  "Đường dẫn này không có nội dung.": "This page has no content.",
  "Thử tải lại trang sau ít phút.": "Please try reloading in a moment.",
  "Bạn không có quyền truy cập màn hình này.": "You do not have permission to access this screen.",
  "Thử lại": "Retry",
  "Không tải được dữ liệu đặt vé.": "Could not load booking data.",
  "Hiện mật khẩu": "Show password",
  "Ẩn mật khẩu": "Hide password",
  "Họ tên": "Full name",
  "Email": "Email",
  "Phim": "Movies",
  "Phim trước": "Previous movie",
  "Phim tiếp theo": "Next movie",
  "Xem phim": "View movie",
  "Phim nổi bật đang chiếu": "Featured now showing movies",
  "Tìm phim trong trang này": "Filter movies on this page",
  "Kiểm tra vé": "Check ticket",
  "Mã vé": "Ticket code",
  "Tạo tài khoản": "Create account",
  "Mật khẩu ban đầu": "Initial password",
  "Vai trò": "Role",
  "Trạng thái": "Status",
  "Tất cả": "All",
  "Nháp": "Draft",
  "Đang bán": "On sale",
  "Đã kết thúc": "Ended",
  "Lọc suất": "Filter showtimes",
  "Khán giả": "Attendees",
  "Lý do hủy": "Cancellation reason",
  "Đơn": "Booking",
  "Ngôn ngữ": "Language",
  "Giao diện tối": "Dark theme",
  "Giao diện sáng": "Light theme",
  "Thao tác": "Actions",
  "Sửa": "Edit",
  "Xóa": "Delete",
  "Hủy": "Cancel",
  "Đóng": "Close",
};

const patternEscape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phrasePattern = new RegExp(
  "(?<![\\p{L}\\p{N}])(?:" +
    Object.keys(translations)
      .sort((a, b) => b.length - a.length)
      .map(patternEscape)
      .join("|") +
    ")(?![\\p{L}\\p{N}])",
  "gu",
);

const translationNodes = new WeakMap();
const translationAttrs = new WeakMap();
const ATTRS = ["aria-label", "placeholder", "title", "alt"];
const ATTR_SELECTOR = ATTRS.map(name => `[${name}]`).join(",");
const SKIP_SELECTOR = "script,style,textarea,svg,code,[data-no-translate]";

function readStoredLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

function writeStoredLanguage(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {}
}

let currentLanguage = readStoredLanguage();
let observer = null;
let observedBody = null;
const listeners = new Set();

export function getLanguage() {
  return currentLanguage;
}

export function translateText(text, lang = currentLanguage) {
  if (lang !== "en" || !text || !text.trim()) return text;
  const trimmed = text.trim();
  if (Object.prototype.hasOwnProperty.call(translations, trimmed)) {
    return text.replace(trimmed, translations[trimmed]);
  }
  return text.replace(phrasePattern, match => translations[match]);
}

function translateNode(node, lang) {
  if (!node.parentElement || node.parentElement.closest(SKIP_SELECTOR)) return;
  const previous = translationNodes.get(node);
  const raw = previous && node.nodeValue === previous.last ? previous.original : node.nodeValue;
  const next = translateText(raw, lang);
  if (next !== raw) translationNodes.set(node, { original: raw, last: next });
  else translationNodes.delete(node);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateAttributes(element, lang, names = ATTRS) {
  if (element.closest(SKIP_SELECTOR)) return;
  const attrs = translationAttrs.get(element) ?? {};
  for (const name of names) {
    const value = element.getAttribute(name);
    const previous = attrs[name];
    const raw = previous && value === previous.last ? previous.original : value;
    const next = translateText(raw, lang);
    if (next !== raw) attrs[name] = { original: raw, last: next };
    else delete attrs[name];
    if (value !== next) element.setAttribute(name, next);
  }
  if (Object.keys(attrs).length) translationAttrs.set(element, attrs);
  else translationAttrs.delete(element);
}

function translateSubtree(root, lang) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateNode(root, lang);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE || root.closest(SKIP_SELECTOR)) return;
  translateAttributes(root, lang);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateNode(node, lang);
  for (const element of root.querySelectorAll(ATTR_SELECTOR)) translateAttributes(element, lang);
}

export function translateUI(lang = currentLanguage) {
  if (typeof document === "undefined" || !document.body) return;
  translateSubtree(document.body, lang);
  observer?.takeRecords();
}

function translateMutations(records) {
  if (currentLanguage !== "en") return;
  const added = new Set();
  const text = new Set();
  const attributes = new Map();
  for (const record of records) {
    if (record.type === "childList") {
      for (const node of record.addedNodes) added.add(node);
    } else if (record.type === "characterData") {
      text.add(record.target);
    } else {
      if (!attributes.has(record.target)) attributes.set(record.target, new Set());
      attributes.get(record.target).add(record.attributeName);
    }
  }
  function isInsideAddedSubtree(node) {
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (added.has(parent)) return true;
    }
    return false;
  }
  for (const node of added) {
    if (observedBody.contains(node) && !isInsideAddedSubtree(node)) translateSubtree(node, "en");
  }
  for (const node of text) {
    if (observedBody.contains(node) && !added.has(node) && !isInsideAddedSubtree(node)) translateNode(node, "en");
  }
  for (const [element, names] of attributes) {
    if (observedBody.contains(element) && !added.has(element) && !isInsideAddedSubtree(element)) {
      translateAttributes(element, "en", names);
    }
  }
  // Ignore mutation records created by these synchronous translation writes.
  observer.takeRecords();
}

export function setLanguage(next) {
  const normalized = next === "en" ? "en" : "vi";
  currentLanguage = normalized;
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalized;
  }
  writeStoredLanguage(normalized);
  translateUI(normalized);
  for (const listener of listeners) listener(normalized);
}

export function initI18n() {
  if (typeof document === "undefined" || !document.body || observedBody === document.body) return;
  currentLanguage = readStoredLanguage();
  document.documentElement.lang = currentLanguage;
  observedBody = document.body;
  if (typeof MutationObserver !== "undefined") {
    observer?.disconnect();
    observer = new MutationObserver(translateMutations);
    observer.observe(observedBody, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ATTRS,
    });
  }
  if (currentLanguage === "en") translateUI("en");
}

export function useLanguage() {
  const [language, setState] = useState(() => currentLanguage);
  useEffect(() => {
    listeners.add(setState);
    initI18n();
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return { language, setLanguage };
}
