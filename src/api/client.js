/**
 * HTTP client for the ERM backend.
 *
 * Every service goes through `request()` (or its `get/post/put/del` sugar), so
 * three cross-cutting concerns live in exactly one place:
 *
 *   1. Auth    — the bearer token in sessionStorage is attached to every call
 *                except login.
 *   2. Envelope— the backend answers with ApiResponse<T>:
 *                  { data, message, status: 'SUCCESS' | 'FAILED' }
 *                and signals failure as HTTP 200 with status 'FAILED'. So we
 *                check `status`, not the HTTP code, and return `data` on
 *                success / throw `ApiError(message)` on failure.
 *   3. Timeout — an AbortController caps every request.
 *
 * Callers therefore deal in plain resolved data (`const risks = await
 * get('/erm/risk/all-risks')`) and a single error type, never the envelope.
 */

import {
  API_BASE_URL,
  AUTH_TOKEN_KEY,
  CURRENT_USER_KEY,
  REQUEST_TIMEOUT,
} from "./config";

/** A failed request — either an envelope `status:'FAILED'` or a transport error. */
export class ApiError extends Error {
  constructor(message, { status, httpStatus, data } = {}) {
    super(message || "Request failed");
    this.name = "ApiError";
    this.status = status ?? "FAILED";
    this.httpStatus = httpStatus ?? null;
    this.data = data ?? null;
  }
}

/* ----------------------------------------------------------------- token */

export function getToken() {
  try {
    return window.sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    /* storage blocked — token simply won't persist */
  }
  notifySessionChange();
}

export function clearToken() {
  setToken(null);
}

/* --------------------------------------------------- session-change hook */

/**
 * Subscribers notified whenever the stored session (token or currentUser)
 * changes. The profile hook subscribes so the header/sidebar/profile refresh
 * the moment a new user signs in — without waiting for an unrelated re-render.
 */
const sessionChangeListeners = new Set();

/** Register a callback for session (token/currentUser) changes. */
export function onSessionChange(listener) {
  sessionChangeListeners.add(listener);
  return () => sessionChangeListeners.delete(listener);
}

function notifySessionChange() {
  for (const listener of sessionChangeListeners) {
    try {
      listener();
    } catch {
      /* a listener throwing must not stop the others */
    }
  }
}

/* ----------------------------------------------------- unauthorized hook */

/**
 * Subscribers notified when any request comes back 401/403. The app layer
 * (ErmContext) subscribes to sign the user out and route back to login, so a
 * rejected or expired token never leaves the console in a half-broken state.
 */
const unauthorizedListeners = new Set();

/** Register a callback for 401/403. Returns an unsubscribe function. */
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

/**
 * Handle a transport-level auth failure in one place: drop the stored session
 * so no stale credential lingers, then notify subscribers (sign-out → login).
 */
function handleUnauthorized() {
  clearToken();
  clearCurrentUser();
  invalidateCache(); // drop any cached rows so the next session starts clean
  for (const listener of unauthorizedListeners) {
    try {
      listener();
    } catch {
      /* a listener throwing must not stop the others */
    }
  }
}

/* ------------------------------------------------ in-flight request hook */

/**
 * Count of requests currently in flight, plus subscribers notified whenever
 * that count transitions between "idle" and "busy". The app layer uses this to
 * show ONE global loading overlay while ANY API call is running, instead of
 * every call site wiring its own spinner.
 */
let inFlightCount = 0;
const inFlightListeners = new Set();

/** Register a callback for loading changes. Called immediately with current state. */
export function onLoadingChange(listener) {
  inFlightListeners.add(listener);
  listener(inFlightCount > 0);
  return () => inFlightListeners.delete(listener);
}

/** True while at least one request is in flight. */
export function isLoading() {
  return inFlightCount > 0;
}

function notifyLoading() {
  const busy = inFlightCount > 0;
  for (const listener of inFlightListeners) {
    try {
      listener(busy);
    } catch {
      /* a listener throwing must not stop the others */
    }
  }
}

/**
 * Background requests (counts, lookups, prefetches) must not raise the global
 * loading overlay: it blurs the whole screen until EVERY request has finished,
 * so a slow side request would keep the page looking busy after its real data
 * had arrived. Anything called inside `inBackground(() => ...)` is not counted.
 * The flag is read synchronously when the request is made, so wrap the call
 * itself (it works for several calls inside one Promise.all(...) too).
 */
