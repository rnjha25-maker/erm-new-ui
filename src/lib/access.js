/**
 * Access control: Role + Permission + Scope.
 *
 * The three concepts stay separate on purpose, because RBAC alone can't
 * express this product's org hierarchy:
 *
 *   Role        who the user is          "Organization Admin"
 *   Permission  what the action is       "USER_CREATE"
 *   Scope       where it applies         "their organization"
 *
 * So "Organization Admin + USER_CREATE + ORGANIZATION" and
 * "System Admin + USER_CREATE + ALL" are the same permission with different
 * boundaries. Permission answers *whether*; scope answers *over which rows*.
 *
 * A role's `scope` is the ceiling for everyone holding it. The session's
 * concrete boundary is resolved from the user's own orgId/companyId.
 */

import { activeAssignments } from "./assignments";

/* ------------------------------------------------------------------ scopes */

/**
 * BRD §4.3 Organizational Scope Assignment — the seven scope types, ordered
 * widest to narrowest. The order matters: `SCOPE_ORDER` below is what lets
 * the resolver walk *up* from a scope the user has no assignment for.
 */
export const SCOPE = {
  ALL: "ALL",
  GROUP: "GROUP",
  COMPANY: "COMPANY",
  LOCATION: "LOCATION",
  DEPARTMENT: "DEPARTMENT",
  SEGMENT: "SEGMENT",
  VERTICAL: "VERTICAL",
  // RRAM framework scope types (ERM_Role_Rights_Access_Matrix.xlsx) that the
  // original seven did not express. Additive: no seeded user sits at these
  // yet, so existing sessions resolve exactly as before.
  OWN: "OWN", //    S9  — own / assigned records only (row-level)
  TENANT: "TENANT", // S10 — platform administration, not business data
};

/**
 * Map from the xlsx scope codes (S1–S10) to this app's scope constants, so the
 * RRAM model and the app vocabulary stay reconcilable. S3/S6/S8 are the same
 * scope *kinds* as S2/DEPARTMENT recorded on multiple assignment rows, which
 * is a stage-5 (multi-row) concern rather than a new constant.
 */
export const RRAM_SCOPE_CODES = {
  S1: SCOPE.GROUP,
  S2: SCOPE.COMPANY,
  S3: SCOPE.COMPANY, //    multiple companies = one COMPANY row each
  S4: SCOPE.LOCATION,
  S5: SCOPE.DEPARTMENT, // department/function across the group
  S6: SCOPE.DEPARTMENT, // company + department
  S7: SCOPE.DEPARTMENT, // location + department
  S8: SCOPE.DEPARTMENT, // company + location + department (most granular)
  S9: SCOPE.OWN,
  S10: SCOPE.TENANT,
};

/** Short label for the scope chip. */
export const SCOPE_LABELS = {
  ALL: "All entities",
  GROUP: "Their group company",
  COMPANY: "Their company",
  LOCATION: "Their location",
  DEPARTMENT: "Their department",
  SEGMENT: "Their business segment",
  VERTICAL: "Their business vertical",
  OWN: "Own / assigned records",
  TENANT: "Platform (tenant-wide)",
};

/** BRD §4.3 "Access Boundary" column, shown on the scope banner. */
export const SCOPE_BOUNDARY = {
  ALL: "Access to all entities on the platform",
  GROUP: "All companies, locations and departments under the selected group",
  COMPANY: "All locations and departments under the selected company",
  LOCATION: "All departments under the selected location only",
  DEPARTMENT: "Only the specified department — strict isolation",
  SEGMENT: "All verticals under the segment across departments",
  VERTICAL: "Only the specified vertical's data",
  OWN: "Only records the user created or is assigned to, regardless of org scope",
  TENANT:
    "Platform administration across the tenant — users, config, workflows; not business-risk data",
};

/**
 * The containment chain, widest first. A scope sees everything narrower than
 * itself and nothing wider.
 *
 * Segment and Vertical sit outside this chain on purpose — BRD §4.3 scopes
 * them on "Company + Segment" rather than through Location/Department, so
 * they cut across the chain instead of nesting inside it.
 */
