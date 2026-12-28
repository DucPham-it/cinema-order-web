import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../../components/ui/button.jsx";
import { useLanguage } from "../../../lib/i18n.js";

export function DeleteConfirmDialog({
  open,
  title = "Xác nhận xóa",
  message,
  confirmLabel = "Xóa",
  cancelLabel = "Hủy",
  isPending = false,
  onConfirm,
  onCancel,
}) {
  const { t } = useLanguage();
  const titleId = useId();
  const messageId = useId();
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape" && !isPending) {
        event.stopPropagation();
        onCancel();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isPending, onCancel]);

  if (!open) return null;

  const dialog = (
    <div
      className="community-dialog-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onCancel();
        }
      }}
    >
      <div
        className="community-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
      >
        <h3 id={titleId} className="community-dialog-title">
          {t(title)}
        </h3>
        <p id={messageId} className="community-dialog-message">
          {t(message)}
        </p>
        <div className="community-dialog-actions">
          <Button
            ref={cancelBtnRef}
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onCancel}
          >
            {t(cancelLabel)}
          </Button>
          <Button
            type="button"
            className="community-dialog-confirm-btn"
            disabled={isPending}
            onClick={onConfirm}
          >
            {t(isPending ? "Đang xóa…" : confirmLabel)}
          </Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(dialog, document.body) : dialog;
}
