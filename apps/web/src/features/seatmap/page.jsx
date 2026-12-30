import { useLanguage } from "../../lib/i18n.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useBooking, useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { requestMessage } from "../../components/form.jsx";
import { BookingHeading } from "../../components/booking-timeline.jsx";
import { BookingPair, displayPrice, SeatPriceLines, ShowtimeRows } from "../bookings/booking-summary.jsx";
import { useBookingShowtime } from "../bookings/booking-showtime.js";
import { useSeatWebSocket } from "./use-seat-websocket.js";

const HOLD_DURATION_MS = 5 * 60 * 1000;

const connectionLabels = {
  live: "Cập nhật trực tiếp",
  reconnecting: "Đang kết nối lại",
};

export function SeatMapPage({ checkoutEnabled = false }) {
  const { showtimeId } = useParams();
  return <SeatMap key={showtimeId} showtimeId={showtimeId} checkoutEnabled={checkoutEnabled} />;
}

function sameSeats(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length && expected.every(id => actual.includes(id));
}

function validHoldResponse(data, showtimeId, requested, hold, user) {
  if (typeof data?.id !== "string" || !data.id.trim() || data.showtimeId !== showtimeId ||
      !sameSeats(data.seatIds, requested) || !Number.isSafeInteger(data.version) || data.version < 1 ||
      typeof data.expiresAt !== "string" || !Number.isFinite(Date.parse(data.expiresAt))) return false;
  if (!hold) return !!user || (typeof data.holdToken === "string" && !!data.holdToken.trim());
  // A no-op may keep the version. A seat change never extends the hold.
  return data.id === hold.id && Date.parse(data.expiresAt) === Date.parse(hold.expiresAt) &&
    (data.version > hold.version || (data.version === hold.version && sameSeats(hold.seatIds, requested)));
}

