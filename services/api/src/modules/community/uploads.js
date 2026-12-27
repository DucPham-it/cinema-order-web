import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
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
export const DEFAULT_UPLOAD_TIMEOUT_MS = 10_000;
const SIGN_TTL_SECONDS = 120;
const FILENAME_REGEX = /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;
const STORAGE_OBJECT_REGEX = /^\/storage\/v1\/object\/public\/([^/]+)\/posts\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;
const LOCAL_UPLOAD_PATH_REGEX = /^\/api\/v1\/posts\/uploads\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i;

export function detectImageMimeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    // Allow minimal 4-byte PNG header only? No, real PNG has 8-byte signature.
    if (
      Buffer.isBuffer(buffer) &&
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return "image/png";
    }
    if (
      Buffer.isBuffer(buffer) &&
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return "image/jpeg";
    }
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

function resolveSupabaseUploadUrl(supabaseBase, rawUrl) {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const normalizedBase = supabaseBase.replace(/\/+$/, "");
  if (rawUrl.startsWith("/storage/v1/")) {
    return `${normalizedBase}${rawUrl}`;
  }
  const cleanPath = rawUrl.replace(/^\/+/, "");
  return `${normalizedBase}/storage/v1/${cleanPath}`;
}

function parseAllowedOrigins(raw) {
  if (!raw || typeof raw !== "string") return [];
  const origins = [];
  for (const entry of raw.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        origins.push(parsed.origin);
      }
    } catch {
      // Ignore malformed env entries
    }
  }
  return origins;
}

function parseTimeoutMs(envValue, fallback = DEFAULT_UPLOAD_TIMEOUT_MS) {
  const parsed = Number(envValue);
  if (Number.isFinite(parsed) && parsed >= 500 && parsed <= 60_000) {
    return Math.floor(parsed);
  }
  return fallback;
}

