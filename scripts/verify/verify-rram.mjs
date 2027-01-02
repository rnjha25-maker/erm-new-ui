// Asserts the derived permission catalogue and role defaults match BRD §4.4.
import {
  ACTIONS,
  MATRIX,
  PAGES,
  SYSTEM_ROLES,
  buildPermissions,
  buildRoles,
  lettersFor,
} from "../../src/lib/rram.js";

const problems = [];

const perms = buildPermissions();
const roles = buildRoles();

// 16 pages x 5 actions
if (perms.length !== PAGES.length * ACTIONS.length) {
  problems.push(
    `catalogue is ${perms.length}, expected ${PAGES.length * ACTIONS.length}`,
  );
}
if (new Set(perms.map((p) => p.id)).size !== perms.length) {
  problems.push("duplicate permission ids in the catalogue");
}
if (roles.length !== 13) problems.push(`${roles.length} roles, expected 13`);

// Every role row must cover every page, and resolve back to the same letters.
for (const role of roles) {
  const row = MATRIX[role.code];
  if (!row) {
    problems.push(`${role.code} has no matrix row`);
    continue;
  }

  for (const page of PAGES) {
    if (!(page.id in row)) {
      problems.push(`${role.code} is missing page '${page.id}'`);
      continue;
    }

    const want = [...(row[page.id] ?? "")].sort().join("");
    const got = [...lettersFor(role.permissions, page.id)].sort().join("");
    if (want !== got) {
      problems.push(
        `${role.code}/${page.id}: matrix '${row[page.id]}' resolved to '${got}'`,
      );
    }
  }

  // Every granted code must exist in the catalogue.
  const catalogue = new Set(perms.map((p) => p.id));
  for (const code of role.permissions) {
    if (!catalogue.has(code))
      problems.push(`${role.code} grants unknown code ${code}`);
  }
}

// §4.2 spot checks, stated in prose rather than the grid.
const by = Object.fromEntries(
  roles.map((r) => [r.code, new Set(r.permissions)]),
);

const expect = (cond, msg) => {
  if (!cond) problems.push(msg);
};

expect(
  PAGES.some((p) => p.id === "system-config" &&
    by.SUPER_ADMIN.has(`${p.prefix}_VIEW`)),
  "Super Admin must be able to view system configuration",
);
expect(
  !by.GROUP_ADMIN.has("SYSCFG_VIEW"),
  "Group Admin must not reach System Configuration",
);
expect(
  !by.COMPANY_ADMIN.has("SYSCFG_VIEW"),
  "Company Admin must not reach System Configuration",
);
expect(
  !by.RISK_ANALYST.has("RISKID_APPROVE"),
  '§4.2 Risk Analyst "Cannot approve"',
);
expect(
  !by.RISK_REVIEWER.has("RISKID_CREATE"),
  '§4.2 Risk Reviewer "Cannot create or edit"',
);
expect(
  !by.RISK_REVIEWER.has("RISKID_EDIT"),
  '§4.2 Risk Reviewer "Cannot create or edit"',
);
expect(
  !by.RISK_APPROVER.has("RISKID_CREATE"),
  '§4.2 Risk Approver "Cannot create records"',
);
expect(
  by.RISK_APPROVER.has("RISKASSESS_APPROVE"),
  "§4.2 Risk Approver can approve",
);
expect(
  by.KRI_MONITOR.has("KRI_VIEW") && by.KRI_MONITOR.has("DASH_VIEW"),
  "§4.2 KRI Monitor reaches KRI + Dashboard",
);
expect(
  !by.KRI_MONITOR.has("RISKID_VIEW"),
  "§4.2 KRI Monitor is KRI + Dashboard only",
);
// Auditor (R11): read-only on management data, but may export (X), and OWNS
// the Audit Findings module (create/edit/submit there). So the independence
// rule is "no create/edit/submit outside Audit Findings and Reports".
expect(
  [...by.AUDITOR].every(
    (c) =>
      /_VIEW$/.test(c) ||
      /_EXPORT$/.test(c) ||
      /^REPORT_/.test(c) ||
      /^FINDING_/.test(c),
  ),
  "§4.2 Auditor is read-only/export apart from the Audit Findings module",
);
expect(
  by.AUDITOR.has("FINDING_CREATE") && by.AUDITOR.has("FINDING_EDIT"),
  "RRAM R11 Auditor owns the Audit Findings module",
);
expect(
  !by.AUDITOR.has("RISKID_CREATE") && !by.AUDITOR.has("RCSA_CREATE"),
  "Auditor independence: no create on management modules",
);
expect(
  [...by.EXECUTIVE_CRO].every((c) => /_VIEW$/.test(c) || /_APPROVE$/.test(c)),
  "§4.2 Executive/CRO has no data entry",
);
expect(
  by.CUSTOM.size === 1 && by.CUSTOM.has("DASH_VIEW"),
  "Custom Role starts at dashboard-only",
);

// Levels must be monotonic enough that nobody can mint a peer above them.
const levels = Object.fromEntries(SYSTEM_ROLES.map((r) => [r.code, r.level]));
expect(levels.SUPER_ADMIN === 0, "Super Admin must be level 0");
expect(
  levels.GROUP_ADMIN < levels.COMPANY_ADMIN,
  "Group Admin outranks Company Admin",
);
expect(
  levels.COMPANY_ADMIN < levels.RISK_MANAGER,
  "Company Admin outranks Risk Manager",
);
expect(
  levels.DEPT_HEAD < levels.RISK_ANALYST,
  "Department Head outranks Risk Analyst",
);

console.log(
  `pages ${PAGES.length}  actions ${ACTIONS.length}  permissions ${perms.length}  roles ${roles.length}`,
);
console.log("\npermissions held per role:");
for (const r of roles.sort(
  (a, b) => b.permissions.length - a.permissions.length,
)) {
  console.log(
    `  ${r.code.padEnd(14)} level ${r.level}  ${String(r.permissions.length).padStart(2)}/${perms.length}  scope ${r.scope}`,
  );
}

// RRAM metadata (xlsx Role Master): every role must carry the framework fields,
// a valid 0-5 tier, and a recognised scope reference.
const RRAM_FIELDS = [
  "ref",
  "tier",
  "tierLabel",
  "category",
  "multiRolePolicy",
  "reviewMonths",
  "auth",
  "approvers",
  "maxValidity",
  "restrictions",
];
for (const r of roles) {
  const m = r.rram;
  if (!m) {
    problems.push(`${r.code} is missing rram metadata`);
    continue;
  }
  for (const f of RRAM_FIELDS) {
    if (m[f] === undefined || m[f] === null || m[f] === "") {
      problems.push(`${r.code}.rram.${f} is empty`);
    }
  }
  if (typeof m.tier !== "number" || m.tier < 0 || m.tier > 5) {
    problems.push(`${r.code}.rram.tier=${m.tier} out of range 0-5`);
  }
  if (!/^R\d\d$|^—$/.test(String(m.ref))) {
    problems.push(`${r.code}.rram.ref='${m.ref}' is not an R-code`);
  }
}
// Super Admin and the config/platform tier must be tier 0.
if (roles.find((r) => r.code === "SUPER_ADMIN")?.rram.tier !== 0) {
  problems.push("Super Admin must be RRAM tier 0");
}

if (problems.length) {
  console.log(`\n${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  -", p));
  process.exit(1);
}
console.log(
  "\nDerived catalogue and all 13 role rows match BRD §4.4 and §4.2.",
);
