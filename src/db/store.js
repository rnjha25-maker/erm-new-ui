/**
 * JSON "database" for the demo.
 *
 * seed.json is the source of truth on first run. Everything the user does in
 * the UI is written back to localStorage under STORAGE_KEY, so a refresh keeps
 * the edits and "Reset demo data" drops back to the seed.
 *
 * The whole db is a plain object of arrays — the same shape as the JSON file —
 * and every mutation returns a new object rather than editing in place, so
 * React sees a changed reference and re-renders.
 */

import { licenseStatus } from "../lib/licensing";
import { buildPermissions, buildRoles } from "../lib/rram";
import seed from "./seed.json";

export const STORAGE_KEY = "erm:db:v1";

/** Bumping this invalidates any persisted copy and reseeds from the file. */
const SCHEMA_VERSION = seed.meta.version;
const VERSION_KEY = "erm:db:version";

/* ---------------------------------------------------------------- load/save */

function clone(value) {
  return typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

/**
 * A fresh copy of the seed, with the access vocabulary composed in.
 *
 * `permissions` and `roles` are *derived* from the BRD §4.4 matrix in
 * lib/rram.js rather than stored in seed.json — 16 pages × 5 actions is 80
 * permission codes across 13 roles, and hand-maintaining that in JSON is how
 * a matrix drifts from its specification.
 *
 * They still land in the db as ordinary editable collections, so the roles
 * screen can toggle an individual right exactly as before. Deriving them only
 * fixes what the *defaults* are, and "Reset demo data" puts them back.
 *
 * Cloned so callers can never mutate the import.
 */
export function freshDb() {
  return {
    ...clone(seed),
    permissions: buildPermissions(),
    roles: buildRoles(),
  };
}

export function loadDb() {
  try {
    const storedVersion = Number(window.localStorage.getItem(VERSION_KEY));
    if (storedVersion !== SCHEMA_VERSION) return withLicenseNotices(freshDb());

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return withLicenseNotices(freshDb());

    const parsed = JSON.parse(raw);

    // A persisted copy from an older build may be missing newer collections.
    // Backfill from the seed so the UI never reads undefined.
    const base = freshDb();

    // `permissions` is derived, never user-authored, so the catalogue always
    // comes from the current matrix. A persisted copy would otherwise pin the
    // app to an old vocabulary and leave every new page ungated.
    return withLicenseNotices({
      ...base,
      ...parsed,
      meta: base.meta,
      permissions: base.permissions,
      roles: (parsed.roles ?? base.roles).map(role =>
        role.code === 'SUPER_ADMIN'
          ? { ...role, permissions: base.roles.find(r => r.code === 'SUPER_ADMIN')?.permissions ?? [] }
          : role
      ),
    });
  } catch {
    // Blocked storage, or corrupt JSON — the seed is always a safe fallback.
    return withLicenseNotices(freshDb());
  }
}

/**
 * Appends a "licence expired — renew" notification for every tenant whose
 * licence has lapsed, addressed to that tenant's admins (group and company
 * level). This is the automatic alert the brief asks for: on the day a licence
 * expires, the people who can act on it hear about it.
 *
 * Deduped by a deterministic id — `ntf-lic-{groupId}-{expiry}` — so it fires
 * once per expiry date and never piles up across reloads. Changing the expiry
 * (a renewal into the past, say) would legitimately produce a fresh notice.
 */
function withLicenseNotices(db) {
  const notifications = [...(db.notifications ?? [])];
  const existing = new Set(notifications.map((n) => n.id));
  const today = new Date();

  for (const group of db.groupCompanies ?? []) {
    const status = licenseStatus(group, { users: db.users, today });
    if (status.state !== "expired") continue;

    const admins = (db.users ?? []).filter(
      (u) =>
        u.groupId === group.id &&
        (u.roleId === "role-group-admin" || u.roleId === "role-company-admin"),
    );

    for (const admin of admins) {
      const id = `ntf-lic-${group.id}-${group.licenseExpiry}-${admin.id}`;
      if (existing.has(id)) continue;

      notifications.unshift({
        id,
        at: `${group.licenseExpiry} 00:00`,
        priority: "Critical",
        title: `Licence expired — ${group.name}`,
        body:
          `${group.name}'s KOMOREBI licence expired on ${group.licenseExpiry}. ` +
          `Access is paused for everyone in this organization until it is renewed. ` +
          `Please contact your platform administrator to renew.`,
        event: "Licence Expiry",
        userId: admin.id,
        read: false,
        view: null,
      });
      existing.add(id);
    }
  }

  return { ...db, notifications };
}

export function saveDb(db) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    window.localStorage.setItem(VERSION_KEY, String(SCHEMA_VERSION));
  } catch {
    // Persistence is best-effort; in-memory state is what drives the UI.
  }
}