let backgroundDepth = 0;
export function inBackground(fn) {
  backgroundDepth += 1;
  try {
    return fn();
  } finally {
    backgroundDepth -= 1;
  }
}
function startRequest() {
  inFlightCount += 1;
  if (inFlightCount === 1) notifyLoading();
}

function endRequest() {
  inFlightCount = Math.max(0, inFlightCount - 1);
  if (inFlightCount === 0) notifyLoading();
}

/* ---------------------------------------------------------- current user */

/**
 * The `currentUser` object the auth endpoints return beside the token.
 *
 * Stored rather than re-fetched because the backend hands it over exactly
 * once, at sign-in — there is no `/me` endpoint to ask again. Kept in
 * sessionStorage so it dies with the tab, like the token it belongs to.
 *
 * Read-only identity for display. Never trust it for authorization: the
 * server re-checks rights on every call, and a tampered copy here changes
 * nothing but what this tab draws.
 */
export function getCurrentUser() {
  try {
    const raw = window.sessionStorage.getItem(CURRENT_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    // Absent, unreadable or malformed — callers fall back to the seed session.
    return null;
  }
}

export function setCurrentUser(user) {
  try {
    if (user) {
      window.sessionStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(CURRENT_USER_KEY);
    }
  } catch {
    /* storage blocked — the profile simply won't persist across reloads */
  }
  notifySessionChange();
}

export function clearCurrentUser() {
  setCurrentUser(null);
}

/* --------------------------------------------------------------- request */

/**
 * Perform a request and return the unwrapped `data`.
 *
 * @param {string} path            path relative to API_BASE_URL (e.g. '/org/country/all')
 * @param {object} [opts]
 * @param {string} [opts.method]   HTTP method, default GET
 * @param {any}    [opts.body]     JSON body (objects are stringified)
 * @param {boolean}[opts.auth]     attach bearer token, default true
 * @param {boolean}[opts.raw]      return the Response (for blobs/CSV), skipping envelope
 * @param {object} [opts.headers]  extra headers
 * @param {number} [opts.timeout]  override the default timeout
 * @param {boolean}[opts.form]     body is FormData — don't set JSON content-type
 */
export async function request(path, opts = {}) {
  const method = (opts.method || "GET").toUpperCase();

  // In-flight DEDUP (GET only): if the same GET is already running, share its
  // promise instead of firing a second identical network call. This collapses
  // the duplicate fetches that happen when several components mount at once
  // and all ask for the same list (geography, roles, org list, …).
  // A request with its own cancel signal is never shared or cached: cancelling
  // it must not break another caller that was handed the same promise.
  const key = method === "GET" && !opts.signal ? cacheKey(path, opts) : null;

  // CACHE (opt-in GET): a short-lived result cache for slow-changing lists.
  // Pass `{ cache: true }` (default TTL) or `{ cache: <ms> }`. Served without
  // touching the network or the loading overlay, so revisits feel instant.
  if (key && opts.cache) {
    const hit = responseCache.get(key);
    if (hit && hit.expiry > Date.now()) return hit.value;
  }

  if (key && inFlight.has(key)) {
    // A matching GET is already running — await the same promise.
    return inFlight.get(key);
  }

  // Bracket every request so the global loading overlay reflects any in-flight
  // call. The counter is decremented in finally — success, failure or timeout.
  const tracked = !(opts.background || backgroundDepth > 0);
  if (tracked) startRequest();
  const run = performRequest(path, opts)
    .then((value) => {
      // A config write (categories, fields, module mapping) makes the cached
      // module / category reads stale, so drop them. Covers every caller.
      if (method !== "GET" && /\/org\/(field|module|organization)\//.test(path)) {
        invalidateCache("/erm/module/");
        invalidateCache("/erm/field/");
      }
      if (key && opts.cache) {
        const ttl =
          typeof opts.cache === "number" ? opts.cache : DEFAULT_CACHE_TTL;
        responseCache.set(key, { value, expiry: Date.now() + ttl });
      }
      return value;
    })
    .finally(() => {
      if (tracked) endRequest();
      if (key) inFlight.delete(key);
    });

  if (key) inFlight.set(key, run);
  return run;
}

/* --------------------------------------------------------- cache + dedup */

/** Default TTL for `{ cache: true }` GETs (ms). Lists that rarely change. */
const DEFAULT_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/** path + auth scope → a stable key. Auth is folded in so a different token
 *  (new sign-in) can never read a previous user's cached rows. */
function cacheKey(path, opts) {
  const scope = opts.auth === false ? "noauth" : getToken() || "anon";
  return `${scope}::${path}`;
}

const responseCache = new Map(); // key -> { value, expiry }
const inFlight = new Map(); // key -> Promise (GET dedup)

/**
 * Clear cached GET responses. Call after a mutation so the next read is fresh.
 * `prefix` (a path fragment) clears only matching entries; omit to clear all.
 */
export function invalidateCache(prefix) {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.includes(prefix)) responseCache.delete(key);
  }
}

