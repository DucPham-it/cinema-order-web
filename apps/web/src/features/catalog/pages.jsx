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

// Classic theater poster art palettes from docs/design/prototype.html (.p0 - .p5).
const posterPalettes = [
  "radial-gradient(circle at 50% 37%, #ffcf65 0 21%, #c65b2d 22% 32%, #241f42 72%)",
  "repeating-linear-gradient(135deg, #0e3146 0px, #0e3146 18px, #376b80 20px, #123654 24px)",
  "linear-gradient(145deg, #ecc879, #59744e 42%, #192927 43%, #213b39 60%, #e5cda2 61%)",
  "linear-gradient(20deg, #172d4b 0 23%, #b33f2e 24% 55%, #e8ab5b 56%)",
  "radial-gradient(circle at 35% 28%, #eedcaa 0 15%, #aebd7a 16% 36%, #466b52 37% 66%, #15334c 67%)",
  "radial-gradient(circle at 60% 20%, #f0e3c4 0 10%, #203858 11% 40%, #0c192c 62%)",
];

function posterBackground(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return posterPalettes[hash % posterPalettes.length];
}

function FilmFallbackArt({ movie }) {
  return (
    <div className="movie-poster-fallback" style={{ background: posterBackground(movie.id ?? movie.title) }} aria-hidden="true">
      {movie.ageRating && <span className="movie-poster-badge">{movie.ageRating}</span>}
      <div>
        <span className="movie-poster-credit">CINEFILM PICTURES</span>
        <p className="movie-poster-title">{movie.title}</p>
      </div>
    </div>
  );
}

function MoviePoster({ movie, width = 160, height = 240 }) {
  const [broken, setBroken] = useState(false);
  if (!movie.posterUrl || broken) return <FilmFallbackArt movie={movie} />;
  return (
    <>
      <img src={movie.posterUrl} alt="" loading="lazy" width={width} height={height} onError={() => setBroken(true)} />
      {movie.ageRating && <span className="movie-poster-badge">{movie.ageRating}</span>}
    </>
  );
}

