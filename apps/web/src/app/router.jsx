import { createBrowserRouter, isRouteErrorResponse, Link, Navigate, Outlet, useRouteError, useSearchParams } from "react-router";
import { useSession } from "./providers.jsx";
import { Button } from "../components/ui/button.jsx";
import { MovieSearch } from "../features/catalog/pages.jsx";

// N4 ships the route manifest separately. Keep its pages lazy and omit links
// when building the shared SPA without the manifest.
const manifests = import.meta.glob("../features/checkout/booking-routes.js", { eager: true });
const bookingRoutes = manifests["../features/checkout/booking-routes.js"]?.bookingRoutes ?? [];
const hasRoute = path => bookingRoutes.some(route => route.path === path);

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2.5" />
        <path d="M7 4v16M17 4v16M2 9h5M17 9h5M2 15h5M17 15h5" />
      </svg>
    </span>
  );
}

function SiteFooter() {
  return (
    <footer id="cinema-footer" className="cinema-footer">
      <div className="cinema-footer-top">
        <div>
          <div className="cinema-footer-brand-tab">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#161619]/30 text-white" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2.5" />
                  <path d="M7 4v16M17 4v16M2 9h5M17 9h5M2 15h5M17 15h5" />
                </svg>
              </span>
              <div>
                <p className="m-0 text-lg font-extrabold tracking-tight text-white">CineFilm</p>
                <p className="m-0 text-xs font-medium text-white/90">Đặt vé nhanh · Trải nghiệm điện ảnh đỉnh cao</p>
              </div>
            </div>
          </div>
          <div className="cinema-footer-brand-copy">
            <p className="m-0">
              Hệ thống rạp chiếu phim trực tuyến mang đến lịch chiếu cập nhật liên tục, chọn ghế theo thời gian thực,
              combo bắp nước tiện lợi và vé điện tử QR soát vé nhanh tại rạp.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-[#E2E8F0]">
              <span className="rounded-md bg-white/6 px-2.5 py-1.5 border border-white/10">Hotline hỗ trợ: 1900 2026</span>
              <span className="rounded-md bg-white/6 px-2.5 py-1.5 border border-white/10">Mở cửa: 08:00 – 23:30</span>
            </div>
          </div>
        </div>

        <div className="cinema-footer-cols">
          <div>
            <p className="cinema-footer-col-title">Khám phá</p>
            <ul className="cinema-footer-links">
              <li><Link to="/">Danh sách phim</Link></li>
              <li><a href="/#movie-catalog">Phim đang chiếu</a></li>
              <li><a href="/#cinema-formats">Phòng chiếu IMAX &amp; 3D</a></li>
              <li><a href="/#cinema-offers">Combo &amp; Ưu đãi</a></li>
            </ul>
          </div>
          <div>
            <p className="cinema-footer-col-title">Khách hàng</p>
            <ul className="cinema-footer-links">
              <li><a href="/#booking-steps">Hướng dẫn đặt vé</a></li>
              {hasRoute("lookup") && <li><Link to="/lookup">Kiểm tra mã đặt chỗ</Link></li>}
              <li><a href="/#cinema-join">Quyền lợi thành viên</a></li>
              <li><a href="/#cinema-footer">Liên hệ rạp</a></li>
            </ul>
          </div>
          <div>
            <p className="cinema-footer-col-title">Chính sách</p>
            <ul className="cinema-footer-links">
              <li><a href="/#cinema-footer">Điều khoản sử dụng</a></li>
              <li><a href="/#cinema-footer">Chính sách bảo mật</a></li>
              <li><a href="/#cinema-footer">Quy định hủy &amp; hoàn vé</a></li>
              <li><a href="/#cinema-footer">Hỗ trợ soát vé QR</a></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="cinema-footer-bottom">
        <div className="container flex flex-wrap items-center justify-between gap-2">
          <p className="m-0">© 2026 CineFilm. Mọi quyền được bảo lưu.</p>
          <p className="m-0 text-xs text-[#A3AAB8]">Hỗ trợ 2D · 3D · IMAX · Vé điện tử QR</p>
        </div>
        <div className="cinema-footer-accent-corner" aria-hidden="true" />
      </div>
    </footer>
  );
}

function Layout() {
  const session = useSession();
  const [searchParams] = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim();
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <header>
        <nav className="container site-nav" aria-label="Điều hướng chính">
          <Link to="/" className="brand-link">
            <BrandMark />
            <span>CineFilm</span>
          </Link>
          <MovieSearch key={q} initial={q} />
          <div className="nav-links">
            {hasRoute("lookup") && <Link to="/lookup">Tra cứu đặt chỗ</Link>}
            {session.ready && session.user?.role === "customer" && hasRoute("me/bookings") && <Link to="/me/bookings">Vé của tôi</Link>}
            {!session.ready ? <span className="session-loading" role="status">Đang kiểm tra phiên…</span> : session.user ? <>
              <Link to="/profile">Hồ sơ</Link><Link to="/account/password">Đổi mật khẩu</Link>
              {session.user.role === "admin" && <><Link to="/admin/users/new">Tạo nhân viên</Link><Link to="/admin/users/password">Reset nhân viên</Link></>}
              {["admin", "staff", "manager"].includes(session.user.role) && <><Link to="/operations/showtimes">Vận hành</Link><Link to="/operations/check-in">Soát vé</Link></>}
              <Button variant="outline" onClick={session.signOut}>Đăng xuất</Button>
            </> : <><Link to="/login">Đăng nhập</Link><Link to="/register">Đăng ký</Link></>}
          </div>
        </nav>
      </header>
      {import.meta.env.VITE_DATA_SOURCE === "mock" && <div className="mock-banner" role="note">Dữ liệu mô phỏng · Không dùng vé hoặc tài khoản thật</div>}
      {session.logoutStatus === "pending" && <p className="container mt-3 text-sm text-[#B8BECB]" role="status">Đang đăng xuất…</p>}
      {session.ready && session.logoutStatus === "failed" && <div className="container mt-3 panel space-y-2">
        <p role="alert" className="field-error m-0">Đã xóa phiên trên thiết bị, nhưng chưa xác nhận đăng xuất với máy chủ.</p>
        <Button variant="outline" onClick={session.signOut}>Thử lại đăng xuất</Button>
      </div>}
      <main id="main-content" tabIndex={-1} className="container"><Outlet /></main>
      <SiteFooter />
    </>
  );
}

