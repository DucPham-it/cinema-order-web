import { cinemaTimeZone } from "../../lib/format.js";

export const REACTIONS = [
  { type: "like", emoji: "👍", label: "Thích" },
  { type: "love", emoji: "❤️", label: "Yêu thích" },
  { type: "haha", emoji: "😂", label: "Haha" },
  { type: "wow", emoji: "😮", label: "Wow" },
  { type: "sad", emoji: "😢", label: "Buồn" },
  { type: "angry", emoji: "😡", label: "Phẫn nộ" },
  { type: "dizzy", emoji: "😵‍💫", label: "Chóng mặt" },
];

export const REACTION_MAP = Object.fromEntries(
  REACTIONS.map((item) => [item.type, item]),
);

export const ROLE_LABELS = {
  admin: "Quản trị viên",
  manager: "Quản lý rạp",
  staff: "Nhân viên",
  customer: "Thành viên",
};

const dateOptions = {
  timeZone: cinemaTimeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};
const dateFormatters = Object.fromEntries(["vi-VN", "en-GB"].map(locale => [locale, new Intl.DateTimeFormat(locale, dateOptions)]));

export function formatCommunityTime(iso, locale = "vi-VN") {
  if (!iso) return "";
  try {
    return dateFormatters[locale].format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getInitials(fullName = "") {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
