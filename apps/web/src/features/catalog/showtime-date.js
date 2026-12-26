const timeZone = "Asia/Ho_Chi_Minh";
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone,
});
const dateLabelFormat = new Intl.DateTimeFormat("vi-VN", {
  weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", timeZone,
});
const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone,
});

export function showtimeDateKey(startsAt) {
  const parts = dateFormat.formatToParts(new Date(startsAt));
  const part = type => parts.find(entry => entry.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export const showtimeDateLabel = startsAt => dateLabelFormat.format(new Date(startsAt));
export const showtimeTimeLabel = startsAt => timeFormat.format(new Date(startsAt));

export function showtimeDateOptions(showtimes) {
  const dates = new Map();
  for (const { startsAt } of showtimes) {
    const key = showtimeDateKey(startsAt);
    if (!dates.has(key)) dates.set(key, showtimeDateLabel(startsAt));
  }
  return [...dates].sort(([first], [second]) => first.localeCompare(second));
}