export const SCOPE_ORDER = [
  SCOPE.ALL,
  SCOPE.GROUP,
  SCOPE.COMPANY,
  SCOPE.LOCATION,
  SCOPE.DEPARTMENT,
];

/** The assignment a scope needs before a session can actually sit at it. */
const SCOPE_ASSIGNMENT = {
  [SCOPE.GROUP]: "groupId",
  [SCOPE.COMPANY]: "companyId",
  [SCOPE.LOCATION]: "locationId",
  [SCOPE.DEPARTMENT]: "departmentId",
  [SCOPE.SEGMENT]: "segmentId",
  [SCOPE.VERTICAL]: "verticalId",
};

/** Wildcard in a role's permission list — stands for the whole catalogue. */
export const ALL_PERMISSIONS = "*";

/* ------------------------------------------------- permission set resolution */

/**
 * The permissions a user actually holds.
 *
 * Resolution order, last wins:
 *   1. everything the role grants (or the whole catalogue for `*`)
 *   2. plus the user's individual grants
 *   3. minus the user's individual denies
 *
 * Denies are applied last so an explicit deny on a user always beats an
 * inherited grant — that's what makes "take RISK_DELETE away from this one
 * company admin" expressible without inventing a new role.
 */
export function resolvePermissions(db, user, role) {
  const catalogue = db.permissions.map((p) => p.id);

  const fromRole = new Set(
    role?.permissions?.includes(ALL_PERMISSIONS)
      ? catalogue
      : (role?.permissions ?? []),
  );

  const fromGrant = new Set(
    (user?.grants ?? []).filter((p) => !fromRole.has(p)),
  );
  const denied = new Set(user?.denies ?? []);

  const granted = new Set([...fromRole, ...fromGrant]);
  for (const code of denied) granted.delete(code);

  return { granted, fromRole, fromGrant, denied };
}

/* ----------------------------------------------------------------- session */

/**
 * The seed user that holds the Super Admin role.
 *
 * Used when a LIVE login resolves to a Super Admin (an empty / blank roles
 * payload — see lib/profile.isSuperAdminUser). The backend's Super Admin sits
 * above the tenant model and carries no role rows, so there is nothing to
 * build a session from directly; mounting the console on the seed Super Admin
 * user gives them the SUPER_ADMIN session — role.code "SUPER_ADMIN", scope
 * ALL and the full §4.4 page matrix (org hierarchy, user & role management,
 * companies, branches, departments, segments, verticals, …).
 *
 * Matches by role code first (resilient to the seed user being renamed), then
 * by the known seed role id, then by any user whose role name reads
 * "super admin". Returns the user id, or null when the seed has none.
 */
export function superAdminUserId(db) {
  const roles = db?.roles ?? [];
  const users = db?.users ?? [];

  const SUPER = /^super[_\s-]?admin$/i;
  const superRole =
    roles.find((r) => SUPER.test(String(r.code ?? ""))) ??
    roles.find((r) => r.id === "role-super-admin") ??
    roles.find((r) => SUPER.test(String(r.name ?? "")));

  if (!superRole) return null;

  const holder =
    users.find((u) => u.roleId === superRole.id && u.status === "Active") ??
    users.find((u) => u.roleId === superRole.id);

  return holder?.id ?? null;
}

/**
 * Builds the signed-in context: the user, their role, their concrete scope
 * boundary and their effective permission set.
 *
 * Returns null when the user id isn't in the db.
 */
