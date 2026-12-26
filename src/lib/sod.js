/**
 * Segregation of Duties (SoD) — ERM_Role_Rights_Access_Matrix.xlsx, "SoD Matrix".
 *
 * Can one person hold both roles?
 *   A = Allowed
 *   R = Restricted (needs Group CRO + Compliance approval, written
 *       justification, quarterly review)
 *   P = Prohibited
 *   "-" = same role (the diagonal)
 *
 * The matrix is symmetric and keyed by the framework's R-codes (R01–R19). This
 * app's roles are a subset of the 19; each carries its `rram.ref` R-code (see
 * lib/rram.js), so `checkGrant` maps an app role to its R-code before looking
 * up the pair. Maker-checker always applies on top of this, even for an
 * Allowed pair (enforced separately in lib/access.js canOnRecord).
 */

/** The 19 framework roles, in order, for row/column indexing. */
export const SOD_ROLES = [
  "R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08", "R09", "R10",
  "R11", "R12", "R13", "R14", "R15", "R16", "R17", "R18", "R19",
];

export const SOD_ROLE_NAMES = {
  R01: "Tenant Super Admin",
  R02: "Group CRO / Group Risk Head",
  R03: "Group Risk Manager",
  R04: "Company CRO / Risk Head",
  R05: "Company Risk Manager / Analyst",
  R06: "Department Risk Champion / Coordinator",
  R07: "Risk Owner",
  R08: "Control Owner",
  R09: "Action Owner",
  R10: "Compliance Officer",
  R11: "Internal Auditor",
  R12: "Employee / Incident Reporter",
  R13: "BCM Manager",
  R14: "Third-Party Risk Manager",
  R15: "Executive / Board / Risk Committee Member",
  R16: "Report Viewer (Read-only)",
  R17: "External Auditor / Regulator",
  R18: "Platform Configuration Admin",
  R19: "Integration Service Account",
};

/**
 * The matrix, row by row, transcribed verbatim from the xlsx. Each string has
 * 19 characters, one per column R01..R19, with "-" on the diagonal.
 */
const ROWS = {
  //      R01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19
  R01: "- P P P P P P P P P P P P P P P P R P",
  R02: "P - A A R A R R A A P A A A A A P P P",
  R03: "P A - R A A A A A A P A A A R A P P P",
  R04: "P A R - A A R R R A P A A A A A P P P",
  R05: "P R A A - A A A A A P A A A R A P P P",
  R06: "P A A A A - A A A A P A A A R A P P P",
  R07: "P R A R A A - A A R P A A A R A P P P",
  R08: "P R A R A A A - A R P A A A R A P P P",
  R09: "P A A R A A A A - A P A A A R A P P P",
  R10: "P A A A A A R R A - R A A A A A P P P",
  R11: "P P P P P P P P P R - A P P R A P P P",
  R12: "P A A A A A A A A A A - A A A A P P P",
  R13: "P A A A A A A A A A P A - A A A P P P",
  R14: "P A A A A A A A A A P A A - A A P P P",
  R15: "P A R A R R R R R A R A A A - A P P P",
  R16: "P A A A A A A A A A A A A A A - P P P",
  R17: "P P P P P P P P P P P P P P P P - P P",
  R18: "R P P P P P P P P P P P P P P P P - P",
  R19: "P P P P P P P P P P P P P P P P P P -",
};

/** Parsed into { R0x: { R0y: 'A'|'R'|'P'|'-' } }. */
export const SOD_MATRIX = Object.fromEntries(
  SOD_ROLES.map((row) => {
    const cells = ROWS[row].trim().split(/\s+/);
    return [row, Object.fromEntries(SOD_ROLES.map((col, i) => [col, cells[i]]))];
  }),
);

/** The SoD decision for holding two R-codes together. */
export function sodDecision(refA, refB) {
  if (!refA || !refB || refA === refB) return "-";
  return SOD_MATRIX[refA]?.[refB] ?? "A";
}

const DECISION_LABEL = {
  A: "Allowed",
  R: "Restricted — needs Group CRO + Compliance approval and quarterly review",
  P: "Prohibited",
  "-": "Same role",
};

/**
 * Whether a user already holding `heldRefs` (R-codes) may be granted `newRef`.
 *
 * Returns the worst decision across every held role vs the new one:
 *   P (prohibited) if any pair is P,
 *   else R (restricted) if any pair is R,
 *   else A (allowed).
 *
 * Shape: `{ decision, blockedBy: [...], restrictedBy: [...], reason }`.
 */
export function checkGrant(heldRefs = [], newRef) {
  const held = [...new Set(heldRefs.filter(Boolean))];
  const blockedBy = [];
  const restrictedBy = [];

  for (const ref of held) {
    const d = sodDecision(ref, newRef);
    if (d === "P") blockedBy.push(ref);
    else if (d === "R") restrictedBy.push(ref);
  }

  const decision = blockedBy.length ? "P" : restrictedBy.length ? "R" : "A";
  const names = (refs) => refs.map((r) => SOD_ROLE_NAMES[r] ?? r).join(", ");

  let reason;
  if (decision === "P") {
    reason = `Prohibited with ${names(blockedBy)}. ${DECISION_LABEL.P}.`;
  } else if (decision === "R") {
    reason = `Restricted with ${names(restrictedBy)}. ${DECISION_LABEL.R}.`;
  } else {
    reason = DECISION_LABEL.A;
  }

  return { decision, blockedBy, restrictedBy, reason };
}

/**
 * Flag the two conflicts the xlsx User Summary auto-flags, over a set of held
 * R-codes: Admin + business role, and Auditor + management/owner role.
 */
export function conflictFlags(heldRefs = []) {
  const held = new Set(heldRefs.filter(Boolean));
  const flags = [];

  const adminRefs = ["R01", "R18", "R19"];
  const businessRefs = ["R02","R03","R04","R05","R06","R07","R08","R09","R10","R13","R14","R15"];
  const ownerApproverRefs = ["R02","R04","R07","R08","R09","R03","R05","R06"];

  if (adminRefs.some((r) => held.has(r)) && businessRefs.some((r) => held.has(r))) {
    flags.push("Admin + business role — platform privilege must stay segregated from risk data.");
  }
  if (held.has("R11") && ownerApproverRefs.some((r) => held.has(r))) {
    flags.push("Auditor + management/owner role — breaks audit independence.");
  }
  return flags;
}
