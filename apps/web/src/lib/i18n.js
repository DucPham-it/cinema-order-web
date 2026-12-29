import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "starlight-language";

// The schedule filter selects one movie, unlike the Movies navigation link.
export const scheduleMovieLabel = { vi: "Phim", en: "Movie" };

// Normalize known catalog vocabulary while leaving names and unrecognized data intact.
const catalogLabels = {
  "Siêu Anh Hùng": "Siêu anh hùng",
  "Hành Động": "Hành động",
  "Khoa Học Viễn Tưởng": "Khoa học viễn tưởng",
  "Phiêu Lưu": "Phiêu lưu",
  "Kinh Dị": "Kinh dị",
  "Tình Cảm": "Tình cảm",
  "Thần Thoại": "Thần thoại",
  "Hồi Hộp": "Hồi hộp",
  "Tâm Lý": "Tâm lý",
  "Drama": "Tâm lý",
  "Phim Ca Nhạc": "Phim ca nhạc",
  "Sử Thi": "Sử thi",
  "Nhật bản": "Nhật Bản",
  "Thái lan": "Thái Lan",
  "Hàn quốc": "Hàn Quốc",
  "Phụ Đề": "Phụ đề",
  "Lồng Tiếng": "Lồng tiếng",
  "VN": "Tiếng Việt",
};

export const catalogLabel = value => Object.hasOwn(catalogLabels, value) ? catalogLabels[value] : value;

export const localizeComboName = (name, t) => name.split(" · ").map(part => t(part)).join(" · ");

function readLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

let currentLanguage = "vi";
let englishMessages;
let languageRequest = 0;
const listeners = new Set();
const subscribe = listener => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const getLanguage = () => currentLanguage;

// Only normalize known genre names. Custom labels are not UI translation keys.
const genreLabels = new Map([
  "Siêu anh hùng", "Hành động", "Khoa học viễn tưởng", "Hoạt hình", "Hài", "Phiêu lưu",
  "Kinh dị", "Tình cảm", "Thần thoại", "Hồi hộp", "Gia đình", "Tâm lý", "Phim ca nhạc", "Sử thi",
].map(label => [label.toLowerCase(), label]));
genreLabels.set("drama", "Tâm lý");

export function genreLabel(name, t) {
  const label = genreLabels.get(name.trim().toLowerCase());
  return label ? t(label) : name;
}

export function translateText(key, language = currentLanguage, values) {
  if (typeof key !== "string") return key;
  const trimmed = key.trim();
  const template = language === "en" && englishMessages && Object.hasOwn(englishMessages, trimmed)
    ? key.replace(trimmed, () => englishMessages[trimmed])
    : key;
  return values ? template.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token) : template;
}

function syncDocumentLanguage() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = currentLanguage;
  document.title = translateText("Starlight Cinema | Phim và lịch chiếu");
  document.querySelector('meta[name="description"]')?.setAttribute("content",
    translateText("Starlight Cinema — Tìm phim, lịch chiếu và đặt vé trực tuyến."));
}

export async function initializeLanguage() {
  if (readLanguage() === "en") {
    try {
      await setLanguage("en");
    } catch {
      // Render the source language if the English chunk cannot be loaded.
      syncDocumentLanguage();
    }
  } else {
    syncDocumentLanguage();
  }
}

export function setLanguage(next) {
  const request = ++languageRequest;
  const language = next === "en" ? "en" : "vi";
  if (language === "en" && !englishMessages) {
    return import("./i18n-en.js").then(({ translations }) => {
      englishMessages = translations;
      if (request === languageRequest) applyLanguage(language);
    });
  }
  applyLanguage(language);
}

function applyLanguage(next) {
  currentLanguage = next;
  syncDocumentLanguage();
  try {
    localStorage.setItem(STORAGE_KEY, currentLanguage);
  } catch {}
  for (const listener of listeners) listener();
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, () => "vi");
  const t = useCallback((key, values) => translateText(key, language, values), [language]);
  return { language, locale: language === "en" ? "en-GB" : "vi-VN", setLanguage, t };
}
