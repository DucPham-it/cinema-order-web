import { useState } from "react";
import { Button } from "../../../components/ui/button.jsx";
import { useLanguage } from "../../../lib/i18n.js";
import {
  formatCommunityTime,
  getInitials,
  REACTIONS,
  ROLE_LABELS,
} from "../reactions.js";
import { CommentSection } from "./CommentSection.jsx";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog.jsx";
import { ReactionBar } from "./ReactionBar.jsx";

function EditIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export function PostCard({
  post,
  currentUser,
  onUpdatePost,
  onDeletePost,
  onSelectReaction,
  onRemoveReaction,
  isReactionPending,
  isUpdating,
  isDeleting,
}) {
  const { t, locale } = useLanguage();
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editError, setEditError] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const isOwner = currentUser?.id === post.author.id;
  const canDelete = isOwner || currentUser?.role === "admin";
  const showRoleBadge = post.author.role && post.author.role !== "customer";

  const activeReactionSummary = REACTIONS.filter(
    (r) => (post.reactionCounts?.[r.type] ?? 0) > 0,
  );

  async function handleSaveEdit(event) {
    event.preventDefault();
    const trimmed = editContent.trim();
    if (!trimmed) {
      setEditError("Nội dung bình luận không được để trống.");
      return;
    }
    setEditError("");
    await onUpdatePost(post.id, { content: trimmed });
    setEditing(false);
  }

  return (
    <article className="community-card" aria-label={t("Bình luận của {name}", { name: post.author.fullName })}>
      <header className="community-post-header">
        <div className="community-author">
          <span className="community-avatar" aria-hidden="true">
            {getInitials(post.author.fullName)}
          </span>
          <div>
            <div className="community-author-name">
              <span>{post.author.fullName}</span>
              {showRoleBadge && (
                <span className="community-role-badge">
                  {t(ROLE_LABELS[post.author.role] ?? post.author.role)}
                </span>
              )}
            </div>
            <div className="community-timestamp">
              {formatCommunityTime(post.createdAt, locale)}
              {post.updatedAt ? t(" · đã chỉnh sửa") : ""}
            </div>
          </div>
        </div>

        {(isOwner || canDelete) && (
          <div className="community-post-actions">
            {isOwner && !editing && (
              <button
                type="button"
                className="community-icon-action-btn"
                aria-label={t("Sửa")}
                title={t("Sửa")}
                onClick={() => {
                  setEditContent(post.content);
                  setEditError("");
                  setEditing(true);
                }}
              >
                <EditIcon />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="community-icon-action-btn community-btn-danger"
                aria-label={t("Xóa")}
                title={t("Xóa")}
                disabled={isDeleting}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <TrashIcon />
              </button>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <form className="community-form" onSubmit={handleSaveEdit}>
          <div className="community-field">
            <label htmlFor={`edit-content-${post.id}`}>{t("Chỉnh sửa bình luận")}</label>
            <textarea
              id={`edit-content-${post.id}`}
              value={editContent}
              maxLength={5000}
              onChange={(e) => setEditContent(e.target.value)}
            />
          </div>
          {editError && <p className="community-error" role="alert">{t(editError)}</p>}
          <div className="community-form-actions">
            <button
              type="button"
              className="community-btn-ghost"
              onClick={() => setEditing(false)}
            >
              {t("Hủy")}
            </button>
            <Button type="submit" disabled={isUpdating}>
              {t(isUpdating ? "Đang lưu…" : "Lưu thay đổi")}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="community-post-content">{post.content}</p>
          {post.imageUrl && (
            <img
              className="community-post-image"
              src={post.imageUrl}
              alt={t("Hình ảnh bình luận của {name}", { name: post.author.fullName })}
              loading="lazy"
            />
          )}
        </>
      )}

      {post.reactionCounts?.total > 0 && (
        <div className="community-reaction-summary">
          <span aria-hidden="true">
            {activeReactionSummary.map((r) => r.emoji).join(" ")}
          </span>
          <span>{post.reactionCounts.total}</span>
        </div>
      )}

      <div className="community-card-actions-bar">
        <ReactionBar
          postId={post.id}
          reactionCounts={post.reactionCounts}
          viewerReaction={post.viewerReaction}
          canInteract={Boolean(currentUser)}
          isPending={isReactionPending}
          onSelect={onSelectReaction}
          onRemove={onRemoveReaction}
        />

        <button
          type="button"
          className="community-btn-ghost"
          aria-expanded={repliesOpen}
          onClick={() => setRepliesOpen((prev) => !prev)}
        >
          {post.commentCount > 0 ? t("Phản hồi ({count})", { count: post.commentCount }) : t("Phản hồi")}
        </button>
      </div>

      {repliesOpen && (
        <CommentSection postId={post.id} currentUser={currentUser} />
      )}

      <DeleteConfirmDialog
        open={confirmDeleteOpen}
        title="Xác nhận xóa bình luận"
        message="Bạn có chắc chắn muốn xóa bình luận này không? Hành động này không thể hoàn tác."
        isPending={isDeleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await onDeletePost(post.id);
          } finally {
            setConfirmDeleteOpen(false);
          }
        }}
      />
    </article>
  );
}
