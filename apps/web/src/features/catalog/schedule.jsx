import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAllItems } from "../../api/list-items.js";

const zone = { timeZone: "Asia/Ho_Chi_Minh" };
const calendar = new Intl.DateTimeFormat("sv-SE", zone);
const clock = new Intl.DateTimeFormat("vi-VN", { ...zone, hour: "2-digit", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat("vi-VN", { ...zone, weekday: "short" });
const shortDate = date => date.slice(5).split("-").reverse().join("/");

function useList(path, params, enabled = true) {
  return useQuery({
    queryKey: ["public-catalog", path, params], enabled,
    queryFn: ({ signal }) => fetchAllItems(path, { params, signal, skipAuth: true, timeout: 30000 }),
    staleTime: path === "/showtimes" ? 15000 : 60000,
    refetchInterval: path === "/showtimes" && params ? 60000 : false,
  });
}

function useShows(params, enabled = true) {
  const result = useList("/showtimes", params, enabled);
  const shows = (result.data ?? []).map(show => ({
    ...show, day: calendar.format(new Date(show.startsAt)), time: clock.format(new Date(show.startsAt)),
  }));
  return { ...result, shows };
}

function searchable(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").trim();
}

// shortcut: derive province from the address until the catalog provides a region field.
function region(cinema) {
  const address = (cinema.address ?? "").normalize("NFC").replace(/,\s*Việt Nam\s*$/i, "");
  const last = address.split(",").pop().trim().replace(/^(tỉnh|thành phố|tp\.?)\s+/i, "");
  return last === "HCM" ? "Hồ Chí Minh" : last;
}

function CinemaPicker({ cinemas, renderMatches }) {
  const [term, setTerm] = useState("");
  const [area, setArea] = useState(() => {
    try { return localStorage.getItem("cinema-region") || ""; } catch { return ""; }
  });
  const regions = [...new Set(cinemas.map(region).filter(Boolean))].sort();
  const selected = regions.includes(area) ? area : "";
  const matches = cinemas.filter(c => (!selected || region(c) === selected) &&
    searchable([c.name, c.address, region(c)].join(" ")).includes(searchable(term)));
  return <>
    <div className="show-filters">
      <label>Khu vực<select value={selected} onChange={event => {
        setArea(event.target.value);
        try { localStorage.setItem("cinema-region", event.target.value); } catch {}
      }}>
        <option value="">Tất cả khu vực</option>
        {regions.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Tìm rạp<input type="search" placeholder="Tên rạp, quận, thành phố" value={term}
        onChange={event => setTerm(event.target.value)} /></label>
    </div>
    {matches.length ? renderMatches(matches) : <p role="status">Không tìm thấy rạp. Hãy thử khu vực hoặc tên khác.</p>}
  </>;
}

export function CinemasPage() {
  const [params, setParams] = useSearchParams();
  const cinemas = useList("/cinemas");
  const current = cinemas.data?.find(c => c.id === params.get("cinemaId"));
  const inventory = useList("/showtimes", undefined, !current);
  if (cinemas.isError || (!current && inventory.isError)) return <p role="alert">Không tải được danh sách rạp.</p>;
  if (!cinemas.data || (!current && !inventory.data)) return <p role="status">Đang tải rạp…</p>;
  const available = new Set(inventory.data?.map(s => s.cinemaId));
  if (!current && !available.size) return <p>Chưa có suất chiếu mở bán.</p>;
  if (!current) return <>
    <h1>Rạp chiếu</h1>
    <CinemaPicker cinemas={cinemas.data.filter(c => available.has(c.id))} renderMatches={matches => <div className="venue-grid">
      {matches.map(c => <Link className="schedule-card" key={c.id} to={'?cinemaId=' + c.id}>
        <strong>{c.name}</strong><span>{c.address}</span>
      </Link>)}
    </div>} />
  </>;
  return <>
    <button onClick={() => setParams({})}>← Đổi rạp</button>
    <h1>{current.name}</h1><p>{current.address}</p>
    <Schedule key={current.id} cinemaId={current.id} />
  </>;
}

function Slots({ shows, title }) {
  return [...new Set(shows.map(s => s.format))].map(format => <div className="slot-row" key={format}>
    <strong>{format}</strong>
    {shows.filter(s => s.format === format).map(s =>
      <Link key={s.id} to={'/showtimes/' + s.id + '/seats'} aria-label={title + " · " + s.time + " · " + format + " · Chọn ghế"}>
        <time dateTime={s.startsAt}>{s.time}</time>
      </Link>)}
  </div>);
}

export function Schedule({ movieId, cinemaId }) {
  const [params, setParams] = useSearchParams();
  const [term, setTerm] = useState("");
  const list = useList(movieId ? "/cinemas" : "/movies");
  const result = useShows(movieId ? { movieId } : { cinemaId });
  if (list.isError || result.isError) return <p role="alert">Không tải được lịch chiếu. Vui lòng tải lại trang.</p>;
  if (!list.data || !result.data) return <p role="status">Đang tải suất chiếu…</p>;
  const pinned = movieId && params.get("cinemaId");
  const shows = pinned ? result.shows.filter(s => s.cinemaId === pinned) : result.shows;
  const week = Array.from({ length: 7 }, (_, i) => calendar.format(Date.now() + i * 86400000));
  const days = [...new Set([...week, ...shows.map(s => s.day)])].sort();
  const date = params.get("date") || shows[0]?.day || week[0];
  const format = params.get("format") || "";
  const from = params.get("fromTime") || "";
  const to = params.get("toTime") || "";
  const invalid = from && to && from >= to;
  function change(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const groups = new Map();
  for (const show of shows) {
    if (show.day !== date || (format && show.format !== format) || show.time < from || (to && show.time >= to)) continue;
    const id = movieId ? show.cinemaId : show.movieId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(show);
  }
  const items = list.data.filter(item => groups.has(item.id));
  const movies = cinemaId && items.filter(m => searchable(m.title).includes(searchable(term)));
  return <section aria-label="Lịch chiếu">
    {pinned && <button onClick={() => change("cinemaId", "")}>Xem tất cả rạp</button>}
    <div className="schedule-days" aria-label="Ngày chiếu">
      {days.map(day => <button key={day} aria-pressed={day === date} disabled={!shows.some(s => s.day === day)}
        onClick={() => change("date", day)}>
        {day === week[0] ? "Hôm nay" : day === week[1] ? "Ngày mai" : weekday.format(new Date(day))}
        <strong>{shortDate(day)}</strong>
      </button>)}
    </div>
    <details>
      <summary>Bộ lọc giờ và định dạng{format || from || to ? " • Đang áp dụng" : ""}</summary>
      <div className="show-filters">
        <label>Định dạng<select value={format} onChange={e => change("format", e.target.value)}>
          <option value="">Tất cả</option><option>2D</option><option>3D</option><option>IMAX</option>
        </select></label>
        <label>Từ giờ<input type="time" value={from} onChange={e => change("fromTime", e.target.value)} /></label>
        <label>Đến giờ<input type="time" value={to} onChange={e => change("toTime", e.target.value)} /></label>
        <button className="reset-filters" onClick={() => setParams(cinemaId ? { cinemaId } : {})}>Xóa bộ lọc</button>
      </div>
    </details>
    {invalid ? <p role="alert">Giờ kết thúc phải sau giờ bắt đầu.</p> :
      !items.length ? <p>Chưa có suất chiếu mở bán.</p> : movieId ?
        <CinemaPicker cinemas={items} renderMatches={matches => matches.map((c, i) =>
          <details className="schedule-card" name="cinemas" key={date + c.id} open={i === 0}>
            <summary><strong>{c.name}</strong> · {groups.get(c.id).length} suất chiếu<span>{c.address}</span></summary>
            <Slots shows={groups.get(c.id)} title={c.name} />
          </details>)} /> :
        <>
          <div className="show-filters"><label>Tìm phim tại rạp<input type="search" value={term}
            onChange={e => setTerm(e.target.value)} /></label></div>
          {!movies.length && <p>Không có phim phù hợp.</p>}
          {movies.map(m => <article className="schedule-card schedule-film" key={m.id}>
            {m.posterUrl && <img width="90" alt="" loading="lazy" src={m.posterUrl} />}
            <div><Link to={'/movies/' + m.id + '?' + new URLSearchParams({ cinemaId, date })}>{m.title}</Link>
              <p>{groups.get(m.id).length} suất chiếu</p>
              <Slots shows={groups.get(m.id)} title={m.title} />
            </div>
          </article>)}
        </>}
  </section>;
}

export function QuickBooking() {
  const navigate = useNavigate();
  const [choice, setChoice] = useState({});
  const { movieId = "", cinemaId = "", day = "", showId = "" } = choice;
  const movies = useList("/movies", { status: "now_showing" });
  const cinemas = useList("/cinemas", undefined, !!movieId);
  const result = useShows({ movieId }, !!movieId);
  const venues = (cinemas.data ?? []).filter(c => result.shows.some(s => s.cinemaId === c.id));
  const shows = result.shows.filter(s => s.cinemaId === cinemaId);
  const days = [...new Set(shows.map(s => s.day))];
  const slots = shows.filter(s => s.day === day);
  const ready = slots.some(s => s.id === showId);
  return <section className="quick-book" aria-label="Đặt vé nhanh">
    <h2>Đặt vé nhanh</h2>
    <div className="show-filters">
      <label>Phim<select value={movieId} onChange={e => setChoice({ movieId: e.target.value })}>
        <option value="">Chọn phim</option>
        {movies.data?.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
      </select></label>
      <label>Rạp<select value={cinemaId} disabled={!venues.length} onChange={e => setChoice({ movieId, cinemaId: e.target.value })}>
        <option value="">Chọn rạp</option>
        {venues.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label>Ngày<select value={day} disabled={!days.length} onChange={e => setChoice({ movieId, cinemaId, day: e.target.value })}>
        <option value="">Chọn ngày</option>
        {days.map(d => <option key={d} value={d}>{weekday.format(new Date(d))} · {shortDate(d)}</option>)}
      </select></label>
      <label>Giờ<select value={showId} disabled={!slots.length} onChange={e => setChoice({ movieId, cinemaId, day, showId: e.target.value })}>
        <option value="">Chọn giờ</option>
        {slots.map(s => <option key={s.id} value={s.id}>{s.time} · {s.format}</option>)}
      </select></label>
      <button disabled={!ready} onClick={() => navigate('/showtimes/' + showId + '/seats')}>Đặt vé</button>
    </div>
    {movies.isError || result.isError || cinemas.isError ? <p role="alert">Không tải được dữ liệu đặt vé nhanh.</p> :
      movieId && <p role="status">{result.isPending || cinemas.isPending ? "Đang tải lịch chiếu…" :
        !venues.length ? "Chưa có suất chiếu mở bán." : ""}</p>}
  </section>;
}
