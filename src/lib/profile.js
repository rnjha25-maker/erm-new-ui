/**
 * The signed-in user's own profile, shaped for display.
 *
 * The backend hands over a `currentUser` object once, at sign-in, beside the
 * token — there is no `/me` endpoint — so this module's job is to turn that
 * one payload into something a screen can render directly.
 *
 * Two things in the live payload need handling rather than printing:
 *
 *   1. `roles` arrives with duplicates. A verified response carried the same
 *      `companyAdmin` (roleId 3265) three times, each with an identical
 *      rights array. Rendering it raw shows one role three times and triples
 *      every permission count, so roles are collapsed by `roleId`.
 *   2. The name is split across `firstName`/`lastName`, while the rest of the
 *      app (TopBar, seed sessions) works with a single display name.
 *
 * Everything here is for display only. Authorization is the server's call on
 * every request — a tampered copy of this payload changes what one tab draws
 * and nothing else.
 */

/** Per-right action flags the backend tracks, in the order we show them. */
export const RIGHT_FLAGS = [
  "view",
  "create",
  "update",
  "delete",
  "export",
  "print",
  "approve",
  "reject",
  "cancel",
];

/** First + last initial, falling back to the first two characters. */
export function initialsOf(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const letters =
    parts.length >= 2 ? parts[0][0] + parts[1][0] : String(name).slice(0, 2);
  return letters.toUpperCase() || "U";
}