export function buildSession(db, userId, today = new Date()) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;

  const role = db.roles.find((r) => r.id === user.roleId) ?? null;

  // RRAM union: the user's effective permissions are the union across every
  // ACTIVE assignment row (primary + any additional). A legacy single-role
  // user has exactly one row, so this reduces to the old behaviour.
  const rows = activeAssignments(user, db.roles ?? [], today);
  const perRow = rows.map((row) => ({
    row,
    effective: resolvePermissions(db, user, row.role),
  }));

  const unionGranted = new Set();
  for (const { effective: e } of perRow)
    for (const code of e.granted) unionGranted.add(code);

  // Primary row still drives role + scope so every existing consumer of
  // session.role / session.scope keeps working unchanged.
  const effective = perRow.length
    ? { ...perRow[0].effective, granted: unionGranted }
    : resolvePermissions(db, user, role);

  const find = (coll, id) =>
    id ? ((db[coll] ?? []).find((r) => r.id === id) ?? null) : null;

  const group = find("groupCompanies", user.groupId);
  const company = find("companies", user.companyId);
  const location = find("locations", user.locationId);
  const department = find("departments", user.departmentId);
  const segment = find("businessSegments", user.segmentId);
  const vertical = find("businessVerticals", user.verticalId);

  const entity = {
    groupId: group?.id ?? null,
    companyId: company?.id ?? null,
    locationId: location?.id ?? null,
    departmentId: department?.id ?? null,
    segmentId: segment?.id ?? null,
    verticalId: vertical?.id ?? null,
  };

  /**
   * The role sets the ceiling, but a user missing the matching assignment
   * can't sit at it — a Department-scope role with no departmentId would
   * filter every row out and read as an empty app. So walk *up* the
   * containment chain to the narrowest scope the user is actually assigned
   * to.
   *
   * Segment and Vertical are off-chain (BRD §4.3 scopes them on Company +
   * Segment), so they fall back straight to Company rather than through
   * Location and Department.
   */
  let type = role?.scope ?? SCOPE.COMPANY;

  if (type === SCOPE.VERTICAL && !vertical) type = SCOPE.SEGMENT;
  if (type === SCOPE.SEGMENT && !segment) type = SCOPE.COMPANY;

  if (SCOPE_ORDER.includes(type)) {
    let i = SCOPE_ORDER.indexOf(type);
    while (i > 0 && !entity[SCOPE_ASSIGNMENT[SCOPE_ORDER[i]]]) i -= 1;
    type = SCOPE_ORDER[i];
  }

  const NAMED = {
    [SCOPE.ALL]: () => "All entities",
    [SCOPE.GROUP]: () => group?.name,
    [SCOPE.COMPANY]: () => company?.name,
    [SCOPE.LOCATION]: () => location?.name,
    [SCOPE.DEPARTMENT]: () => department?.name,
    [SCOPE.SEGMENT]: () => segment?.name,
    [SCOPE.VERTICAL]: () => vertical?.name,
  };

  return {
    userId: user.id,
    user,
    role,
    permissions: effective.granted,
    effective,
    // All active assignment rows (RRAM). Each carries its resolved role and
    // org selector; stage-6 record checks and scopeRows union over these.
    assignments: perRow.map(({ row, effective: e }) => ({
      ...row,
      permissions: e.granted,
    })),
    scope: {
      type,
      ...entity,
      group,
      company,
      location,
      department,
      segment,
      vertical,
      label: NAMED[type]?.() ?? "—",
      boundary: SCOPE_BOUNDARY[type],
    },
  };
}

/* -------------------------------------------------------------- permission */

/**
 * The only screens a Super Admin is allowed to reach.
 *
 * The Super Admin holds the wildcard permission set (FULL_RRAM on every §4.4
 * page), so without an explicit allow-list every screen would surface for
 * them. The product scopes the platform admin down to configuration and their
 * own account instead: System configuration, Category management, Access
 * hierarchy, Licensing and My profile — plus their own dashboard. Keyed by the
 * nav `id` (see lib/navigation.js), so the sidebar and the view router agree.
 */
export const SUPER_ADMIN_VIEWS = new Set([
  "dashboard",
  // Configuration + own account.
  "system-config",
  "category-management",
  "org-module-map",
  "access-hierarchy",
  "licensing",
  "profile",
  // Organization & access management surfaces.
  "org-setup-wizard",
  "organizations",
  "live-companies",
  "live-branches",
  "live-departments",
  "live-segments",
  "live-verticals",
  // User management is intentionally hidden from the Super Admin: the platform
  // admin sits above the tenant and does not manage individual tenant users.
  // "live-users",
  "live-roles",
  "live-permissions",
]);

/** Whether a session belongs to the Super Admin (platform) role. */
export function isSuperAdminSession(session) {
  return session?.role?.code === "SUPER_ADMIN";
}

