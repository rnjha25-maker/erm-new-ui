/**
 * Role-Right-Access Management — BRD §4.
 *
 * This file is the single source of truth for the access vocabulary. The
 * permission catalogue and the default permission set of every system role
 * are *derived* from the matrix below rather than written out by hand, because
 * the BRD states them as a 16 × 11 grid and transcribing 80 permission codes
 * across 13 roles by hand is how a matrix silently drifts from its spec.
 *
 * db.permissions and db.roles are still materialised into the JSON db at seed
 * time (see db/store.js), so roles stay editable at runtime exactly as before
 * — an admin can still toggle a single right off a role. This only fixes what
 * the *defaults* are.
 *
 * Layout:
 *   PAGES        BRD §4.4 rows — the 16 application pages
 *   ACTIONS      BRD §4.4 legend — V / C / E / D / A
 *   SYSTEM_ROLES BRD §4.2 — the 13 roles and their scope ceilings
 *   MATRIX       BRD §4.4 — role → page → permission letters
 */

import { SCOPE } from "./access";

/* ------------------------------------------------------------------ actions */

/**
 * BRD §4.4 legend: "V=View C=Create E=Edit D=Delete A=Approve".
 *
 * The letter is what the matrix is written in; `code` is the suffix used to
 * build a permission id, so `RISKID` + `CREATE` reads as `RISKID_CREATE`.
 */
export const ACTIONS = [
  { letter: "V", code: "VIEW", label: "View" },
  { letter: "C", code: "CREATE", label: "Create" },
  { letter: "E", code: "EDIT", label: "Edit" },
  { letter: "D", code: "DELETE", label: "Delete" },
  { letter: "S", code: "SUBMIT", label: "Submit for approval" },
  { letter: "A", code: "APPROVE", label: "Approve / Reject / Close" },
  { letter: "X", code: "EXPORT", label: "Export" },
  { letter: "M", code: "MANAGE", label: "Manage / Configure" },
];

/**
 * The eight rights verbs of the RRAM framework
 * (ERM_Role_Rights_Access_Matrix.xlsx): V C E D S A X M. The first five
 * (V/C/E/D/A) are the BRD §4.4 set the matrix below is still written in; S
 * (Submit), X (Export) and M (Manage/Configure) are added so the richer model
 * can be expressed as it is adopted module by module. Roles acquire the new
 * verbs only where their matrix row lists the letter, so adding them here is
 * additive — no existing role gains a right it did not already have.
 */

/** "VCEDA" in the BRD means every action in the original §4.4 legend. */
export const FULL = "VCEDA";

/** Every one of the eight RRAM verbs — the full new catalogue cell. */
export const FULL_RRAM = "VCEDSAXM";

/** "—" in the BRD means no access. Written as an empty string here. */
export const NONE = "";

/* -------------------------------------------------------------------- pages */

/**
 * The 16 application pages of BRD §4.4, in document order.
 *
 * `prefix` builds the permission codes. `group` is only used to section the
 * permissions screen, so a 80-row catalogue stays readable.
 */
