import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useBooking, useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { requestMessage } from "../../components/form.jsx";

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
  const booking = useBooking(showtimeId);
  const session = useSession();
  const { user } = session;
  const change = booking.change;
  const hold = change?.hold ?? booking.hold;
  const [selected, setSelected] = useState(change?.seatIds ?? hold?.seatIds ?? []);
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
    setError("");
  }, [session.version]);
  const stock = useQuery({ queryKey: ["seatmap", showtimeId],
    queryFn: async ({ signal }) => (await api.get(`/showtimes/${showtimeId}/seats`, { signal, skipAuth: true })).data.data,
    // Returning from checkout or cancellation can leave an available seat in cache.
    refetchOnMount: "always",
    refetchInterval: 3000,
  });
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = hold ? Math.max(0, Math.ceil((new Date(hold.expiresAt).getTime() - now) / 1000)) : null;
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
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : current.length < 8 ? [...current, id] : current);
  }
  async function save() {
    if (!session.ready || pending || mutation.current || !selected.length || (!change && !selected.every(validSelection))) return;
    if (hold && Date.parse(hold.expiresAt) <= Date.now()) {
      booking.dispatch({ type: "expired", hold });
      return;
    }
    const version = session.version;
    const controller = new AbortController();
    mutation.current = controller;
    setPending(true); setError("");
    const updating = !!hold;
    let retryingPost = false;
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
        const fingerprint = JSON.stringify([version, showtimeId, [...selected].sort()]);
        retryingPost = attempt.current?.fingerprint === fingerprint;
        if (!retryingPost) {
          attempt.current = { fingerprint, key: crypto.randomUUID(), seatIds: [...selected] };
        }
        headers["Idempotency-Key"] = attempt.current.key;
        if (!user) headers["X-Guest-Session"] = session.guestSession();
      }
      const result = updating
        ? await api.patch(`/holds/${hold.id}`, { seatIds: change?.seatIds ?? selected, expectedVersion: hold.version }, { headers, signal: controller.signal })
        : await api.post(`/showtimes/${showtimeId}/holds`, { seatIds: attempt.current.seatIds }, { headers, signal: controller.signal });
      if (!isCurrentRequest()) return;
      const data = result.data?.data;
      const requested = updating ? change?.seatIds ?? selected : attempt.current.seatIds;
      if (!validHoldResponse(data, showtimeId, requested, hold, user)) {
        // A malformed success can still mean the server committed the request.
        if (!updating) setError("Chưa xác nhận được kết quả. Bấm Giữ ghế để thử lại cùng lựa chọn.");
        stock.refetch();
        return;
      }
      attempt.current = null;
      const next = updating ? { ...hold, seatIds: data.seatIds, version: data.version } : data;
      const nextDeadline = Date.parse(next.expiresAt);
      if (!Number.isFinite(nextDeadline) || nextDeadline <= Date.now()) {
        if (hold) booking.dispatch({ type: "expired", hold });
        setSelected([]);
        setError("Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại.");
        return;
      }
      booking.dispatch({ type: "confirmed", hold: next });
      setSelected(next.seatIds); setNow(Date.now());
      stock.refetch();
    } catch (failure) {
      if (!isCurrentRequest()) return;
      const status = failure.response?.status;
      if (retryingPost && status === 429) {
        // The original POST may have succeeded. Preserve its key and seats for manual retry.
        setError(requestMessage(failure));
      } else if (!status || status === 408 || status >= 500) {
        if (!updating) setError("Chưa xác nhận được kết quả. Bấm Giữ ghế để thử lại cùng lựa chọn.");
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
          setError(status === 409 && code === "ORPHAN_SEAT"
            ? "Lựa chọn ghế chưa hợp lệ. Không để lại một ghế trống mới giữa các ghế trong cùng đoạn; ghế sát mép vẫn có thể chọn."
            : requestMessage(failure));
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
  if (!seats && !stock.isError) return <p role="status">Đang tải sơ đồ ghế…</p>;
  if (stock.isError) return <p role="alert">{requestMessage(stock.error)} <Button onClick={() => stock.refetch()}>Thử lại</Button></p>;
  const offsetX = seats.some(seat => seat.x === 0) ? 1 : 0;
  const offsetY = seats.some(seat => seat.y === 0) ? 1 : 0;
  const operational = user && user.role !== "customer";
  const canCheckout = checkoutEnabled && session.ready && !operational && !pending && !change &&
    remaining > 0 && hold.id && Number.isInteger(hold.version) && (user || hold.holdToken) &&
    selected.length > 0 && sameSeats(hold.seatIds, selected);
  return <section className="panel space-y-4">
    <div className="stepper" aria-hidden="true">
      <span className="on">1. Chọn ghế</span>
      <span>2. Thông tin &amp; combo</span>
      <span>3. Thanh toán</span>
      <span>4. Vé điện tử</span>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#DED1C5] pb-3">
      <div>
        <p className="cinema-eyebrow mb-1"><span className="cinema-eyebrow-dot" aria-hidden="true" />Sơ đồ phòng chiếu</p>
        <h1 className="m-0">Chọn ghế</h1>
      </div>
      <p className="m-0 text-sm text-[#645E69]">Tối đa 8 vị trí ghế mỗi lần giữ.</p>
    </div>
    {!seats.length ? <p className="text-[#645E69]">Chưa có ghế cho suất này.</p> : <>
      <div className="screen" aria-hidden="true">MÀN HÌNH</div>
      <div className="seat-legend" aria-hidden="true">
        <span className="seat-legend-item"><span className="seat-swatch" />Ghế trống</span>
        <span className="seat-legend-item"><span className="seat-swatch seat-swatch-selected" />Đang chọn</span>
        <span className="seat-legend-item"><span className="seat-swatch seat-swatch-taken" />Đã đặt / đang giữ</span>
      </div>
      <div className="seat-map-scroll"><div className="seat-map" aria-label="Sơ đồ ghế"
        style={{ gridTemplateColumns: `repeat(${Math.max(...seats.map(seat => (seat.x ?? 1) + offsetX))}, minmax(44px, 1fr))` }}>
        {seats.map(seat => {
          const typeClass = seat.seatType === "vip" ? " vip" : seat.seatType === "couple" ? " couple" : "";
          return <Button key={seat.id} variant="outline" aria-pressed={selected.includes(seat.id)}
            style={{ gridColumn: seat.x == null ? undefined : seat.x + offsetX, gridRow: seat.y == null ? undefined : seat.y + offsetY }}
            disabled={!session.ready || pending || !!change || operational || (!selectable(seat) && !selected.includes(seat.id)) || (!selected.includes(seat.id) && selected.length >= 8)}
            className={selected.includes(seat.id) ? "seat selected" : `seat${typeClass}`} onClick={() => toggle(seat.id)}>
            {seat.label ?? `${seat.rowLabel}${seat.seatNumber}`}
          </Button>;
        })}
      </div></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F3E5D7] border border-[#DED1C5] p-4">
        <div className="space-y-1">
          <p className="m-0 font-bold text-[#212156]">Đã chọn {selected.length}/8 vị trí ghế.</p>
          {hold && <p role="status" className="m-0 text-sm font-extrabold text-[#A52C20]">{remaining > 0 ? `Còn ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} giữ ghế` : "Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại."}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!change && (!session.ready ? <p role="status" className="m-0 text-sm text-[#645E69]">Đang kiểm tra phiên…</p>
            : operational ? <p className="m-0 text-sm font-semibold text-[#9E201B]">Tài khoản vận hành không thể đặt vé.</p>
            : <Button disabled={pending || !selected.length} onClick={save}>
              {pending ? "Đang giữ ghế…" : hold && remaining > 0 ? "Đổi ghế" : "Giữ ghế"}
            </Button>)}
          {canCheckout && <Link className="inline-flex min-h-11 items-center justify-center rounded-[6px] border border-[#EFB63F] bg-[#EFB63F] px-5 py-2 text-sm font-extrabold text-[#212156] no-underline hover:bg-[#E5AA30]" to="/checkout" state={{ showtimeId }} onClick={event => {
            if (Date.parse(hold.expiresAt) <= Date.now()) {
              event.preventDefault();
              booking.dispatch({ type: "expired", hold });
            }
          }}>Tiếp tục đặt vé</Link>}
        </div>
      </div>
    </>}
    {change && <div className="space-y-2 rounded-lg border border-[#E1A49C] bg-[#F6DFDA] p-4">
      {!pending && <p role="alert" className="field-error m-0">{error && `${error} `}Chưa xác nhận được kết quả đổi ghế. Vui lòng thử lại cùng lựa chọn trước khi đặt vé.</p>}
      <Button disabled={pending || !session.ready || operational} onClick={save}>
        {pending ? "Đang đổi ghế…" : "Thử lại đổi ghế"}
      </Button>
    </div>}
    {!change && error && <p role="alert" className="field-error">{error}</p>}
  </section>;
}
