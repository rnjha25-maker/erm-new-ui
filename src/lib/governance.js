/**
 * Access governance — ERM_Role_Rights_Access_Matrix.xlsx, "Governance
 * Controls" (G01–G17) and "User Summary".
 *
 * Pure, read-only selectors over the db that surface the access-review and
 * access-KPI information the framework asks for. Nothing here enforces access
 * (that is lib/access.js / lib/sod.js); this is the assurance layer that
 * reports on the state of who holds what.
 *
 * Built on:
 *   lib/rram.js        role `rram` metadata — tier, reviewMonths, ref
 *   lib/assignments.js assignment rows + validity windows
 *   lib/sod.js         segregation-of-duties conflict detection
 */

import { assignmentsForUser, isActiveOn } from "./assignments";
import { checkGrant, conflictFlags } from "./sod";

/** Days from today until an ISO date (negative when past); null when unset. */
export function daysUntil(iso, today = new Date()) {
  if (!iso) return null;
  const t = new Date(`${iso}T00:00:00`);
  const d0 = new Date(today);
  d0.setHours(0, 0, 0, 0);
  t.setHours(0, 0, 0, 0);
  return Math.round((t - d0) / 86400000);
}

/** Add N months to an ISO date, returning an ISO date string. */
function addMonths(iso, months) {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** The R-code refs a user holds across their active assignment rows. */
export function heldRefs(user, roles, today = new Date()) {
  return assignmentsForUser(user, roles)
    .filter((row) => isActiveOn(row, today))
    .map((row) => row.role?.rram?.ref)
    .filter(Boolean);
}

/**
 * The recertification state of one user, per the role's review cadence
 * (G05). `reviewedOn` is the last access-review date, from the user record;
 * absent means never reviewed. The due date is reviewedOn (or the primary
 * assignment's start / the user's lastActive as a fallback) + reviewMonths.
 *
 * Returns `{ reviewMonths, reviewedOn, nextReviewOn, daysLeft, overdue }`.
 */
export function reviewStatus(user, role, today = new Date()) {
  const reviewMonths = role?.rram?.reviewMonths ?? 12;
  const reviewedOn =
    user?.lastReviewedOn ?? user?.reviewedOn ?? user?.lastActive ?? null;
  const nextReviewOn = addMonths(reviewedOn, reviewMonths);
  const daysLeft = daysUntil(nextReviewOn, today);
  return {
    reviewMonths,
    reviewedOn,
    nextReviewOn,
    daysLeft,
    overdue: daysLeft !== null && daysLeft < 0,
  };
}

/** True when a user holds more than one active assignment row (G17 KPI). */
export function isMultiRole(user, roles, today = new Date()) {
  return (
    assignmentsForUser(user, roles).filter((r) => isActiveOn(r, today)).length >
    1
  );
}

/**
 * SoD exceptions for a user: the worst-case decision across the roles they
 * actually hold together, plus the User-Summary conflict flags. `decision` is
 * 'P' / 'R' / 'A'; anything not 'A' is an exception worth a review.
 */
export function sodExceptionsForUser(user, roles, today = new Date()) {
  const refs = heldRefs(user, roles, today);
  const flags = conflictFlags(refs);

  // Worst pairwise decision: fold each held role against the rest.
  let decision = "A";
  for (let i = 0; i < refs.length; i += 1) {
    const rest = refs.slice(0, i).concat(refs.slice(i + 1));
    const d = checkGrant(rest, refs[i]).decision;
    if (d === "P") decision = "P";
    else if (d === "R" && decision !== "P") decision = "R";
  }
  return { refs, decision, flags, hasException: decision !== "A" || flags.length > 0 };
}

/**
 * Access KPIs over the whole user base (G17 "Access KPIs" MI pack):
 * users by tier, multi-role users, overdue reviews, SoD exceptions,
 * expiring/expired assignments.
 */
export function accessKpis(db, today = new Date()) {
  const roles = db.roles ?? [];
  const users = db.users ?? [];
  const roleById = (id) => roles.find((r) => r.id === id) ?? null;

  const byTier = {};
  const multiRole = [];
  const overdueReviews = [];
  const sodExceptions = [];
  const expiring = [];

  for (const user of users) {
    const role = roleById(user.roleId);
    const tier = role?.rram?.tier ?? "—";
    byTier[tier] = (byTier[tier] ?? 0) + 1;

    if (isMultiRole(user, roles, today)) multiRole.push(user.id);

    const rev = reviewStatus(user, role, today);
    if (rev.overdue) overdueReviews.push({ userId: user.id, daysOverdue: -rev.daysLeft });

    const sod = sodExceptionsForUser(user, roles, today);
    if (sod.hasException)
      sodExceptions.push({ userId: user.id, decision: sod.decision, flags: sod.flags });

    // Assignment rows carrying a Valid To that is near or past.
    for (const row of assignmentsForUser(user, roles)) {
      const d = daysUntil(row.validTo, today);
      if (d !== null && d <= 30)
        expiring.push({ userId: user.id, assignment: row.id, daysLeft: d });
    }
  }

  return {
    totalUsers: users.length,
    byTier,
    multiRoleCount: multiRole.length,
    multiRole,
    overdueReviewCount: overdueReviews.length,
    overdueReviews,
    sodExceptionCount: sodExceptions.length,
    sodExceptions,
    expiringCount: expiring.length,
    expiring,
  };
}
