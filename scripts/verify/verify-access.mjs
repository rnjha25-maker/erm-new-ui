// Exercises the real access + navigation + module layers for every seeded
// user: what each role reaches, and whether §4.4 department isolation holds.
import { readFileSync } from "node:fs";
import {
  SCOPE,
  buildSession,
  canOnRecord,
  canReach,
  isAssignee,
  isMaker,
  scopeRows,
} from "../../src/lib/access.js";
import { MODULES } from "../../src/lib/modules.js";
import {
  NAV_ITEMS,
  defaultViewFor,
  visibleNav,
} from "../../src/lib/navigation.js";
import { buildPermissions, buildRoles } from "../../src/lib/rram.js";

const seed = JSON.parse(
  readFileSync(new URL("../../src/db/seed.json", import.meta.url), "utf8"),
);
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() };

const problems = [];
const rowsFor = (s, mod) =>
  scopeRows(s, db[mod.collection] ?? [], mod.scopeKeys);

console.log(
  "role".padEnd(15) +
    "scope".padEnd(12) +
    "boundary".padEnd(26) +
    "nav".padEnd(5) +
    "default view",
);
console.log("-".repeat(96));

const sessions = [];
for (const user of db.users) {
  const s = buildSession(db, user.id);
  if (!s) {
    problems.push(`no session for ${user.id}`);
    continue;
  }
  sessions.push(s);

  const nav = visibleNav(s);
  const screens = nav.reduce((n, sec) => n + count(sec.items), 0);
  const def = defaultViewFor(s);

  if (!def) problems.push(`${s.role.code} has no default view`);
  if (screens === 0) problems.push(`${s.role.code} sees an empty sidebar`);

  console.log(
    s.role.code.padEnd(15) +
      s.scope.type.padEnd(12) +
      String(s.scope.label).slice(0, 25).padEnd(26) +
      String(screens).padEnd(5) +
      def,
  );
}

function count(items) {
  return items.reduce(
    (n, i) => n + (i.id && !i.unreachable ? 1 : 0) + count(i.children ?? []),
    0,
  );
}

/* ---------------------------------- §4.4 Department Isolation Rule ------- */
console.log("\n§4.4 department isolation — a department-scoped user must see");
console.log(
  "only its own department, and zero rows of any other department:\n",
);

const deptScoped = sessions.filter((s) => s.scope.type === SCOPE.DEPARTMENT);
if (deptScoped.length === 0)
  problems.push("no department-scoped user to test isolation with");

for (const s of deptScoped) {
  const own = s.scope.departmentId;
  const depts = rowsFor(s, MODULES.departments);
  const risks = rowsFor(s, MODULES.risks);
  const locs = rowsFor(s, MODULES.locations);

  const leakedDepts = depts.filter((d) => d.id !== own);
  const leakedRisks = risks.filter((r) => r.departmentId !== own);

  if (leakedDepts.length)
    problems.push(
      `${s.role.code}/${s.user.name}: sees ${leakedDepts.length} foreign departments`,
    );
  if (leakedRisks.length)
    problems.push(
      `${s.role.code}/${s.user.name}: sees ${leakedRisks.length} foreign risks`,
    );

  // §4.4 "cannot ... query data from any other Department or Location".
  // Locations are not department-partitioned, so isolation must refuse rather
  // than widen to the company.
  if (locs.length > 0)
    problems.push(
      `${s.role.code}/${s.user.name}: sees ${locs.length} locations, expected 0`,
    );

  const total = db.risks.length;
  console.log(
    `  ${s.user.name.padEnd(18)} dept=${String(own).padEnd(16)} ` +
      `depts ${depts.length}  risks ${risks.length}/${total}  locations ${locs.length}`,
  );
}

