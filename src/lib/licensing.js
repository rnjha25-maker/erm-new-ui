/**
 * Per-tenant licensing.
 *
 * Each group company (the tenant, BRD §3.1 L1) carries a licence: a plan, a
 * seat limit, and a validity window (start → expiry). This module turns those
 * fields plus the current user count into a status the UI and the access gate
 * read from. It is pure and React-free so the rules can be checked on their
 * own and reused by the sign-in gate, the dashboard and the notifier.
 *
 * Two things the licence governs:
 *   validity  an expired licence hard-blocks the tenant's users at sign-in
 *             (the Super Admin, who belongs to no tenant, is exempt so a
 *             lapsed licence can always be renewed).
 *   seats     the seat limit caps how many users a tenant may have; creating
 *             a user beyond the cap is refused.
 */

/** Days before expiry at which we start warning. */
export const RENEWAL_WINDOW_DAYS = 30;

/**
 * The sellable plans. `seats` is the default seat limit when a plan is picked;
 * an admin can still override `seatLimit` on the org itself.
 */
export const PLANS = [
  { id: "trial", name: "Trial", seats: 5 },
  { id: "starter", name: "Starter", seats: 25 },
  { id: "growth", name: "Growth", seats: 100 },
  { id: "enterprise", name: "Enterprise", seats: 1000 },
];

export const PLAN_IDS = PLANS.map((p) => p.id);

export function planByName(name) {
  return PLANS.find((p) => p.name === name || p.id === name) ?? null;
}

/** Default seat count for a plan name, or 0 when unknown. */
export function seatsForPlan(name) {
  return planByName(name)?.seats ?? 0;
}

/* ------------------------------------------------------------------ dates */

/** Midnight today, so day comparisons ignore the clock time. */
function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Whole days from today until `iso` (YYYY-MM-DD); negative when past. */
export function daysUntil(iso, today = new Date()) {
  if (!iso) return null;
  const target = startOfDay(new Date(`${iso}T00:00:00`));
  const now = startOfDay(today);
  return Math.round((target - now) / 86400000);
}

/* --------------------------------------------------------------- status */

/**
 * The licence status of one group company.
 *
 * @param group  a group company record (plan, seatLimit, licenseStart,
 *               licenseExpiry)
 * @param opts   { users: all user records, today?: Date }
 * @returns {{
 *   state: 'active'|'expiring'|'expired'|'none',
 *   daysLeft: number|null,     // until expiry; negative when past
 *   seatsUsed: number,
 *   seatLimit: number,
 *   seatsLeft: number,
 *   overSeats: number,         // how many beyond the limit, 0 when within
 *   atCap: boolean,            // used >= limit, so no new users
 *   plan: string,
 *   expiry: string|null,
 * }}
 */
export function licenseStatus(group, { users = [], today = new Date() } = {}) {
  const seatLimit = Number(group?.seatLimit) || 0;
  const seatsUsed = users.filter((u) => u.groupId === group?.id).length;
  const overSeats = Math.max(0, seatsUsed - seatLimit);

  const expiry = group?.licenseExpiry || null;
  const daysLeft = daysUntil(expiry, today);

  let state;
  if (!expiry || !group?.plan) state = "none";
  else if (daysLeft < 0) state = "expired";
  else if (daysLeft <= RENEWAL_WINDOW_DAYS) state = "expiring";
  else state = "active";

  return {
    state,
    daysLeft,
    seatsUsed,
    seatLimit,
    seatsLeft: Math.max(0, seatLimit - seatsUsed),
    overSeats,
    atCap: seatLimit > 0 && seatsUsed >= seatLimit,
    plan: group?.plan || null,
    expiry,
  };
}

/**
 * Whether a session is blocked by its tenant's licence.
 *
 * A session is blocked when its group company's licence has expired. The
 * Super Admin belongs to no group (scope ALL), so there is nothing to expire
 * and they are never blocked — which is deliberate: someone has to be able to
 * sign in and renew a lapsed licence.
 */
export function isLicenseBlocked(session, db, today = new Date()) {
  if (!session) return false;
  if (session.role?.code === "SUPER_ADMIN") return false;

  const group = session.scope?.group;
  if (!group) return false; // no tenant to license (shouldn't happen below ALL)

  return licenseStatus(group, { users: db.users ?? [], today }).state === "expired";
}

/** Tone for a status badge, mapped to the semantic palette. */
export function stateTone(state) {
  return (
    { active: "accent", expiring: "secondary", expired: "warn", none: "neutral" }[state] ??
    "neutral"
  );
}

/** Human label for a status. */
export function stateLabel(state) {
  return (
    { active: "Active", expiring: "Expiring soon", expired: "Expired", none: "No licence" }[
      state
    ] ?? state
  );
}