export function clearDb() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(VERSION_KEY);
  } catch {
    // Nothing to do — the caller resets in-memory state regardless.
  }
}

/* --------------------------------------------------------------------- ids */

/**
 * Readable, collision-checked id, e.g. "co-7". Ids in the seed are
 * hand-written and meaningful ("co-retail"); generated ones only need to be
 * unique and recognisable.
 */
export function nextId(db, collection, prefix) {
  const rows = db[collection] ?? [];
  const taken = new Set(rows.map((r) => r.id));

  let n = rows.length + 1;
  let id = `${prefix}-${n}`;
  while (taken.has(id)) id = `${prefix}-${++n}`;

  return id;
}

/* -------------------------------------------------------------------- CRUD */

export function insertRecord(db, collection, record) {
  return { ...db, [collection]: [...(db[collection] ?? []), record] };
}

export function updateRecord(db, collection, id, patch) {
  return {
    ...db,
    [collection]: (db[collection] ?? []).map((row) =>
      row.id === id ? { ...row, ...patch } : row,
    ),
  };
}

/**
 * Child collections that must go when a parent is deleted, so the demo data
 * never ends up with rows pointing at a missing parent.
 *
 * Each entry is [child collection, foreign key on the child].
 */
const CASCADES = {
  /* ------------------------------------- §3.1 hierarchy, L1 down to L6 */
  groupCompanies: [
    ["companies", "groupId"],
    ["locations", "groupId"],
    ["departments", "groupId"],
    ["businessSegments", "groupId"],
    ["businessVerticals", "groupId"],
    ["users", "groupId"],
    ...ermCollections("groupId"),
  ],
  companies: [
    ["locations", "companyId"],
    ["departments", "companyId"],
    ["businessSegments", "companyId"],
    ["businessVerticals", "companyId"],
    ["users", "companyId"],
    ...ermCollections("companyId"),
  ],
  locations: [
    ["departments", "locationId"],
    ["users", "locationId"],
    ...ermCollections("locationId"),
  ],
  departments: [["users", "departmentId"], ...ermCollections("departmentId")],
  businessSegments: [
    ["businessVerticals", "segmentId"],
    ...ermCollections("segmentId"),
  ],
  businessVerticals: ermCollections("verticalId"),

  /* ---------------------------------------- §5 ERM records and children */
  risks: [
    ["riskAssessments", "riskId"],
    ["treatments", "riskId"],
    ["riskReviews", "riskId"],
  ],
  controls: [["controlAssessments", "controlId"]],
  kris: [["kriReadings", "kriId"]],
};

/** The §5 record collections that hang off a hierarchy level by `key`. */
function ermCollections(key) {
  return [
    ["risks", key],
    ["controls", key],
    ["kris", key],
    ["maturityAssessments", key],
    ["treatments", key],
    ["riskAssessments", key],
    ["riskReviews", key],
  ];
}

