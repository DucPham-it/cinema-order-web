import { cinemaTimeZone as timeZone } from "../../lib/format.js";
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone,
});
export const cinemaDateTime = (locale, options) => new Intl.DateTimeFormat(locale, { ...options, timeZone });

export function showtimeDateKey(startsAt) {
  const parts = dateFormat.formatToParts(new Date(startsAt));
  const part = type => parts.find(entry => entry.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export const showtimeDateLabel = (startsAt, locale = "vi-VN") => cinemaDateTime(locale, {
  weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
}).format(new Date(startsAt));
export const showtimeTimeLabel = (startsAt, locale = "vi-VN") => cinemaDateTime(locale, {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
}).format(new Date(startsAt));

export function showtimeDateOptions(showtimes, locale) {
  const dates = new Map();
  for (const { startsAt } of showtimes) {
    const key = showtimeDateKey(startsAt);
    if (!dates.has(key)) dates.set(key, showtimeDateLabel(startsAt, locale));
  }
  return [...dates].sort(([first], [second]) => first.localeCompare(second));
}
