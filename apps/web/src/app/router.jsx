import { createBrowserRouter, isRouteErrorResponse, Link, Navigate, Outlet, useRouteError } from "react-router";
import { useSession } from "./providers.jsx";
import { Button } from "../components/ui/button.jsx";

// N4 ships the route manifest separately. Keep its pages lazy and omit links
// when building the shared SPA without the manifest.
const manifests = import.meta.glob("../features/checkout/booking-routes.js", { eager: true });
const bookingRoutes = manifests["../features/checkout/booking-routes.js"]?.bookingRoutes ?? [];
const hasRoute = path => bookingRoutes.some(route => route.path === path);

function Layout() {
  const session = useSession();
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <header><nav className="container site-nav" aria-label="Điều hướng chính"><Link to="/">Cinema</Link>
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
      </nav></header>
      {import.meta.env.VITE_DATA_SOURCE === "mock" && <div className="mock-banner" role="note">Dữ liệu mô phỏng · Không dùng vé hoặc tài khoản thật</div>}
      {session.logoutStatus === "pending" && <p className="container" role="status">Đang đăng xuất…</p>}
      {session.ready && session.logoutStatus === "failed" && <div className="container">
        <p role="alert">Đã xóa phiên trên thiết bị, nhưng chưa xác nhận đăng xuất với máy chủ.</p>
        <Button variant="outline" onClick={session.signOut}>Thử lại đăng xuất</Button>
      </div>}
      <main id="main-content" tabIndex={-1} className="container"><Outlet /></main>
    </>
  );
}

function RequireSession({ roles }) {
  const session = useSession();
  if (!session.ready) return <p role="status">Đang kiểm tra phiên…</p>;
  if (!session.user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(session.user.role)) return <p role="alert">Bạn không có quyền truy cập màn hình này.</p>;
  return <Outlet />;
}

const auth = name => async () => ({ Component: (await import("../features/auth/pages.jsx"))[name] });
const admin = name => async () => ({ Component: (await import("../features/admin/pages.jsx"))[name] });

function RouteError() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="container">
      <h1>{missing ? "Không tìm thấy trang" : "Chưa tải được dữ liệu"}</h1>
      <p>{missing ? "Đường dẫn này không có nội dung." : "Thử tải lại trang sau ít phút."}</p>
      <Link to="/">Về danh sách phim</Link>
    </main>
  );
}

export const router = createBrowserRouter([{
  path: "/",
  Component: Layout,
  ErrorBoundary: RouteError,
  HydrateFallback: () => <main className="container" aria-busy="true">Đang tải phim…</main>,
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