export function MovieSearch({ initial, inputId = "movie-search" }) {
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
      <label htmlFor={inputId} className="sr-only">Tên phim</label>
      <input
        id={inputId}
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
  },
  {
    code: "3D",
    title: "3D Dolby Atmos",
    desc: "Hiệu ứng chiều sâu sống động kết hợp âm thanh đa chiều chân thực đến từng chi tiết.",
  },
  {
    code: "2D",
    title: "2D Tiêu chuẩn",
    desc: "Hình ảnh sắc nét chuẩn rạp, suất chiếu liên tục cả ngày phù hợp mọi lịch trình.",
  },
  {
    code: "VIP",
    title: "Ghế VIP & Ghế Đôi",
    desc: "Vị trí trung tâm tầm nhìn lý tưởng, không gian rộng rãi riêng tư cho cặp đôi và gia đình.",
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
      <section className="ticket-band" aria-label="Tra cứu vé đã đặt">
        <div>
          <h2>Tra cứu vé đã đặt</h2>
          <p>Kiểm tra thông tin đơn đặt chỗ, mã QR vé điện tử hoặc gửi yêu cầu hủy bằng mã đặt chỗ.</p>
        </div>
        <Link to="/lookup" className="ticket-band-cta">
          Tra cứu vé →
        </Link>
      </section>

      <section id="cinema-formats" aria-label="Trải nghiệm phòng chiếu">
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="m-0 text-2xl">Trải nghiệm định dạng phòng chiếu</h2>
          </div>
          <span className="section-count">Chuẩn âm thanh &amp; hình ảnh rạp chiếu hiện đại</span>
        </div>
        <div className="cinema-format-grid">
          {cinemaFormats.map(item => (
            <article key={item.code} className="cinema-format-card">
              <span className="cinema-format-icon">{item.code}</span>
              <h3 className="m-0 text-base font-bold text-[#212156]">{item.title}</h3>
              <p className="m-0 text-sm leading-relaxed text-[#645E69]">{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="cinema-offers" className="cinema-promo-banner" aria-label="Ưu đãi và combo bắp nước">
        <div className="space-y-2.5">
          <span className="cinema-eyebrow text-[#FFDFA0]">
            <span className="cinema-eyebrow-dot bg-[#EFB63F]" aria-hidden="true" />
            Combo Bắp Nước &amp; Ưu Đãi Rạp
          </span>
          <h2 className="m-0 text-3xl text-[#FFF6E3]">
            Đặt kèm combo ngay lúc chọn ghế — nhận tại quầy không chờ đợi
          </h2>
          <p className="m-0 text-sm leading-relaxed text-[#E8DCCD]">
            Tiết kiệm thời gian trước giờ chiếu khi thêm Combo Bắp Nước trực tiếp trong bước thanh toán. Hệ thống tự động
            tính tổng tiền minh bạch theo từng rạp và lưu chung trên một mã đặt chỗ duy nhất.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md bg-white/10 p-4 border border-white/15">
            <p className="m-0 text-xs font-bold uppercase tracking-wider text-[#EFB63F]">Combo đơn</p>
            <p className="mt-1 mb-0 text-lg font-extrabold text-[#FFFAF5]">Từ 65.000₫</p>
            <p className="mt-1 mb-0 text-xs text-[#E8DCCD]">1 bắp giòn + 1 nước mát</p>
          </div>
          <div className="rounded-md bg-white/10 p-4 border border-white/15">
            <p className="m-0 text-xs font-bold uppercase tracking-wider text-[#EFB63F]">Combo đôi</p>
            <p className="mt-1 mb-0 text-lg font-extrabold text-[#FFFAF5]">Từ 85.000₫</p>
            <p className="mt-1 mb-0 text-xs text-[#E8DCCD]">1 bắp lớn + 2 nước ngọt</p>
          </div>
          <div className="col-span-2 rounded-md bg-white/8 px-4 py-3 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F9EFE5]">
            <span>Hỗ trợ hủy &amp; hoàn vé linh hoạt trước giờ chiếu 120 phút</span>
            <span className="font-bold text-[#EFB63F]">Vé QR tức thì</span>
          </div>
        </div>
      </section>

      <section id="booking-steps" aria-label="Quy trình đặt vé">
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="m-0 text-2xl">Đặt vé dễ dàng trong 3 bước</h2>
          </div>
        </div>
        <div className="cinema-steps-grid">
          {bookingSteps.map(item => (
            <div key={item.step} className="cinema-step-card">
              <span className="cinema-step-num" aria-hidden="true">{item.step}</span>
              <div>
                <h3 className="m-0 text-base font-bold text-[#212156]">{item.title}</h3>
                <p className="mt-1.5 mb-0 text-sm leading-relaxed text-[#645E69]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="cinema-join" className="cinema-join-split" aria-label="Thành viên CineFilm">
        <div className="space-y-2.5">
          <span className="cinema-eyebrow">
            <span className="cinema-eyebrow-dot" aria-hidden="true" />
            Thành viên CineFilm
          </span>
          <h2 className="m-0 text-3xl text-[#212156]">
            Quản lý toàn bộ vé điện tử và lịch sử đặt chỗ tại một nơi
          </h2>
          <p className="m-0 text-sm leading-relaxed text-[#645E69]">
            Tạo tài khoản khách hàng để lưu sẵn thông tin liên hệ khi đặt vé, xem lại mã QR mọi lúc trong mục Vé của tôi,
            hoặc tra cứu nhanh bằng mã đặt chỗ nếu bạn đặt vé với tư cách khách vãng lai.
          </p>
        </div>
        <div className="cinema-join-card">
          <p className="m-0 text-lg font-extrabold text-[#212156]">Bắt đầu trải nghiệm ngay</p>
          <p className="m-0 text-sm text-[#645E69]">
            Đặt vé không cần chờ đợi, giữ ghế trực tuyến theo thời gian thực.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center justify-center rounded-[6px] bg-[#A52C20] px-5 py-2 text-sm font-bold text-white no-underline hover:bg-[#8E251B] hover:text-white"
            >
              Tạo tài khoản mới
            </Link>
            <Link
              to="/lookup"
              className="inline-flex min-h-11 items-center justify-center rounded-[6px] border border-[#A52C20] bg-transparent px-5 py-2 text-sm font-bold text-[#A52C20] no-underline hover:bg-[#F3E5D7]"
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
              <span>NOW SHOWING · Lịch chiếu trực tuyến</span>
            </div>
            <h1 className="cinema-hero-title">Phim</h1>
            <p className="cinema-hero-sub">
              Khám phá danh sách phim đang chiếu, tra cứu suất chiếu theo rạp và giữ ghế yêu thích chỉ trong vài giây.
            </p>
          </div>
          <div className="cinema-hero-pills" aria-hidden="true">
            <span className="cinema-pill cinema-pill-gold">2D · 3D · IMAX</span>
            <span className="cinema-pill">Vé điện tử QR</span>
            <span className="cinema-pill">{pagination.total} tựa phim</span>
          </div>
        </div>
      </section>

      <section id="movie-catalog" aria-label="Kết quả tìm phim" aria-busy={navigation.state !== "idle"}>
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold uppercase tracking-wide text-[#212156]">
              {q ? `Kết quả cho "${q}"` : "Phim tại rạp"}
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
                  <MoviePoster movie={movie} width={160} height={240} />
                </div>
                <div className="movie-card-body">
                  <h2>
                    <Link to={`/movies/${movie.id}`}>{movie.title}</Link>
                  </h2>
                  <p className="movie-meta-line" aria-hidden="true">
                    {movie.durationMinutes ? `${movie.durationMinutes} phút` : "Chiếu rạp"}
                    {movie.ageRating ? ` · ${movie.ageRating}` : " · 2D/3D"}
                  </p>
                  <span className="movie-card-cta" aria-hidden="true">Đặt vé ngay</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="panel text-center">
            <p className="m-0 text-base text-[#645E69]">Không có phim phù hợp.</p>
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
      <div className="mb-3 text-sm text-[#645E69]">
        <Link to="/" className="font-semibold text-[#A52C20] no-underline hover:underline">
          ← Danh sách phim
        </Link>
      </div>

      <section className="movie-detail-hero">
        <div className="movie-detail-poster">
          <MoviePoster movie={movie} width={250} height={375} />
        </div>

        <div className="movie-detail-info">
          <div className="cinema-eyebrow">
            <span className="cinema-eyebrow-dot" aria-hidden="true" />
            <span>Thông tin phim chiếu rạp</span>
          </div>
          <h1>{movie.title}</h1>
          <div className="movie-meta-pills">
            <p className="cinema-pill m-0">
              {movie.durationMinutes} phút {movie.ageRating && `· ${movie.ageRating}`}
            </p>
            <span className="cinema-pill">2D · 3D · IMAX</span>
          </div>
          {movie.synopsis && <p className="m-0 mb-4 max-w-2xl text-sm leading-relaxed text-[#24213D]">{movie.synopsis}</p>}

          <Trailer key={movie.id} title={movie.title} url={movie.trailerUrl} />

          <div className="mt-4 pt-4 border-t border-dashed border-[#DED1C5]">
            <a
              href={`/share/movies/${movie.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-[6px] border border-[#DED1C5] bg-[#FFFAF5] px-4 py-2 text-sm font-bold text-[#212156] no-underline hover:bg-[#F3E5D7] hover:text-[#A52C20]"
            >
              Trang chia sẻ phim
            </a>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div className="section-head-title">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="m-0 text-2xl">Suất chiếu mở bán</h2>
          </div>
          <span className="section-count">{total} suất chiếu</span>
        </div>

        <ShowtimeFilters key={JSON.stringify(filters)} cinemas={cinemas} filters={filters} />

        {navigation.state !== "idle" && (
          <p role="status" className="text-sm font-semibold text-[#212156]">Đang tải suất chiếu…</p>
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
          <div className="py-6 text-center">
            <p className="m-0 text-[#645E69]">Chưa có suất chiếu mở bán.</p>
          </div>
        )}

        {pages > 1 && (
          <nav className="pager" aria-label="Phân trang suất chiếu">
            {page > 1 && <Link to={href(page - 1)}>Trang trước</Link>}
            <span>Trang {page}/{pages}</span>
            {page < pages && <Link to={href(page + 1)}>Trang sau</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
