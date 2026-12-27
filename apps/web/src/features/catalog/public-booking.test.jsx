import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { api } from "../../api/client.js";
import { BookPage } from "./book-page.jsx";
import { QuickBookForm } from "./quick-book.jsx";
import { Schedule } from "./schedule.jsx";
import { showtimeDateKey } from "./showtime-date.js";

const movies = Array.from({ length: 101 }, (_, index) => ({ id: `m${index + 1}`, title: `Phim ${index + 1}` }));
const cinemas = Array.from({ length: 101 }, (_, index) => ({ id: `c${index + 1}`, name: `Rạp ${index + 1}` }));
const movie = movies.at(-1);
const makeShowtime = (id, cinemaId, startsAt) => ({ id, cinemaId, startsAt, movieId: movie.id, format: "2D" });
const firstNight = makeShowtime("first-night", "c101", "2030-08-04T17:30:00Z");
const secondNight = makeShowtime("second-night", "c101", "2030-08-05T17:30:00Z");
const showtimes = [
  ...Array.from({ length: 100 }, (_, index) => makeShowtime(`s${index}`, "c1", "2030-08-04T10:00:00Z")),
  firstNight, secondNight,
];
const datasets = { "/movies": movies, "/cinemas": cinemas, "/showtimes": showtimes };

function pageResponse(items, { page, pageSize }) {
  return { data: { data: {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: items.length },
  } } };
}

function mockCatalog(inventory = showtimes) {
  return vi.spyOn(api, "get").mockImplementation(async (path, { params }) => {
    const items = path === "/showtimes" ? inventory.filter(item =>
      (!params.movieId || item.movieId === params.movieId) &&
      (!params.cinemaId || item.cinemaId === params.cinemaId) &&
      (!params.date || showtimeDateKey(item.startsAt) === params.date)
    ) : datasets[path];
    return pageResponse(items, params);
  });
}

function withQueries(element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{element}</QueryClientProvider>;
}

function SeatRoute() {
  return <h1>{useLocation().pathname}</h1>;
}

function renderRoute(path, Component) {
  const router = createMemoryRouter([
    { path, Component },
    { path: "/showtimes/:id/seats", Component: SeatRoute },
  ], { initialEntries: [path] });
  return render(withQueries(<RouterProvider router={router} />));
}

