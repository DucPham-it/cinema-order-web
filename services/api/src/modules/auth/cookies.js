import { remainingRefreshMs } from "./refresh-expiry.js";

export const REFRESH_COOKIE_NAME = "refresh_token";
export const GOOGLE_CHALLENGE_COOKIE_NAME =
  "__Host-google_login_challenge";

const options = {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/api/v1/auth",
};

export function setRefreshCookie(res, token, expiresAt) {
  // The family can expire between the transaction commit and this response.
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...options,
    maxAge: remainingRefreshMs(expiresAt, new Date()),
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    options,
  );
}

export function setGoogleChallengeCookie(res, token) {
  res.cookie(GOOGLE_CHALLENGE_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: 5 * 60 * 1000,
  });
}