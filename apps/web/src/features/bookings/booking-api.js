import { api } from "../../api/client.js";

export const guestBookingRequestConfig = code => ({ skipAuth: true, headers: { "X-Booking-Code": code } });
export const fetchBookingDetails = async (id, code, signal) => {
  const response = code
    ? await api.post("/bookings/lookup", { bookingCode: code }, { skipAuth: true, signal })
    : await api.get("/bookings/" + encodeURIComponent(id), { signal });
  return response.data.data;
};
