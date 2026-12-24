import { useEffect, useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client.js";

async function read(path, { signal, params } = {}) {
  try {
    const { data } = await api.get(path, { signal, params, skipAuth: true, timeout: 20_000 });
    return data.data;
  } catch (error) {
    if (error.response?.status === 404) throw new Response(null, { status: 404 });
    throw error;
  }
}

export async function loadMovies({ request }) {
  const query = new URL(request.url).searchParams;
  const q = (query.get("q") ?? "").trim();
  const page = Number(query.get("page")) || 1;
  const data = await read("/movies", { signal: request.signal, params: { q, page } });
  return { ...data, q };
}

const filterNames = ["cinemaId", "date", "format", "fromTime", "toTime"];

async function loadCinemas(signal) {
  const items = [];
  for (let page = 1; ; page++) {
    const batch = await read("/cinemas", { signal, params: { page, pageSize: 100 } });
    items.push(...batch.items);
    if (!batch.items.length || page * batch.pagination.pageSize >= batch.pagination.total) return items;
  }
}

export async function loadMovie({ request, params: { movieId } }) {
  const { searchParams } = new URL(request.url);
  const filters = Object.fromEntries(filterNames.filter(key => searchParams.get(key)).map(key => [key, searchParams.get(key)]));
  const page = Number(searchParams.get("page")) || 1;
  const { signal } = request;
  const [movie, showtimes, cinemas] = await Promise.all([
    read("/movies/" + encodeURIComponent(movieId), { signal }),
    read("/showtimes", { signal, params: { movieId, ...filters, page } }),
    loadCinemas(signal),
  ]);
  return { movie, showtimes, cinemas, filters };
}

const posterPalettes = [
  "linear-gradient(155deg, #4E0C18 0%, #861429 45%, #16161D 100%)",
  "linear-gradient(155deg, #0D5268 0%, #1789AE 45%, #16161D 100%)",
  "linear-gradient(155deg, #4A2C0B 0%, #9E5912 45%, #16161D 100%)",
  "linear-gradient(155deg, #252A3B 0%, #DF2144 55%, #16161D 100%)",
  "linear-gradient(155deg, #103A4A 0%, #1BA5D1 48%, #1A1320 100%)",
];

function posterBackground(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return posterPalettes[hash % posterPalettes.length];
}

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F5C518" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function FilmFallbackArt({ movie }) {
  return (
    <div className="movie-poster-fallback" style={{ background: posterBackground(movie.id ?? movie.title) }} aria-hidden="true">
      <div className="flex items-center justify-between">
        <span className="rounded bg-black/45 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C518]">
          CineFilm
        </span>
        {movie.ageRating && (
          <span className="rounded bg-[#DF2144] px-1.5 py-0.5 text-[11px] font-extrabold text-white">
            {movie.ageRating}
          </span>
        )}
      </div>
      <div className="my-auto text-center">
        <svg className="mx-auto mb-2 opacity-80" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="2.5" />
          <path d="M7 4v16M17 4v16M2 9h5M17 9h5M2 15h5M17 15h5" />
        </svg>
        <p className="m-0 line-clamp-3 text-sm font-extrabold tracking-tight text-white drop-shadow">
          {movie.title}
        </p>
      </div>
      <div className="h-1 w-12 rounded-full bg-[#1EB7E8]/80" />
    </div>
  );
}

