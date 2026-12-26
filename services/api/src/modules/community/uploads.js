import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError } from "../../../../../packages/server/http.js";

export const ALLOWED_IMAGE_MIME_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const SIGN_TTL_SECONDS = 120;
const FILENAME_REGEX = /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;

function resolveSupabaseUploadUrl(supabaseBase, rawUrl) {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const normalizedBase = supabaseBase.replace(/\/+$/, "");
  if (rawUrl.startsWith("/storage/v1/")) {
    return `${normalizedBase}${rawUrl}`;
  }
  const cleanPath = rawUrl.replace(/^\/+/, "");
  return `${normalizedBase}/storage/v1/${cleanPath}`;
}

export function createCommunityUploadService({
  env = process.env,
  fetchImpl = globalThis.fetch,
  localDir = join(tmpdir(), "cinema-community-uploads"),
} = {}) {
  const supabaseUrl = env.SUPABASE_URL?.trim()?.replace(/\/+$/, "") || "";
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const bucket = env.SUPABASE_COMMUNITY_BUCKET?.trim() || "community-images";
  const isDevLocalFallback =
    !supabaseUrl && !serviceRoleKey && env.NODE_ENV === "development";
  const signingSecret = env.JWT_ACCESS_SECRET || "dev-local-upload-secret";

  function signLocalToken(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = createHmac("sha256", signingSecret).update(encoded).digest("base64url");
    return `${encoded}.${sig}`;
  }

  function verifyLocalToken(token) {
    if (typeof token !== "string" || !token.includes(".")) {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }
    const [encoded, sig] = token.split(".");
    const expected = createHmac("sha256", signingSecret).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      throw new AppError(401, "UPLOAD_TOKEN_EXPIRED", "Phiên tải ảnh đã hết hạn");
    }
    return parsed;
  }

  return {
    isLocalFallbackEnabled: isDevLocalFallback,

    async createSignedUpload({ actorId, contentType, fileSize, baseUrl }) {
      const ext = ALLOWED_IMAGE_MIME_TYPES[contentType];
      if (!ext) {
        throw new AppError(422, "VALIDATION_ERROR", "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP");
      }
      if (!Number.isInteger(fileSize) || fileSize < 1 || fileSize > MAX_IMAGE_BYTES) {
        throw new AppError(422, "VALIDATION_ERROR", "Dung lượng ảnh tối đa 5 MB");
      }

      if (supabaseUrl && serviceRoleKey) {
        const objectPath = `posts/${actorId}/${randomUUID()}.${ext}`;
        const endpoint = `${supabaseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${objectPath}`;
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
            "Content-Type": "application/json",
          },
          body: "{}",
        });

        if (!response.ok) {
          throw new AppError(502, "STORAGE_UPLOAD_FAILED", "Không thể khởi tạo phiên tải ảnh lên kho lưu trữ");
        }

        const data = await response.json();
        const rawSignedPath = data?.url || data?.signedURL;
        if (typeof rawSignedPath !== "string" || !rawSignedPath) {
          throw new AppError(502, "STORAGE_UPLOAD_FAILED", "Phản hồi từ kho lưu trữ ảnh không hợp lệ");
        }

        return {
          uploadUrl: resolveSupabaseUploadUrl(supabaseUrl, rawSignedPath),
          publicUrl: `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`,
          method: "PUT",
          headers: { "Content-Type": contentType },
          expiresInSeconds: SIGN_TTL_SECONDS,
        };
      }

      if (isDevLocalFallback) {
        const filename = `${randomUUID()}.${ext}`;
        const token = signLocalToken({
          filename,
          contentType,
          maxSize: fileSize,
          exp: Date.now() + SIGN_TTL_SECONDS * 1000,
        });
        const cleanBase = baseUrl.replace(/\/+$/, "");
        return {
          uploadUrl: `${cleanBase}/api/v1/posts/uploads/${filename}?token=${encodeURIComponent(token)}`,
          publicUrl: `${cleanBase}/api/v1/posts/uploads/${filename}`,
          method: "PUT",
          headers: { "Content-Type": contentType },
          expiresInSeconds: SIGN_TTL_SECONDS,
        };
      }

      throw new AppError(
        503,
        "STORAGE_NOT_CONFIGURED",
        "Dịch vụ lưu trữ hình ảnh chưa được cấu hình (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)",
      );
    },

    async saveLocalUpload({ filename, token, contentType, body }) {
      if (!isDevLocalFallback) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy tài nguyên");
      }
      if (!FILENAME_REGEX.test(filename)) {
        throw new AppError(400, "INVALID_FILENAME", "Tên tệp không hợp lệ");
      }
      const claims = verifyLocalToken(token);
      if (claims.filename !== filename || claims.contentType !== contentType) {
        throw new AppError(403, "FORBIDDEN", "Thông tin tải ảnh không khớp");
      }
      if (!Buffer.isBuffer(body) || body.length < 1 || body.length > MAX_IMAGE_BYTES) {
        throw new AppError(422, "VALIDATION_ERROR", "Nội dung tệp ảnh không hợp lệ");
      }

      await mkdir(localDir, { recursive: true });
      await writeFile(join(localDir, filename), body);
      return { uploaded: true };
    },

    async readLocalUpload(filename) {
      if (!isDevLocalFallback || !FILENAME_REGEX.test(filename)) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy hình ảnh");
      }
      const ext = filename.split(".").pop().toLowerCase();
      const contentType = Object.entries(ALLOWED_IMAGE_MIME_TYPES).find(
        ([, value]) => value === ext,
      )?.[0];
      if (!contentType) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy hình ảnh");
      }
      try {
        const buffer = await readFile(join(localDir, filename));
        return { buffer, contentType };
      } catch {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy hình ảnh");
      }
    },
  };
}
