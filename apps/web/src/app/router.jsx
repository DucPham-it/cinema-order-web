import { CinemaShell } from "./cinema-shell.jsx";
import { createBrowserRouter, isRouteErrorResponse, Link, Navigate, Outlet, useRouteError } from "react-router";
import { useSession } from "./providers.jsx";
import { Button } from "../components/ui/button.jsx";

// N4 ships the route manifest separately. Keep its pages lazy and omit links
// when building the shared SPA without the manifest.
const manifests = import.meta.glob("../features/checkout/booking-routes.js", { eager: true });
const bookingRoutes = manifests["../features/checkout/booking-routes.js"]?.bookingRoutes ?? [];
const hasRoute = path => bookingRoutes.some(route => route.path === path);

function SiteFooter() {
  return (
    <footer id="cinema-footer" className="cinema-footer">
      <div className="container cinema-footer-inner">
        <div className="cinema-footer-brand">
          <span>✦ CINEFILM</span>
          <small>MOVIES UNDER THE STARS</small>
        </div>
        <div>
          <strong className="text-[#FFFAF5]">CineFilm Cinema</strong>
          <p className="m-0 text-xs text-[#E8DCCD]">
            Trải nghiệm điện ảnh, theo cách của bạn · Hỗ trợ 2D · 3D · IMAX · Vé điện tử QR.
          </p>
        </div>
        <div className="cinema-footer-links">
          <Link to="/">Danh sách phim</Link>
          {hasRoute("lookup") && <Link to="/lookup">Tra cứu vé</Link>}
          <a href="/#cinema-formats">Phòng chiếu</a>
          <a href="/#cinema-offers">Combo</a>
          <span className="text-xs text-[#D8CBBF]">© 2026 CineFilm</span>
        </div>
      </div>
    </footer>
  );
}

function Layout() {
  return <CinemaShell hasRoute={hasRoute} footer={<SiteFooter />}><Outlet /></CinemaShell>;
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
        <p className="text-[#645E69]">{missing ? "Đường dẫn này không có nội dung." : "Thử tải lại trang sau ít phút."}</p>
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
  HydrateFallback: () => <main className="container" aria-busy="true"><p className="text-[#645E69]">Đang tải phim…</p></main>,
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
          { path: "admin/users", lazy: async () => ({ Component: (await import("../features/admin/users.jsx")).AdminUsers }) },
          { path: "admin/catalog", lazy: async () => ({ Component: (await import("../features/admin/catalog.jsx")).CatalogAdmin }) },
        ] },
      ] },
    ] },
    { path: "*", loader: () => { throw new Response(null, { status: 404 }); } },
  ],
}]);