function SeatMap({ showtimeId, checkoutEnabled }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const booking = useBooking(showtimeId);
  const session = useSession();
  const { user } = session;
  const change = booking.change;
  const hold = change?.hold ?? booking.hold;
  const [selected, setSelected] = useState(change?.seatIds ?? hold?.seatIds ?? []);
  const [selectionDeadline, setSelectionDeadline] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const attempt = useRef(null);
  const mutation = useRef(null);
  const previousHold = useRef(null);
  useLayoutEffect(() => {
    const previous = previousHold.current;
    previousHold.current = hold;
    if (!previous || previous === hold) return;
    const expired = !hold && Date.parse(previous.expiresAt) <= Date.now();
    // Another flow can replace the hold without unmounting this SeatMap.
    // Detach the old PATCH before its result can overwrite the new handoff.
    if (expired || mutation.current) {
      mutation.current?.abort();
      mutation.current = null;
      setPending(false);
      attempt.current = null;
      setSelectionDeadline(null);
      setSelected(change?.seatIds ?? hold?.seatIds ?? []);
      setError(expired ? "Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại." : "");
    }
  }, [hold, change]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; mutation.current?.abort(); };
  }, []);
  useEffect(() => {
    // A stale request can outlive logout. Release its UI lock even if the server never responds.
    mutation.current?.abort();
    mutation.current = null;
    attempt.current = null;
    setPending(false);
    setSelected(change?.seatIds ?? hold?.seatIds ?? []);
    setSelectionDeadline(null);
    setError("");
  }, [session.version]);
  const stock = useQuery({ queryKey: ["seatmap", showtimeId],
    queryFn: async ({ signal }) => (await api.get(`/showtimes/${showtimeId}/seats`, { signal, skipAuth: true })).data.data,
    // Returning from checkout or cancellation can leave an available seat in cache.
    refetchOnMount: "always",
    refetchInterval: 3000,
  });
  const connection = useSeatWebSocket(showtimeId);
  const { detail, movieTitle, cinemaName } = useBookingShowtime(showtimeId);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = hold ? Math.max(0, Math.ceil((new Date(hold.expiresAt).getTime() - now) / 1000)) : null;
  const displayRemaining = hold
    ? remaining
    : selectionDeadline !== null
      ? Math.max(0, Math.ceil((selectionDeadline - now) / 1000))
      : null;
  useEffect(() => {
    if (hold || selected.length === 0) {
      if (selectionDeadline !== null) setSelectionDeadline(null);
      return;
    }
    if (pending || mutation.current || attempt.current) return;
    if (selectionDeadline !== null && now >= selectionDeadline) {
      setSelectionDeadline(null);
      setSelected([]);
      setError("Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.");
    }
  }, [hold, selected.length, pending, selectionDeadline, now]);
  const seats = stock.isFetchedAfterMount && !stock.isError ? stock.data?.seats : undefined;
  function selectable(seat) {
    return seat.status === "available" || (seat.status === "held" && remaining > 0 && hold.seatIds.includes(seat.id));
  }
  // An ambiguous POST may itself have put these seats on hold. Only allow
  // replay of that exact operation until the user changes their selection.
  function validSelection(id) {
    const seat = seats?.find(item => item.id === id);
    return seat && (selectable(seat) || (seat.status === "held" && attempt.current?.seatIds.includes(id)));
  }
  useEffect(() => {
    if (pending || change || !seats) return;
    const valid = selected.filter(validSelection);
    if (valid.length !== selected.length) {
      attempt.current = null;
      setSelected(valid.filter(id => selectable(seats.find(seat => seat.id === id))));
      setError("Một số ghế không còn trống. Vui lòng kiểm tra lại lựa chọn.");
    }
  }, [seats, selected, pending, change, hold, remaining > 0]);

  function toggle(id) {
    attempt.current = null;
    setError("");
    const next = selected.includes(id)
      ? selected.filter(item => item !== id)
      : selected.length < 8 ? [...selected, id] : selected;
    setSelected(next);
    if (!hold) {
      if (next.length > 0 && selectionDeadline === null) {
        const startedAt = Date.now();
        setSelectionDeadline(startedAt + HOLD_DURATION_MS);
        setNow(startedAt);
      } else if (next.length === 0) {
        setSelectionDeadline(null);
      }
    }
  }
  async function save() {
    if (!session.ready || pending || mutation.current || !selected.length || (!change && !selected.every(validSelection))) return;
    if (hold && Date.parse(hold.expiresAt) <= Date.now()) {
      booking.dispatch({ type: "expired", hold });
      return;
    }
    if (canCheckout) {
      void navigate("/checkout", { state: { showtimeId } });
      return;
    }
    const version = session.version;
    const updating = !!hold;
    const fingerprint = updating ? null : JSON.stringify([version, showtimeId, [...selected].sort()]);
    const retryingPost = !updating && attempt.current?.fingerprint === fingerprint;
    if (!updating && !retryingPost && selectionDeadline !== null && Date.now() >= selectionDeadline) {
      attempt.current = null;
      setSelectionDeadline(null);
      setSelected([]);
      setNow(Date.now());
      setError("Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.");
      return;
    }
    const controller = new AbortController();
    mutation.current = controller;
    setPending(true); setError("");
    let postAttempt = null;
    function isCurrentRequest() {
      if (!mounted.current || controller.signal.aborted || !session.isCurrent(version)) return false;
      if (!updating || Date.parse(hold.expiresAt) > Date.now()) return true;
      booking.dispatch({ type: "expired", hold });
      return false;
    }
    try {
      const headers = {};
      if (updating) {
        if (!change) booking.dispatch({ type: "changingSeats", hold, seatIds: selected });
        if (!user && hold.holdToken) headers["X-Hold-Token"] = hold.holdToken;
      } else {
        // Keep the original key if a POST may have committed before the connection failed.
        if (!retryingPost) {
          attempt.current = { fingerprint, key: crypto.randomUUID(), seatIds: [...selected] };
        }
        postAttempt = attempt.current;
        headers["Idempotency-Key"] = postAttempt.key;
        if (!user) headers["X-Guest-Session"] = session.guestSession();
      }
      const result = updating
        ? await api.patch(`/holds/${hold.id}`, { seatIds: change?.seatIds ?? selected, expectedVersion: hold.version }, { headers, signal: controller.signal })
        : await api.post(`/showtimes/${showtimeId}/holds`, { seatIds: postAttempt.seatIds }, { headers, signal: controller.signal });
      if (!isCurrentRequest()) return;
      const data = result.data?.data;
      const requested = updating ? change?.seatIds ?? selected : postAttempt.seatIds;
      if (!validHoldResponse(data, showtimeId, requested, hold, user)) {
        // A malformed success can still mean the server committed the request.
        if (!updating) setError("Chưa xác nhận được kết quả. Hãy thử lại với cùng lựa chọn.");
        stock.refetch();
        return;
      }
      attempt.current = null;
      const next = updating ? { ...hold, seatIds: data.seatIds, version: data.version } : data;
      const nextDeadline = Date.parse(next.expiresAt);
      if (!Number.isFinite(nextDeadline) || nextDeadline <= Date.now()) {
        if (hold) booking.dispatch({ type: "expired", hold });
        setSelectionDeadline(null);
        setSelected([]);
        setError("Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.");
        return;
      }
      booking.dispatch({ type: "confirmed", hold: next });
      setSelectionDeadline(null);
      setSelected(next.seatIds); setNow(Date.now());
      stock.refetch();
      if (checkoutEnabled) void navigate("/checkout", { state: { showtimeId } });
    } catch (failure) {
      if (!isCurrentRequest()) return;
      const status = failure.response?.status;
      if (retryingPost && status === 429) {
        // The original POST may have succeeded. Preserve its key and seats for manual retry.
        setError(requestMessage(failure));
      } else if (!status || status === 408 || status >= 500) {
        if (!updating) setError("Chưa xác nhận được kết quả. Hãy thử lại với cùng lựa chọn.");
      } else {
        attempt.current = null;
        const code = failure.response?.data?.error?.code;
        const invalidHold = status === 404 ||
          (status === 409 && ["HOLD_EXPIRED", "HOLD_NOT_ACTIVE", "HOLD_VERSION_CONFLICT"].includes(code));
        if (updating && invalidHold) {
          booking.dispatch({ type: "expired", hold });
          setSelected([]);
          setError(code === "HOLD_VERSION_CONFLICT"
            ? "Phiên giữ ghế đã thay đổi. Dừng đổi ghế để tránh ghi đè. Vui lòng kiểm tra lại phiên đang giữ."
            : "Phiên giữ ghế đã hết hiệu lực. Vui lòng chọn lại ghế.");
        } else if (change && status !== 409) {
          // A failed retry (e.g. rate limiting) cannot establish the original outcome.
          setError(requestMessage(failure));
        } else {
          if (updating) booking.dispatch({ type: "confirmed", hold });
          if (status === 409 && code === "SEAT_UNAVAILABLE") {
            setError(updating
              ? "Ghế mới không còn trống. Bạn vẫn đang giữ các ghế trước đó."
              : "Ghế đã chọn không còn khả dụng. Vui lòng chọn ghế khác.");
          } else if (status === 409 && code === "ORPHAN_SEAT") {
            setError("Lựa chọn ghế chưa hợp lệ. Không để lại một ghế trống mới giữa các ghế trong cùng đoạn; ghế sát mép vẫn có thể chọn.");
          } else {
            setError(requestMessage(failure));
          }
          setSelected(updating ? hold.seatIds : []);
        }
      }
      stock.refetch();
    } finally {
      if (mutation.current === controller) {
        mutation.current = null;
        if (mounted.current) setPending(false);
      }
    }
  }
  if (!seats && !stock.isError) return <p role="status">{t("Đang tải sơ đồ ghế…")}</p>;
  if (stock.isError) return <p role="alert">{t(requestMessage(stock.error))} <Button onClick={() => stock.refetch()}>{t("Thử lại")}</Button></p>;
  const offsetX = seats.some(seat => seat.x === 0) ? 2 : 1;
  const offsetY = seats.some(seat => seat.y === 0) ? 1 : 0;
  const columns = Math.max(1, ...seats.map((seat, index) => (seat.x ?? seat.seatNumber ?? index + 1) + offsetX - 1));
  const rows = new Map(seats.map(seat => [seat.y, seat.rowLabel]));
  const selectedSeats = seats.filter(seat => selected.includes(seat.id)).map(seat => ({
    seatId: seat.id, seatLabel: seat.label ?? `${seat.rowLabel}${seat.seatNumber}`,
    seatKind: seat.kind, priceVnd: seat.priceVnd,
  }));
  const subtotal = selectedSeats.every(seat => seat.priceVnd != null)
    ? selectedSeats.reduce((total, seat) => total + seat.priceVnd, 0) : undefined;
  const operational = user && user.role !== "customer";
  const canCheckout = checkoutEnabled && session.ready && !operational && !pending && !change &&
    remaining > 0 && hold.id && Number.isInteger(hold.version) && (user || hold.holdToken) &&
    selected.length > 0 && sameSeats(hold.seatIds, selected);
  return <div className="booking-flow">
    <BookingHeading step={1} title={t("Chọn ghế")} description={t("Chọn tối đa 8 ghế. Thời hạn giữ ghế là 5 phút.")} />
    <div className="booking-seat-layout">
      <section className="panel">
        <div className="seat-panel-heading">
          <h2>{t("Sơ đồ phòng chiếu")}</h2>
          <p>{t("Giữ ghế: ")}<strong className="checkout-countdown">{displayRemaining === null ? "05:00" :
            `${String(Math.floor(displayRemaining / 60)).padStart(2, "0")}:${String(displayRemaining % 60).padStart(2, "0")}`}</strong></p>
        </div>
        {displayRemaining > 0 && <span role="status" className="sr-only">
          {t("Còn {time} giữ ghế", { time: `${Math.floor(displayRemaining / 60)}:${String(displayRemaining % 60).padStart(2, "0")}` })}
        </span>}
        {!seats.length ? <p>{t("Chưa có ghế cho suất này.")}</p> : <>
          <div className="screen" aria-hidden="true">{t("MÀN HÌNH")}</div>
          <div className="seat-map-scroll"><div className="seat-map" aria-label={t("Sơ đồ ghế")}
              style={{ gridTemplateColumns: `max-content repeat(${columns}, minmax(32px, var(--seat-track))) max-content` }}>
            {[...rows].map(([y, label]) => y != null && <div key={y} className="seat-row-labels" aria-hidden="true">
              <span style={{ gridColumn: 1, gridRow: y + offsetY }}>{label}</span>
              <span style={{ gridColumn: columns + 2, gridRow: y + offsetY }}>{label}</span>
            </div>)}
            {seats.map((seat, index) => {
              const seatKind = seat.seatKind ?? seat.seatType ?? seat.kind;
              const kindClass = seatKind === "vip" ? " vip" : seatKind === "couple" ? " couple" : "";
              return <Button key={seat.id} variant="outline" aria-pressed={selected.includes(seat.id)}
                style={{ gridColumn: (seat.x ?? seat.seatNumber ?? index + 1) + offsetX, gridRow: seat.y == null ? 1 : seat.y + offsetY }}
                disabled={!session.ready || pending || !!change || operational || (!selectable(seat) && !selected.includes(seat.id)) || (!selected.includes(seat.id) && selected.length >= 8)}
                className={selected.includes(seat.id) ? `seat${kindClass} selected` : `seat${kindClass}`} onClick={() => toggle(seat.id)}>
                {seat.label ?? `${seat.rowLabel}${seat.seatNumber}`}
              </Button>;
            })}
          </div></div>
          <div className="seat-legend" aria-label={t("Chú giải ghế")} role="group">
            <span><i className="seat-swatch" aria-hidden="true" />{t("Thường")}</span>
            <span><i className="seat-swatch vip" aria-hidden="true" />VIP</span>
            <span><i className="seat-swatch couple" aria-hidden="true" />{t("Đôi")}</span>
            <span><i className="seat-swatch unavailable" aria-hidden="true" />{t("Đã bán")}</span>
            <span><i className="seat-swatch selected" aria-hidden="true" />{t("Đang chọn")}</span>
          </div>
        </>}
        {connectionLabels[connection] && <p className="seat-connection booking-muted" aria-live="polite">
          {t(connectionLabels[connection])}
        </p>}
        <p className="sr-only" aria-live="polite">{t("Đã chọn {count}/8 vị trí ghế.", { count: selected.length })}</p>
      </section>
      <aside className="panel seat-order">
        <span className="booking-reference">{t("Đơn đặt vé")}</span>
        <h2>{movieTitle ? <span data-no-translate="">{movieTitle}</span> : t("Thông tin suất chiếu")}</h2>
        <ShowtimeRows detail={detail} cinemaName={cinemaName} />
        <div className="seat-order-selection">
          <BookingPair label={t("Ghế")}>{selectedSeats.map(seat => seat.seatLabel).join(", ") || t("Chưa chọn")}</BookingPair>
          <SeatPriceLines seats={selectedSeats} />
          <BookingPair label={t("Tiền vé")}>{displayPrice(subtotal)}</BookingPair>
          <BookingPair label={t("Combo")}>{displayPrice(0)}</BookingPair>
        </div>
        <div className="booking-total"><BookingPair label={t("Tổng")}>{displayPrice(subtotal)}</BookingPair></div>
        <div className="seat-actions">
          <Button asChild variant="outline"><Link to={detail?.movieId ? "/book/" + detail.movieId : "/book"}>{t("← Quay lại")}</Link></Button>
          {(seats.length > 0 || change) && (!session.ready ? <p role="status">{t("Đang kiểm tra phiên…")}</p>
            : operational ? <p>{t("Tài khoản vận hành không thể đặt vé.")}</p>
            : <Button disabled={pending || !selected.length} onClick={save}>
              {checkoutEnabled
                ? (pending ? t("Đang xử lý…") : t("Tiếp tục →"))
                : pending ? t("Đang giữ ghế…") : change ? t("Thử lại đổi ghế") : hold && remaining > 0 ? t("Đổi ghế") : t("Giữ ghế")}
            </Button>)}
        </div>
        <p className="booking-muted">{t("Thời hạn không đặt lại khi đổi ghế.")}</p>
        {hold && !(remaining > 0) && <p role="status">{t("Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.")}</p>}
        {change && !pending && <p role="alert" className="field-error">
          {error && `${t(error)} `}{t("Chưa xác nhận được kết quả đổi ghế. Vui lòng thử lại cùng lựa chọn trước khi đặt vé.")}
        </p>}
        {!change && error && <p role="alert" className="field-error">{t(error)}</p>}
      </aside>
    </div>
  </div>;
}
