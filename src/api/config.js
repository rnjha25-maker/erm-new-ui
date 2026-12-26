/**
 * API configuration.
 *
 * The base URL comes from the Vite env (`VITE_API_BASE_URL`) so dev, staging
 * and production can each point at their own host. The default is the shared
 * demo backend. The whole service layer imports `API_BASE_URL` from here — no
 * host string is ever hard-coded in a service.
 *
 * `USE_API` is the master switch. When false (the default until the migration
 * is wired through), the app keeps running on the local seed data and nothing
 * calls the network. Flip it with `VITE_USE_API=true` once a feature is ready
 * to read live data, so the cutover is incremental and reversible.
 */

const env = import.meta.env ?? {};

/** Backend host. All service paths are relative to this. */
export const API_BASE_URL = (
  env.VITE_API_BASE_URL || "http://13.205.110.140:8080"
).replace(/\/+$/, "");

/** Master switch: live API vs local seed. Off by default — opt in per build. */
export const USE_API = String(env.VITE_USE_API ?? "false") === "true";

/** sessionStorage key holding the bearer token (per the API contract). */
export const AUTH_TOKEN_KEY = "auth_token";
/**
 * sessionStorage key holding the `currentUser` object that login/verify-otp
 * return alongside the token. Kept next to the token and cleared with it, so
 * the identity and the credential can never outlive one another.
 */
export const CURRENT_USER_KEY = "auth_current_user";

/** Default request timeout (ms). Overridable per call. */
export const REQUEST_TIMEOUT = Number(env.VITE_API_TIMEOUT ?? 30000);
