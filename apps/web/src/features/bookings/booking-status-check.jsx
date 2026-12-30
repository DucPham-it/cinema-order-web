import { useLanguage } from "../../lib/i18n.js";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { fetchBookingDetails } from "./booking-api.js";

// Guest lookup allows 10 requests/minute per IP. Leave room for manual lookups.
const delays = [1500, 3000, 6000, 12000, 15000, 20000, 30000, 60000];

export function BookingStatusCheck({ booking, code, showtimeId, onResolved }) {
  const { t } = useLanguage();
  const session = useSession();
  const client = useQueryClient();
  const cancelling = booking.status === "cancellation_pending";
  const query = useQuery({
    queryKey: ["booking-status", session.version, booking.id, booking.status],
    queryFn: ({ signal }) => fetchBookingDetails(booking.id, code, signal),
    // Cancellation already returned a fresh status; payment needs an immediate read.
    initialData: cancelling ? booking : undefined,
    staleTime: Infinity,
    gcTime: 0,
    retry: (count, error) => {
      if (count >= 2) return false;
      const status = error.response?.status;
      return status === 429 || !status || status === 502 || status === 503 || status === 504;
    },
    retryDelay: (_, error) => {
      if (error.response?.status === 429) {
        const seconds = Number(error.response?.headers?.["retry-after"]);
        return seconds > 0 ? seconds * 1000 : 60_000;
      }
      return 3000;
    },
    refetchInterval: ({ state }) => {
      if (state.error || state.data?.status !== booking.status) return false;
      return delays[state.dataUpdateCount - (cancelling ? 0 : 1)] ?? false;
    },
  });

  useEffect(() => {
    if (!query.data?.status || query.data.status === booking.status || !session.isCurrent(session.version)) return;
    onResolved(query.data);
    void client.invalidateQueries({ queryKey: ["seatmap", showtimeId] });
    void client.invalidateQueries({ queryKey: ["customer-bookings"] });
  }, [query.data, booking.status, session, onResolved, client, showtimeId]);

  return <>
    {query.isError && <p role="alert" className="field-error">{t(requestMessage(query.error))}</p>}
    {query.isFetching && query.failureReason?.response?.status === 429 &&
      <p role="status">{t("Máy chủ đang giới hạn tra cứu. Hệ thống sẽ tự kiểm tra lại.")}</p>}
    <Button type="button" variant="outline" disabled={query.isFetching}
      onClick={() => query.refetch({ cancelRefetch: false })}>{t("Kiểm tra trạng thái")}</Button>
  </>;
}
