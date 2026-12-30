import { createRoot } from "react-dom/client";
import { brand, messages, MovieBenchmark, movieGenreNames, uuidPattern } from "../../../packages/movie-benchmark/view.js";

async function read(path) {
  const response = await fetch(`/api/v1${path}`, { credentials: "omit" });
  if (!response.ok) throw new Error("Catalog request failed", { cause: response.status });
  return (await response.json()).data;
}

const root = createRoot(document.getElementById("benchmark-root"));
async function showMovie() {
  const id = location.pathname.match(/^\/benchmark\/csr\/movies\/([^/]+)\/?$/)?.[1];
  if (!uuidPattern.test(id ?? "")) {
    root.render(<MovieBenchmark message={messages.invalid} />);
    return;
  }

  root.render(<MovieBenchmark message={messages.loading} />);
  try {
    const movie = await read(`/movies/${id.toLowerCase()}`);
    const genres = await movieGenreNames(movie.genreIds, (query) => read(`/genres?${new URLSearchParams(query)}`));
    document.title = `${movie.title} | ${brand}`;
    root.render(<MovieBenchmark movie={movie} genres={genres} />);
  } catch (error) {
    root.render(<MovieBenchmark message={error.cause === 404 ? messages.missing : messages.unavailable} />);
  }
}

void showMovie();