/** Human-readable collection names, used in confirm dialogs and errors. */
const COLLECTION_LABELS = {
  groupCompanies: "group companies",
  companies: "companies",
  locations: "locations",
  departments: "departments",
  businessSegments: "business segments",
  businessVerticals: "business verticals",
  users: "users",
  roles: "roles",
  permissions: "permissions",
  risks: "risks",
  riskAssessments: "risk assessments",
  controls: "controls",
  controlAssessments: "control assessments",
  treatments: "treatment plans",
  riskReviews: "risk reviews",
  kris: "key risk indicators",
  kriReadings: "KRI readings",
  maturityAssessments: "maturity assessments",
  workflows: "approval workflows",
  emailReports: "email dashboards",
};

/**
 * What else a delete would take with it. Drives the confirm dialog, so the
 * user sees the blast radius before committing.
 *
 * Returns `[{ collection, label, count }]`, deepest dependents included.
 */
export function describeCascade(db, collection, id) {
  const effects = [];

  const walk = (coll, ids) => {
    for (const [childColl, fk] of CASCADES[coll] ?? []) {
      const matches = (db[childColl] ?? []).filter((row) => ids.has(row[fk]));
      if (matches.length === 0) continue;

      const existing = effects.find((e) => e.collection === childColl);
      if (existing) existing.count += matches.length;
      else
        effects.push({
          collection: childColl,
          label: COLLECTION_LABELS[childColl] ?? childColl,
          count: matches.length,
        });

      walk(childColl, new Set(matches.map((m) => m.id)));
    }
  };

  walk(collection, new Set([id]));
  return effects;
}

/**
 * Reasons a delete must be refused. Returns a message, or null when the
 * delete is allowed.
 *
 * Roles and permissions are referenced by id from other rows rather than
 * owning children, so cascading would silently strip access instead of
 * removing a branch of the hierarchy — better to block and let the user
 * reassign first.
 */
export function blockedReason(db, collection, id) {
  if (collection === "roles") {
    const row = db.roles.find((r) => r.id === id);
    if (row?.system)
      return `${row.name} is a built-in role and cannot be deleted.`;

    const holders = db.users.filter((u) => u.roleId === id);
    if (holders.length > 0) {
      return `${holders.length} user${
        holders.length === 1 ? "" : "s"
      } still hold this role. Reassign them first.`;
    }
  }

  if (collection === "permissions") {
    const holders = db.roles.filter((r) => r.permissions.includes(id));
    if (holders.length > 0) {
      return `This permission is granted by ${holders.length} role${
        holders.length === 1 ? "" : "s"
      }. Remove it from those roles first.`;
    }
  }

  return null;
}

/** Deletes a row plus everything that depends on it. */
export function removeRecord(db, collection, id) {
  let next = {
    ...db,
    [collection]: (db[collection] ?? []).filter((row) => row.id !== id),
  };

  const walk = (coll, ids) => {
    for (const [childColl, fk] of CASCADES[coll] ?? []) {
      const doomed = (next[childColl] ?? []).filter((row) => ids.has(row[fk]));
      if (doomed.length === 0) continue;

      next = {
        ...next,
        [childColl]: next[childColl].filter((row) => !ids.has(row[fk])),
      };
      walk(childColl, new Set(doomed.map((d) => d.id)));
    }
  };

  walk(collection, new Set([id]));

  // A deleted permission must also leave every role and user that referenced
  // it, otherwise the access layer would resolve a dangling code.
  if (collection === "permissions") {
    next = {
      ...next,
      roles: next.roles.map((r) => ({
        ...r,
        permissions: r.permissions.filter((p) => p !== id),
      })),
      users: next.users.map((u) => ({
        ...u,
        grants: (u.grants ?? []).filter((p) => p !== id),
        denies: (u.denies ?? []).filter((p) => p !== id),
      })),
    };
  }

  return next;
}

/* ------------------------------------------------------------------- audit */

/** Appends an audit entry, newest first, capped so the demo list stays short. */
export function logAudit(db, { actor, action, entity, detail }) {
  const at = new Date().toISOString().slice(0, 16).replace("T", " ");

  const entry = {
    id: nextId(db, "auditLog", "aud"),
    at,
    actor,
    action,
    entity,
    detail,
  };

  return { ...db, auditLog: [entry, ...(db.auditLog ?? [])].slice(0, 60) };
}