/** True when the session holds every one of the given permission codes. */
export function can(session, ...codes) {
  if (!session) return false;
  return codes.flat().every((code) => !code || session.permissions.has(code));
}

/**
 * Whether a session can reach a navigable entry — a sidebar item or a node in
 * the access hierarchy. Both gates have to pass.
 *
 *   permission     the code the entry is behind, if any
 *   requiresScope  the tier that *owns* the entry, if it's tier-exclusive
 *
 * The scope gate exists because permissions alone can't express "this screen
 * belongs to the company tier". A System Admin holds the wildcard, so every
 * code resolves true for them; without the boundary check the risk screens
 * would surface for a session that has no company to scope them to.
 *
 * Most entries carry no `requiresScope` and so remain purely permission-gated
 * — delegation downwards still works as before.
 */
/**
 * Nav entries hidden from specific roles regardless of their permissions.
 *
 * Data entry is hidden from the Group Admin (an oversight role that configures
 * and approves rather than captures records). Super Admin already can't reach
 * it (it's outside SUPER_ADMIN_VIEWS). Company Admin and every other role get
 * Data entry through the normal permission gate (RISKID_VIEW), so role/
 * permission control keeps working.
 */
const HIDDEN_BY_ROLE = {
  GROUP_ADMIN: new Set(["data-entry"]),
};

export function canReach(session, entry = {}) {
  if (!session) return false;

  // Super Admin is scoped to configuration + their own account only. A leaf
  // (an entry with an id) outside the allow-list is unreachable for them,
  // regardless of the wildcard permissions the role otherwise holds. Grouping
  // labels (no id) pass through so pruneNav can still weigh their children.
  if (
    isSuperAdminSession(session) &&
    entry.id &&
    !SUPER_ADMIN_VIEWS.has(entry.id)
  ) {
    return false;
  }

  // Role-specific hide-list (e.g. Data entry is hidden for admin/oversight
  // roles). Other roles fall through to the normal permission gate below.
  const roleCode = session?.role?.code;
  if (entry.id && roleCode && HIDDEN_BY_ROLE[roleCode]?.has(entry.id)) {
    return false;
  }

  if (entry.requiresScope && session.scope.type !== entry.requiresScope) {
    return false;
  }

  return !entry.permission || session.permissions.has(entry.permission);
}

/** Why an entry is out of reach, for tooltips. Null when it's reachable. */
export function unreachableReason(session, entry = {}) {
  if (!session || canReach(session, entry)) return null;

  if (entry.requiresScope && session.scope.type !== entry.requiresScope) {
    return `Owned by the ${SCOPE_LABELS[entry.requiresScope]} level. Your scope is ${SCOPE_LABELS[session.scope.type]}.`;
  }

  return `Requires ${entry.permission}, which your role does not grant at your scope.`;
}

/** True when the session holds at least one of the given codes. */
export function canAny(session, ...codes) {
  if (!session) return false;
  const list = codes.flat().filter(Boolean);
  return (
    list.length === 0 || list.some((code) => session.permissions.has(code))
  );
}

/* ------------------------------------------- record-level resolution rules */

/** The fields a record uses to name the person who created / submitted it. */
const MAKER_FIELDS = ["createdBy", "identifiedBy", "submittedBy", "raisedBy"];

/** The fields a record uses to name an owner / assignee. */
const OWNER_FIELDS = [
  "ownerId",
  "coordinatorId",
  "controlOwnerId",
  "actionOwnerId",
  "assigneeId",
  "reporterId",
];

/** Did this user create / submit the record? (maker, for maker-checker.) */
export function isMaker(session, record) {
  if (!session || !record) return false;
  return MAKER_FIELDS.some((f) => record[f] && record[f] === session.userId);
}

/** Is this user an owner / assignee of the record? (assigned-item access.) */
export function isAssignee(session, record) {
  if (!session || !record) return false;
  return OWNER_FIELDS.some((f) => record[f] && record[f] === session.userId);
}