export const PAGES = [
  {
    id: "org-hierarchy",
    prefix: "HIER",
    label: "Org Hierarchy Setup",
    group: "Administration",
  },
  {
    id: "user-role-mgmt",
    prefix: "ACCESS",
    label: "User & Role Management",
    group: "Administration",
  },
  {
    id: "risk-identification",
    prefix: "RISKID",
    label: "Risk Identification",
    group: "ERM lifecycle",
  },
  {
    id: "risk-assessment",
    prefix: "RISKASSESS",
    label: "Risk Assessment",
    group: "ERM lifecycle",
  },
  {
    id: "control-identification",
    prefix: "CTRLID",
    label: "Control Identification",
    group: "ERM lifecycle",
  },
  {
    id: "control-assessment",
    prefix: "CTRLASSESS",
    label: "Control Assessment",
    group: "ERM lifecycle",
  },
  {
    id: "risk-treatment",
    prefix: "TREAT",
    label: "Risk Response & Treatment",
    group: "ERM lifecycle",
  },
  {
    id: "risk-review",
    prefix: "REVIEW",
    label: "Risk Review & Evaluation",
    group: "ERM lifecycle",
  },
  {
    id: "kri-evaluation",
    prefix: "KRI",
    label: "KRI Evaluation",
    group: "ERM lifecycle",
  },
  {
    id: "erm-maturity",
    prefix: "MATURITY",
    label: "ERM Maturity Assessment",
    group: "ERM lifecycle",
  },
  {
    id: "approval-workflow",
    prefix: "WORKFLOW",
    label: "Approval Workflow",
    group: "Governance",
  },
  {
    id: "dashboard",
    prefix: "DASH",
    label: "Dashboard",
    group: "Analytics",
  },
  {
    id: "reports",
    prefix: "REPORT",
    label: "Reports & Export",
    group: "Analytics",
  },
  {
    id: "notifications",
    prefix: "NOTIFY",
    label: "Email & Notifications",
    group: "Governance",
  },
  {
    id: "audit-log",
    prefix: "AUDIT",
    label: "Audit Log",
    group: "Governance",
  },
  {
    id: "system-config",
    prefix: "SYSCFG",
    label: "System Configuration",
    group: "Administration",
  },

  /* ------------------------------------------------------------------------
   * RRAM framework modules (ERM_Role_Rights_Access_Matrix.xlsx, M03–M21) that
   * the original BRD §4.4 grid did not enumerate as pages. Added so the
   * permission catalogue reflects the fuller module set; screens for these can
   * follow in a later stage. Every role's matrix row defaults these to NONE,
   * with grants filled in only where the xlsx Rights Matrix assigns them to
   * the equivalent role.
   * -------------------------------------------------------------------- */
  {
    id: "rcsa",
    prefix: "RCSA",
    label: "Risk & Control Self-Assessment",
    group: "RRAM modules",
    rram: "M03",
  },
  {
    id: "risk-appetite",
    prefix: "APPETITE",
    label: "Risk Appetite & Tolerance",
    group: "RRAM modules",
    rram: "M04",
  },
  {
    id: "control-library",
    prefix: "CTRLLIB",
    label: "Control Library & Testing",
    group: "RRAM modules",
    rram: "M06",
  },
  {
    id: "incidents",
    prefix: "INCIDENT",
    label: "Incident & Loss Events",
    group: "RRAM modules",
    rram: "M07",
  },
  {
    id: "action-plans",
    prefix: "ACTION",
    label: "Action Plans & Mitigation",
    group: "RRAM modules",
    rram: "M08",
  },
  {
    id: "compliance",
    prefix: "COMPLY",
    label: "Compliance & Regulatory Register",
    group: "RRAM modules",
    rram: "M09",
  },
  {
    id: "policy",
    prefix: "POLICY",
    label: "Policy & Document Management",
    group: "RRAM modules",
    rram: "M10",
  },
  {
    id: "audit-findings",
    prefix: "FINDING",
    label: "Audit Findings & Recommendations",
    group: "RRAM modules",
    rram: "M11",
  },
  {
    id: "bcm",
    prefix: "BCM",
    label: "Business Continuity (BCM)",
    group: "RRAM modules",
    rram: "M12",
  },
  {
    id: "third-party",
    prefix: "TPR",
    label: "Third-Party / Vendor Risk",
    group: "RRAM modules",
    rram: "M13",
  },
  {
    id: "scenario",
    prefix: "SCENARIO",
    label: "Scenario & Stress Testing",
    group: "RRAM modules",
    rram: "M14",
  },
  {
    id: "board-packs",
    prefix: "BOARD",
    label: "Board / Committee Packs",
    group: "RRAM modules",
    rram: "M21",
  },
];

export const PAGE_BY_ID = Object.fromEntries(PAGES.map((p) => [p.id, p]));

/* -------------------------------------------------------------------- roles */

