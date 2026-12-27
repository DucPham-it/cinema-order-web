// N5 can spread these children into the main Data Router.
export const bookingRoutes = [
  {
    path: "checkout",
    lazy: async () => ({ Component: (await import("./checkout-page.jsx")).CheckoutPage }),
    children: [{ path: "payment", element: null }, { path: "ticket", element: null }],
  },
  { path: "lookup", lazy: async () => ({ Component: (await import("../lookup/booking-lookup-page.jsx")).LookupPage }) },
  { path: "me/bookings", lazy: async () => ({ Component: (await import("../bookings/booking-pages.jsx")).BookingHistoryPage }) },
  { path: "me/bookings/:bookingId", lazy: async () => ({ Component: (await import("../bookings/booking-pages.jsx")).BookingDetailPage }) },
];
