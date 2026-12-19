import { createRoot } from "react-dom/client";
import { createHashRouter, Link, Outlet, RouterProvider } from "react-router";
import { AppProviders, useBooking } from "../src/app/providers.jsx";
import { SeatMapPage } from "../src/features/seatmap/page.jsx";
import { bookingRoutes } from "../src/features/checkout/booking-routes.js";
import "../src/styles.css";

function Layout() {
  const { hold } = useBooking();
  return <main className="container space-y-4">
    <p role="note" className="mock-banner">Dữ liệu mô phỏng</p>
    <nav className="flex flex-wrap gap-4" aria-label="Điều hướng thử nghiệm">
      <Link to="/lookup">Tra cứu</Link>
      <Link to="/me/bookings">Lịch sử</Link>
      {hold && <Link to="/checkout">Tiếp tục đặt vé</Link>}
    </nav>
    <Outlet />
  </main>;
}

// Test entry used by Playwright. The production SPA has no dependency on this file.
if (import.meta.env.DEV && import.meta.env.VITE_DATA_SOURCE === "mock") {
  const router = createHashRouter([{
    path: "/", Component: Layout, HydrateFallback: () => <p role="status">Đang tải…</p>,
    children: [{ path: "showtimes/:showtimeId/seats", Component: SeatMapPage }, ...bookingRoutes],
  }]);
  createRoot(document.getElementById("root")).render(<AppProviders><RouterProvider router={router} /></AppProviders>);
}
