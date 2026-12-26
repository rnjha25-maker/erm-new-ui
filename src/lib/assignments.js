/**
 * Assignments — the RRAM multi-row access model
 * (ERM_Role_Rights_Access_Matrix.xlsx, "User Assignments" + "Scope Model").
 *
 * The framework's core rule: a user's effective access is the UNION of all
 * their ACTIVE assignment rows, where each row is ONE role at ONE scope. The
 * role supplies the rights; the scope supplies the boundary; rights from one
 * row never apply to another row's scope (no cross-row leakage).
 *
 * This app began single-role: a user carried one `roleId` and a set of org
 * foreign keys. That remains the user's PRIMARY assignment. On top of it a
 * user may now carry `assignments: [...]` — additional (role × scope) rows.
 * This module turns the primary fields + the extra rows into one normalised
 * list the session builder can union over, so nothing downstream has to know
 * whether access came from one row or several.
 *
 * Backward compatible by construction: a user with no `assignments` array
 * resolves to exactly one Primary row identical to the old single-role model.
 */

/** Assignment lifecycle / provenance, per the xlsx. */
export const ASSIGNMENT_TYPES = [
  "Primary",
  "Additional",
  "Delegated",
  "Temporary",
  "Emergency",
];

/** Midnight today, so date windows ignore clock time. */
function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** True when today sits inside [validFrom, validTo] (either bound optional). */
export function isActiveOn(row, today = new Date()) {
  if (!row) return false;
  if (row.status && row.status !== "Active") return false;
  const now = startOfDay(today);
  if (row.validFrom && startOfDay(new Date(`${row.validFrom}T00:00:00`)) > now)
    return false;
  if (row.validTo && startOfDay(new Date(`${row.validTo}T00:00:00`)) < now)
    return false;
  return true;
}

/**
 * The org selector a row scopes to. Falls back to the user's own org fields
 * for the Primary row, so a legacy single-role user needs no `assignments`.
 */
function orgSelectorFor(row, user) {
  return {
    groupId: row.groupId ?? user.groupId ?? "",
    companyId: row.companyId ?? user.companyId ?? "",
    locationId: row.locationId ?? user.locationId ?? "",
    departmentId: row.departmentId ?? user.departmentId ?? "",
    segmentId: row.segmentId ?? user.segmentId ?? "",
    verticalId: row.verticalId ?? user.verticalId ?? "",
    includeChild: row.includeChild ?? true,
    excludedEntities: row.excludedEntities ?? [],
  };
}

/**
 * Every assignment row a user holds, normalised.
 *
 * Row shape: `{ id, roleId, role, assignmentType, status, validFrom, validTo,
 * org: {groupId..excludedEntities} }`. The first row is always the Primary one
 * synthesised from the user's own `roleId` + org fields; `user.assignments`
 * contributes any Additional/Delegated/Temporary/Emergency rows after it.
 */
export function assignmentsForUser(user, roles = []) {
  if (!user) return [];
  const roleById = (id) => roles.find((r) => r.id === id) ?? null;

  const primary = {
    id: `${user.id}-primary`,
    roleId: user.roleId,
    role: roleById(user.roleId),
    assignmentType: "Primary",
    status: user.status === "Active" ? "Active" : user.status || "Active",
    validFrom: user.validFrom ?? null,
    validTo: user.validTo ?? null,
    org: orgSelectorFor({}, user),
  };

  const extras = (user.assignments ?? []).map((row, i) => ({
    id: row.id ?? `${user.id}-a${i + 1}`,
    roleId: row.roleId,
    role: roleById(row.roleId),
    assignmentType: row.assignmentType ?? "Additional",
    status: row.status ?? "Active",
    validFrom: row.validFrom ?? null,
    validTo: row.validTo ?? null,
    org: orgSelectorFor(row, user),
  }));

  return [primary, ...extras];
}

/** Only the rows active today. */
export function activeAssignments(user, roles = [], today = new Date()) {
  return assignmentsForUser(user, roles).filter((row) => isActiveOn(row, today));
}
