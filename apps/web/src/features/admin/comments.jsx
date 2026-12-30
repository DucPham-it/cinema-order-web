import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { requestMessage } from "../../components/form.jsx";
import { Button } from "../../components/ui/button.jsx";
import { useLanguage } from "../../lib/i18n.js";
import {
  LoadState,
  Pager,
  localTime,
  useChoices,
  useFilteredList,
  usePanel,
  WorkspaceHeading,
} from "../operations/shared.jsx";

const path = "/admin/comments";

const roles = {
  customer: "Khách hàng",
  staff: "Nhân viên",
  manager: "Quản lý rạp",
  admin: "Quản trị viên",
};

const QUICK_REASONS = [
  "Ngôn từ không phù hợp / xúc phạm",
  "Spam hoặc quảng cáo trái phép",
  "Tiết lộ nội dung phim (Spoiler)",
];

const itemKey = (item) => `${item.kind}:${item.id}`;

function ModerationHidePanel({ action, panel, busy, onConfirm }) {
  const { t, locale } = useLanguage();
  const isBulk = action.mode !== "single";
  const singleItem = isBulk ? null : action.item;
  const [reason, setReason] = useState(singleItem?.moderationReason ?? "");
  const [error, setError] = useState("");
  const errorId = useId();

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const trimmed = reason.trim();
    if (trimmed.length > 500) {
      setError("Lý do ẩn bình luận tối đa 500 ký tự.");
      return;
    }
    setError("");
    try {
      await onConfirm(action, trimmed || null);
    } catch (failure) {
      setError(requestMessage(failure));
    }
  }

  return (
    <section
      className="panel"
      {...panel.panelProps}
      aria-label={isBulk ? t("Ẩn hàng loạt bình luận") : t("Ẩn bình luận vi phạm")}
    >
      {isBulk ? (
        <>
          <h2>
            {action.mode === "bulk-filter"
              ? t("Ẩn tất cả ({count})", { count: action.count })
              : t("Ẩn các bình luận đã chọn ({count})", { count: action.count })}
          </h2>
          <p>
            {action.mode === "bulk-filter"
              ? action.hasActiveFilter
                ? t("Áp dụng lý do ẩn cho toàn bộ {count} bình luận khớp với bộ lọc hiện tại (chỉ các mục đang hiển thị mới bị ẩn).", {
                    count: action.count,
                  })
                : t("Áp dụng lý do ẩn cho toàn bộ {count} bình luận (chỉ các mục đang hiển thị mới bị ẩn).", {
                    count: action.count,
                  })
              : t("Áp dụng lý do ẩn cho {count} bình luận đã chọn (chỉ các mục đang hiển thị mới bị ẩn).", {
                  count: action.count,
                })}
          </p>
        </>
      ) : (
        <>
          <h2>
            {t("Ẩn bình luận")} · <span data-no-translate="">{singleItem.author.fullName}</span>
          </h2>
          <p>
            <span data-no-translate="">{singleItem.author.email}</span> ·{" "}
            {t(singleItem.kind === "post" ? "Bình luận phim" : "Phản hồi")} ·{" "}
            {localTime(singleItem.createdAt, locale)}
          </p>
          <blockquote className="moderation-preview-quote" data-no-translate="">
            {singleItem.content}
          </blockquote>
          {singleItem.imageUrl && (
            <div className="moderation-preview-media">
              <img src={singleItem.imageUrl} alt={t("Ảnh đính kèm của bình luận")} />
            </div>
          )}
        </>
      )}
      <form onSubmit={submit} onChange={panel.markDirty} aria-describedby={error ? errorId : undefined}>
        <fieldset disabled={busy} className="ops-grid">
          <label>
            {t("Lý do ẩn (tùy chọn)")}
            <textarea
              name="reason"
              value={reason}
              maxLength={500}
              placeholder={t("Nhập lý do ẩn bình luận để lưu nhật ký kiểm duyệt…")}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        </fieldset>
        <div className="moderation-quick-reasons" role="group" aria-label={t("Lý do gợi ý")}>
          {QUICK_REASONS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="moderation-reason-chip"
              disabled={busy}
              onClick={() => {
                setReason(t(preset));
                panel.markDirty();
              }}
            >
              {t(preset)}
            </button>
          ))}
        </div>
        {error && (
          <p id={errorId} role="alert" className="field-error">
            {t(error)}
          </p>
        )}
        <div className="ops-actions">
          <Button type="submit" disabled={busy}>
            {busy ? t("Đang xử lý…") : t("Xác nhận ẩn")}
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => panel.change(null)}>
            {t("Đóng")}
          </Button>
        </div>
      </form>
    </section>
  );
}