/**
 * BRD §4.2 system roles.
 *
 * `scope` is the ceiling for anyone holding the role — the session's concrete
 * boundary is still resolved from the user's own assignments in
 * lib/access.js, so a Risk Analyst with no department falls back up a level
 * rather than seeing an empty app.
 *
 * `level` drives assignability: nobody can hand out a role more privileged
 * than their own (0 is the most privileged). It is ordered to match the BRD's
 * delegation story, not alphabetically.
 */
export const SYSTEM_ROLES = [
  {
    id: "role-super-admin",
    code: "SUPER_ADMIN",
    name: "Super Admin",
    level: 0,
    scope: SCOPE.ALL,
    system: true,
    description:
      "Full access to all modules, all companies, all configurations. Manages tenant onboarding. Cannot be restricted.",
    rram: {
      ref: "R01",
      tier: 0,
      tierLabel: "Tier 0 — Platform privileged",
      category: "Platform",
      multiRolePolicy: "No — dedicated admin ID only",
      reviewMonths: 3,
      auth: "SSO + MFA mandatory; IP allow-list",
      approvers: "CISO + Group CRO",
      maxValidity: "12 months, then re-approval",
      restrictions:
        "All actions logged; break-glass reviewed within 48h. (Demo note: this build grants data rights; the xlsx segregates platform admin from business-risk data.)",
    },
  },
  {
    id: "role-group-admin",
    code: "GROUP_ADMIN",
    name: "Group Admin",
    level: 1,
    scope: SCOPE.GROUP,
    system: true,
    description:
      "Manages all companies, locations and departments under the Group. Can create and edit users and roles within the group.",
    rram: {
      ref: "R02",
      tier: 1,
      tierLabel: "Tier 1 — Approver / Oversight",
      category: "Oversight & Approval",
      multiRolePolicy: "Single role preferred",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Group CEO / Risk Committee Chair",
      maxValidity: "Until role change; 6-monthly review",
      restrictions: "Maker-checker: cannot approve items created by self.",
    },
  },
  {
    id: "role-executive-cro",
    code: "EXECUTIVE_CRO",
    name: "Executive / CRO",
    level: 1,
    scope: SCOPE.GROUP,
    system: true,
    description:
      "Dashboard and reporting access across all entities. Can view all ERM lifecycle data. No data entry.",
    rram: {
      ref: "R15",
      tier: 4,
      tierLabel: "Tier 4 — Assurance / Governance",
      category: "Governance",
      multiRolePolicy: "Single role preferred",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Company Secretary / Committee Chair",
      maxValidity: "Term of office",
      restrictions: "Mostly read-only; approval limited to risk appetite.",
    },
  },
  {
    id: "role-company-admin",
    code: "COMPANY_ADMIN",
    name: "Company Admin",
    level: 2,
    scope: SCOPE.COMPANY,
    system: true,
    description:
      "Manages users, roles, locations and departments within the assigned Company. Cannot access other companies.",
    rram: {
      ref: "R04",
      tier: 1,
      tierLabel: "Tier 1 — Approver / Oversight",
      category: "Oversight & Approval",
      multiRolePolicy: "Yes — for multiple companies (one row per company)",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Group CRO",
      maxValidity: "Until role change; 6-monthly review",
      restrictions: "Scope limited to own company(ies); maker-checker applies.",
    },
  },
  {
    id: "role-risk-manager",
    code: "RISK_MANAGER",
    name: "Risk Manager",
    level: 3,
    scope: SCOPE.COMPANY,
    system: true,
    description:
      "Full access to all ERM modules within their scope. Can initiate and complete risk records. Cannot approve own submissions.",
    rram: {
      ref: "R05",
      tier: 2,
      tierLabel: "Tier 2 — Risk function operator",
      category: "Risk Function",
      multiRolePolicy: "Yes — same or different scope",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Company CRO",
      maxValidity: "Until role change; 6-monthly review",
      restrictions: "Cannot approve own submissions.",
    },
  },
  {
    id: "role-location-head",
    code: "LOCATION_HEAD",
    name: "Location Head",
    level: 3,
    scope: SCOPE.LOCATION,
    system: true,
    description:
      "Aggregated view of all departments under their Location. Can approve location-level submissions.",
    rram: {
      ref: "R04",
      tier: 1,
      tierLabel: "Tier 1 — Approver / Oversight",
      category: "Oversight & Approval",
      multiRolePolicy: "Yes — per location (one row each)",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Company CRO",
      maxValidity: "Until role change; 6-monthly review",
      restrictions: "Scope limited to own location; maker-checker applies.",
    },
  },
  {
    id: "role-risk-approver",
    code: "RISK_APPROVER",
    name: "Risk Approver",
    level: 4,
    scope: SCOPE.COMPANY,
    system: true,
    description:
      "Can approve or reject risk submissions. Cannot create records. Can escalate.",
    rram: {
      ref: "R04",
      tier: 1,
      tierLabel: "Tier 1 — Approver / Oversight",
      category: "Oversight & Approval",
      multiRolePolicy: "Single role preferred",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Group CRO",
      maxValidity: "Until role change; 6-monthly review",
      restrictions:
        "Cannot create records; maker-checker: cannot approve items created by self.",
    },
  },
  {
    id: "role-risk-reviewer",
    code: "RISK_REVIEWER",
    name: "Risk Reviewer",
    level: 4,
    scope: SCOPE.COMPANY,
    system: true,
    description:
      "Read-only access to all risk modules within scope. Can add comments. Cannot create or edit records.",
    rram: {
      ref: "R16",
      tier: 5,
      tierLabel: "Tier 5 — Read-only / External",
      category: "Read-only",
      multiRolePolicy: "Yes — redundant if a higher role is held",
      reviewMonths: 12,
      auth: "SSO + MFA",
      approvers: "Company CRO",
      maxValidity: "Until role change; 12-monthly review",
      restrictions: "No create/edit/delete; export limited to dashboards.",
    },
  },
  {
    id: "role-dept-head",
    code: "DEPT_HEAD",
    name: "Department Head",
    level: 4,
    scope: SCOPE.DEPARTMENT,
    system: true,
    description:
      "Can view all risks in their department. Can approve departmental submissions. Cannot access other departments.",
    rram: {
      ref: "R06",
      tier: 2,
      tierLabel: "Tier 2 — Risk function operator",
      category: "Business Contributor",
      multiRolePolicy: "Yes — multiple departments / locations",
      reviewMonths: 12,
      auth: "SSO + MFA",
      approvers: "Department Head + Company CRO",
      maxValidity: "Until role change; 12-monthly review",
      restrictions: "Edit limited to own department scope.",
    },
  },
  {
    id: "role-risk-analyst",
    code: "RISK_ANALYST",
    name: "Risk Analyst",
    level: 5,
    scope: SCOPE.DEPARTMENT,
    system: true,
    description:
      "Can create and edit risk records within assigned departments. Cannot approve. Can view but not edit others' submissions.",
    rram: {
      ref: "R07",
      tier: 3,
      tierLabel: "Tier 3 — Business contributor",
      category: "Business Contributor",
      multiRolePolicy: "Yes",
      reviewMonths: 12,
      auth: "SSO + MFA",
      approvers: "Department Head + Company CRO",
      maxValidity: "Until role change; 12-monthly review",
      restrictions:
        "Edits only risks assigned to self/department; cannot approve.",
    },
  },
  {
    id: "role-kri-monitor",
    code: "KRI_MONITOR",
    name: "KRI Monitor",
    level: 5,
    scope: SCOPE.COMPANY,
    system: true,
    description:
      "Access to the KRI module and Dashboard only. Read-only for all other modules.",
    rram: {
      ref: "R05",
      tier: 2,
      tierLabel: "Tier 2 — Risk function operator",
      category: "Risk Function",
      multiRolePolicy: "Yes",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Company CRO",
      maxValidity: "Until role change; 6-monthly review",
      restrictions: "KRI module and Dashboard only; read-only elsewhere.",
    },
  },
  {
    id: "role-auditor",
    code: "AUDITOR",
    name: "Auditor",
    level: 5,
    scope: SCOPE.GROUP,
    system: true,
    description:
      "Read-only access to all modules. Can export reports. Cannot create or edit any records.",
    rram: {
      ref: "R11",
      tier: 4,
      tierLabel: "Tier 4 — Assurance / Governance",
      category: "Assurance",
      multiRolePolicy: "No — independence",
      reviewMonths: 6,
      auth: "SSO + MFA",
      approvers: "Head of Internal Audit",
      maxValidity: "Until role change; 6-monthly review",
      restrictions:
        "Read-only on management data to preserve independence; do not combine with any owner/manager/approver role.",
    },
  },
  {
    id: "role-custom",
    code: "CUSTOM",
    name: "Custom Role",
    level: 6,
    scope: SCOPE.COMPANY,
    system: false,
    description:
      "Admin-defined role with granular page and entity permissions. Starts with dashboard access only; grant the rest per page.",
    rram: {
      ref: "—",
      tier: 5,
      tierLabel: "Tier 5 — Custom / least privilege",
      category: "Custom",
      multiRolePolicy: "Yes — defined per grant",
      reviewMonths: 12,
      auth: "SSO + MFA",
      approvers: "Company CRO",
      maxValidity: "Until role change; 12-monthly review",
      restrictions: "Starts dashboard-only; grant the rest per page.",
    },
  },
];

