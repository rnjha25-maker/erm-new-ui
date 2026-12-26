// Access governance selectors (ERM_Role_Rights_Access_Matrix.xlsx G05/G17).
import { readFileSync } from "node:fs";
import {
  accessKpis,
  daysUntil,
  heldRefs,
  isMultiRole,
  reviewStatus,
  sodExceptionsForUser,
} from "../../src/lib/governance.js";
import { buildPermissions, buildRoles } from "../../src/lib/rram.js";

const seed = JSON.parse(
  readFileSync(new URL("../../src/db/seed.json", import.meta.url), "utf8"),
);
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() };
const roleById = (id) => db.roles.find((r) => r.id === id) ?? null;

const problems = [];
const expect = (cond, msg) => {
  if (!cond) problems.push(msg);
};

// daysUntil basic sanity.
expect(daysUntil(null) === null, "daysUntil(null) must be null");

// Baseline KPIs over the real seed.
const base = accessKpis(db, new Date("2026-10-02"));
expect(base.totalUsers === db.users.length, "KPI total users mismatch");
expect(Object.keys(base.byTier).length > 0, "byTier must bucket users");
// Every seeded user is single-role today, so no multi-role or SoD exceptions.
expect(base.multiRoleCount === 0, `expected 0 multi-role users, got ${base.multiRoleCount}`);
expect(base.sodExceptionCount === 0, `seed should have no SoD exceptions, got ${base.sodExceptionCount}`);

console.log(
  `baseline: ${base.totalUsers} users, tiers ${JSON.stringify(base.byTier)}, ` +
    `multi-role ${base.multiRoleCount}, overdue reviews ${base.overdueReviewCount}, ` +
    `SoD exceptions ${base.sodExceptionCount}, expiring ${base.expiringCount}`,
);

// Synthesize a prohibited multi-role user: a Risk Manager (R05) who is also an
// Auditor (R11) — the SoD matrix prohibits this, so it must be flagged.
const manager = db.users.find((u) => u.roleId === "role-risk-manager");
const auditorRoleId = "role-auditor"; // R11
const augmented = {
  ...manager,
  assignments: [
    { id: `${manager.id}-aud`, roleId: auditorRoleId, assignmentType: "Additional", status: "Active" },
  ],
};
const db2 = {
  ...db,
  users: db.users.map((u) => (u.id === manager.id ? augmented : u)),
};
const today = new Date("2026-10-02");

expect(isMultiRole(augmented, db2.roles, today), "augmented user should be multi-role");
const refs = heldRefs(augmented, db2.roles, today);
expect(refs.includes("R05") && refs.includes("R11"), `heldRefs should include R05+R11, got ${refs}`);
const sod = sodExceptionsForUser(augmented, db2.roles, today);
expect(sod.decision === "P", `manager+auditor must be a Prohibited SoD exception, got ${sod.decision}`);
expect(sod.flags.some((f) => /Auditor/.test(f)), "auditor conflict flag expected");

const kpi2 = accessKpis(db2, today);
expect(kpi2.multiRoleCount >= 1, "KPI must count the multi-role user");
expect(kpi2.sodExceptionCount >= 1, "KPI must count the SoD exception");

// Review cadence: a role with a 6-month cycle and a stale review date is overdue.
const rev = reviewStatus(
  { lastReviewedOn: "2024-01-01" },
  roleById("role-company-admin"),
  today,
);
expect(rev.overdue === true, "a 2024 review on a 6-month cadence must be overdue in 2026");
expect(rev.reviewMonths === 6, `Company Admin review cadence should be 6 months, got ${rev.reviewMonths}`);

console.log(
  `synthetic: manager+auditor decision=${sod.decision}, flags=${sod.flags.length}; ` +
    `KPI multi-role=${kpi2.multiRoleCount}, SoD exceptions=${kpi2.sodExceptionCount}`,
);

if (problems.length) {
  console.log(`\n${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  -", p));
  process.exit(1);
}
console.log("Governance selectors, review cadence and access KPIs behave as specified.");