function RequireSession({ roles }) {
  const session = useSession();
  if (!session.ready) return <p role="status">Đang kiểm tra phiên…</p>;
  if (!session.user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(session.user.role)) return <p role="alert" className="field-error">Bạn không có quyền truy cập màn hình này.</p>;
  return <Outlet />;
}

const auth = name => async () => ({ Component: (await import("../features/auth/pages.jsx"))[name] });
const admin = name => async () => ({ Component: (await import("../features/admin/pages.jsx"))[name] });

function RouteError() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="container">
      <section className="panel form-panel text-center space-y-4">
        <p className="cinema-eyebrow justify-center"><span className="cinema-eyebrow-dot" />{missing ? "404" : "Lỗi hệ thống"}</p>
        <h1>{missing ? "Không tìm thấy trang" : "Chưa tải được dữ liệu"}</h1>
        <p className="text-[#B8BECB]">{missing ? "Đường dẫn này không có nội dung." : "Thử tải lại trang sau ít phút."}</p>
        <div>
          <Button asChild><Link to="/">Về danh sách phim</Link></Button>
        </div>
      </section>
    </main>
  );
}

export const router = createBrowserRouter([{
  path: "/",
  Component: Layout,
  ErrorBoundary: RouteError,
  HydrateFallback: () => <main className="container" aria-busy="true"><p className="text-[#B8BECB]">Đang tải phim…</p></main>,
  children: [
    { index: true, lazy: async () => { const module = await import("../features/catalog/pages.jsx"); return { loader: module.loadMovies, Component: module.MoviesPage }; } },
    { path: "movies/:movieId", lazy: async () => { const module = await import("../features/catalog/pages.jsx"); return { loader: module.loadMovie, Component: module.MoviePage }; } },
    { path: "login", lazy: auth("LoginPage") },
    { path: "register", lazy: auth("RegisterPage") },
    { path: "verify-email", lazy: auth("VerifyPage") },
    { path: "resend-verification", lazy: auth("ResendVerificationPage") },
    { path: "forgot-password", lazy: auth("ForgotPasswordPage") },
    { path: "reset-password", lazy: auth("ResetPasswordPage") },
    ...bookingRoutes,
    { path: "showtimes/:showtimeId/seats", lazy: async () => {
      const { SeatMapPage } = await import("../features/seatmap/page.jsx");
      return { Component: () => <SeatMapPage checkoutEnabled={hasRoute("checkout")} /> };
    } },
    { Component: RequireSession, children: [
      { path: "profile", lazy: auth("ProfilePage") },
      { path: "account/password", lazy: auth("PasswordPage") },
    ] },
    { Component: () => <RequireSession roles={["admin"]} />, children: [
      { path: "admin/users/new", lazy: admin("StaffCreatePage") },
      { path: "admin/users/password", lazy: admin("StaffPasswordPage") },
    ] },
    { Component: () => <RequireSession roles={["admin", "staff", "manager"]} />, children: [
      { path: "operations/check-in", lazy: async () => ({ Component: (await import("../features/operations/check-in.jsx")).CheckInPage }) },
    ] },
    { Component: () => <RequireSession roles={["admin", "staff", "manager"]} />, children: [
      { lazy: async () => ({ Component: (await import("../features/operations/shared.jsx")).Workspace }), children: [
        { path: "operations/showtimes", lazy: async () => ({ Component: (await import("../features/operations/showtimes.jsx")).Showtimes }) },
        { Component: () => <RequireSession roles={["admin", "manager"]} />, children: [
          { path: "operations/bookings", lazy: async () => ({ Component: (await import("../features/operations/bookings.jsx")).OperationsBookings }) },
          { path: "operations/reports", lazy: async () => ({ Component: (await import("../features/operations/reports.jsx")).SalesReport }) },
        ] },
        { Component: () => <RequireSession roles={["admin"]} />, children: [
          { path: "admin/catalog", lazy: async () => ({ Component: (await import("../features/admin/catalog.jsx")).CatalogAdmin }) },
        ] },
      ] },
    ] },
    { path: "*", loader: () => { throw new Response(null, { status: 404 }); } },
  ],
}]);