export function createCommunityUploadService({
  env = process.env,
  fetchImpl = globalThis.fetch,
  localDir = join(tmpdir(), "cinema-community-uploads"),
  timeoutMs = parseTimeoutMs(env.COMMUNITY_UPLOAD_TIMEOUT_MS, DEFAULT_UPLOAD_TIMEOUT_MS),
} = {}) {
  const supabaseUrl = env.SUPABASE_URL?.trim()?.replace(/\/+$/, "") || "";
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const bucket = env.SUPABASE_COMMUNITY_BUCKET?.trim() || "community-images";
  const isDevLocalFallback =
    !supabaseUrl && !serviceRoleKey && env.NODE_ENV === "development";

  const baseSecret =
    env.COMMUNITY_UPLOAD_SECRET?.trim() ||
    env.CORE_CREDENTIAL_KEY?.trim() ||
    env.JWT_ACCESS_SECRET?.trim() ||
    randomBytes(32).toString("hex");
  const signingKey = createHmac("sha256", baseSecret)
    .update("cinema:community:local-upload:v1")
    .digest();

  const consumedTokens = new Map(); // jti -> exp timestamp
  const extraAllowedOrigins = parseAllowedOrigins(env.COMMUNITY_ALLOWED_IMAGE_ORIGINS);
  let supabaseOrigin = null;
  if (supabaseUrl) {
    try {
      supabaseOrigin = new URL(supabaseUrl).origin;
    } catch {
      supabaseOrigin = null;
    }
  }

  function pruneConsumedTokens(now = Date.now()) {
    for (const [jti, exp] of consumedTokens.entries()) {
      if (exp <= now) consumedTokens.delete(jti);
    }
  }

  function signLocalToken(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = createHmac("sha256", signingKey).update(encoded).digest("base64url");
    return `${encoded}.${sig}`;
  }

  function verifyLocalToken(token) {
    if (typeof token !== "string") {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }
    const parts = token.split(".");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }
    const [encoded, sig] = parts;
    const expected = createHmac("sha256", signingKey).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }

    let parsed;
    try {
      parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    } catch {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }

    if (
      !parsed ||
      typeof parsed.jti !== "string" ||
      typeof parsed.filename !== "string" ||
      typeof parsed.contentType !== "string" ||
      typeof parsed.maxSize !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      throw new AppError(401, "INVALID_UPLOAD_TOKEN", "Token tải ảnh không hợp lệ");
    }

    const now = Date.now();
    if (now > parsed.exp) {
      throw new AppError(401, "UPLOAD_TOKEN_EXPIRED", "Phiên tải ảnh đã hết hạn");
    }

    pruneConsumedTokens(now);
    if (consumedTokens.has(parsed.jti)) {
      throw new AppError(409, "UPLOAD_TOKEN_USED", "Token tải ảnh đã được sử dụng");
    }

    return parsed;
  }

  function assertAllowedImageUrl(imageUrl) {
    if (imageUrl === null || imageUrl === undefined) return;
    if (typeof imageUrl !== "string" || imageUrl.length > 2048) {
      throw new AppError(422, "INVALID_IMAGE_URL", "URL hình ảnh không hợp lệ");
    }

    let parsed;
    try {
      parsed = new URL(imageUrl);
    } catch {
      throw new AppError(422, "INVALID_IMAGE_URL", "URL hình ảnh không hợp lệ");
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new AppError(422, "INVALID_IMAGE_URL", "URL hình ảnh phải sử dụng giao thức http hoặc https");
    }
    if (parsed.username || parsed.password) {
      throw new AppError(422, "INVALID_IMAGE_URL", "URL hình ảnh không được chứa thông tin đăng nhập");
    }
    if (parsed.pathname.includes("..")) {
      throw new AppError(422, "INVALID_IMAGE_URL", "Đường dẫn hình ảnh không hợp lệ");
    }

    // 1. Supabase Storage public bucket URL
    if (supabaseOrigin && parsed.origin === supabaseOrigin) {
      const match = STORAGE_OBJECT_REGEX.exec(parsed.pathname);
      if (match && decodeURIComponent(match[1]) === bucket) {
        return;
      }
      throw new AppError(
        422,
        "INVALID_IMAGE_URL",
        "URL hình ảnh phải thuộc kho lưu trữ Community đã cấu hình",
      );
    }

    // 2. Local development fallback URL
    if (
      isDevLocalFallback &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      LOCAL_UPLOAD_PATH_REGEX.test(parsed.pathname)
    ) {
      return;
    }

    // 3. Explicitly allowlisted image origins (e.g. CDN / custom domain)
    if (extraAllowedOrigins.includes(parsed.origin)) {
      return;
    }

    throw new AppError(
      422,
      "INVALID_IMAGE_URL",
      "URL hình ảnh không nằm trong nguồn lưu trữ được phép",
    );
  }

  return {
    isLocalFallbackEnabled: isDevLocalFallback,
    assertAllowedImageUrl,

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
        let response;
        try {
          response = await fetchImpl(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${serviceRoleKey}`,
              apikey: serviceRoleKey,
              "Content-Type": "application/json",
              "x-upsert": "false",
            },
            body: "{}",
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch (err) {
          if (err?.name === "TimeoutError" || err?.name === "AbortError") {
            throw new AppError(
              504,
              "STORAGE_UPLOAD_TIMEOUT",
              "Kho lưu trữ hình ảnh phản hồi quá thời gian cho phép",
            );
          }
          throw new AppError(
            502,
            "STORAGE_UPLOAD_FAILED",
            "Không thể kết nối tới kho lưu trữ hình ảnh",
          );
        }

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
          jti: randomUUID(),
          actorId,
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
      if (body.length > claims.maxSize) {
        throw new AppError(
          422,
          "FILE_SIZE_EXCEEDED",
          "Dung lượng tệp thực tế vượt quá kích thước đã khai báo",
        );
      }

      const detectedMime = detectImageMimeType(body);
      if (!detectedMime || detectedMime !== claims.contentType) {
        throw new AppError(
          422,
          "INVALID_IMAGE_CONTENT",
          "Nội dung tệp không khớp với định dạng ảnh đã khai báo",
        );
      }

      consumedTokens.set(claims.jti, claims.exp);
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
