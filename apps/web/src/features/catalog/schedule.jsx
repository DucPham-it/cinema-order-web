import { useLanguage } from "../../lib/i18n.js";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useCatalogList } from "./use-catalog-list.js";
import { cinemaDateTime } from "./showtime-date.js";

import { cinemaTimeZone } from "../../lib/format.js";

const zone = { timeZone: cinemaTimeZone };
const calendar = new Intl.DateTimeFormat("sv-SE", zone);

function useShows(params, locale) {
  const result = useCatalogList("/showtimes", { params });
  const shows = useMemo(() => {
    const clock = cinemaDateTime(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    return (result.data ?? []).map(show => {
      const start = new Date(show.startsAt);
      return { ...show, day: calendar.format(start), time: clock.format(start) };
    });
  }, [result.data, locale]);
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
  const { t } = useLanguage();
  const [term, setTerm] = useState("");
  const [area, setArea] = useState(() => {
    try { return localStorage.getItem("cinema-region") || ""; } catch { return ""; }
  });
  const { regions, entries } = useMemo(() => {
    const areas = new Set();
    const entries = cinemas.map(cinema => {
      const area = region(cinema);
      if (area) areas.add(area);
      return { cinema, area, text: searchable([cinema.name, cinema.address, area].join(" ")) };
    });
    return { regions: [...areas].sort(), entries };
  }, [cinemas]);
  const selected = regions.includes(area) ? area : "";
  const query = searchable(term);
  const matches = entries
    .filter(entry => (!selected || entry.area === selected) && entry.text.includes(query))
    .map(entry => entry.cinema);
  return <>
    <div className="show-filters">
      <label>{t("Khu vực")}<select value={selected} onChange={event => {
        setArea(event.target.value);
        try { localStorage.setItem("cinema-region", event.target.value); } catch {}
      }}>
        <option value="">{t("Tất cả khu vực")}</option>
        {regions.map(name => <option key={name} data-no-translate="">{name}</option>)}
      </select></label>
      <label>{t("Tìm rạp")}<input type="search" placeholder={t("Tên rạp, quận, thành phố")} value={term}
        onChange={event => setTerm(event.target.value)} /></label>
    </div>
    {matches.length ? renderMatches(matches) : <p role="status">{t("Không tìm thấy rạp. Hãy thử khu vực hoặc tên khác.")}</p>}
  </>;
}

export function CinemasPage() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const cinemas = useCatalogList("/cinemas");
  const cinemaId = params.get("cinemaId");
  const current = cinemas.data?.find(c => c.id === cinemaId);
  // A direct link only needs the full inventory if its cinema is missing.
  const needsInventory = !cinemaId || (!!cinemas.data && !current);
  const inventory = useCatalogList("/showtimes", { enabled: needsInventory });
  if (cinemas.isError || (!current && inventory.isError)) return <p role="alert">{t("Không tải được danh sách rạp.")}</p>;
  if (!cinemas.data || (!current && !inventory.data)) return <p role="status">{t("Đang tải rạp…")}</p>;
  const available = new Set(inventory.data?.map(s => s.cinemaId));
  if (!current && !available.size) return <p>{t("Chưa có suất chiếu mở bán.")}</p>;
  if (!current) return <>
    <h1>{t("Rạp chiếu")}</h1>
    <CinemaPicker cinemas={cinemas.data.filter(c => available.has(c.id))} renderMatches={matches => <div className="venue-grid">
      {matches.map(c => <Link className="schedule-card" key={c.id} to={'?cinemaId=' + c.id}>
        <strong data-no-translate="">{c.name}</strong><span data-no-translate="">{c.address}</span>
      </Link>)}
    </div>} />
  </>;
  return <>
    <button onClick={() => setParams({})}>{t("← Đổi rạp")}</button>
    <h1 data-no-translate="">{current.name}</h1><p data-no-translate="">{current.address}</p>
    <Schedule key={current.id} cinemaId={current.id} />
  </>;
}

function Slots({ shows, title }) {
  const { t } = useLanguage();
  return [...new Set(shows.map(s => s.format))].map(format => <div className="slot-row" key={format}>
    <strong>{format}</strong>
    {shows.filter(s => s.format === format).map(s =>
      <Link key={s.id} to={'/showtimes/' + s.id + '/seats'} aria-label={[title, s.time, format, t("Chọn ghế")].join(" · ")}>
        <time dateTime={s.startsAt}>{s.time}</time>
      </Link>)}
  </div>);
}

