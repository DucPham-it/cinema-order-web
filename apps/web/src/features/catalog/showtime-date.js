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

function showtimeLabel(options) {
  const formats = new Map();
  return (startsAt, locale = "vi-VN") => {
    if (!formats.has(locale)) formats.set(locale, cinemaDateTime(locale, options));
    return formats.get(locale).format(new Date(startsAt));
  };
}

export const showtimeDateLabel = showtimeLabel({
  weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
});
export const showtimeTimeLabel = showtimeLabel({
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function showtimeDateOptions(showtimes, locale) {
  const dates = new Map();
  for (const { startsAt } of showtimes) {
    const key = showtimeDateKey(startsAt);
    if (!dates.has(key)) dates.set(key, showtimeDateLabel(startsAt, locale));
  }
  return [...dates].sort(([first], [second]) => first.localeCompare(second));
}