/** The companies this session can reach, across all its assignment rows. */
function reachableCompanyIds(session) {
  const ids = new Set();
  const add = (sc) => {
    if (sc?.type === SCOPE.ALL || sc?.type === SCOPE.GROUP) ids.add("*");
    if (sc?.companyId) ids.add(sc.companyId);
  };
  add(session.scope);
  for (const a of session.assignments ?? []) {
    const org = a.org ?? {};
    if (!org.companyId && (org.groupId || session.scope?.type === SCOPE.ALL))
      ids.add("*");
    if (org.companyId) ids.add(org.companyId);
  }
  return ids;
}

/**
 * Record-level access, applying the RRAM resolution rules the plain
 * permission + scope check cannot express (ERM_Role_Rights_Access_Matrix.xlsx,
 * Scope Model rules 7–10):
 *
 *   R7  assigned-item access — owners/assignees may always View/Edit the
 *       specific record assigned to them, even outside their org scope.
 *   R8  restricted records (confidential / fraud / whistle-blower / legal /
 *       audit findings) are visible only to named users — here, the record's
 *       maker, its owners/assignees, and roles that hold the module right.
 *   R9  maker-checker — a user can never Approve a record they created or
 *       submitted, even holding the approve right in that scope.
 *   R10 cross-company records — visible if the session's scope covers ANY
 *       linked company; editing requires the owning company.
 *
 * `verb` is a RRAM letter: V C E D S A X M. `codes` are the module permission
 * ids to check for that verb (e.g. ['RISKID_APPROVE']). Returns a boolean.
 */
export function canOnRecord(session, record, verb, codes = []) {
  if (!session) return false;
  const holdsRight = canAny(session, codes);

  // R9 maker-checker — overrides everything for Approve.
  if (verb === "A" && isMaker(session, record)) return false;

  const assignee = isAssignee(session, record);

  // R7 assigned-item access — owners can View/Edit/Submit their own item.
  if (assignee && (verb === "V" || verb === "E" || verb === "S")) return true;

  // R8 restricted records — only maker, assignees, or right-holders see them.
  const restricted =
    record?.confidential === true ||
    record?.classification === "Restricted" ||
    record?.restricted === true;
  if (restricted) {
    if (verb === "V") return holdsRight || assignee || isMaker(session, record);
    return (
      holdsRight &&
      (assignee || isMaker(session, record) || canAny(session, codes))
    );
  }

  // R10 cross-company — a record may link several companies.
  const linked =
    record?.companyIds ?? (record?.companyId ? [record.companyId] : []);
  if (linked.length > 1) {
    const reach = reachableCompanyIds(session);
    const seesAny = reach.has("*") || linked.some((c) => reach.has(c));
    if (verb === "V") return holdsRight && seesAny;
    // Editing a cross-company record needs scope on its owning company.
    const owning = record.companyId ?? linked[0];
    const canEditHere = reach.has("*") || reach.has(owning);
    return holdsRight && canEditHere;
  }

  // Default: the ordinary permission check decides.
  return holdsRight;
}

/* ------------------------------------------------------------------- scope */

/**
 * Narrows a collection to the session's scope.
 *
 * `scopeKeys` names the foreign keys on *this* collection that identify its
 * organization and company — they differ per collection (a company row is
 * matched on its own `id`, a risk row on `companyId`), which is why the
 * module registry declares them rather than this function guessing.
 *
 * A null key means the collection isn't partitioned at that level: a global
 * catalogue like `permissions` has neither, so it stays visible and the
 * permission check alone decides access.
 */
export function scopeRows(session, rows = [], scopeKeys = {}) {
  if (!session) return [];

  // RRAM union across assignment rows: a user with several (role × scope) rows
  // sees any row reachable by ANY of their scopes. Each assignment carries its
  // own org selector; we resolve each and union the results (de-duped by id,
  // or by identity for id-less rows). A single-row (legacy) user takes the
  // fast path below and behaves exactly as before.
  const extra = (session.assignments ?? []).filter(
    (a) => a.assignmentType !== "Primary",
  );
  if (extra.length > 0) {
    const seen = new Set();
    const out = [];
    const scopesToApply = [
      session.scope,
      ...extra.map((a) => scopeFromOrg(a.org)),
    ];
    for (const sc of scopesToApply) {
      for (const row of filterByScope(sc, rows, scopeKeys)) {
        const key = row.id ?? row;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(row);
      }
    }
    return out;
  }

  return filterByScope(session.scope, rows, scopeKeys);
}

