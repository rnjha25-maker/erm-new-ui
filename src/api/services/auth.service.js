/**
 * Authentication — the only calls that run without a bearer token.
 *
 *   POST /authenticate/login       → credentials, may return a token or an
 *                                     OTP challenge depending on the account
 *   POST /authenticate/verify-otp  → exchanges the OTP for a token
 *
 * Backend contract (verified live): the login body uses `username` to carry
 * the user's EMAIL, plus `password` (which the server validates for
 * complexity). On success the token is pulled out of the envelope data and
 * stored, so every later request is authenticated automatically.
 */

import {
  post,
  setToken,
  clearToken,
  setCurrentUser,
  clearCurrentUser,
} from "../client";

/** A JWT is three base64url segments separated by dots. */
function looksLikeJwt(v) {
  return typeof v === "string" && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(v);
}

/** Known token field names, checked before the deep scan. */
const TOKEN_KEYS = [
  "token",
  "auth_token",
  "authToken",
  "accessToken",
  "access_token",
  "jwt",
  "jwtToken",
  "idToken",
  "id_token",
  "bearerToken",
  "bearer",
];

/**
 * Pull a token out of whatever field the backend returns it in.
 *
 * The response shape varies (token / accessToken / jwtToken / nested under
 * `data` or `currentUser`, …), and if we miss it the session never stores a
 * token and every later request 401s. So: check the known names at the top
 * level first, then fall back to a bounded deep scan that returns the first
 * JWT-shaped string found anywhere in the payload.
 */
function extractToken(data) {
  if (!data) return null;

  // 1) Known field names at the top level.
  for (const k of TOKEN_KEYS) {
    if (looksLikeJwt(data[k]) || (typeof data[k] === "string" && data[k])) {
      return data[k];
    }
  }

  // 2) Bounded deep scan for a JWT-shaped string (handles nesting like
  //    data.data.token or data.currentUser.token). Depth-limited so a cyclic
  //    or huge payload can't hang the walk.
  const seen = new Set();
  const walk = (node, depth) => {
    if (node == null || depth > 4 || typeof node !== "object") return null;
    if (seen.has(node)) return null;
    seen.add(node);
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string") {
        // Prefer values whose KEY names a token, else anything JWT-shaped.
        if (TOKEN_KEYS.includes(key) && value) return value;
        if (looksLikeJwt(value)) return value;
      } else if (value && typeof value === "object") {
        const found = walk(value, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(data, 0);
}

/** Pull the signed-in user out of whatever field carries it. */
function extractCurrentUser(data) {
  if (!data) return null;
  return data.currentUser || data.user || data.userDetails || null;
}

/**
 * Persist whatever identity a successful auth response carried.
 *
 * Both `/login` and `/verify-otp` return `{ token, currentUser }`, and which
 * one completes the sign-in depends on whether the account has OTP enabled.
 * Storing from one place means either path leaves the same state behind.
 *
 * `fresh` is set when this response COMPLETES a sign-in (a token was issued).
 * In that case we clear any previous session FIRST, so logging in as a new
 * user fully replaces the old token + cached profile instead of leaving a
 * stale `currentUser` behind (which made the profile keep showing the
 * previous user). A token-less step (an OTP challenge) leaves storage alone.
 */
function captureSession(data, { fresh = false } = {}) {
  const token = extractToken(data);
  const currentUser = extractCurrentUser(data);

  // Only reset when this response actually hands us a new token — never wipe a
  // valid session on an intermediate OTP challenge.
  if (fresh && token) {
    clearToken();
    clearCurrentUser();
  }

  if (token) setToken(token);
  // Always refresh the cached profile to the one this sign-in returned, so a
  // new user's details replace the old ones immediately.
  if (currentUser) setCurrentUser(currentUser);

  return data;
}

/**
 * Sign in with an email + password.
 *
 * Accepts either `login(email, password)` or `login({ email, password })`.
 * Sends the backend's expected shape `{ username: <email>, password }`.
 * Returns the raw login payload (may carry a token, or an OTP challenge).
 * Any token present is stored before returning.
 */
export async function login(emailOrCreds, password) {
  const email =
    typeof emailOrCreds === "object"
      ? (emailOrCreds.email ?? emailOrCreds.username)
      : emailOrCreds;
  const pass =
    typeof emailOrCreds === "object" ? emailOrCreds.password : password;

  const data = await post(
    "/authenticate/login",
    { username: email, password: pass },
    { auth: false },
  );
  // A direct-token login (no OTP) completes a sign-in → start a fresh session.
  return captureSession(data, { fresh: true });
}

/**
 * Verify a one-time password. Returns the payload and stores both the token
 * and the `currentUser` it yields. `payload` is typically
 * `{ username/email, otp }`.
 */
export async function verifyOtp(payload) {
  const body =
    payload.email && !payload.username
      ? { ...payload, username: payload.email }
      : payload;
  const data = await post("/authenticate/verify-otp", body, { auth: false });
  // OTP verification always completes the sign-in → start a fresh session so
  // the new user's token + profile fully replace any previous user's.
  return captureSession(data, { fresh: true });
}

/** Whether a login payload is asking for an OTP step rather than a token. */
export function isOtpRequired(data) {
  if (!data) return false;
  return Boolean(data.otpRequired || data.requiresOtp || data.otp === true);
}

/** Local sign-out — drops the stored token and the cached identity. */
export function logout() {
  clearToken();
  clearCurrentUser();
}
