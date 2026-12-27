import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../../../components/ui/button.jsx";
import { useLanguage } from "../../../lib/i18n.js";
import { communityMessage, uploadPostImage } from "../community-api.js";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const COMPOSER_ICONS = [
  { emoji: "👍", label: "Thích" },
  { emoji: "❤️", label: "Yêu thích" },
  { emoji: "😂", label: "Haha" },
  { emoji: "😮", label: "Wow" },
  { emoji: "😢", label: "Buồn" },
  { emoji: "😡", label: "Phẫn nộ" },
  { emoji: "😵‍💫", label: "Chóng mặt" },
  { emoji: "🎬", label: "Phim" },
  { emoji: "🍿", label: "Bắp rang" },
  { emoji: "🔥", label: "Cháy" },
  { emoji: "⭐", label: "Tuyệt vời" },
];

const composerSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập bình luận của bạn")
    .max(5000, "Bình luận tối đa 5.000 ký tự"),
});

function SmileIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
      <line x1="9" y1="9" x2="9.01" y2="9" />
      <line x1="15" y1="9" x2="15.01" y2="9" />
    </svg>
  );
}

export function PostComposer({ movieId, onSubmit, isSubmitting, errorMessage }) {
  const { t } = useLanguage();
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [iconTrayOpen, setIconTrayOpen] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const pickerRef = useRef(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(composerSchema),
    defaultValues: { content: "" },
  });

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  useEffect(() => {
    if (!iconTrayOpen) return;
    function handleOutside(event) {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setIconTrayOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") setIconTrayOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [iconTrayOpen]);

  const contentReg = register("content");

  function attachImageFile(file) {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setUploadError("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setUploadError("Dung lượng ảnh tối đa 5 MB.");
      return;
    }

    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(file);
    setFilePreviewUrl(URL.createObjectURL(file));
    setUploadError("");
  }

  function clearAttachedFile() {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(null);
    setFilePreviewUrl("");
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handlePaste(event) {
    const items = event.clipboardData?.items;
    if (items?.length) {
      for (const item of items) {
        if (item.type?.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            attachImageFile(file);
            return;
          }
        }
      }
    }
    const files = event.clipboardData?.files;
    if (files?.length && files[0].type?.startsWith("image/")) {
      event.preventDefault();
      attachImageFile(files[0]);
    }
  }

  function insertEmoji(emoji) {
    const current = getValues("content") ?? "";
    const el = textareaRef.current;
    if (el && typeof el.selectionStart === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd ?? start;
      const next = current.slice(0, start) + emoji + current.slice(end);
      setValue("content", next, { shouldValidate: true, shouldDirty: true });
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + emoji.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      setValue("content", current + emoji, { shouldValidate: true, shouldDirty: true });
    }
    setIconTrayOpen(false);
  }

  async function handleFormSubmit(values) {
    setUploadError("");
    let finalImageUrl = null;

    if (selectedFile) {
      setUploadingImage(true);
      try {
        finalImageUrl = await uploadPostImage(selectedFile);
      } catch (err) {
        setUploadError(communityMessage(err, "Không thể tải ảnh lên. Vui lòng thử lại."));
        return;
      } finally {
        setUploadingImage(false);
      }
    }

    await onSubmit({
      content: values.content,
      movieId: movieId || null,
      imageUrl: finalImageUrl,
    });
    clearAttachedFile();
    reset({ content: "" });
  }

  const busy = isSubmitting || uploadingImage;

  return (
    <form className="movie-comment-composer" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <div className="movie-comment-input-box">
        <label htmlFor="movie-comment-content" className="sr-only">
          {t("Nhập bình luận của bạn tại đây")}
        </label>
        <textarea
          id="movie-comment-content"
          placeholder={t("Nhập bình luận của bạn tại đây…")}
          maxLength={5000}
          onPaste={handlePaste}
          {...contentReg}
          ref={(el) => {
            contentReg.ref(el);
            textareaRef.current = el;
          }}
        />

        {selectedFile && filePreviewUrl && (
          <div className="community-image-preview">
            <img src={filePreviewUrl} alt={t("Xem trước ảnh tải lên")} />
            <button
              type="button"
              className="community-preview-remove"
              onClick={clearAttachedFile}
            >
              {t("Gỡ ảnh")}
            </button>
          </div>
        )}

        <div className="movie-comment-toolbar">
          <div className="movie-comment-tools">
            <input
              ref={fileInputRef}
              id="movie-comment-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="community-file-input"
              onChange={(e) => attachImageFile(e.target.files?.[0])}
            />
            <button
              type="button"
              className="movie-tool-btn"
              aria-label={t("Thêm ảnh")}
              title={t("Thêm ảnh (hoặc nhấn Ctrl+V để dán ảnh)")}
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <span aria-hidden="true">+</span>
              <span>{t("Thêm ảnh")}</span>
            </button>
          </div>

          <div className="movie-comment-submit-wrap">
            <div ref={pickerRef} className="movie-icon-picker-wrap">
              <button
                type="button"
                className="movie-icon-only-btn"
                aria-label={t("Chọn biểu tượng cảm xúc")}
                aria-expanded={iconTrayOpen}
                title={t("Chèn biểu tượng cảm xúc")}
                disabled={busy}
                onClick={() => setIconTrayOpen((prev) => !prev)}
              >
                <SmileIcon />
              </button>

              {iconTrayOpen && (
                <div className="movie-icon-tray is-open" role="group" aria-label={t("Chọn biểu tượng cảm xúc để chèn")}>
                  {COMPOSER_ICONS.map(({ emoji, label }) => (
                    <button
                      key={label}
                      type="button"
                      className="community-dock-item"
                      aria-label={t("Chèn biểu tượng {label}", { label: t(label) })}
                      title={t(label)}
                      onClick={() => insertEmoji(emoji)}
                    >
                      <span aria-hidden="true">{emoji}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" disabled={busy}>
              {t(uploadingImage ? "Đang tải ảnh…" : isSubmitting ? "Đang gửi…" : "Gửi bình luận")}
            </Button>
          </div>
        </div>
      </div>

      {errors.content && (
        <p className="community-error" role="alert">{t(errors.content.message)}</p>
      )}
      {(uploadError || errorMessage) && (
        <p className="community-error" role="alert">{t(uploadError || errorMessage)}</p>
      )}
    </form>
  );
}