export const ROLE_BY_CODE = Object.fromEntries(
  SYSTEM_ROLES.map((r) => [r.code, r]),
);

/* ------------------------------------------------------------------- matrix */

/**
 * BRD §4.4 Application Page Permission Matrix, transcribed verbatim.
 *
 * Keyed role → page → letters. "" is the BRD's "—" (no access), "VCEDA" is
 * its full access. The 11 columns of the BRD table are the 11 roles below.
 *
 * Executive/CRO and Custom Role are absent from the §4.4 grid, so their rows
 * are derived from the §4.2 descriptions instead:
 *   Executive/CRO — "view all ERM lifecycle data. No data entry." → V only
 *   Custom Role   — "Admin-defined ... granular permissions" → dashboard only
 */
export const MATRIX = {
  SUPER_ADMIN: {
    "org-hierarchy": FULL_RRAM,
    "user-role-mgmt": FULL_RRAM,
    "risk-identification": FULL_RRAM,
    "risk-assessment": FULL_RRAM,
    "control-identification": FULL_RRAM,
    "control-assessment": FULL_RRAM,
    "risk-treatment": FULL_RRAM,
    "risk-review": FULL_RRAM,
    "kri-evaluation": FULL_RRAM,
    "erm-maturity": FULL_RRAM,
    "approval-workflow": FULL_RRAM,
    dashboard: FULL_RRAM,
    reports: FULL_RRAM,
    notifications: FULL_RRAM,
    "audit-log": FULL_RRAM,
    "system-config": FULL_RRAM,
  },

  GROUP_ADMIN: {
    "org-hierarchy": "VCED",
    "user-role-mgmt": "VCED",
    "risk-identification": FULL,
    "risk-assessment": FULL,
    "control-identification": FULL,
    "control-assessment": FULL,
    "risk-treatment": FULL,
    "risk-review": FULL,
    "kri-evaluation": FULL,
    "erm-maturity": FULL,
    "approval-workflow": "VA",
    dashboard: NONE,
    reports: "VCED",
    notifications: "VCED",
    "audit-log": "V",
    "system-config": NONE,
  },

  COMPANY_ADMIN: {
    "org-hierarchy": "VCE",
    "user-role-mgmt": "VCE",
    "risk-identification": "VCE",
    "risk-assessment": "VCE",
    "control-identification": "VCE",
    "control-assessment": "VCE",
    "risk-treatment": "VCE",
    "risk-review": "VCE",
    "kri-evaluation": "VCE",
    "erm-maturity": "VCE",
    "approval-workflow": "VA",
    // Company Admin gets View on the ERM dashboard (read-only — the dashboard
    // has no create/edit/delete actions). Grants DASH_VIEW so the dashboard
    // nav item and route are reachable for this role.
    dashboard: "V",
    reports: "VCE",
    notifications: "VCE",
    "audit-log": "V",
    "system-config": NONE,
  },

  RISK_MANAGER: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": FULL,
    "risk-assessment": FULL,
    "control-identification": FULL,
    "control-assessment": FULL,
    "risk-treatment": FULL,
    "risk-review": FULL,
    "kri-evaluation": FULL,
    "erm-maturity": "VCE",
    "approval-workflow": "VA",
    dashboard: "V",
    reports: "VCE",
    notifications: "VCE",
    "audit-log": NONE,
    "system-config": NONE,
  },

  RISK_ANALYST: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "VCE",
    "risk-assessment": "VCE",
    "control-identification": "VCE",
    "control-assessment": "VCE",
    "risk-treatment": "VCE",
    "risk-review": "VCE",
    "kri-evaluation": "VCE",
    "erm-maturity": "V",
    "approval-workflow": NONE,
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  RISK_REVIEWER: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "V",
    "risk-assessment": "V",
    "control-identification": "V",
    "control-assessment": "V",
    "risk-treatment": "V",
    "risk-review": "VA",
    "kri-evaluation": "V",
    "erm-maturity": "V",
    "approval-workflow": "V",
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  RISK_APPROVER: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "V",
    "risk-assessment": "VA",
    "control-identification": "VA",
    "control-assessment": "VA",
    "risk-treatment": "VA",
    "risk-review": "VA",
    "kri-evaluation": "V",
    "erm-maturity": "VA",
    "approval-workflow": "VA",
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  DEPT_HEAD: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "VCE",
    "risk-assessment": "VCE",
    "control-identification": "VCE",
    "control-assessment": "V",
    "risk-treatment": "VCE",
    "risk-review": "VA",
    "kri-evaluation": "V",
    "erm-maturity": "V",
    "approval-workflow": "VA",
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  LOCATION_HEAD: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "V",
    "risk-assessment": "V",
    "control-identification": "V",
    "control-assessment": "V",
    "risk-treatment": "V",
    "risk-review": "VA",
    "kri-evaluation": "V",
    "erm-maturity": "V",
    "approval-workflow": "VA",
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  KRI_MONITOR: {
    "org-hierarchy": NONE,
    "user-role-mgmt": NONE,
    "risk-identification": NONE,
    "risk-assessment": NONE,
    "control-identification": NONE,
    "control-assessment": NONE,
    "risk-treatment": NONE,
    "risk-review": NONE,
    "kri-evaluation": FULL,
    "erm-maturity": NONE,
    "approval-workflow": NONE,
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },

  AUDITOR: {
    "org-hierarchy": "V",
    "user-role-mgmt": "V",
    "risk-identification": "V",
    "risk-assessment": "V",
    "control-identification": "V",
    "control-assessment": "V",
    "risk-treatment": "V",
    "risk-review": "V",
    "kri-evaluation": "V",
    "erm-maturity": "V",
    "approval-workflow": "V",
    dashboard: "V",
    reports: "VCE",
    notifications: NONE,
    "audit-log": "V",
    "system-config": NONE,
  },

  // Derived from §4.2, not present in the §4.4 grid.
  EXECUTIVE_CRO: {
    "org-hierarchy": "V",
    "user-role-mgmt": NONE,
    "risk-identification": "V",
    "risk-assessment": "V",
    "control-identification": "V",
    "control-assessment": "V",
    "risk-treatment": "V",
    "risk-review": "V",
    "kri-evaluation": "V",
    "erm-maturity": "V",
    "approval-workflow": "VA",
    dashboard: "V",
    reports: "V",
    notifications: NONE,
    "audit-log": "V",
    "system-config": NONE,
  },

  CUSTOM: {
    "org-hierarchy": NONE,
    "user-role-mgmt": NONE,
    "risk-identification": NONE,
    "risk-assessment": NONE,
    "control-identification": NONE,
    "control-assessment": NONE,
    "risk-treatment": NONE,
    "risk-review": NONE,
    "kri-evaluation": NONE,
    "erm-maturity": NONE,
    "approval-workflow": NONE,
    dashboard: "V",
    reports: NONE,
    notifications: NONE,
    "audit-log": NONE,
    "system-config": NONE,
  },
};