export function MovieSearch({ initial }) {
  const [text, setText] = useState(initial);
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);
  const enabled = open && !!term && term === text.trim();
  const suggestions = useQuery({
    queryKey: ["movie-suggestions", term], enabled,
    queryFn: ({ signal }) => read("/movies/suggestions", { signal, params: { q: term, pageSize: 5 } }),
  });
  return (
    <Form
      action="/"
      className="search header-search"
      aria-label="Tìm phim"
      onSubmit={() => setOpen(false)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          event.currentTarget.elements.q.focus();
        }
      }}
    >
      <label htmlFor="movie-search" className="sr-only">Tên phim</label>
      <input
        id="movie-search"
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Tìm tên phim…"
        value={text}
        maxLength={100}
        onChange={event => { setText(event.target.value); setOpen(true); }}
      />
      <button type="submit">Tìm phim</button>
      {enabled && (
        <div className="suggestions">
          <p role="status">
            {suggestions.isPending
              ? "Đang tìm gợi ý…"
              : suggestions.isError
                ? "Chưa tải được gợi ý. Bạn vẫn có thể tìm phim."
                : suggestions.data.items.length
                  ? "Gợi ý phim"
                  : "Không có gợi ý."}
          </p>
          <ul>
            {suggestions.data?.items.map(item => (
              <li key={item.id}>
                <Link to={"/movies/" + item.id} onClick={() => setOpen(false)}>{item.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Form>
  );
}

function resultsHref(q, page) {
  const query = new URLSearchParams({ page });
  if (q) query.set("q", q);
  return `/?${query}`;
}

const cinemaFormats = [
  {
    code: "IMAX",
    title: "IMAX Laser",
    desc: "Màn hình cong cực đại, độ tương phản sâu và hệ thống âm thanh vòm bao trùm từng khung hình.",
    accent: "bg-[#DF2144]/18 text-[#FF8FA4] border border-[#DF2144]/40",
  },
  {
    code: "3D",
    title: "3D Dolby Atmos",
    desc: "Hiệu ứng chiều sâu sống động kết hợp âm thanh đa chiều chân thực đến từng chi tiết.",
    accent: "bg-[#1EB7E8]/16 text-[#7EE0FF] border border-[#1EB7E8]/40",
  },
  {
    code: "2D",
    title: "2D Tiêu chuẩn",
    desc: "Hình ảnh sắc nét chuẩn rạp, suất chiếu liên tục cả ngày phù hợp mọi lịch trình.",
    accent: "bg-[#F5C518]/15 text-[#FDE047] border border-[#F5C518]/35",
  },
  {
    code: "VIP",
    title: "Ghế VIP & Ghế Đôi",
    desc: "Vị trí trung tâm tầm nhìn lý tưởng, không gian rộng rãi riêng tư cho cặp đôi và gia đình.",
    accent: "bg-[#34D399]/15 text-[#6EE7B7] border border-[#34D399]/35",
  },
];

const bookingSteps = [
  {
    step: "01",
    title: "Chọn phim & suất chiếu",
    desc: "Lọc nhanh theo rạp, ngày chiếu, định dạng 2D/3D/IMAX và khung giờ phù hợp.",
  },
  {
    step: "02",
    title: "Chọn ghế theo sơ đồ thực",
    desc: "Giữ tối đa 8 ghế mỗi lượt với bộ đếm thời gian trực tiếp và gợi ý combo bắp nước.",
  },
  {
    step: "03",
    title: "Nhận vé điện tử QR",
    desc: "Thanh toán nhanh gọn, nhận ngay mã QR soát vé tại cửa rạp mà không cần xếp hàng.",
  },
];

function CinemaShowcaseSections() {
  return (
    <div className="cinema-showcase-stack">
      <section id="cinema-formats" aria-label="Trải nghiệm phòng chiếu">
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="m-0 text-xl font-bold">Trải nghiệm định dạng phòng chiếu</h2>
          </div>
          <span className="section-count">Chuẩn âm thanh &amp; hình ảnh rạp chiếu hiện đại</span>
        </div>
        <div className="cinema-format-grid">
          {cinemaFormats.map(item => (
            <article key={item.code} className="cinema-format-card">
              <span className={`cinema-format-icon ${item.accent}`}>{item.code}</span>
              <h3 className="m-0 text-base font-bold text-white">{item.title}</h3>
              <p className="m-0 text-sm leading-relaxed text-[#B8BECB]">{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="cinema-offers" className="cinema-promo-banner" aria-label="Ưu đãi và combo bắp nước">
        <div className="space-y-3">
          <span className="cinema-eyebrow">
            <span className="cinema-eyebrow-dot" aria-hidden="true" />
            Combo Bắp Nước &amp; Ưu Đãi Rạp
          </span>
          <h2 className="m-0 text-2xl font-extrabold text-white">
            Đặt kèm combo ngay lúc chọn ghế — nhận tại quầy không chờ đợi
          </h2>
          <p className="m-0 text-sm leading-relaxed text-[#E2D4D8]">
            Tiết kiệm thời gian trước giờ chiếu khi thêm Combo Bắp Nước trực tiếp trong bước thanh toán. Hệ thống tự động
            tính tổng tiền minh bạch theo từng rạp và lưu chung trên một mã đặt chỗ duy nhất.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-black/30 p-4 border border-white/12">
            <p className="m-0 text-xs font-semibold uppercase tracking-wider text-[#F5C518]">Combo đơn</p>
            <p className="mt-1 mb-0 text-lg font-extrabold text-white">Từ 65.000₫</p>
            <p className="mt-1 mb-0 text-xs text-[#D4D7E0]">1 bắp giòn + 1 nước mát</p>
          </div>
          <div className="rounded-xl bg-black/30 p-4 border border-white/12">
            <p className="m-0 text-xs font-semibold uppercase tracking-wider text-[#7EE0FF]">Combo đôi</p>
            <p className="mt-1 mb-0 text-lg font-extrabold text-white">Từ 85.000₫</p>
            <p className="mt-1 mb-0 text-xs text-[#D4D7E0]">1 bắp lớn + 2 nước ngọt</p>
          </div>
          <div className="col-span-2 rounded-xl bg-black/25 px-4 py-3 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F1F5F9]">
            <span>Hỗ trợ hủy &amp; hoàn vé linh hoạt trước giờ chiếu 120 phút</span>
            <span className="font-bold text-[#7EE0FF]">Vé QR tức thì</span>
          </div>
        </div>
      </section>

      <section id="booking-steps" aria-label="Quy trình đặt vé">
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="m-0 text-xl font-bold">Đặt vé dễ dàng trong 3 bước</h2>
          </div>
        </div>
        <div className="cinema-steps-grid">
          {bookingSteps.map(item => (
            <div key={item.step} className="cinema-step-card">
              <span className="cinema-step-num" aria-hidden="true">{item.step}</span>
              <div>
                <h3 className="m-0 text-base font-bold text-white">{item.title}</h3>
                <p className="mt-1.5 mb-0 text-sm leading-relaxed text-[#B8BECB]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="cinema-join" className="cinema-join-split" aria-label="Thành viên CineFilm">
        <div className="space-y-3">
          <span className="cinema-eyebrow">
            <span className="cinema-eyebrow-dot" aria-hidden="true" />
            Thành viên CineFilm
          </span>
          <h2 className="m-0 text-2xl font-extrabold text-white">
            Quản lý toàn bộ vé điện tử và lịch sử đặt chỗ tại một nơi
          </h2>
          <p className="m-0 text-sm leading-relaxed text-[#B8BECB]">
            Tạo tài khoản khách hàng để lưu sẵn thông tin liên hệ khi đặt vé, xem lại mã QR mọi lúc trong mục Vé của tôi,
            hoặc tra cứu nhanh bằng mã đặt chỗ nếu bạn đặt vé với tư cách khách vãng lai.
          </p>
        </div>
        <div className="cinema-join-card">
          <p className="m-0 text-lg font-extrabold text-white">Bắt đầu trải nghiệm ngay</p>
          <p className="m-0 text-sm text-[#FCE9EC]/85">
            Đặt vé không cần chờ đợi, giữ ghế trực tuyến theo thời gian thực.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#D61E40] px-5 py-2 text-sm font-bold text-white no-underline hover:bg-[#C21A39]"
            >
              Tạo tài khoản mới
            </Link>
            <Link
              to="/lookup"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/50 px-5 py-2 text-sm font-semibold text-white no-underline hover:border-[#1EB7E8] hover:bg-white/10"
            >
              Kiểm tra mã đặt chỗ
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function MoviesPage() {
  const { items, pagination, q } = useLoaderData();
  const navigation = useNavigation();
  const pages = Math.ceil(pagination.total / pagination.pageSize);

  return (
    <>
      <section className="cinema-hero" aria-label="Giới thiệu phim chiếu rạp">
        <div className="cinema-hero-grid">
          <div className="cinema-hero-copy">
            <div className="cinema-eyebrow">
              <span className="cinema-eyebrow-dot" aria-hidden="true" />
              <span>Lịch chiếu trực tuyến</span>
            </div>
            <h1 className="cinema-hero-title">Phim</h1>
            <p className="cinema-hero-sub">
              Khám phá danh sách phim đang chiếu, tra cứu suất chiếu theo rạp và giữ ghế yêu thích chỉ trong vài giây.
            </p>
          </div>
          <div className="cinema-hero-pills" aria-hidden="true">
            <span className="cinema-pill cinema-pill-amber">2D · 3D · IMAX</span>
            <span className="cinema-pill cinema-pill-cyan">Vé điện tử QR</span>
            <span className="cinema-pill">{pagination.total} tựa phim</span>
          </div>
        </div>
      </section>

      <section id="movie-catalog" aria-label="Kết quả tìm phim" aria-busy={navigation.state !== "idle"}>
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <span className="text-base font-bold text-white">
              {q ? `Kết quả cho "${q}"` : "Phim đang chiếu tại rạp"}
            </span>
          </div>
          <span className="section-count">
            {items.length ? `Hiển thị ${items.length}/${pagination.total} phim` : "0 kết quả"}
          </span>
        </div>

        {items.length ? (
          <ul className="movie-grid">
            {items.map((movie) => (
              <li key={movie.id}>
                <div className="movie-poster-frame">
                  {movie.posterUrl ? (
                    <>
                      <img src={movie.posterUrl} alt="" loading="lazy" width="160" height="230" />
                      {movie.ageRating && <span className="movie-poster-badge">{movie.ageRating}</span>}
                    </>
                  ) : (
                    <FilmFallbackArt movie={movie} />
                  )}
                  <div className="movie-poster-overlay" aria-hidden="true">
                    {movie.synopsis && (
                      <p className="m-0 mb-2 line-clamp-3 text-xs leading-relaxed text-[#E2E8F0]">
                        {movie.synopsis}
                      </p>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#7EE0FF]">
                      Xem lịch chiếu →
                    </span>
                  </div>
                </div>
                <div className="movie-meta-bar" aria-hidden="true">
                  <span className="movie-meta-item">
                    <ClockIcon />
                    <span>{movie.durationMinutes ? `${movie.durationMinutes} phút` : "Chiếu rạp"}</span>
                  </span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                    {movie.ageRating || "2D/3D"}
                  </span>
                </div>
                <div className="movie-card-body">
                  <h2>
                    <Link to={`/movies/${movie.id}`}>{movie.title}</Link>
                  </h2>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="panel text-center">
            <p className="m-0 text-base text-[#D4D7E0]">Không có phim phù hợp.</p>
          </div>
        )}
      </section>

      {pages > 1 && (
        <nav className="pager" aria-label="Phân trang">
          {pagination.page > 1 && <Link to={resultsHref(q, pagination.page - 1)}>Trang trước</Link>}
          <span>Trang {pagination.page}/{pages}</span>
          {pagination.page < pages && <Link to={resultsHref(q, pagination.page + 1)}>Trang sau</Link>}
        </nav>
      )}

      <CinemaShowcaseSections />
    </>
  );
}

const showtimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});

function Trailer({ title, url }) {
  const [open, setOpen] = useState(false);
  const id = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/.exec(url ?? "")?.[1];
  if (!id) return null;

  return (
    <section aria-label="Trailer" className="mt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Đóng trailer" : "Xem trailer"}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <iframe
            className="trailer"
            title={`Trailer ${title}`}
            allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${id}`}
          />
          <p className="m-0 text-sm">
            <a href={url} target="_blank" rel="noreferrer">Mở trên YouTube</a>
          </p>
        </div>
      )}
    </section>
  );
}

function ShowtimeFilters({ cinemas, filters }) {
  const navigate = useNavigate();
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { date, fromTime, toTime } = form.elements;
    date.setCustomValidity(!date.value && (fromTime.value || toTime.value) ? "Chọn ngày khi lọc theo giờ." : "");
    toTime.setCustomValidity(fromTime.value && toTime.value && fromTime.value >= toTime.value ? "Giờ kết thúc phải sau giờ bắt đầu." : "");
    if (!form.reportValidity()) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (value) params.set(key, value);
    navigate({ search: params.toString() });
  }
  return (
    <form className="show-filters" aria-label="Lọc suất chiếu" onSubmit={submit} noValidate>
      <label>
        Rạp
        <select name="cinemaId" defaultValue={filters.cinemaId}>
          <option value="">Tất cả rạp</option>
          {cinemas.map(cinema => <option key={cinema.id} value={cinema.id}>{cinema.name}</option>)}
        </select>
      </label>
      <label>
        Ngày chiếu
        <input name="date" type="date" defaultValue={filters.date} />
      </label>
      <label>
        Định dạng
        <select name="format" defaultValue={filters.format}>
          <option value="">Tất cả</option>
          <option>2D</option>
          <option>3D</option>
          <option>IMAX</option>
        </select>
      </label>
      <label>
        Từ giờ
        <input name="fromTime" type="time" defaultValue={filters.fromTime} />
      </label>
      <label>
        Đến giờ
        <input name="toTime" type="time" defaultValue={filters.toTime} />
      </label>
      <button type="submit">Lọc suất chiếu</button>
      <button
        className="reset-filters"
        type="button"
        onClick={event => {
          event.currentTarget.form.reset();
          navigate({ search: "" });
        }}
      >
        Xóa bộ lọc
      </button>
    </form>
  );
}

export function MoviePage() {
  const { movie, showtimes, cinemas, filters } = useLoaderData();
  const { page, pageSize, total } = showtimes.pagination;
  const pages = Math.ceil(total / pageSize);
  const href = number => "?" + new URLSearchParams({ ...filters, page: number });
  const names = new Map(cinemas.map(cinema => [cinema.id, cinema.name]));
  const navigation = useNavigation();

  return (
    <>
      <div className="mb-2">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7EE0FF] no-underline hover:underline">
          ← Danh sách phim
        </Link>
      </div>

      <section className="movie-detail-hero">
        <div className="movie-detail-poster">
          {movie.posterUrl ? (
            <img src={movie.posterUrl} alt="" width="240" height="345" />
          ) : (
            <FilmFallbackArt movie={movie} />
          )}
        </div>

        <div className="movie-detail-info">
          <div className="cinema-eyebrow">
            <span className="cinema-eyebrow-dot" aria-hidden="true" />
            <span>Thông tin phim chiếu rạp</span>
          </div>
          <h1>{movie.title}</h1>
          <div className="movie-meta-pills">
            <p className="cinema-pill cinema-pill-amber m-0">
              <ClockIcon />
              <span>
                {movie.durationMinutes} phút {movie.ageRating && `· ${movie.ageRating}`}
              </span>
            </p>
            <span className="cinema-pill cinema-pill-cyan">2D · 3D · IMAX</span>
          </div>
          {movie.synopsis && <p className="m-0 mb-4 max-w-2xl text-sm leading-relaxed text-[#D4D7E0]">{movie.synopsis}</p>}

          <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />

          <div className="mt-4 pt-3 border-t border-white/10">
            <a
              href={`/share/movies/${movie.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#1EB7E8] bg-[#1EB7E8]/10 px-4 py-2 text-sm font-semibold text-[#7EE0FF] no-underline hover:bg-[#1EB7E8]/20 hover:text-white"
            >
              Trang chia sẻ phim
            </a>
          </div>
        </div>
      </section>

      <div className="section-head">
        <div className="section-head-title">
          <span className="section-accent-bar" aria-hidden="true" />
          <h2 className="m-0 text-xl font-bold">Suất chiếu mở bán</h2>
        </div>
        <span className="section-count">{total} suất chiếu</span>
      </div>

      <ShowtimeFilters key={JSON.stringify(filters)} cinemas={cinemas} filters={filters} />

      {navigation.state !== "idle" && (
        <p role="status" className="text-sm text-[#7EE0FF]">Đang tải suất chiếu…</p>
      )}

      {showtimes.items.length ? (
        <ul className="showtimes">
          {showtimes.items.map(({ id, startsAt, format, cinemaId }) => (
            <li key={id}>
              <Link to={`/showtimes/${id}/seats`}>
                <span>
                  {names.get(cinemaId) ?? "Rạp chưa xác định"} · <time dateTime={startsAt}>{showtimeFormat.format(new Date(startsAt))}</time> · {format} · Chọn ghế
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel text-center">
          <p className="m-0 text-[#B8BECB]">Chưa có suất chiếu mở bán.</p>
        </div>
      )}

      {pages > 1 && (
        <nav className="pager" aria-label="Phân trang suất chiếu">
          {page > 1 && <Link to={href(page - 1)}>Trang trước</Link>}
          <span>Trang {page}/{pages}</span>
          {page < pages && <Link to={href(page + 1)}>Trang sau</Link>}
        </nav>
      )}
    </>
  );
}