export function AdminComments() {
  const { t, locale } = useLanguage();
  const session = useSession();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [activeStatus, setActiveStatus] = useState("all");
  const [selectedMap, setSelectedMap] = useState(() => new Map());
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const toolbarCheckboxRef = useRef(null);
  const tableCheckboxRef = useRef(null);
  const panel = usePanel(busy);
  const { query, filters, apply, setPage } = useFilteredList(path, {});
  const choices = useChoices(["movies"]);
  const { movies } = choices.lists;
  const blocked = busy || query.isFetching;
  const rows = query.data?.items ?? [];
  const pagination = query.data?.pagination ?? { page: 1, pageSize: 12, total: 0 };
  const counts = query.data?.counts ?? { total: 0, approved: 0, hidden: 0 };
  const totalMatching = pagination.total ?? rows.length;

  const hasActiveFilter = useMemo(() => {
    return Boolean(
      (filters.status && filters.status !== "all") ||
        (filters.type && filters.type !== "all") ||
        filters.movieId ||
        filters.search,
    );
  }, [filters]);

  const allPageSelected =
    rows.length > 0 && (selectAllMatching || rows.every((row) => selectedMap.has(itemKey(row))));
  const somePageSelected =
    !selectAllMatching && rows.some((row) => selectedMap.has(itemKey(row))) && !allPageSelected;
  const selectedCount = selectAllMatching ? totalMatching : selectedMap.size;

  useEffect(() => {
    if (toolbarCheckboxRef.current) {
      toolbarCheckboxRef.current.indeterminate = somePageSelected;
    }
    if (tableCheckboxRef.current) {
      tableCheckboxRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  function closeBulkPanel() {
    if (panel.action?.mode === "bulk-filter" || panel.action?.mode === "bulk-selected") {
      panel.clear();
    }
  }

  function clearSelection() {
    closeBulkPanel();
    setSelectedMap(new Map());
    setSelectAllMatching(false);
  }

  function buildFilterParams(formElement, statusOverride) {
    const entries = formElement
      ? Object.fromEntries([...new FormData(formElement)].filter(([, value]) => String(value).trim()))
      : {};
    const status = statusOverride ?? activeStatus;
    if (status && status !== "all") {
      entries.status = status;
    } else {
      delete entries.status;
    }
    return entries;
  }

  function buildFilterPayload() {
    const payload = {
      mode: "filter",
      type: filters.type || "all",
      status: filters.status || "all",
    };
    if (filters.movieId) payload.movieId = filters.movieId;
    if (filters.search) payload.search = String(filters.search).trim();
    return payload;
  }

  function toggleSelectAllPage() {
    if (!rows.length) return;
    closeBulkPanel();
    if (allPageSelected) {
      clearSelection();
      return;
    }
    const next = new Map();
    for (const row of rows) {
      next.set(itemKey(row), { id: row.id, kind: row.kind });
    }
    setSelectedMap(next);
    setSelectAllMatching(false);
  }

  function toggleRow(row) {
    closeBulkPanel();
    const key = itemKey(row);
    if (selectAllMatching) {
      const next = new Map();
      for (const item of rows) {
        if (itemKey(item) !== key) {
          next.set(itemKey(item), { id: item.id, kind: item.kind });
        }
      }
      setSelectAllMatching(false);
      setSelectedMap(next);
      return;
    }
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(key)) next.delete(key);
      else next.set(key, { id: row.id, kind: row.kind });
      return next;
    });
  }

  function handleFilterSubmit(event) {
    event.preventDefault();
    if (blocked || !panel.change(null)) return;
    setNotice("");
    setActionError("");
    clearSelection();
    apply(buildFilterParams(event.currentTarget));
  }

  function handleStatusTab(nextStatus) {
    if (blocked || !panel.change(null)) return;
    setActiveStatus(nextStatus);
    setNotice("");
    setActionError("");
    clearSelection();
    const form = document.getElementById("admin-comments-filters");
    apply(buildFilterParams(form, nextStatus));
  }

  async function invalidateModerationQueries() {
    await client.invalidateQueries({
      queryKey: ["cinema-ops", session.user.id, session.user.role, session.user.cinemaId, session.version, path],
    });
    await client.invalidateQueries({ queryKey: ["community"] });
  }

  async function moderateItem(item, nextStatus, reason = null) {
    if (lock.current || !session.isCurrent(session.version)) return;
    lock.current = true;
    setBusy(true);
    setActionError("");
    try {
      const endpoint =
        item.kind === "post"
          ? `/admin/posts/${encodeURIComponent(item.id)}/moderation`
          : `/admin/comments/${encodeURIComponent(item.id)}/moderation`;
      await api.patch(endpoint, { status: nextStatus, reason }, { skipRefresh: true });
      if (!session.isCurrent(session.version)) return;
      panel.clear();
      clearSelection();
      setNotice(
        nextStatus === "hidden"
          ? "Đã ẩn bình luận khỏi giao diện người dùng."
          : "Đã khôi phục hiển thị bình luận.",
      );
      await invalidateModerationQueries();
    } catch (failure) {
      if (nextStatus === "hidden") throw failure;
      setActionError(requestMessage(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function bulkHide(action, reason = null) {
    if (lock.current || !session.isCurrent(session.version)) return;
    const isFilterMode = action.mode === "bulk-filter";
    const items = action.items ?? [];
    const count = isFilterMode ? action.count : items.length;
    if (!count) return;

    lock.current = true;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      const body = isFilterMode
        ? { ...action.filterPayload, targetStatus: "hidden", reason }
        : { mode: "selected", targetStatus: "hidden", reason, items };
      const { data: payload } = await api.post("/admin/comments/bulk-moderation", body, {
        skipRefresh: true,
      });
      if (!session.isCurrent(session.version)) return;
      const totalUpdated = payload?.data?.totalUpdated ?? 0;
      panel.clear();
      clearSelection();
      setNotice(
        totalUpdated > 0
          ? t("Đã ẩn {count} bình luận.", { count: totalUpdated })
          : t("Không có bình luận nào cần ẩn (các mục đã chọn đã bị ẩn sẵn)."),
      );
      await invalidateModerationQueries();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function handleConfirmHide(action, reason) {
    if (action.mode === "single") {
      await moderateItem(action.item, "hidden", reason);
      return;
    }
    await bulkHide(action, reason);
  }

  async function removeItem(item) {
    if (lock.current || blocked || !session.isCurrent(session.version)) return;
    if (
      !window.confirm(
        t("Xóa bình luận của {name}? Bình luận sẽ bị gỡ khỏi giao diện người dùng.", {
          name: item.author.fullName,
        }),
      )
    ) {
      return;
    }
    lock.current = true;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      const endpoint =
        item.kind === "post"
          ? `/posts/${encodeURIComponent(item.id)}`
          : `/comments/${encodeURIComponent(item.id)}`;
      await api.delete(endpoint, { skipRefresh: true });
      if (!session.isCurrent(session.version)) return;
      if (panel.action?.mode === "single" && panel.action.item.id === item.id) panel.clear();
      clearSelection();
      setNotice("Đã xóa bình luận.");
      await invalidateModerationQueries();
    } catch (failure) {
      setActionError(requestMessage(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function handleBulkDelete(mode) {
    if (lock.current || blocked || !session.isCurrent(session.version)) return;
    const isFilterMode = mode === "filter";
    const count = isFilterMode ? totalMatching : selectedMap.size;
    if (!count) return;

    const confirmText = isFilterMode
      ? hasActiveFilter
        ? t("Xóa tất cả {count} bình luận khớp với bộ lọc hiện tại? Các bình luận này sẽ bị gỡ khỏi giao diện người dùng.", {
            count,
          })
        : t("Xóa tất cả {count} bình luận? Các bình luận này sẽ bị gỡ khỏi giao diện người dùng.", { count })
      : t("Xóa {count} bình luận đã chọn? Các bình luận này sẽ bị gỡ khỏi giao diện người dùng.", { count });

    if (!window.confirm(confirmText)) return;

    lock.current = true;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      const body = isFilterMode
        ? buildFilterPayload()
        : { mode: "selected", items: Array.from(selectedMap.values()) };
      const { data: payload } = await api.post("/admin/comments/bulk-delete", body, {
        skipRefresh: true,
      });
      if (!session.isCurrent(session.version)) return;
      const totalDeleted = payload?.data?.totalDeleted ?? count;
      panel.clear();
      clearSelection();
      if (isFilterMode || (rows.length > 0 && selectedMap.size >= rows.length && pagination.page > 1)) {
        setPage(1);
      }
      setNotice(t("Đã xóa {count} bình luận.", { count: totalDeleted }));
      await invalidateModerationQueries();
    } catch (failure) {
      setActionError(requestMessage(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const panelKey =
    panel.action?.mode === "single"
      ? `single:${panel.action.item.id}`
      : panel.action?.mode ?? "";

  return (
    <>
      <WorkspaceHeading
        headingProps={panel.headingProps}
        title={t("Kiểm duyệt bình luận")}
        description={t("Theo dõi, ẩn bình luận vi phạm, khôi phục hoặc xóa bình luận và phản hồi của người dùng.")}
      />

      <section className="panel ops-list-panel">
        <div className="catalog-admin-tabs" role="group" aria-label={t("Lọc theo trạng thái kiểm duyệt")}>
          <button
            type="button"
            aria-pressed={activeStatus === "all"}
            disabled={blocked}
            onClick={() => handleStatusTab("all")}
          >
            {t("Tất cả ({count})", { count: counts.total })}
          </button>
          <button
            type="button"
            aria-pressed={activeStatus === "approved"}
            disabled={blocked}
            onClick={() => handleStatusTab("approved")}
          >
            {t("Đang hiển thị ({count})", { count: counts.approved })}
          </button>
          <button
            type="button"
            aria-pressed={activeStatus === "hidden"}
            disabled={blocked}
            onClick={() => handleStatusTab("hidden")}
          >
            {t("Đã ẩn ({count})", { count: counts.hidden })}
          </button>
        </div>

        <form
          id="admin-comments-filters"
          className="ops-grid ops-inline-filters"
          onSubmit={handleFilterSubmit}
          aria-label={t("Bộ lọc bình luận")}
        >
          <label>
            <span className="sr-only">{t("Loại bình luận")}</span>
            <select name="type" disabled={busy} defaultValue="all">
              <option value="all">{t("Tất cả loại")}</option>
              <option value="post">{t("Bình luận phim")}</option>
              <option value="reply">{t("Phản hồi")}</option>
            </select>
          </label>
          <label>
            <span className="sr-only">{t("Phim")}</span>
            <select name="movieId" disabled={busy || choices.pending} defaultValue="">
              <option value="">{t("Tất cả phim")}</option>
              {movies.map((movie) => (
                <option key={movie.id} value={movie.id} data-no-translate="">
                  {movie.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">{t("Tìm kiếm nội dung hoặc tác giả")}</span>
            <input
              type="search"
              name="search"
              disabled={busy}
              placeholder={t("Tìm nội dung, tên hoặc email…")}
            />
          </label>
          <Button disabled={blocked} type="submit" aria-label={t("Lọc bình luận")}>
            {t("Lọc")}
          </Button>
        </form>

        {choices.failed && <LoadState query={choices.failed} />}
        {notice && <p role="status">{t(notice)}</p>}
        {actionError && (
          <p role="alert" className="field-error">
            {t(actionError)}
          </p>
        )}

        {panel.action && (
          <ModerationHidePanel
            key={panelKey}
            action={panel.action}
            panel={panel}
            busy={busy}
            onConfirm={handleConfirmHide}
          />
        )}

        {query.isPending || query.isError ? (
          <LoadState query={query} />
        ) : (
          <>
            <div className="moderation-bulk-bar" role="region" aria-label={t("Thao tác hàng loạt")}>
              <div className="moderation-bulk-left">
                <label className="moderation-select-all">
                  <input
                    ref={toolbarCheckboxRef}
                    type="checkbox"
                    checked={allPageSelected}
                    disabled={blocked || rows.length === 0}
                    onChange={toggleSelectAllPage}
                  />
                  <span>{t("Chọn tất cả")}</span>
                </label>

                {selectAllMatching ? (
                  <span className="moderation-bulk-status">
                    {t("Đã chọn tất cả {count} mục khớp bộ lọc.", { count: totalMatching })}{" "}
                    <button
                      type="button"
                      className="moderation-link-btn"
                      disabled={blocked}
                      onClick={clearSelection}
                    >
                      {t("Bỏ chọn tất cả")}
                    </button>
                  </span>
                ) : selectedCount > 0 ? (
                  <span className="moderation-bulk-status">
                    {t("Đã chọn {count} mục.", { count: selectedCount })}{" "}
                    {allPageSelected && totalMatching > rows.length && (
                      <button
                        type="button"
                        className="moderation-link-btn"
                        disabled={blocked}
                        onClick={() => {
                          closeBulkPanel();
                          setSelectAllMatching(true);
                        }}
                      >
                        {t("Chọn tất cả {count} mục theo bộ lọc", { count: totalMatching })}
                      </button>
                    )}{" "}
                    <button
                      type="button"
                      className="moderation-link-btn"
                      disabled={blocked}
                      onClick={clearSelection}
                    >
                      {t("Bỏ chọn")}
                    </button>
                  </span>
                ) : null}
              </div>

              <div className="moderation-bulk-actions">
                {selectAllMatching ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={blocked || totalMatching === 0 || panel.action?.mode === "bulk-filter"}
                    onClick={(event) => {
                      if (
                        panel.change(
                          {
                            mode: "bulk-filter",
                            count: totalMatching,
                            hasActiveFilter,
                            filterPayload: buildFilterPayload(),
                          },
                          event.currentTarget,
                        )
                      ) {
                        setNotice("");
                        setActionError("");
                      }
                    }}
                  >
                    {t("Ẩn tất cả ({count})", { count: totalMatching })}
                  </Button>
                ) : selectedMap.size > 0 ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={blocked || panel.action?.mode === "bulk-selected"}
                      onClick={(event) => {
                          const selectedItems = Array.from(selectedMap.values());
                          if (
                            panel.change(
                              {
                                mode: "bulk-selected",
                                count: selectedItems.length,
                                hasActiveFilter,
                                items: selectedItems,
                              },
                              event.currentTarget,
                            )
                          ) {
                            setNotice("");
                            setActionError("");
                          }
                      }}
                    >
                      {t("Ẩn đã chọn ({count})", { count: selectedMap.size })}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="ops-outline-accent"
                      disabled={blocked}
                      onClick={() => handleBulkDelete("selected")}
                    >
                      {t("Xóa đã chọn ({count})", { count: selectedMap.size })}
                    </Button>
                  </>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  className="ops-outline-accent"
                  disabled={blocked || totalMatching === 0}
                  onClick={() => handleBulkDelete("filter")}
                >
                  {hasActiveFilter
                    ? t("Xóa tất cả theo bộ lọc ({count})", { count: totalMatching })
                    : t("Xóa tất cả ({count})", { count: totalMatching })}
                </Button>
              </div>
            </div>

            {rows.length ? (
              <div className="ops-scroll" tabIndex={0} role="region" aria-label={t("Bảng kết quả")}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col" className="moderation-check-col">
                        <input
                          ref={tableCheckboxRef}
                          type="checkbox"
                          aria-label={t("Chọn tất cả bình luận trên trang")}
                          checked={allPageSelected}
                          disabled={blocked || rows.length === 0}
                          onChange={toggleSelectAllPage}
                        />
                      </th>
                      <th scope="col">{t("Tác giả")}</th>
                      <th scope="col">{t("Loại & Phim")}</th>
                      <th scope="col">{t("Nội dung")}</th>
                      <th scope="col">{t("Trạng thái")}</th>
                      <th scope="col">{t("Thời gian")}</th>
                      <th scope="col">{t("Thao tác")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const key = itemKey(row);
                      const checked = selectAllMatching || selectedMap.has(key);
                      return (
                        <tr key={key} className={checked ? "moderation-row-selected" : undefined}>
                          <td className="moderation-check-col">
                            <input
                              type="checkbox"
                              aria-label={t("Chọn bình luận của {name}", { name: row.author.fullName })}
                              checked={checked}
                              disabled={blocked}
                              onChange={() => toggleRow(row)}
                            />
                          </td>
                          <td>
                            <div className="moderation-author">
                              <strong data-no-translate="">{row.author.fullName}</strong>
                              <span className="moderation-sub" data-no-translate="">
                                {row.author.email}
                              </span>
                              <span className="moderation-sub">
                                {t(roles[row.author.role] ?? row.author.role)}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="moderation-meta">
                              <span className="moderation-kind-badge">
                                {t(row.kind === "post" ? "Bình luận phim" : "Phản hồi")}
                              </span>
                              {row.movie ? (
                                <Link
                                  to={`/movies/${row.movie.id}`}
                                  className="moderation-movie-link"
                                  data-no-translate=""
                                >
                                  {row.movie.title}
                                </Link>
                              ) : (
                                <span className="moderation-sub">—</span>
                              )}
                            </div>
                          </td>
                          <td className="moderation-content-cell">
                            <p className="moderation-content-text" data-no-translate="">
                              {row.content}
                            </p>
                            {row.imageUrl && (
                              <a
                                href={row.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="moderation-thumb-link"
                              >
                                <img
                                  className="moderation-thumb"
                                  src={row.imageUrl}
                                  alt={t("Ảnh đính kèm của bình luận")}
                                  loading="lazy"
                                />
                              </a>
                            )}
                            {row.moderationStatus === "hidden" && row.moderationReason && (
                              <p className="moderation-reason">
                                {t("Lý do ẩn:")} <span data-no-translate="">{row.moderationReason}</span>
                              </p>
                            )}
                          </td>
                          <td>
                            <span
                              className="state-chip"
                              data-state={row.moderationStatus === "hidden" ? "cancelled" : "active"}
                            >
                              {row.moderationStatus === "hidden" ? t("Đã ẩn") : t("Đang hiển thị")}
                            </span>
                            {row.moderatedBy && row.moderatedAt && (
                              <div className="moderation-sub">
                                <span data-no-translate="">{row.moderatedBy.fullName}</span> ·{" "}
                                {localTime(row.moderatedAt, locale)}
                              </div>
                            )}
                          </td>
                          <td>{localTime(row.createdAt, locale)}</td>
                          <td>
                            <fieldset
                              className="ops-actions"
                              disabled={blocked}
                              aria-label={t("Thao tác bình luận của {name}", { name: row.author.fullName })}
                            >
                              {row.moderationStatus === "approved" ? (
                                <Button
                                  variant="outline"
                                  disabled={panel.action?.mode === "single" && panel.action.item.id === row.id}
                                  onClick={(event) => {
                                    if (panel.change({ mode: "single", item: row }, event.currentTarget)) {
                                      setNotice("");
                                      setActionError("");
                                    }
                                  }}
                                >
                                  {t("Ẩn")}
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  onClick={() => moderateItem(row, "approved", null)}
                                >
                                  {t("Hiện lại")}
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                className="ops-outline-accent"
                                onClick={() => removeItem(row)}
                              >
                                {t("Xóa")}
                              </Button>
                            </fieldset>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="list-message" role="status">
                {t("Không có dữ liệu phù hợp.")}
              </p>
            )}

            <Pager
              pagination={pagination}
              disabled={blocked}
              onPage={(page) => {
                if (panel.change(null)) {
                  setNotice("");
                  setActionError("");
                  clearSelection();
                  setPage(page);
                }
              }}
            />
          </>
        )}
      </section>
    </>
  );
}