function CinemaMovies({ items, groups, date, cinemaId, invalid }) {
  const { t } = useLanguage();
  const [term, setTerm] = useState("");
  if (invalid || !items.length) return null;
  const query = searchable(term);
  const movies = items.filter(m => searchable(m.title).includes(query));
  return <>
    <div className="show-filters"><label>{t("Tìm phim tại rạp")}<input type="search" value={term}
      onChange={e => setTerm(e.target.value)} /></label></div>
    {!movies.length && <p>{t("Không có phim phù hợp.")}</p>}
    {movies.map(m => <article className="schedule-card schedule-film" key={m.id}>
      {m.posterUrl && <img width="90" alt="" loading="lazy" src={m.posterUrl} />}
      <div><Link to={'/movies/' + m.id + '?' + new URLSearchParams({ cinemaId, date })} data-no-translate="">{m.title}</Link>
        <p>{t(groups.get(m.id).length === 1 ? "1 suất chiếu" : "{count} suất chiếu", { count: groups.get(m.id).length })}</p>
        <Slots shows={groups.get(m.id)} title={m.title} />
      </div>
    </article>)}
  </>;
}

export function Schedule({ movieId, cinemaId }) {
  const { t, locale } = useLanguage();
  const [params, setParams] = useSearchParams();
  const latestFilters = useRef(params);
  useLayoutEffect(() => { latestFilters.current = params; }, [params]);
  const list = useCatalogList(movieId ? "/cinemas" : "/movies");
  const result = useShows(movieId ? { movieId } : { cinemaId }, locale);
  if (list.isError || result.isError) return <p role="alert">{t("Không tải được lịch chiếu. Vui lòng tải lại trang.")}</p>;
  if (!list.data || !result.data) return <p role="status">{t("Đang tải suất chiếu…")}</p>;
  const pinned = movieId && params.get("cinemaId");
  const shows = pinned ? result.shows.filter(s => s.cinemaId === pinned) : result.shows;
  const week = Array.from({ length: 7 }, (_, i) => calendar.format(Date.now() + i * 86400000));
  const showDays = new Set(shows.map(s => s.day));
  const days = [...new Set([...week, ...showDays])].sort();
  const date = params.get("date") || shows[0]?.day || week[0];
  const format = params.get("format") || "";
  const from = params.get("fromTime") || "";
  const to = params.get("toTime") || "";
  const invalid = from && to && from >= to;
  function change(key, value) {
    const next = new URLSearchParams(latestFilters.current);
    if (value) next.set(key, value);
    else next.delete(key);
    latestFilters.current = next;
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
  const weekday = cinemaDateTime(locale, { weekday: "short" });
  const shortDate = cinemaDateTime(locale, { day: "2-digit", month: locale === "vi-VN" ? "2-digit" : "short" });
  return <section aria-label={t("Lịch chiếu")}>
    {pinned && <button onClick={() => change("cinemaId", "")}>{t("Xem tất cả rạp")}</button>}
    <div className="schedule-days" aria-label={t("Ngày chiếu")}>
      {days.map(day => <button key={day} aria-pressed={day === date} disabled={!showDays.has(day)}
        onClick={() => change("date", day)}>
        {day === week[0] ? t("Hôm nay") : day === week[1] ? t("Ngày mai") : weekday.format(new Date(day))}
        <strong>{shortDate.format(new Date(day)).replace("-", "/")}</strong>
      </button>)}
    </div>
    <details>
      <summary>{t("Bộ lọc giờ và định dạng")}{format || from || to ? t(" • Đang áp dụng") : ""}</summary>
      <div className="show-filters">
        <label>{t("Định dạng")}<select value={format} onChange={e => change("format", e.target.value)}>
          <option value="">{t("Tất cả")}</option><option>2D</option><option>3D</option><option>IMAX</option>
        </select></label>
        <label>{t("Từ giờ")}<input type="time" value={from} onChange={e => change("fromTime", e.target.value)} /></label>
        <label>{t("Đến giờ")}<input type="time" value={to} onChange={e => change("toTime", e.target.value)} /></label>
        <button className="reset-filters" onClick={() => setParams(cinemaId ? { cinemaId } : {})}>{t("Xóa bộ lọc")}</button>
      </div>
    </details>
    {invalid ? <p role="alert">{t("Giờ kết thúc phải sau giờ bắt đầu.")}</p> :
      !items.length ? <p>{t("Chưa có suất chiếu mở bán.")}</p> : movieId &&
        <CinemaPicker cinemas={items} renderMatches={matches => matches.map((c, i) =>
          <details className="schedule-card" name="cinemas" key={date + c.id} open={i === 0}>
            <summary><strong data-no-translate="">{c.name}</strong> · {t(groups.get(c.id).length === 1 ? "1 suất chiếu" : "{count} suất chiếu", { count: groups.get(c.id).length })}<span data-no-translate="">{c.address}</span></summary>
            <Slots shows={groups.get(c.id)} title={c.name} />
          </details>)} />}
    {cinemaId && <CinemaMovies items={items} groups={groups} date={date} cinemaId={cinemaId} invalid={invalid} />}
  </section>;
}
