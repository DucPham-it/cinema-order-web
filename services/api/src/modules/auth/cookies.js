export const REFRESH_COOKIE_NAME = "refresh_token";

const options = {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/api/v1/auth",
};

export function setRefreshCookie(
  res,
  token,
  expiresAt,
) {
  const expires = new Date(expiresAt);

  const maxAge = expires.getTime() - Date.now();

  if (!Number.isFinite(maxAge) || maxAge <= 0) {
    throw new Error("Invalid refresh cookie expiry");
  }

  res.cookie(
    REFRESH_COOKIE_NAME,
    token,
    {
      ...options,
      expires,
      maxAge,
    },
  );
}

export function clearRefreshCookie(res) {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    options,
  );
}