# Final Performance Evidence — 2026-12-30

## Results

| Metric | Target | Result | Status |
|---|---:|---:|---|
| Lighthouse Desktop | >= 80 | 96 | PASS |
| Initial JS/CSS gzip | <= 250 KB | 185.945 KB | PASS |
| Movies API (Render P95) | < 200 ms | 157.925 ms | PASS |
| Genres API (Render P95) | < 200 ms | 76.650 ms | PASS |
| Showtimes API (Render P95) | < 200 ms | 74.762 ms | PASS |
| Seats API (Render P95) | < 100 ms | 75.823 ms | PASS |
| Showtimes API (Local P95) | < 200 ms | 4.713 ms | PASS |
| Seats API (Local P95) | < 100 ms | 7.327 ms | PASS |
| EXPLAIN ANALYZE - Showtimes | Analysis | 0.128 ms | Completed |
| EXPLAIN ANALYZE - Seats | Analysis | 0.446 ms | Completed |
| Autocannon | Load testing | 45,845 successful responses | Completed |

## Environment

- Frontend: https://cinema-order-web.vercel.app
- Core API: https://cinema-core-k6y6.onrender.com
- Local database: PostgreSQL 17, performance fixture v2
- Node.js: v24.22.0
- Lighthouse: 12.8.2
- API benchmark: 5 warm-up requests, 30 measured requests
- Autocannon: 1, 5 and 10 concurrent connections,
  10 seconds per scenario on local Catalog Router.
- Autocannon reported no HTTP errors or timeouts during measurement.
  Pending connection acquisitions were aborted during shutdown.

## Reproduction scripts

- scripts/perf/api.mjs
- scripts/perf/api-cloud.mjs
- scripts/perf/web.mjs
- scripts/perf/bundle-cloud.mjs
- scripts/perf/autocannon.mjs

Autocannon dependency:

    npm install --no-save --package-lock=false autocannon

Local and cloud benchmarks use different datasets and
deployment conditions. Results should be interpreted accordingly.
