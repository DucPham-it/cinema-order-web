import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useLanguage } from "../../../lib/i18n.js";
import { REACTION_MAP, REACTIONS } from "../reactions.js";

export function ReactionBar({
  postId,
  reactionCounts,
  viewerReaction,
  canInteract,
  isPending,
  onSelect,
  onRemove,
}) {
  const { t } = useLanguage();
  const [dockOpen, setDockOpen] = useState(false);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  function openDock() {
    if (!canInteract) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setDockOpen(true);
  }

  function scheduleCloseDock() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setDockOpen(false);
      closeTimerRef.current = null;
    }, 260);
  }

  const activeMeta = viewerReaction ? REACTION_MAP[viewerReaction] : null;

  function handleMainClick() {
    if (!canInteract || isPending) return;
    if (viewerReaction) {
      onRemove(postId);
    } else {
      onSelect(postId, "like");
    }
    setDockOpen(false);
  }

  function handlePick(event, type) {
    event.stopPropagation();
    if (!canInteract || isPending) return;
    if (viewerReaction === type) {
      onRemove(postId);
    } else {
      onSelect(postId, type);
    }
    setDockOpen(false);
  }

  return (
    <div className="community-reaction-area">
      <div
        className={`community-reaction-trigger-wrap${dockOpen ? " is-open" : ""}`}
        onMouseEnter={openDock}
        onMouseLeave={scheduleCloseDock}
        onKeyDown={(event) => {
          if (event.key === "Escape") setDockOpen(false);
        }}
      >
        <button
          type="button"
          className={`community-reaction-main${activeMeta ? " is-active" : ""}`}
          aria-pressed={Boolean(activeMeta)}
          disabled={!canInteract || isPending}
          title={t(canInteract ? "Rê chuột để chọn cảm xúc" : "Đăng nhập để thả cảm xúc")}
          onClick={handleMainClick}
          onFocus={openDock}
        >
          <span className="community-reaction-emoji" aria-hidden="true">
            {activeMeta ? activeMeta.emoji : "👍"}
          </span>
          <span>{t(activeMeta?.label ?? "Thích")}</span>
        </button>

        {canInteract && (
          <div
            className="community-reaction-dock-bridge"
            onMouseEnter={openDock}
            onMouseLeave={scheduleCloseDock}
          >
            <div
              className="community-reaction-dock"
              role="group"
              aria-label={t("Chọn cảm xúc")}
            >
              {REACTIONS.map(({ type, emoji, label }) => {
                const count = reactionCounts?.[type] ?? 0;
                const active = viewerReaction === type;
                return (
                  <button
                    key={type}
                    type="button"
                    className={`community-dock-item${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    aria-label={`${t(label)} (${count})`}
                    title={t(label)}
                    disabled={isPending}
                    onClick={(event) => handlePick(event, type)}
                  >
                    <span aria-hidden="true">{emoji}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {!canInteract && (
        <span className="community-timestamp">
          <Link to="/login">{t("Đăng nhập")}</Link>{t(" để thả cảm xúc")}
        </span>
      )}
    </div>
  );
}
