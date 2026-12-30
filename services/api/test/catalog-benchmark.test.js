import { Router } from "express";
import request from "supertest";
import { expect, test, vi } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createHttpSecurity } from "../src/middleware/http-security.js";
import { createMovieBenchmarkRouter } from "../src/modules/catalog/benchmark.js";
import { createCatalogRouter, createShareRouter } from "../src/modules/catalog/routes.js";

test("SSR benchmark rate-limits before catalog access with a separate budget per trusted client IP", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const movie = { id, title: "Phim thử nghiệm", synopsis: "Nội dung phim", genreIds: [id] };
  const catalog = {
    movieById: vi.fn().mockResolvedValue(movie),
    listGenres: vi.fn().mockResolvedValue({ items: [{ id, name: "Phiêu lưu" }], pagination: { total: 1 } }),
  };
  const app = createApp({
    serviceName: "benchmark-security-test",
    logLevel: "silent",
    trustProxyHops: 1,
    pageRouter: Router().use(createMovieBenchmarkRouter(catalog), createShareRouter(catalog)),
    apiRouter: createCatalogRouter(catalog),
    beforeApi: [createHttpSecurity().globalLimiter],
  });

  const get = (path, ip = "198.51.100.10") => request(app).get(path).set("X-Forwarded-For", ip);
  const benchmark = `/benchmark/ssr/movies/${id}`;
  for (let i = 0; i < 120; i++) await get(benchmark).expect(200);

  const blocked = await get(benchmark, "203.0.113.10, 198.51.100.10").expect(429);
  expect(blocked.body.error.code).toBe("RATE_LIMITED");
  expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  expect(catalog.movieById).toHaveBeenCalledTimes(120);
  expect(catalog.listGenres).toHaveBeenCalledTimes(120);

  await get(benchmark, "198.51.100.11").expect(200);
  const api = await get(`/api/v1/movies/${id}`).expect(200);
  expect(api.headers.ratelimit).toMatch(/\bremaining=299\b/);
  const share = await get(`/share/movies/${id}`).expect(200);
  expect(share.headers.ratelimit).toBeUndefined();
});