describe("public booking catalog", () => {
  it("keeps identical showtime hours on separate local dates and filters results from later pages", async () => {
    const get = mockCatalog(showtimes.map(item => ({ ...item, cinemaId: "c101" })));
    const user = userEvent.setup();
    renderRoute("/cinemas", () => <Schedule cinemaId="c101" />);

    await user.click(await screen.findByRole("button", { name: /05\/08/ }));
    expect(await screen.findByRole("link", { name: /00:30 · 2D · Chọn ghế/ }))
      .toHaveAttribute("href", "/showtimes/first-night/seats");
    await user.click(screen.getByRole("button", { name: /06\/08/ }));
    expect(screen.getByRole("link", { name: /00:30 · 2D · Chọn ghế/ }))
      .toHaveAttribute("href", "/showtimes/second-night/seats");
    expect(get).toHaveBeenCalledWith("/movies", expect.objectContaining({ params: { page: 2, pageSize: 100 } }));
    expect(get).toHaveBeenCalledWith("/showtimes", expect.objectContaining({
      params: { cinemaId: "c101", page: 2, pageSize: 100 },
    }));
  });

  it("books a movie, cinema and date from later pages and retains the movie filter on every showtime request", async () => {
    const get = mockCatalog();
    const user = userEvent.setup();
    renderRoute("/", QuickBookForm);

    await user.click(await screen.findByRole("button", { name: "Tải thêm phim" }));
    await screen.findByRole("option", { name: movie.title });
    await user.selectOptions(screen.getByLabelText("Phim"), movie.id);
    await user.click(await screen.findByRole("button", { name: "Tải thêm suất chiếu" }));
    await screen.findByRole("option", { name: "Rạp 101" });
    await user.selectOptions(screen.getByLabelText("Rạp"), "c101");
    await user.selectOptions(screen.getByLabelText("Ngày chiếu"), "2030-08-06");
    await screen.findByRole("option", { name: /00:30/ });
    await user.selectOptions(screen.getByLabelText("Giờ chiếu"), secondNight.id);
    await user.click(screen.getByRole("button", { name: /Chọn ghế/ }));
    expect(await screen.findByRole("heading", { name: "/showtimes/second-night/seats" })).toBeVisible();

    const params = get.mock.calls.filter(([path]) => path === "/showtimes").map(([, options]) => options.params);
    expect(params).toEqual([
      ...[1, 2].map(page => ({ movieId: movie.id, page, pageSize: 100 })),
      { movieId: movie.id, cinemaId: "c101", date: "2030-08-06", page: 1, pageSize: 100 },
    ]);
  });

  it("loads later pages of movies only on request in the home QuickBook", async () => {
    const get = mockCatalog();
    const user = userEvent.setup();
    render(withQueries(<MemoryRouter><QuickBookForm /></MemoryRouter>));

    const more = await screen.findByRole("button", { name: "Tải thêm phim" });
    expect(get).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("option", { name: movie.title })).not.toBeInTheDocument();
    await user.click(more);
    expect(await screen.findByRole("option", { name: movie.title })).toHaveAttribute("data-no-translate");
    expect(get).toHaveBeenCalledWith("/movies", expect.objectContaining({
      params: { status: "now_showing", page: 2, pageSize: 100 },
    }));
  });

  it.each(["/cinemas", "/showtimes"])("reports %s errors separately and retries the failed request", async failedPath => {
    let failed = true;
    const get = vi.spyOn(api, "get").mockImplementation(async (path, { params }) => {
      if (path === failedPath && failed) throw { response: { status: 503 } };
      return pageResponse(path === "/showtimes" ? [] : path === "/movies" ? [movie] : [cinemas[0]], params);
    });
    const user = userEvent.setup();
    render(withQueries(<MemoryRouter><QuickBookForm /></MemoryRouter>));
    await screen.findByRole("option", { name: movie.title });
    await user.selectOptions(screen.getByLabelText("Phim"), movie.id);

    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu đặt vé.");
    expect(screen.queryByText("Chưa có suất chiếu mở bán cho lựa chọn này.")).toBeNull();
    expect(screen.getByRole("button", { name: /Chọn ghế/ })).toBeDisabled();

    failed = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có suất chiếu mở bán cho lựa chọn này.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(get.mock.calls.map(([path]) => path).filter(path => path === failedPath)).toHaveLength(2);
    expect(get.mock.calls.map(([path]) => path).filter(path => path !== failedPath)).toHaveLength(2);
  });

  it.each([
    [404, "Không tìm thấy phim đã chọn."],
    [500, "Không tải được dữ liệu đặt vé."],
  ])("reports a %s deep-link lookup failure and retries the movie request", async (status, message) => {
    const moviePath = "/movies/" + movie.id;
    const detail = vi.fn()
      .mockRejectedValueOnce({ response: { status } })
      .mockResolvedValue({ data: { data: { ...movie, status: "now_showing" } } });
    const get = vi.spyOn(api, "get").mockImplementation(async (path, options) => {
      if (path === moviePath) return detail();
      return pageResponse(path === "/movies" ? movies : [], options.params);
    });
    const user = userEvent.setup();
    render(withQueries(<MemoryRouter initialEntries={["/book/" + movie.id]}>
      <Routes><Route path="/book/:movieId" element={<BookPage />} /></Routes>
    </MemoryRouter>));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Phim")).toHaveValue("");
    expect(screen.getByRole("button", { name: /Chọn ghế/ })).toBeDisabled();
    expect(get.mock.calls.map(([path]) => path)).toEqual(["/movies", moviePath]);

    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await screen.findByRole("option", { name: movie.title });
    expect(screen.getByLabelText("Phim")).toHaveValue(movie.id);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(detail).toHaveBeenCalledTimes(2);
    expect(get.mock.calls.filter(([path]) => path === "/movies")).toHaveLength(1);
  });
});
