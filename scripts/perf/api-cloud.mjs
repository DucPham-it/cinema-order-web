import { performance } from "node:perf_hooks";
import { writeFileSync, mkdirSync } from "node:fs";

const base = "https://cinema-core-k6y6.onrender.com";

async function request(path) {
  const start = performance.now();

  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(30000),
  });

  const body = await response.json();
  const ms = performance.now() - start;

  if (response.status !== 200) {
    throw new Error(`HTTP ${response.status}: ${path}`);
  }

  return { ms, data: body.data };
}

async function benchmark(name, path, threshold, verify) {
  const warmup = [];
  const samples = [];

  for (let i = 0; i < 5; i++) {
    const result = await request(path);
    verify(result.data);
    warmup.push(result.ms);
  }

  for (let i = 0; i < 30; i++) {
    const result = await request(path);
    verify(result.data);
    samples.push(result.ms);
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const round = n => Number(n.toFixed(3));

  const median = (sorted[14] + sorted[15]) / 2;
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];

  return {
    name,
    path,
    threshold,
    minMs: round(sorted[0]),
    averageMs: round(samples.reduce((a, b) => a + b, 0) / 30),
    medianMs: round(median),
    p95Ms: round(p95),
    maxMs: round(sorted[29]),
    passed: p95 < threshold,
    warmup,
    samples,
  };
}

const initial = await request("/api/v1/showtimes?page=1&pageSize=20");
const showtime = initial.data.items[0];

if (!showtime) {
  throw new Error("No available showtime");
}

const date = new Date(
  Date.parse(showtime.startsAt) + 7 * 3600000
).toISOString().slice(0, 10);

const filters = new URLSearchParams({
  movieId: showtime.movieId,
  cinemaId: showtime.cinemaId,
  date,
  page: "1",
  pageSize: "20",
});

const verifyList = data => {
  if (!data?.items?.length) {
    throw new Error("Empty list");
  }
};

const results = [];

results.push(await benchmark(
  "Movies",
  "/api/v1/movies?page=1&pageSize=20",
  200,
  verifyList
));

results.push(await benchmark(
  "Genres",
  "/api/v1/genres?page=1&pageSize=20",
  200,
  verifyList
));

results.push(await benchmark(
  "Showtimes",
  `/api/v1/showtimes?${filters}`,
  200,
  data => {
    if (!data?.items?.some(s => s.id === showtime.id)) {
      throw new Error("Showtime not found");
    }
  }
));

results.push(await benchmark(
  "Seats",
  `/api/v1/showtimes/${showtime.id}/seats`,
  100,
  data => {
    if (!data?.seats?.length) {
      throw new Error("Empty seat map");
    }
  }
));

console.table(
  results.map(({ warmup, samples, path, ...result }) => result)
);

mkdirSync("perf-results/final", { recursive: true });

writeFileSync(
  "perf-results/final/api-cloud.json",
  JSON.stringify({
    measuredAt: new Date().toISOString(),
    base,
    showtimeId: showtime.id,
    results,
  }, null, 2)
);