/* ------------------------------------------------ RRAM module grants overlay */

/**
 * Grants for the RRAM framework modules (M03–M21) that were added to PAGES in
 * stage 3, transcribed from the xlsx Rights Matrix for the roles this app
 * already models. Anything not listed defaults to NONE — a role simply has no
 * access to a module it isn't granted on.
 *
 * The letters use the eight-verb vocabulary (V C E D S A X M). These are only
 * the *default* grants; a role stays editable at runtime like any other.
 *
 * Mapping note: the app's roles are a subset of the xlsx's 19. Each app role
 * takes the grants of its nearest R-code (see each role's `rram.ref`):
 *   RISK_MANAGER←R05  COMPANY_ADMIN←R04  AUDITOR←R11  EXECUTIVE_CRO←R15
 *   DEPT_HEAD←R06  RISK_ANALYST←R07  RISK_REVIEWER←R16  GROUP_ADMIN←R02.
 */
const RRAM_MODULE_GRANTS = {
  // R02 Group CRO/Head — oversight & approval, group-wide, export.
  GROUP_ADMIN: {
    rcsa: "VAX",
    "risk-appetite": "VCEA",
    "control-library": "VAX",
    incidents: "VAX",
    "action-plans": "VCEAX",
    compliance: "VAX",
    policy: "VA",
    "audit-findings": "VX",
    bcm: "VA",
    "third-party": "VAX",
    scenario: "VCEAX",
    "board-packs": "VCEAX",
  },
  // R15 Executive/Board — mostly view, appetite approve, board packs view.
  EXECUTIVE_CRO: {
    "risk-appetite": "VA",
    compliance: "V",
    "board-packs": "V",
    scenario: "V",
  },
  // R04 Company CRO — approve within company, export.
  COMPANY_ADMIN: {
    rcsa: "VAX",
    "risk-appetite": "VCES",
    "control-library": "VAX",
    incidents: "VAX",
    "action-plans": "VCEAX",
    compliance: "VAX",
    policy: "VA",
    "audit-findings": "VX",
    bcm: "VA",
    "third-party": "VAX",
    scenario: "VCEAX",
    "board-packs": "VCEAX",
  },
  // R05 Company Risk Manager/Analyst — operational create/edit/submit, export.
  RISK_MANAGER: {
    rcsa: "VCESX",
    "risk-appetite": "VCES",
    "control-library": "VCESX",
    incidents: "VCESX",
    "action-plans": "VCESX",
    compliance: "VCESX",
    policy: "VCES",
    bcm: "VCES",
    "third-party": "VCESX",
    scenario: "VCESX",
    "board-packs": "VCESX",
  },
  // R06 Dept Risk Champion — first-line create/edit/submit in department.
  DEPT_HEAD: {
    rcsa: "VCES",
    "control-library": "VCES",
    incidents: "VCES",
    "action-plans": "VCES",
    compliance: "V",
    policy: "V",
  },
  // R07 Risk Owner — edits own items, submits.
  RISK_ANALYST: {
    rcsa: "VES",
    "control-library": "VCES",
    incidents: "VCS",
    "action-plans": "VES",
    policy: "V",
  },
  // R16 Report Viewer — read-only.
  RISK_REVIEWER: {
    rcsa: "V",
    "risk-appetite": "V",
    "control-library": "V",
    incidents: "V",
    "action-plans": "V",
    compliance: "V",
    policy: "V",
    bcm: "V",
    "board-packs": "V",
  },
  // R11 Internal Auditor — read + export everywhere; owns audit findings.
  AUDITOR: {
    rcsa: "VX",
    "risk-appetite": "V",
    "control-library": "VX",
    incidents: "VX",
    "action-plans": "VX",
    compliance: "VX",
    policy: "V",
    "audit-findings": "VCESX",
    bcm: "VX",
    "third-party": "VX",
    scenario: "VX",
    "board-packs": "V",
  },
};

