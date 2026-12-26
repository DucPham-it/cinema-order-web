import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { api } from "../../api/client.js";
import { BookPage, loadBookPage } from "./book-page.jsx";
import { QuickBookForm } from "./quick-book.jsx";
import { SchedulePage, loadSchedule } from "./schedule-page.jsx";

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

function mockCatalog() {
  return vi.spyOn(api, "get").mockImplementation(async (path, { params }) => {
    const items = datasets[path];
    return pageResponse(params.movieId ? items.filter(item => item.movieId === params.movieId) : items, params);
  });
}

function withQueries(element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{element}</QueryClientProvider>;
}

function SeatRoute() {
  return <h1>{useLocation().pathname}</h1>;
}

function renderRoute(path, loader, Component) {
  const router = createMemoryRouter([
    { path, loader, Component, HydrateFallback: () => null },
    { path: "/showtimes/:id/seats", Component: SeatRoute },
  ], { initialEntries: [path.replace(":movieId", movie.id)] });
  return render(withQueries(<RouterProvider router={router} />));
}

describe("public booking catalog", () => {
  it("keeps identical showtime hours on separate local dates and filters results from later pages", async () => {
    const get = mockCatalog();
    const user = userEvent.setup();
    renderRoute("/schedule", loadSchedule, SchedulePage);

    expect(await screen.findByRole("link", { name: /05\/08\/2030 · 00:30 · 2D/ }))
      .toHaveAttribute("href", "/showtimes/first-night/seats");
    expect(screen.getByRole("link", { name: /06\/08\/2030 · 00:30 · 2D/ }))
      .toHaveAttribute("href", "/showtimes/second-night/seats");
    expect(screen.getByRole("heading", { name: movie.title })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Rạp 101" })).toBeVisible();

    await user.selectOptions(screen.getByLabelText("Rạp chiếu"), "c101");
    await user.selectOptions(screen.getByLabelText("Phim"), movie.id);
    await user.selectOptions(screen.getByLabelText("Ngày chiếu"), "2030-08-06");
    expect(screen.queryByRole("link", { name: /05\/08\/2030 · 00:30 · 2D/ })).toBeNull();
    expect(screen.getByRole("link", { name: /06\/08\/2030 · 00:30 · 2D/ })).toBeVisible();
    for (const path of Object.keys(datasets)) {
      expect(get).toHaveBeenCalledWith(path, expect.objectContaining({ params: { page: 2, pageSize: 100 } }));
    }
  });

  it("books a movie, cinema and date from later pages and retains the movie filter on every showtime request", async () => {
    const get = mockCatalog();
    const user = userEvent.setup();
    renderRoute("/book/:movieId", loadBookPage, BookPage);

    expect(await screen.findByLabelText("Phim")).toHaveValue(movie.id);
    await screen.findByRole("option", { name: "Rạp 101" });
    await user.selectOptions(screen.getByLabelText("Rạp"), "c101");
    await user.selectOptions(screen.getByLabelText("Ngày chiếu"), "2030-08-06");
    await user.selectOptions(screen.getByLabelText("Giờ chiếu"), secondNight.id);
    await user.click(screen.getByRole("button", { name: /Chọn ghế/ }));
    expect(await screen.findByRole("heading", { name: "/showtimes/second-night/seats" })).toBeVisible();

    const params = get.mock.calls.filter(([path]) => path === "/showtimes").map(([, options]) => options.params);
    expect(params).toEqual([1, 2].map(page => ({ movieId: movie.id, page, pageSize: 100 })));
  });

  it("offers movies from later pages in the home QuickBook", async () => {
    const get = mockCatalog();
    render(withQueries(<MemoryRouter><QuickBookForm /></MemoryRouter>));

    expect(await screen.findByRole("option", { name: movie.title })).toHaveAttribute("data-no-translate");
    expect(get).toHaveBeenCalledWith("/movies", expect.objectContaining({
      params: { status: "now_showing", page: 2, pageSize: 100 },
    }));
  });

  it.each(["/cinemas", "/showtimes"])("reports %s errors separately and retries the failed request", async failedPath => {
    let failed = true;
    const get = vi.spyOn(api, "get").mockImplementation(async (path, { params }) => {
      if (path === failedPath && failed) throw { response: { status: 503 } };
      return pageResponse(path === "/showtimes" ? [] : [cinemas[0]], params);
    });
    const user = userEvent.setup();
    render(withQueries(<MemoryRouter><QuickBookForm movies={[movie]} initialMovieId={movie.id} /></MemoryRouter>));

    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu đặt vé.");
    expect(screen.queryByText("Chưa có suất chiếu mở bán cho lựa chọn này.")).toBeNull();
    expect(screen.getByRole("button", { name: /Chọn ghế/ })).toBeDisabled();

    failed = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Chưa có suất chiếu mở bán cho lựa chọn này.");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(get.mock.calls.map(([path]) => path).filter(path => path === failedPath)).toHaveLength(2);
    expect(get.mock.calls.map(([path]) => path).filter(path => path !== failedPath)).toHaveLength(1);
  });
});