/** Join a first/last/middle name into one display name, robust to key names. */
export function fullNameOf(user) {
  if (!user) return "";
  // Prefer explicit first/middle/last; fall back to single-name fields.
  const joined = [user.firstName, user.middleName, user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (joined) return joined;
  return (
    user.name ||
    user.fullName ||
    user.userName ||
    user.username ||
    user.displayName ||
    user.email ||
    ""
  );
}

/**
 * Decode a JWT's payload segment.
 *
 * Display only — this reads the claims without verifying the signature,
 * which is all a client can do anyway. Used to show when the session expires
 * rather than to decide anything.
 *
 * @returns the claims object, or null if the token is absent or malformed.
 */
export function decodeJwt(token) {
  if (!token || typeof token !== "string") return null;

  const segments = token.split(".");
  if (segments.length < 2) return null;

  try {
    // base64url → base64, then pad to a multiple of 4.
    const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    // decodeURIComponent/escape round-trip so non-ASCII claims survive.
    const json = decodeURIComponent(
      window
        .atob(padded)
        .split("")
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join(""),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** A JWT `exp`/`iat` claim (seconds) as a Date, or null. */
export function claimDate(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return null;
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Merge a rights array, OR-ing the action flags of any repeated `rightId`.
 *
 * Union rather than last-wins: when the same right reaches a user through
 * more than one path, holding it in either place grants it, so dropping one
 * copy would under-report what they can do.
 */
function mergeRights(rights = []) {
  const byId = new Map();

  for (const right of rights) {
    const id = Number(right?.rightId ?? right?.id);
    if (Number.isNaN(id)) continue;

    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, {
        rightId: id,
        name: right.name ?? right.rightName ?? `Right ${id}`,
        description: right.description ?? right.rightDescription ?? "",
        // Only the flags the payload actually carried. Backfilling the rest
        // as `false` would be indistinguishable from the backend saying
        // "denied", and it makes the profile table render six dead columns
        // for a response that only sent create/update/delete.
        ...Object.fromEntries(
          RIGHT_FLAGS.filter((flag) => flag in right).map((flag) => [
            flag,
            Boolean(right[flag]),
          ]),
        ),
      });
      continue;
    }

    for (const flag of RIGHT_FLAGS) {
      if (!(flag in right)) continue;
      // Union: holding a right through either path grants it.
      existing[flag] = Boolean(existing[flag]) || Boolean(right[flag]);
    }
    // Keep the longest description — duplicates are often blank on one copy.
    if (
      (right.description ?? "").length > (existing.description ?? "").length
    ) {
      existing.description = right.description;
    }
  }

  return [...byId.values()];
}

/**
 * Collapse duplicate roles by `roleId`, unioning their rights.
 *
 * @returns `{ roles, duplicatesRemoved }` — the count is surfaced in the UI
 *          so a reader isn't left wondering why the payload listed four roles
 *          and the screen shows two.
 */
export function dedupeRoles(roles = []) {
  const byId = new Map();
  let duplicatesRemoved = 0;

  for (const role of roles) {
    if (!role) continue;
    const id = role.roleId ?? role.id ?? role.name;
    const existing = byId.get(id);

    if (!existing) {
      byId.set(id, {
        roleId: role.roleId ?? null,
        name: role.name ?? "Unnamed role",
        description: role.description ?? "",
        rights: mergeRights(role.rights ?? []),
      });
      continue;
    }

    duplicatesRemoved += 1;
    existing.rights = mergeRights([...existing.rights, ...(role.rights ?? [])]);
    if (!existing.description && role.description) {
      existing.description = role.description;
    }
  }

  return { roles: [...byId.values()], duplicatesRemoved };
}

/**
 * Whether a live `currentUser` payload should be treated as a Super Admin.
 *
 * The backend's Super Admin belongs to no tenant and is handed no explicit
 * role — a verified verify-otp response for that account carried
 * `companyId: -1` and an empty `roles: []`. So two signals mark a Super Admin:
 *
 *   1. An EMPTY (or missing) `roles` array. The Super Admin sits above the
 *      role model, so the server issues them no role rows. Treating empty as
 *      Super Admin matches that — a scoped user always carries at least one
 *      role. An "empty role" counts too: a `roles` array whose every entry is
 *      blank (no code / name / type, e.g. `[{}]` or `[{ name: "" }]`) carries
 *      no real role, so it's treated the same as no roles at all.
 *   2. An explicit Super Admin role type / code / name, when one is present
 *      (`roleTypeCode: 'SUPER_ADMIN'`, etc.), in case the backend starts
 *      sending it.
 *
 * CRUCIAL: empty roles ALONE is not enough. The backend often omits roles for
 * ordinary admins too (Group / Org / Company Admin), so empty roles must be
 * paired with the no-tenant signal `companyId: -1` (or null / missing). A
 * scoped admin always belongs to a company (a positive `companyId`), so that
 * one field keeps a Group/Org Admin from being mistaken for the platform
 * Super Admin. An explicit `SUPER_ADMIN` role marker still wins on its own.
 */

const SUPER_RE = /^super[_\s-]?admin$/i;
// Any scoped-admin marker. If the payload names one of these ANYWHERE, the
// user is a tenant admin (Org / Group / Company), never the platform Super
// Admin — even if their roles array is otherwise empty. This is what keeps an
// Org Admin (companyId -1, role "orgAdmin") off the Super Admin surface.
const SCOPED_ADMIN_RE = /(org|organization|group|company|tenant)[_\s-]?admin/i;

/** Every string value worth inspecting for a role hint on the payload. */
function roleHintStrings(currentUser) {
  const out = [];
  const push = (v) => {
    if (typeof v === "string" && v.trim()) out.push(v.trim());
  };
  // Top-level fields the backend may use to carry the role.
  push(currentUser.roleTypeCode);
  push(currentUser.roleCode);
  push(currentUser.roleName);
  push(currentUser.role);
  push(currentUser.userType);
  push(currentUser.type);
  // Each role row's identifying fields.
  const roles = Array.isArray(currentUser.roles) ? currentUser.roles : [];
  for (const r of roles) {
    if (!r) continue;
    push(r.roleTypeCode);
    push(r.code);
    push(r.name);
    push(r.roleName);
    push(r.roleCode);
  }
  return out;
}

export function isSuperAdminUser(currentUser) {
  if (!currentUser) return false;

  const hints = roleHintStrings(currentUser);

  // 1) An explicit Super Admin marker anywhere → Super Admin (wins outright).
  if (hints.some((h) => SUPER_RE.test(h))) return true;

  // 2) Any scoped-admin marker (org/group/company/tenant admin) → NOT the
  //    platform Super Admin, regardless of empty roles or companyId -1.
  if (hints.some((h) => SCOPED_ADMIN_RE.test(h))) return false;

  // 3) No role hint at all → the platform Super Admin is the only account the
  //    backend issues with no role whatsoever. (An Org Admin always carries an
  //    "orgAdmin" marker, so it was already rejected above.)
  return hints.length === 0 &&
    currentUser.companyId != null && Number(currentUser.companyId) === -1 &&
    (currentUser.orgId == null || Number(currentUser.orgId) <= 0);
}

/** How many rights across all roles grant at least one action. */
function countGranted(roles) {
  let granted = 0;
  let total = 0;

  for (const role of roles) {
    for (const right of role.rights) {
      total += 1;
      if (RIGHT_FLAGS.some((flag) => right[flag])) granted += 1;
    }
  }

  return { granted, total };
}

/**
 * Shape a live `currentUser` payload for the profile screen.
 *
 * @param currentUser the object stored at sign-in (see api/client getCurrentUser)
 * @param token       the bearer token, for session-expiry claims. Optional.
 */
export function normalizeProfile(currentUser, token = null) {
  if (!currentUser) return null;

  const { roles, duplicatesRemoved } = dedupeRoles(currentUser.roles ?? []);
  const claims = decodeJwt(token);
  // Name: first/last if present, else any single-name field, else the email,
  // else the token subject — never blank, so a live account with a null
  // backend name still renders its real identity (not a seed demo name).
  const fullName =
    fullNameOf(currentUser) || currentUser.email || claims?.sub || "Signed in";
  const superAdmin = isSuperAdminUser(currentUser);

  return {
    source: "live",
    isSuperAdmin: superAdmin,
    userId: currentUser.userId ?? null,
    orgId: currentUser.orgId ?? null,
    companyId: currentUser.companyId ?? null,
    email: currentUser.email ?? "",
    phone: currentUser.phone ?? "",
    firstName: currentUser.firstName ?? "",
    lastName: currentUser.lastName ?? "",
    fullName,
    initials: initialsOf(fullName),
    profileImageUrl: currentUser.profileImageUrl ?? null,
    roles,
    duplicatesRemoved,
    rights: countGranted(roles),
    session: claims
      ? {
          subject: claims.sub ?? null,
          organizationId: claims.organizationId ?? null,
          companyId: claims.companyId ?? null,
          issuedAt: claimDate(claims.iat),
          expiresAt: claimDate(claims.exp),
        }
      : null,
  };
}

/**
 * Fall back to the seed session when there's no live payload.
 *
 * Keeps the profile screen meaningful in demo mode (USE_API off), where
 * sign-in never touches the network and `currentUser` is never issued.
 */
export function profileFromSession(session) {
  if (!session) return null;

  const { user, role, scope } = session;

  return {
    source: "demo",
    isSuperAdmin: /^super[_\s-]?admin$/i.test(role?.code ?? ""),
    userId: user?.id ?? null,
    orgId: scope?.group?.id ?? null,
    companyId: scope?.company?.id ?? null,
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    firstName: (user?.name ?? "").split(/\s+/)[0] ?? "",
    lastName: (user?.name ?? "").split(/\s+/).slice(1).join(" "),
    fullName: user?.name ?? "",
    initials: initialsOf(user?.name ?? ""),
    profileImageUrl: null,
    roles: role
      ? [
          {
            roleId: role.id,
            name: role.name,
            description: role.description ?? "",
            rights: [],
          },
        ]
      : [],
    duplicatesRemoved: 0,
    rights: { granted: 0, total: 0 },
    session: null,
    scopeLabel: scope?.label ?? null,
    status: user?.status ?? null,
  };
}

/** Whether a session has already expired, per the token's `exp` claim. */
export function isExpired(profile) {
  const expiresAt = profile?.session?.expiresAt;
  return expiresAt instanceof Date ? expiresAt.getTime() <= Date.now() : false;
}

/* ------------------------------------------------------- display labels */

/**
 * The one role to show where there's only room for one.
 *
 * First rather than "highest": the payload carries no priority, so any
 * ranking here would be invented. Pair it with `extraRoleCount` so a second
 * role is never silently dropped.
 */
export function primaryRoleOf(profile) {
  const first = profile?.roles?.[0]?.name;
  if (first) return first;
  // No explicit role, but flagged Super Admin (empty-roles live payload).
  if (profile?.isSuperAdmin) return "Super Admin";
  return "—";
}

/** How many roles beyond the primary one, for a "+N" affordance. */
export function extraRoleCount(profile) {
  return Math.max(0, (profile?.roles?.length ?? 0) - 1);
}

/** Every role, for the places with room to list them. */
export function roleLabelOf(profile) {
  const names = (profile?.roles ?? []).map((role) => role.name).filter(Boolean);
  if (names.length) return names.join(" · ");
  if (profile?.isSuperAdmin) return "Super Admin";
  return "—";
}

/**
 * The boundary this account is scoped to.
 *
 * A seed session resolves a readable §3.1 label. The live payload has no such
 * string — only the org and company ids the backend scopes by — so those are
 * shown rather than borrowing the seed label, which would pair a live name
 * with a scope the live account doesn't actually have.
 */
export function scopeLabelOf(profile) {
  if (!profile) return "—";
  if (profile.scopeLabel) return profile.scopeLabel;

  const parts = [];
  if (profile.orgId != null) parts.push(`Org ${profile.orgId}`);
  if (profile.companyId != null) parts.push(`Company ${profile.companyId}`);
  return parts.length ? parts.join(" · ") : "—";
}
