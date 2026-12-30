import { useLanguage } from "../lib/i18n.js";
import { CinemaShell } from "./cinema-shell.jsx";
import { createBrowserRouter, isRouteErrorResponse, Link, Navigate, Outlet, redirect, useRouteError } from "react-router";
import { useSession } from "./providers.jsx";
import { loadMovies } from "../features/catalog/home-loader.js";

// N4 ships the route manifest separately. Keep its pages lazy and omit links
// when building the shared SPA without the manifest.
const manifests = import.meta.glob("../features/checkout/booking-routes.js", { eager: true });
const bookingRoutes = manifests["../features/checkout/booking-routes.js"]?.bookingRoutes ?? [];
const hasRoute = path => bookingRoutes.some(route => route.path === path);

function Layout() {
  return <CinemaShell hasRoute={hasRoute}><Outlet /></CinemaShell>;
}

function RequireSession({ roles }) {
  const { t } = useLanguage();
  const session = useSession();
  if (!session.ready) return <p role="status">{t("Đang kiểm tra phiên…")}</p>;
  if (!session.user) return session.logoutRedirect ? null : <Navigate to="/login" replace />;
  if (roles && !roles.includes(session.user.role)) return <p role="alert">{t("Bạn không có quyền truy cập màn hình này.")}</p>;
  return <Outlet />;
}

const auth = name => async () => ({ Component: (await import("../features/auth/pages.jsx"))[name] });
const admin = name => async () => ({ Component: (await import("../features/admin/pages.jsx"))[name] });

function RouteLoading() {
  const { t } = useLanguage();
  return <main className="container" aria-busy="true">{t("Đang tải phim…")}</main>;
}

function RouteError() {
  const { t } = useLanguage();
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="container">
      <h1>{missing ? t("Không tìm thấy trang") : t("Chưa tải được dữ liệu")}</h1>
      <p>{missing ? t("Đường dẫn này không có nội dung.") : t("Thử tải lại trang sau ít phút.")}</p>
      <Link to="/">{t("Về danh sách phim")}</Link>
    </main>
  );
}

export const router = createBrowserRouter([{
  path: "/",
  Component: Layout,
  ErrorBoundary: RouteError,
  HydrateFallback: RouteLoading,
  children: [
    { index: true, loader: loadMovies, lazy: { Component: async () => (await import("../features/catalog/pages.jsx")).MoviesPage } },
    { path: "schedule", lazy: async () => { const module = await import("../features/catalog/schedule-page.jsx"); return { loader: module.loadSchedule, Component: module.SchedulePage }; } },
    { path: "book", lazy: async () => ({ Component: (await import("../features/catalog/book-page.jsx")).BookPage }) },
    { path: "book/:movieId", lazy: async () => ({ Component: (await import("../features/catalog/book-page.jsx")).BookPage }) },
    { path: "cinema", lazy: async () => ({ Component: (await import("../features/catalog/schedule.jsx")).CinemasPage }) },
    { path: "cinemas", loader: ({ request }) => redirect("/cinema" + new URL(request.url).search) },
    { path: "movies/:movieId",
      shouldRevalidate: ({ currentParams, nextParams }) => currentParams.movieId !== nextParams.movieId,
      lazy: async () => { const module = await import("../features/catalog/movie-page.jsx"); return { loader: module.loadMovie, Component: module.MoviePage }; } },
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
      { path: "operations/check-in", lazy: async () => {
        const { CheckInPage, checkInAction } = await import("../features/operations/check-in.jsx");
        return { Component: CheckInPage, action: checkInAction };
      } },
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
          { path: "admin/comments", lazy: async () => ({ Component: (await import("../features/admin/comments.jsx")).AdminComments }) },
        ] },
      ] },
    ] },
    { path: "*", loader: () => { throw new Response(null, { status: 404 }); } },
  ],
}]);
