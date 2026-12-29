import { useLanguage } from "../../lib/i18n.js";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet } from "react-router";
import { useSession } from "../../app/providers.jsx";
import { api } from "../../api/client.js";
import { requestMessage } from "../../components/form.jsx";
import { cinemaTimeZone, formatVnd } from "../../lib/format.js";
import { Button } from "../../components/ui/button.jsx";
import "./workspace.css";

export function Workspace() {
  const { user, version } = useSession();
  return <section className="ops" key={[user.id, user.role, user.cinemaId, version].join(":")}>
    <Outlet />
  </section>;
}

export function WorkspaceHeading({ title, description, action, headingProps }) {
  return <div className="ops-heading">
    <div>
      <h1 {...headingProps}>{title}</h1>
      <p>{description}</p>
    </div>
    {action}
  </div>;
}

export const money = formatVnd;
const timeFormatters = new Map();
const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: cinemaTimeZone });

export function localTime(iso, locale = "vi-VN") {
  if (!timeFormatters.has(locale)) {
    timeFormatters.set(locale, new Intl.DateTimeFormat(locale, {
      timeZone: cinemaTimeZone, dateStyle: "short", timeStyle: "short",
    }));
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? date.toString() : timeFormatters.get(locale).format(date);
}

export const localDate = (date = new Date()) =>
  Number.isNaN(date.getTime()) ? date.toString() : dateFormatter.format(date);

export function useList(path, params, options = {}) {
  const { user, version } = useSession();
  return useQuery({
    queryKey: ["cinema-ops", user.id, user.role, user.cinemaId, version, path, params],
    queryFn: async ({ signal }) => (await api.get(path, { signal, params })).data.data,
    retry: false, staleTime: 0, ...options,
  });
}

export const catalogPageSize = 15;
const choiceFreshMs = 30_000;

export function isFreshChoiceList(query) {
  return query.queryKey.at(-1) === "choices" && query.state.status === "success" &&
    !query.isStaleByTime(choiceFreshMs);
}

// Only load choice lists, never the complete seat or attendee tables.
export function useChoices(names) {
  const client = useQueryClient();
  const { user, version } = useSession();
  const results = useQueries({ queries: names.map(name => {
    const path = (user.role === "admin" ? "/admin/" : "/") + name;
    const key = ["cinema-ops", user.id, user.role, user.cinemaId, version, path];
    const first = user.role === "admin" && client.getQueryState([...key, { page: 1, pageSize: catalogPageSize }]);
    const complete = first?.status === "success" && first.fetchStatus === "idle" && !first.isInvalidated &&
      first.data.items.length === first.data.pagination.total && Date.now() - first.dataUpdatedAt < choiceFreshMs;
    return {
      queryKey: [...key, "choices"],
      initialData: complete ? first.data.items : undefined,
      initialDataUpdatedAt: first?.dataUpdatedAt,
      retry: false, staleTime: choiceFreshMs,
      queryFn: async ({ signal }) => {
        const entries = [];
        for (let page = 1; ; page++) {
          const { items, pagination } = (await api.get(path, { params: { page, pageSize: 100 }, signal })).data.data;
          entries.push(...items);
          if (!items.length || entries.length >= pagination.total) return entries;
        }
      },
    };
  }) });
  return {
    lists: Object.fromEntries(names.map((name, index) => [name, results[index].data ?? []])),
    pending: results.some(q => q.isPending),
    failed: results.find(q => q.isError),
  };
}

export const ListOptions = memo(function ListOptions({ items, labelKey }) {
  return items.map(item => <option value={item.id} key={item.id} data-no-translate="">{item[labelKey]}</option>);
});

export function LoadState({ query }) {
  const { t } = useLanguage();
  if (query.isError) return <div role="alert" className="field-error">{t(requestMessage(query.error))}{" "}
    <Button type="button" variant="outline" onClick={() => query.refetch()}>{t("Thử lại")}</Button></div>;
  return query.isPending ? <p className="list-message" role="status">{t("Đang tải dữ liệu…")}</p> : null;
}

export function Pager({ pagination: { page, pageSize, total }, onPage, disabled }) {
  const { t } = useLanguage();
  const last = Math.max(1, Math.ceil(total / pageSize));
  return <div className="ops-actions ops-pager" role="group" aria-label={t("Phân trang")}>
    <Button variant="outline" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>{t("Trước")}</Button>
    <span aria-live="polite">{t("Trang {page}/{last} · {total} mục", { page, last, total })}</span>
    <Button variant="outline" disabled={disabled || page >= last} onClick={() => onPage(page + 1)}>{t("Sau")}</Button>
  </div>;
}

export function Results({ query, onPage, headings, renderRow, disabled, tableId, filterItem }) {
  const { t } = useLanguage();
  if (query.isPending || query.isError) return <LoadState query={query} />;
  const { items: rows, pagination } = query.data;
  const items = filterItem ? rows.filter(filterItem) : rows;
  return <>
    {items.length ? <div id={tableId} className="ops-scroll" tabIndex={0} role="region" aria-label={t("Bảng kết quả")}>
      <table><thead><tr>{headings.map(h => <th scope="col" key={h}>{t(h)}</th>)}</tr></thead>
        <tbody>{items.map(renderRow)}</tbody></table>
    </div> : <p className="list-message" role="status">{filterItem ? t("Không tìm thấy phim trong trang này.") : t("Không có dữ liệu phù hợp.")}</p>}
    <Pager pagination={pagination} onPage={onPage} disabled={disabled} />
  </>;
}

export function usePanel(busy) {
  const { t } = useLanguage();
  const [action, setAction] = useState(null);
  const [dirty, setDirty] = useState(false);
  const trigger = useRef(null);
  const heading = useRef(null);
  const panel = useRef(null);
  function canLeave() {
    return !busy && (!dirty || window.confirm(t("Bỏ các thay đổi chưa lưu?")));
  }
  // Decide at navigation time. A write can settle before React delivers the
  // blocked state, but that must never authorize a previously blocked click.
  const blocker = useBlocker(() => !canLeave());
  useEffect(() => {
    if (blocker.state === "blocked") blocker.reset();
  }, [blocker]);
  useBeforeUnload(event => {
    if (busy || dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  useEffect(() => {
    if (action && !busy) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView?.({ block: "start" });
    } else if (!action && !busy && trigger.current) {
      const button = trigger.current;
      trigger.current = null;
      if (button.isConnected && !button.matches(":disabled")) button.focus();
      else heading.current?.focus();
    }
  }, [action, busy]);
  const markClean = useCallback(() => setDirty(false), []);
  function clear() {
    setDirty(false);
    setAction(null);
  }
  function change(next, button) {
    if (!canLeave()) return false;
    setDirty(false);
    if (next) trigger.current = button;
    setAction(next);
    return true;
  }
  return { action, change, clear, markDirty: () => setDirty(true), markClean,
    panelProps: { ref: panel, tabIndex: -1 }, headingProps: { ref: heading, tabIndex: -1 } };
}

export function useFilteredList(path, initial) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const query = useList(path, { ...filters, page, pageSize: 12 });
  function matches(params) {
    return Object.keys(params).length === Object.keys(filters).length &&
      Object.entries(params).every(([key, value]) => filters[key] === value);
  }
  function apply(params) {
    if (page === 1 && matches(params)) return query.refetch();
    setPage(1);
    setFilters(params);
  }
  return { query, page, setPage, filters, matches, apply };
}

const messages = {
  SHOWTIME_NOT_DRAFT: "Chỉ có thể sửa hoặc xóa suất nháp. Hãy tải lại lịch.",
  RESOURCE_INACTIVE: "Kiểm tra phim đã lưu trữ hoặc rạp, phòng đã ngừng hoạt động.",
  PRICE_UNAVAILABLE: "Chưa đủ giá vé. Kiểm tra rạp, định dạng và từng loại ghế.",
  LAYOUT_LOCKED: "Sơ đồ ghế đã khóa. Kiểm tra các suất đang dùng phòng này.",
  SHOWTIME_OVERLAP: "Trùng lịch phòng hoặc thiếu 15 phút dọn phòng.",
};
export function operationMessage(error, target, t = message => message) {
  const code = error.response?.data?.error?.code;
  if (code === "INVALID_SHOWTIME_TRANSITION") {
    const hint = { on_sale: "Chỉ mở bán trước giờ chiếu.", started: "Kiểm tra giờ bắt đầu suất chiếu.",
      completed: "Kiểm tra giờ kết thúc suất chiếu." };
    return t("Không thể chuyển trạng thái suất.") + " " + t(hint[target] ?? "Hãy tải lại lịch.");
  }
  return t(Object.hasOwn(messages, code) ? messages[code] : requestMessage(error));
}
