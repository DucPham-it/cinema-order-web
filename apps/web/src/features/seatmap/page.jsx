import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useBooking, useSession } from "../../app/providers.jsx";
import { Button } from "../../components/ui/button.jsx";
import { requestMessage } from "../../components/form.jsx";

function guestHeaders(hold) {
  let guest = sessionStorage.getItem("cinema-guest-session");
  if (!guest) { guest = crypto.randomUUID(); sessionStorage.setItem("cinema-guest-session", guest); }
  return { "X-Guest-Session": guest, ...(hold?.holdToken ? { "X-Hold-Token": hold.holdToken } : {}), "Idempotency-Key": crypto.randomUUID() };
}

export function SeatMapPage() {
  const { showtimeId } = useParams();
  return <SeatMap key={showtimeId} showtimeId={showtimeId} />;
}

function SeatMap({ showtimeId }) {
  const booking = useBooking();
  const session = useSession();
  const { user } = session;
  const hold = booking.hold?.showtimeId === showtimeId ? booking.hold : null;
  const [selected, setSelected] = useState(hold?.seatIds ?? []);
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const mutation = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; mutation.current?.abort(); };
  }, []);
  useEffect(() => { setSelected(hold?.seatIds ?? []); setError(""); }, [session.version]);
  const stock = useQuery({ queryKey: ["seatmap", showtimeId],
    queryFn: async ({ signal }) => (await api.get(`/showtimes/${showtimeId}/seats`, { signal, skipAuth: true })).data.data,
    refetchInterval: 3000,
  });
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = hold ? Math.max(0, Math.ceil((new Date(hold.expiresAt).getTime() - now) / 1000)) : null;
  function toggle(id) {
    setError("");
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : current.length < 8 ? [...current, id] : current);
  }
  async function save() {
    if (!session.ready || pending) return;
    const version = session.version;
    const controller = new AbortController();
    mutation.current = controller;
    setPending(true); setError("");
    try {
      const updating = hold && remaining > 0;
      const headers = guestHeaders(updating ? hold : null);
      const result = updating
        ? await api.patch(`/holds/${hold.id}`, { seatIds: selected, expectedVersion: hold.version }, { headers, signal: controller.signal })
        : await api.post(`/showtimes/${showtimeId}/holds`, { seatIds: selected }, { headers, signal: controller.signal });
      if (!mounted.current || !session.isCurrent(version)) return;
      const next = { ...(updating ? hold : {}), ...result.data.data };
      booking.dispatch({ type: "confirmed", hold: next });
      setSelected(next.seatIds); setNow(Date.now());
      stock.refetch();
    } catch (failure) {
      if (!mounted.current || !session.isCurrent(version)) return;
      setError(failure.response?.status === 422
        ? "Lựa chọn ghế chưa hợp lệ. Không để lại một ghế trống mới giữa các ghế trong cùng đoạn; ghế sát mép vẫn có thể chọn."
        : requestMessage(failure));
      setSelected(hold?.seatIds ?? []);
      stock.refetch();
    } finally { if (mounted.current) setPending(false); mutation.current = null; }
  }
  if (stock.isPending) return <p role="status">Đang tải sơ đồ ghế…</p>;
  if (stock.isError && !stock.data) return <p role="alert">{requestMessage(stock.error)} <Button onClick={() => stock.refetch()}>Thử lại</Button></p>;
  const seats = stock.data.seats;
  const operational = user && user.role !== "customer";
  return <section className="panel"><h1>Chọn ghế</h1>
    <p>Tối đa 8 vị trí ghế mỗi lần giữ.</p>
    {stock.isError && <p role="alert">Chưa cập nhật được sơ đồ. Vui lòng thử lại.</p>}
    {!seats.length ? <p>Chưa có ghế cho suất này.</p> : <>
      <div className="screen" aria-hidden="true">MÀN HÌNH</div>
      <div className="seat-map-scroll"><div className="seat-map" aria-label="Sơ đồ ghế"
        style={{ gridTemplateColumns: `repeat(${Math.max(...seats.map(seat => seat.x ?? 1))}, minmax(44px, 1fr))` }}>
        {seats.map(seat => <Button key={seat.id} variant="outline" aria-pressed={selected.includes(seat.id)}
          style={{ gridColumn: seat.x, gridRow: seat.y }}
          disabled={!session.ready || pending || operational || (seat.status !== "available" && !(remaining > 0 && hold?.seatIds.includes(seat.id))) || (!selected.includes(seat.id) && selected.length >= 8)}
          className={selected.includes(seat.id) ? "seat selected" : "seat"} onClick={() => toggle(seat.id)}>
          {seat.label ?? `${seat.rowLabel}${seat.seatNumber}`}
        </Button>)}
      </div></div>
      <p>Đã chọn {selected.length}/8 vị trí ghế.</p>
      {hold && <p role="status">{remaining > 0 ? `Còn ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} giữ ghế` : "Đã hết thời gian giữ ghế. Vui lòng chọn và giữ lại."}</p>}
      {!session.ready ? <p role="status">Đang kiểm tra phiên…</p> : operational ? <p>Tài khoản vận hành không thể đặt vé.</p> : <Button disabled={pending || !selected.length} onClick={save}>{pending ? "Đang giữ ghế…" : hold && remaining > 0 ? "Đổi ghế" : "Giữ ghế"}</Button>}
      {error && <p role="alert" className="field-error">{error}</p>}
    </>}
  </section>;
}