/* -------------------------------- scope monotonicity across the ladder --- */
console.log("\nrisk rows visible per scope (wider must never see fewer):\n");
const byScope = {};
for (const s of sessions) {
  const n = rowsFor(s, MODULES.risks).length;
  byScope[s.scope.type] = Math.max(byScope[s.scope.type] ?? 0, n);
}
const LADDER = [
  SCOPE.ALL,
  SCOPE.GROUP,
  SCOPE.COMPANY,
  SCOPE.LOCATION,
  SCOPE.DEPARTMENT,
];
let prev = Infinity;
for (const scope of LADDER) {
  if (!(scope in byScope)) continue;
  const n = byScope[scope];
  console.log(`  ${scope.padEnd(12)} ${n}`);
  if (n > prev)
    problems.push(
      `${scope} sees ${n} risks, more than the wider scope's ${prev}`,
    );
  prev = n;
}

/* ------------------------- every nav id must resolve to something ------- */
const CUSTOM = new Set([
  "dashboard",
  "roles",
  "permissions",
  "user-rights",
  "approvals",
  "notifications",
  "reports",
  "licensing",
  "system-config",
  "category-management",
  "data-entry",
  "audit",
  "access-hierarchy",
  "profile",
]);
for (const item of NAV_ITEMS) {
  if (!CUSTOM.has(item.id) && !MODULES[item.id]) {
    problems.push(
      `nav '${item.id}' has neither a custom view nor a module schema`,
    );
  }
}

/* ------------- every module's gating code must exist in the catalogue --- */
const catalogue = new Set(db.permissions.map((p) => p.id));
for (const mod of Object.values(MODULES)) {
  for (const [action, code] of Object.entries(mod.permissions)) {
    if (!catalogue.has(code))
      problems.push(`${mod.id}.${action} -> unknown code ${code}`);
  }
}

/* --------- a scope-pinned create must land inside the creator's scope --- */
console.log("\nscope pinning on create (fields the session cannot choose):\n");
import { scopeDefaults } from "../../src/lib/access.js";
for (const s of sessions.slice(0, 6)) {
  const pinned = scopeDefaults(s, MODULES.risks.scopeKeys);
  console.log(`  ${s.role.code.padEnd(15)} ${JSON.stringify(pinned)}`);
  for (const [key, value] of Object.entries(pinned)) {
    if (!value) problems.push(`${s.role.code} pins ${key} to an empty value`);
  }
}

/* ---- RRAM multi-row assignments: union of rights + scopes (stage 5) ----- */
console.log("\nRRAM multi-row assignment union:\n");
{
  // Pick a department-scoped analyst in one department, and give them an
  // ADDITIONAL assignment (same analyst role) in a *different* department.
  const analyst = db.users.find(
    (u) => u.roleId === "role-risk-analyst" && u.departmentId,
  );
  const otherDept = db.departments.find(
    (d) => d.companyId === analyst.companyId && d.id !== analyst.departmentId,
  );

  if (analyst && otherDept) {
    const base = buildSession(db, analyst.id);
    const baseRisks = scopeRows(base, db.risks ?? [], MODULES.risks.scopeKeys);

    // Clone the db with an extra assignment row on this user.
    const augmentedUser = {
      ...analyst,
      assignments: [
        {
          id: `${analyst.id}-a1`,
          roleId: "role-risk-analyst",
          assignmentType: "Additional",
          status: "Active",
          groupId: analyst.groupId,
          companyId: analyst.companyId,
          locationId: otherDept.locationId,
          departmentId: otherDept.id,
        },
      ],
    };
    const db2 = {
      ...db,
      users: db.users.map((u) => (u.id === analyst.id ? augmentedUser : u)),
    };

    const multi = buildSession(db2, analyst.id);
    const multiRisks = scopeRows(
      multi,
      db2.risks ?? [],
      MODULES.risks.scopeKeys,
    );

    console.log(
      `  base dept ${analyst.departmentId}: ${baseRisks.length} risks; ` +
        `+additional dept ${otherDept.id}: ${multiRisks.length} risks ` +
        `(${multi.assignments.length} rows)`,
    );

    // The union must see at least as many as the single row, and must include
    // every risk from BOTH departments it is now assigned to.
    if (multiRisks.length < baseRisks.length) {
      problems.push("multi-row union sees fewer risks than the single row");
    }
    const bothDeptIds = new Set([analyst.departmentId, otherDept.id]);
    const expected = (db.risks ?? []).filter(
      (r) =>
        r.companyId === analyst.companyId && bothDeptIds.has(r.departmentId),
    );
    for (const r of expected) {
      if (!multiRisks.some((x) => x.id === r.id)) {
        problems.push(`union missing risk ${r.id} from an assigned department`);
      }
    }
    // No leakage: a third department the user is NOT assigned to must stay out.
    const thirdDept = db.departments.find(
      (d) => d.companyId === analyst.companyId && !bothDeptIds.has(d.id),
    );
    if (thirdDept) {
      const leaked = multiRisks.filter((r) => r.departmentId === thirdDept.id);
      if (leaked.length > 0) {
        problems.push(
          `multi-row union leaked ${leaked.length} risks from unassigned dept ${thirdDept.id}`,
        );
      }
    }
    if (multi.assignments.length !== 2) {
      problems.push(
        `expected 2 active assignment rows, got ${multi.assignments.length}`,
      );
    }
  } else {
    console.log("  (skipped — no second department available in scope)");
  }
}

