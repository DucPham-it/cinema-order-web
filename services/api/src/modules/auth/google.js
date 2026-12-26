import { OAuth2Client } from "google-auth-library";
import { AppError } from "../../../../../packages/server/http.js";

export function createGoogleVerifier(clientId) {
  const client = new OAuth2Client(clientId);

  return async function verifyGoogleToken(credential) {
    let payload;

    try {
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });

      payload = ticket.getPayload();
    } catch {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid Google credential",
      );
    }

    if (
      !payload?.sub ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid Google account",
      );
    }

    const email = payload.email.trim().toLowerCase();

    if (!email.endsWith("@gmail.com") && !payload.hd) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Unsupported Google account",
      );
    }

    return {
      googleSub: payload.sub,
      email,
      fullName: (payload.name?.trim() || email).slice(0, 100),
      nonce: payload.nonce,
    };
  };
}