// Merge the overlay into MATRIX, and ensure every role row names every page
// (absent pages resolve to NONE). This keeps the "every row covers every page"
// invariant true after new pages are added, without hand-editing 13 rows.
for (const role of SYSTEM_ROLES) {
  const row = MATRIX[role.code] ?? (MATRIX[role.code] = {});
  const overlay = RRAM_MODULE_GRANTS[role.code] ?? {};
  for (const page of PAGES) {
    if (page.id in overlay) row[page.id] = overlay[page.id];
    else if (!(page.id in row)) row[page.id] = NONE;
  }
}

/**
 * The action set a Super Admin holds on every page.
 *
 * Limited to the basic CRUD verbs — View, Create, Edit, Delete — rather than
 * the full catalogue. The platform admin configures the system and its
 * organizations, so it does not need the workflow / assurance verbs (Submit,
 * Approve/Reject/Close, Export, Manage), which belong to the business-risk
 * roles. This keeps the Super Admin's actions deliberately limited.
 */
export const SUPER_ADMIN_ACTIONS = "VCED";

// Super Admin holds a limited CRUD action set on every page, new modules
// included (view / create / edit / delete only — no submit/approve/export/
// manage).
for (const page of PAGES) {
  MATRIX.SUPER_ADMIN[page.id] = SUPER_ADMIN_ACTIONS;
}