/* ---- RRAM record-level rules: maker-checker, assigned-item, restricted ---- */
console.log("\nRRAM record-level resolution rules (stage 6):\n");
{
  // A company-level approver who also happens to be the maker of a risk.
  const approver = buildSession(
    db,
    (db.users.find((u) => u.roleId === "role-risk-approver") || {}).id,
  );
  const manager = buildSession(
    db,
    (db.users.find((u) => u.roleId === "role-risk-manager") || {}).id,
  );

  if (approver && manager) {
    // R9 maker-checker: a record the user created cannot be approved by them.
    const ownRecord = {
      id: "r-own",
      companyId: approver.scope.companyId,
      createdBy: approver.userId,
    };
    const otherRecord = {
      id: "r-other",
      companyId: approver.scope.companyId,
      createdBy: "someone-else",
    };

    if (!isMaker(approver, ownRecord))
      problems.push("isMaker failed to spot own record");
    if (canOnRecord(approver, ownRecord, "A", ["RISKASSESS_APPROVE"])) {
      problems.push(
        "maker-checker breached: approver approved own-created record",
      );
    }
    if (!canOnRecord(approver, otherRecord, "A", ["RISKASSESS_APPROVE"])) {
      problems.push(
        "approver could not approve someone else's record (should)",
      );
    }
    console.log(
      `  maker-checker: own record approve=${canOnRecord(approver, ownRecord, "A", ["RISKASSESS_APPROVE"])}, ` +
        `other record approve=${canOnRecord(approver, otherRecord, "A", ["RISKASSESS_APPROVE"])}`,
    );

    // R7 assigned-item access: an assignee can view/edit their own item even
    // without the normal module right.
    const assignedToManager = {
      id: "r-assigned",
      companyId: "co-elsewhere",
      ownerId: manager.userId,
    };
    if (!isAssignee(manager, assignedToManager))
      problems.push("isAssignee failed on owner match");
    if (!canOnRecord(manager, assignedToManager, "V", ["RISKID_VIEW"])) {
      problems.push("assignee denied view of their own assigned item");
    }
    console.log(
      `  assigned-item: owner can view own item=${canOnRecord(manager, assignedToManager, "V", ["RISKID_VIEW"])}`,
    );

    // R8 restricted records: a confidential record is hidden from a user who
    // is neither maker, assignee, nor a right-holder... but the maker sees it.
    const restricted = {
      id: "r-secret",
      companyId: approver.scope.companyId,
      confidential: true,
      createdBy: "x",
      ownerId: "y",
    };
    const restrictedMine = {
      id: "r-secret2",
      companyId: approver.scope.companyId,
      confidential: true,
      ownerId: manager.userId,
    };
    const seesOwn = canOnRecord(manager, restrictedMine, "V", ["RISKID_VIEW"]);
    if (!seesOwn)
      problems.push("restricted record hidden from its own assignee");
    console.log(
      `  restricted: assignee sees own confidential record=${seesOwn}`,
    );
  } else {
    console.log("  (skipped — approver/manager not both present)");
  }
}

console.log("\n" + "-".repeat(96));
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  -", p));
  process.exit(1);
}
console.log("All access, navigation and isolation checks pass.");
