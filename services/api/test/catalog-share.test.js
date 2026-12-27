import express from "express";
import request from "supertest";
import { expect, test } from "vitest";
import { createShareRouter } from "../src/modules/catalog/routes.js";

test("the movie share page localizes its navigation while preserving the original movie content", async () => {
  const movie = {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Mặt Trời & Mặt Trăng",
    synopsis: "Nội dung gốc của phim.",
  };
  const app = express().use(createShareRouter({ movieById: async () => movie }, "https://cinema.example.test"));
  const path = `/share/movies/${movie.id}`;
  for (const [query, language, label] of [["", "vi", "Xem phim và lịch chiếu"], ["?lang=en", "en", "View movie and showtimes"]]) {
    const { text } = await request(app).get(path + query).expect(200);
    expect(text).toContain(`<html lang="${language}">`);
    expect(text).toContain(`<a href="https://cinema.example.test/movies/${movie.id}">${label}</a>`);
    expect(text).toContain("<h1>Mặt Trời &amp; Mặt Trăng</h1>");
    expect(text).toContain(`<p>${movie.synopsis}</p>`);
  }
});