async function performRequest(path, opts = {}) {
  const {
    method = "GET",
    body,
    auth = true,
    raw = false,
    headers = {},
    timeout = REQUEST_TIMEOUT,
    form = false,
    signal,
  } = opts;

  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;

  const finalHeaders = {
    Accept: raw ? "*/*" : "application/json, */*",
    ...headers,
  };
  if (auth) {
    const token = getToken();
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (form) {
    payload = body; // FormData; browser sets the multipart boundary itself
  } else if (body !== undefined && body !== null) {
    finalHeaders["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  // Caller-supplied cancel (e.g. a newer filter replaced this request).
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new ApiError("Request cancelled", { status: "CANCELLED" });
    }
    signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: payload,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onCallerAbort);
    if (err.name === "AbortError" && signal?.aborted) {
      throw new ApiError("Request cancelled", { status: "CANCELLED" });
    }
    if (err.name === "AbortError") {
      throw new ApiError(`Request timed out after ${timeout}ms`, {
        status: "TIMEOUT",
      });
    }
    throw new ApiError(`Network error reaching ${url}`, { status: "NETWORK" });
  }
  clearTimeout(timer);
  signal?.removeEventListener("abort", onCallerAbort);
  // Raw mode: hand back the Response for the caller to read as blob/text/csv.
  if (raw) {
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${path}`, {
        httpStatus: response.status,
      });
    }
    return response;
  }

  // 401/403 are auth failures worth surfacing distinctly, but a single failing
  // request must NOT sign the user out — a flaky call or an endpoint the token
  // can't reach shouldn't drop a valid session. So we throw a clear error for
  // the caller to show/retry, and leave the stored session intact.
  if (response.status === 401 || response.status === 403) {
    throw new ApiError("Not authorized — this request was rejected.", {
      status: "UNAUTHORIZED",
      httpStatus: response.status,
    });
  }

  let envelope;
  try {
    envelope = await response.json();
  } catch {
    // A non-JSON body on a non-2xx is a server/proxy error page.
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${path}`, {
        httpStatus: response.status,
      });
    }
    throw new ApiError(`Malformed response for ${path}`, {
      httpStatus: response.status,
    });
  }

  // The contract: check `status`, not the HTTP code. Failures arrive as 200
  // with { data: null, status: 'FAILED', message }. Only 'SUCCESS' is a pass;
  // everything else (including the backend's 'FAILD' typo) is a failure, so a
  // misspelling can never be mistaken for success.
  if (envelope && typeof envelope === "object" && "status" in envelope) {
    if (envelope.status === "SUCCESS") return envelope.data;
    throw new ApiError(envelope.message || `Request failed: ${path}`, {
      status: envelope.status,
      httpStatus: response.status,
      data: envelope.data ?? null,
    });
  }

  // Some endpoints may answer with a bare payload (no envelope) — pass it on
  // when the HTTP status is ok, else treat as an error.
  if (response.ok) return envelope;
  throw new ApiError(`HTTP ${response.status} for ${path}`, {
    httpStatus: response.status,
  });
}

/* ------------------------------------------------------------- shorthand */

export const get = (path, opts) => request(path, { ...opts, method: "GET" });
export const post = (path, body, opts) =>
  request(path, { ...opts, method: "POST", body });
export const put = (path, body, opts) =>
  request(path, { ...opts, method: "PUT", body });
export const del = (path, opts) => request(path, { ...opts, method: "DELETE" });

/** Build a query string from an object, omitting null/undefined/'' values. */
export function query(params = {}) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}