/** A scope object (as session.scope shape) from an assignment org selector. */
function scopeFromOrg(org = {}) {
  const type = org.departmentId
    ? SCOPE.DEPARTMENT
    : org.locationId
      ? SCOPE.LOCATION
      : org.verticalId
        ? SCOPE.VERTICAL
        : org.segmentId
          ? SCOPE.SEGMENT
          : org.companyId
            ? SCOPE.COMPANY
            : org.groupId
              ? SCOPE.GROUP
              : SCOPE.ALL;
  return { type, ...org };
}

/**
 * Narrow a collection to a single scope object. Extracted from scopeRows so
 * the public function can apply it once (single-row user) or union it across
 * several assignment scopes (multi-row RRAM user).
 */
function filterByScope(scopeObj, rows = [], scopeKeys = {}) {
  const session = { scope: scopeObj };
  const { type } = session.scope;
  if (type === SCOPE.ALL) return rows;

  /**
   * Narrowest-first, so a Department-scope session filters on departmentKey
   * and never falls through to the company filter.
   *
   * BRD §4.4 Department Isolation Rule: "A user assigned at the Department
   * scope level CANNOT view, access, or query data from any other Department
   * or Location, even within the same Company." That's enforced here, by
   * `strict` — if the session sits at Department and the collection carries a
   * departmentKey, the filter is the department and there is no widening
   * fallback. Without `strict` a department user would silently widen to the
   * company filter and see the whole company's rows.
   */
  const CHAIN = [
    {
      scope: SCOPE.VERTICAL,
      key: scopeKeys.verticalKey,
      id: session.scope.verticalId,
    },
    {
      scope: SCOPE.SEGMENT,
      key: scopeKeys.segmentKey,
      id: session.scope.segmentId,
    },
    {
      scope: SCOPE.DEPARTMENT,
      key: scopeKeys.departmentKey,
      id: session.scope.departmentId,
      strict: true,
    },
    {
      scope: SCOPE.LOCATION,
      key: scopeKeys.locationKey,
      id: session.scope.locationId,
      strict: true,
    },
    {
      scope: SCOPE.COMPANY,
      key: scopeKeys.companyKey,
      id: session.scope.companyId,
    },
    { scope: SCOPE.GROUP, key: scopeKeys.groupKey, id: session.scope.groupId },
  ];

  /**
   * Which links may filter.
   *
   * On-chain links apply when they sit at or above the session's own scope —
   * a company-scope session must not be narrowed by a departmentKey.
   *
   * Off-chain links (Segment, Vertical) apply *only* when the session sits at
   * that scope. They are not rungs, so they must not leak into unrelated
   * sessions: a Risk Manager assigned a segment still has COMPANY scope, and
   * filtering their rows by segmentId would hide most of their own company.
   */
  const applicable = CHAIN.filter((link) =>
    onChain(link.scope) ? !narrowerThan(link.scope, type) : link.scope === type,
  );

  for (const link of applicable) {
    if (link.key) return rows.filter((row) => row[link.key] === link.id);

    // The collection isn't partitioned at this level. A strict level still
    // refuses to widen — isolation is not a best-effort filter.
    if (link.strict && link.scope === type && hasAnyNarrowerKey(scopeKeys)) {
      return [];
    }
  }

  // Nothing in the chain applies: a global catalogue like `permissions` has
  // no partition at all, so the permission check alone decides access.
  return rows;
}

/** Whether a scope is a rung of the containment chain at all. */
function onChain(scope) {
  return SCOPE_ORDER.includes(scope);
}

/** True when `a` sits deeper in the containment chain than `b`. */
function narrowerThan(a, b) {
  const ia = SCOPE_ORDER.indexOf(a);
  const ib = SCOPE_ORDER.indexOf(b);
  if (ia === -1 || ib === -1) return false;
  return ia > ib;
}

/** Whether a collection is partitioned below company level at all. */
function hasAnyNarrowerKey(scopeKeys) {
  return Boolean(scopeKeys.departmentKey || scopeKeys.locationKey);
}

