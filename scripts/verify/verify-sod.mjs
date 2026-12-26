// Segregation-of-Duties matrix invariants (ERM_Role_Rights_Access_Matrix.xlsx).
import {
  SOD_ROLES,
  SOD_MATRIX,
  sodDecision,
  checkGrant,
  conflictFlags,
} from "../../src/lib/sod.js";

const problems = [];
const expect = (cond, msg) => {
  if (!cond) problems.push(msg);
};

// Shape: 19 roles, every cell is A/R/P/-, diagonal is "-", symmetric.
expect(SOD_ROLES.length === 19, `${SOD_ROLES.length} SoD roles, expected 19`);
for (const a of SOD_ROLES) {
  for (const b of SOD_ROLES) {
    const d = SOD_MATRIX[a]?.[b];
    if (!"ARP-".includes(d)) problems.push(`cell ${a}/${b} = '${d}' is not A/R/P/-`);
    if (a === b && d !== "-") problems.push(`diagonal ${a}/${a} is '${d}', expected '-'`);
    if (SOD_MATRIX[a]?.[b] !== SOD_MATRIX[b]?.[a]) {
      problems.push(`matrix not symmetric at ${a}/${b} (${SOD_MATRIX[a]?.[b]} vs ${SOD_MATRIX[b]?.[a]})`);
    }
  }
}

// Admin roles (R01 Super Admin, R18 Config Admin, R19 Service Account) are
// Prohibited with every business role.
const business = ["R02","R03","R04","R05","R06","R07","R08","R09","R10","R13","R14","R15"];
for (const admin of ["R01", "R18", "R19"]) {
  for (const b of business) {
    expect(sodDecision(admin, b) === "P", `${admin} must be Prohibited with ${b}`);
  }
}

// Internal Auditor (R11) is Prohibited with every owner/manager/approver role.
for (const b of ["R02","R03","R04","R05","R06","R07","R08","R09"]) {
  expect(sodDecision("R11", b) === "P", `Auditor R11 must be Prohibited with ${b}`);
}
// ...and only Restricted with Compliance (R10).
expect(sodDecision("R11", "R10") === "R", "Auditor R11 vs Compliance R10 must be Restricted");

// External auditor/regulator (R17) is Prohibited with everything.
for (const other of SOD_ROLES) {
  if (other === "R17") continue;
  expect(sodDecision("R17", other) === "P", `External R17 must be Prohibited with ${other}`);
}

// checkGrant worst-case aggregation.
const g1 = checkGrant(["R07", "R08"], "R09"); // owners together — allowed
expect(g1.decision === "A", `Risk+Control+Action owners should be Allowed, got ${g1.decision}`);
const g2 = checkGrant(["R05"], "R11"); // adding auditor to a manager — prohibited
expect(g2.decision === "P", `manager + auditor should be Prohibited, got ${g2.decision}`);
expect(g2.blockedBy.includes("R05"), "checkGrant should name the blocking role");
const g3 = checkGrant(["R04"], "R07"); // company CRO + risk owner — restricted
expect(g3.decision === "R", `company CRO + risk owner should be Restricted, got ${g3.decision}`);

// conflictFlags: the two auto-flagged conflicts.
expect(
  conflictFlags(["R01", "R05"]).some((f) => /Admin \+ business/.test(f)),
  "Admin + business role must be flagged",
);
expect(
  conflictFlags(["R11", "R07"]).some((f) => /Auditor/.test(f)),
  "Auditor + owner role must be flagged",
);
expect(conflictFlags(["R07", "R08", "R09"]).length === 0, "clean owner stack must not flag");

console.log(`SoD matrix ${SOD_ROLES.length}x${SOD_ROLES.length}; grant checks and conflict flags evaluated.`);

if (problems.length) {
  console.log(`\n${problems.length} PROBLEM(S):`);
  problems.forEach((p) => console.log("  -", p));
  process.exit(1);
}
console.log("SoD matrix is symmetric and all segregation invariants hold.");