/* --------------------------------------------------------------- derivation */

/** `RISKID_CREATE` from page `risk-identification` and action `CREATE`. */
export function permissionId(page, action) {
  return `${page.prefix}_${action.code}`;
}

/**
 * The whole permission catalogue — every page × every one of the eight RRAM
 * actions (V C E D S A X M). The page set now spans the original BRD §4.4
 * pages plus the RRAM framework modules added in stage 3.
 *
 * Shape matches what the permissions screen and lib/access.js already expect:
 * `{ id, module, action, label }`, where `module` is the page id so the
 * catalogue groups by page.
 */
export function buildPermissions() {
  return PAGES.flatMap((page) =>
    ACTIONS.map((action) => ({
      id: permissionId(page, action),
      module: page.id,
      action: action.code.toLowerCase(),
      label: `${action.label} — ${page.label}`,
      page: page.id,
      group: page.group,
    })),
  );
}

/** The permission ids one row of the matrix grants. */
export function permissionsForRole(code) {
  const row = MATRIX[code];
  if (!row) return [];

  return PAGES.flatMap((page) => {
    const letters = row[page.id] ?? NONE;
    return ACTIONS.filter((a) => letters.includes(a.letter)).map((a) =>
      permissionId(page, a),
    );
  });
}

/** The 13 roles with their default permission sets filled in from the matrix. */
export function buildRoles() {
  return SYSTEM_ROLES.map((role) => ({
    ...role,
    permissions: permissionsForRole(role.code),
  }));
}

/**
 * The letters a role holds on a page, for rendering the matrix back to the
 * screen. Reads the *live* permission set rather than MATRIX, so an edited
 * role shows what it actually grants.
 */
export function lettersFor(permissionIds, pageId) {
  const page = PAGE_BY_ID[pageId];
  if (!page) return NONE;

  const held = new Set(permissionIds);
  return ACTIONS.filter((a) => held.has(permissionId(page, a)))
    .map((a) => a.letter)
    .join("");
}

/**
 * Display name for a permission's `module` field, which now holds a BRD §4.4
 * page id. Lives here rather than in lib/access.js because access.js must not
 * import this file — rram.js already depends on it for SCOPE.
 */
export function pageLabel(pageId) {
  return PAGE_BY_ID[pageId]?.label ?? pageId;
}

/** Page ids grouped by their §4.4 section, for sectioning the catalogue. */
export function pagesByGroup() {
  const groups = new Map();

  for (const page of PAGES) {
    if (!groups.has(page.group)) groups.set(page.group, []);
    groups.get(page.group).push(page);
  }

  return [...groups.entries()].map(([group, pages]) => ({ group, pages }));
}