/**
 * Scope fields the session can't choose, and the value they're pinned to.
 *
 * An org admin creating a company doesn't get to pick the organization — it's
 * theirs by definition. Returning the pinned values here means the form can
 * hide those fields and the new row still lands inside the creator's scope
 * instead of escaping it.
 */
export function scopeDefaults(session, scopeKeys = {}) {
  if (!session) return {};

  const { type } = session.scope;
  if (type === SCOPE.ALL) return {};

  const pinned = {};

  // Every link at or above the session's own scope is fixed by definition:
  // a Department Head creating a risk doesn't choose the department.
  // `id` is the row's own key, never something a form sets.
  const LINKS = [
    { scope: SCOPE.GROUP, key: scopeKeys.groupKey, id: session.scope.groupId },
    {
      scope: SCOPE.COMPANY,
      key: scopeKeys.companyKey,
      id: session.scope.companyId,
    },
    {
      scope: SCOPE.LOCATION,
      key: scopeKeys.locationKey,
      id: session.scope.locationId,
    },
    {
      scope: SCOPE.DEPARTMENT,
      key: scopeKeys.departmentKey,
      id: session.scope.departmentId,
    },
    {
      scope: SCOPE.SEGMENT,
      key: scopeKeys.segmentKey,
      id: session.scope.segmentId,
    },
    {
      scope: SCOPE.VERTICAL,
      key: scopeKeys.verticalKey,
      id: session.scope.verticalId,
    },
  ];

  for (const link of LINKS) {
    if (!link.key || link.key === "id" || !link.id) continue;

    // Same rule as scopeRows: on-chain links at or above the session's scope
    // are fixed by definition, off-chain ones only when the session sits
    // there. A company-scope Risk Manager who happens to be assigned a
    // segment still gets to choose the segment on a new record — their
    // boundary is the company, not the segment.
    const fixed = onChain(link.scope)
      ? !narrowerThan(link.scope, type)
      : link.scope === type;

    if (fixed) pinned[link.key] = link.id;
  }

  return pinned;
}

/* ------------------------------------------------------- role assignability */

/**
 * Roles the session may hand out.
 *
 * Gated on level, so nobody can assign a role more powerful than their own —
 * without this, an org admin with USER_ASSIGN_ROLE could mint a System Admin
 * and escape their own scope entirely. Level 0 is the most privileged.
 */
export function assignableRoles(session, db) {
  if (!session) return [];
  const floor = session.role?.level ?? Infinity;

  return db.roles.filter((role) => role.level >= floor);
}

/* ---------------------------------------------------------------- grouping */

/** Permissions grouped by module, in catalogue order. */
export function groupByModule(permissions = []) {
  const groups = new Map();

  for (const perm of permissions) {
    if (!groups.has(perm.module)) groups.set(perm.module, []);
    groups.get(perm.module).push(perm);
  }

  return [...groups.entries()].map(([module, items]) => ({ module, items }));
}

/**
 * Where a permission came from, for the per-user rights editor:
 * 'denied', 'direct' (granted on the user), 'role' or 'none'.
 */
export function permissionSource(effective, code) {
  if (effective.denied.has(code)) return "denied";
  if (effective.fromGrant.has(code)) return "direct";
  if (effective.fromRole.has(code)) return "role";
  return "none";
}

/**
 * How much of a module a role covers: 'full', 'partial' or 'none'.
 * Drives the dots in the role matrix.
 */
export function coverage(role, permissions, catalogue) {
  const held = role.permissions.includes(ALL_PERMISSIONS)
    ? new Set(catalogue.map((p) => p.id))
    : new Set(role.permissions);

  const granted = permissions.filter((p) => held.has(p.id)).length;

  if (granted === 0) return "none";
  if (granted === permissions.length) return "full";
  return "partial";
}

/** The explicit permission list a role grants, expanding the wildcard. */
export function rolePermissionIds(role, catalogue) {
  return role.permissions.includes(ALL_PERMISSIONS)
    ? catalogue.map((p) => p.id)
    : role.permissions;
}
