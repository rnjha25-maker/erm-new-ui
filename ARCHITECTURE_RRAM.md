# ERM RRAM — Target Architecture

Derived from `ERM_Role_Rights_Access_Matrix.xlsx` (Role, Rights & Access
Management Framework). This document maps the workbook's model onto a software
architecture and shows how it relates to — and extends — the current demo app.

It is a **design document only**: no application behaviour changes from writing
it. It is the agreed target we build against, in stages.

---

## 1. The model in one sentence

> A user's **effective access** = the **union** of all their active assignment
> rows, where each row is **one Role × one Scope**; the Role supplies the
> *rights* (what verbs on which modules) and the Scope supplies the *boundary*
> (which companies / locations / departments / records), and rights from one
> row never apply to another row's scope.

Everything below is machinery to make that sentence true, auditable, and safe.

---

## 2. Core entities

```
Role ──< RightsMatrixCell >── Module         (what a role can do, per module)
Role ──< RoleScopeMap     >── ScopeType      (which scopes a role may use)
User ──< Assignment       >── (Role, Scope, OrgSelector, Validity, Type)
Assignment ── resolves to ─> EffectivePermissionSet (per scope)
RolePair ── SoDMatrix ────> {Allowed | Restricted | Prohibited}
Org: Group > Company > Location > Department   (+ Segment/Vertical cross-cuts)
```

### 2.1 Role (19 — R01..R19)
Each role carries, from the **Role Master** sheet:

| Field | Meaning | Example |
|---|---|---|
| `id` | R01..R19 | `R04` |
| `name` | display | Company CRO / Risk Head |
| `category` | Platform / Oversight / Risk Function / Business Contributor / Assurance / Governance / Read-only / External / System | Oversight & Approval |
| `tier` | 0 (highest) .. 5 (read-only/external) | 1 |
| `eligibleScopes` | subset of S1..S10 | `[S2, S3]` |
| `multiRolePolicy` | No / Single-preferred / Yes / Yes-with-approval | Yes (one row per company) |
| `reviewMonths` | recertification cadence | 6 |
| `auth` | SSO/MFA/IP requirements | SSO + MFA |
| `approvers` | who signs the grant | Group CRO |
| `maxValidity` | time cap | until role change; 6-monthly review |
| `restrictions` | free-text policy | maker-checker; scope limited to own company |

**Privilege tiers (0 = highest):**
- **Tier 0 — Platform privileged**: R01 Tenant Super Admin, R18 Platform Config Admin, R19 Integration Service Account. *No business-risk data rights by design.*
- **Tier 1 — Approver / Oversight**: R02 Group CRO, R04 Company CRO, R10 Compliance Officer, R15 Executive/Board.
- **Tier 2 — Risk function operator**: R03 Group Risk Manager, R05 Company Risk Manager, R06 Dept Risk Champion, R13 BCM Manager, R14 Third-Party Risk Manager.
- **Tier 3 — Business contributor**: R07 Risk Owner, R08 Control Owner, R09 Action Owner, R12 Employee/Incident Reporter.
- **Tier 4 — Assurance / Governance**: R11 Internal Auditor, R15 Executive/Board.
- **Tier 5 — Read-only / External**: R16 Report Viewer, R17 External Auditor/Regulator.

### 2.2 Rights verbs (8)
`V` View · `C` Create · `E` Edit · `D` Delete (soft/archive) · `S` Submit for
approval · `A` Approve/Reject/Close · `X` Export · `M` Manage/Configure ·
`-` none.

A **permission** is `Module × Verb` (e.g. `M02:S` = submit on Risk Register).
Effective permissions are evaluated **within the row's scope**, except the
tenant-level modules (see §2.4), which are role-only.

### 2.3 Modules (22 — M01..M22)
Each module has: `id`, `name`, `description`, `dataClassification`
(Internal / Confidential / Restricted / Tenant-level / Per-module), and
`recordScopingAttributes` (which org dimensions + owner attributes scope its
rows).

| | | | | |
|---|---|---|---|---|
| M01 Dashboards & Reports | M02 Risk Register | M03 RCSA | M04 Risk Appetite & Tolerance | M05 KRI Management |
| M06 Control Library & Testing | M07 Incident & Loss Events | M08 Action Plans & Mitigation | M09 Compliance & Regulatory | M10 Policy & Document Mgmt |
| M11 Audit Findings | M12 Business Continuity (BCM) | M13 Third-Party / Vendor Risk | M14 Scenario & Stress Testing | M15 Workflow & Approval Config * |
| M16 Master Data & Taxonomy * | M17 User/Role/Access Admin * | M18 Audit Trail & Logs | M19 Integrations & API * | M20 Data Import/Export (Bulk) |
| M21 Board/Committee Packs | M22 Notifications & Alerts | | | |

`*` = **tenant-level** (not scoped by org; controlled by role/tier only).

### 2.4 Scope types (10 — S1..S10)
A scope is a filter over the org hierarchy. Fields: company / location /
department selectors + `includeChild` + `excludedEntities`.

| Code | Type | Company | Location | Department |
|---|---|---|---|---|
| S1 | Group-wide (all companies, dynamic) | All | All | All |
| S2 | Single company | one | All | All |
| S3 | Multiple companies (one row each) | each | All | All |
| S4 | Location-based | all/specific | one | All |
| S5 | Department/function across group | All | All | one |
| S6 | Company + department | one | All | one |
| S7 | Location + department | all/specific | one | one |
| S8 | Company + location + department (most granular, AND) | one | one | one |
| S9 | Own / assigned records only (row-level) | home | n/a | n/a |
| S10 | Tenant-wide (platform admin, NOT business data) | all | all | all |

### 2.5 Assignment (the register row)
The INPUT entity. One row = `{ userId, roleId, scopeType, company?, location?,
department?, includeChild, excludedEntities[], assignmentType, validFrom,
validTo, status }`.

`assignmentType ∈ { Primary, Additional, Delegated, Temporary, Emergency }`.
A user may have many rows (see §4 patterns).

---

## 3. Access-resolution algorithm (11 rules)

This is the heart of the engine. Given a user, a module, a verb, and a target
record, decide allow/deny.

```
effectivePermissions(user, today):
  rows = assignments(user) where status=Active and validFrom <= today <= validTo
  result = {}                                   # (R1) union across rows
  for row in rows:
    rights = RightsMatrix[row.role]             # module × verb map
    boundary = resolveScope(row)                # (R2) AND of company∧location∧department
    boundary = boundary minus row.excludedEntities    # (R6) exclusions win
    if not row.includeChild: boundary = exact node only  # (R5)
    result += { (module, verb, boundary) for each granted right }   # (R3) no cross-row leakage
  return result

can(user, module, verb, record, today):
  P = effectivePermissions(user, today)
  if module in TENANT_LEVEL:                    # (R11) role-only, ignore org scope
     return any row grants (module, verb)
  if record.classification == Restricted:       # (R8) named-user visibility only
     return user in record.namedAccessList
  if verb == Approve and record.createdBy == user: return False   # (R9) maker-checker
  if record is owner-assigned to user: allow V/E on that record   # (R7) assigned-item access
  if record links multiple companies:           # (R10) visible if scope covers ANY; edit needs owning company
     view = scope covers any linked company; edit = scope covers owning company
  return exists (module, verb, boundary) in P where boundary contains record
```

Rules by number: (1) union across rows · (2) AND within a row · (3) no
cross-row leakage · (4) "All …" is dynamic (new entities auto-included) ·
(5) include-child toggle · (6) exclusions win · (7) assigned-item access ·
(8) restricted-record named visibility · (9) maker-checker · (10) cross-company
records · (11) tenant-level modules are role-only.

---

## 4. Assignment patterns (P01..P17)

How real situations become rows. These are the acceptance scenarios the engine
must satisfy.

| Pattern | Rows | Result |
|---|---|---|
| P01 Single group-wide | 1: R02/S1 | role rights everywhere |
| P02 Single company | 1: R04/S2(Co) | rights in that company + children |
| P03 Multiple companies | 1 row per company | rights per listed company only |
| P04/P05 Location(s) | 1 row per location | rights at those sites |
| P06/P07 Department(s) | 1 row per dept | rights in those functions |
| P08 Multi-role, same scope | N rows, same scope | union of roles' rights there |
| P09 Multi-role, diff scopes | N rows | per-scope rights, no leakage |
| P10 Mixed privilege | approver in home + viewer group-wide | approve only at home |
| P11 Group-wide w/ exclusion | 1 row + excludedEntities | all except carve-out |
| P12 Tenant admin | 1: R01/S10 | config/users, no risk data |
| P13 Delegated | type=Delegated + dates | time-boxed cover, ≤30d |
| P14 External time-bound | R17 temporary + validTo | read-only, ≤90d, no restricted export |
| P15 Own records | R12/S9 | own submissions + assigned items |
| P16 Hierarchical inheritance | includeChild=Y | company → locations → departments |
| P17 Break-glass | type=Emergency, ≤24h | elevated, post-use review 48h |

---

## 5. Segregation of Duties (SoD)

A symmetric 19×19 matrix of `A` (allowed) / `R` (restricted — needs Group CRO +
Compliance approval + justification + quarterly review) / `P` (prohibited).

Enforced at **grant time** (control G04): when adding an assignment, compare the
requested role against every role the user already holds.
- `P` → block the grant.
- `R` → allow only with a recorded exception (approver + reason + review date).
- `A` → allow.

Invariants baked into the matrix:
- **Admin (R01/R18/R19) `P` with every business role** — platform privilege is
  segregated from risk data.
- **Internal Auditor (R11) `P` with every owner/manager/approver role** —
  independence; `R` only with Compliance (R10).
- **External auditor (R17) `P` with everything** — isolation.
- **Maker-checker always applies** even for `A` pairs: you cannot approve what
  you created/submitted (also rule R9 above).

Two conflicts the **User Summary** auto-flags: *Admin + business role* and
*Auditor + management/owner role*.

---

## 6. Governance & lifecycle controls (G01..G17)

The operational wrapper around the model. Architecturally these are
**background jobs, workflow hooks, and reports**, not access checks:

- **Lifecycle**: G01 JML (HRMS auto-provision R12, de-provision ≤24h),
  G05 recertification per tier cycle, G06/G13/G14/G16 time-bound & delegated &
  service-account & break-glass expiry, G15 org-change scope review.
- **Request-time**: G02 approval workflow, G03 least-privilege nudge,
  G04 SoD conflict check.
- **Security**: G07 Tier-0 safeguards, G08 SSO+MFA+session timeout,
  G09 restricted-record handling, G10 export control, G12 dormant/anomaly
  monitoring.
- **Assurance**: G11 immutable audit trail, G17 access-KPI reporting
  (users by tier, multi-role users, overdue reviews, SoD exceptions, expiring,
  dormant).

---

## 7. Proposed software layering

```
┌───────────────────────────────────────────────────────────────┐
│ UI / Views                                                      │
│  Access Hierarchy · Users · Roles · Rights Matrix · SoD board   │
│  Assignment register · User Summary · Access-review console     │
├───────────────────────────────────────────────────────────────┤
│ lib/rram.js        role catalogue (19), tiers, rights matrix     │
│                    (22 modules × 8 verbs), module registry       │
│ lib/scope.js       scope types (10), resolveScope(), includeChild│
│                    exclusions, dynamic "All"                     │
│ lib/assignments.js assignment rows, validity, types             │
│ lib/access.js      effectivePermissions() + can() — the 11 rules │
│ lib/sod.js         19×19 matrix + checkGrant(user, newRole)      │
│ lib/governance.js  review cadence, expiry, JML, KPI selectors    │
├───────────────────────────────────────────────────────────────┤
│ db / seed          Org Master (Apex Group) + assignment register │
└───────────────────────────────────────────────────────────────┘
```

Pure, React-free libs (as today) so the rules are unit-testable in the
`scripts/verify/` harness.

---

## 8. Mapping to the CURRENT demo app

The app today implements a **simplified subset**. This is the delta.

| Concern | xlsx target | Current app | Gap |
|---|---|---|---|
| Roles | 19 (R01..R19), tiered | 13 (SUPER_ADMIN … CUSTOM) | +6 roles, add tier/category/policy fields |
| Rights verbs | 8 (V C E D **S A X M**) | 5 (V C E D A) | add Submit, Export, Manage |
| Modules | 22 (M01..M22) | ~ERM pages, no BCM/TPR/RCSA/Scenario/Board packs | add missing modules |
| Scopes | 10 (S1..S10) | 7 scope types | add S4 loc-only, S7 loc+dept, S9 own-records, S10 explicit |
| Assignment | multi-row (role×scope) union | one role per user | new `assignments` collection + union resolver |
| Resolution rules | 11 explicit | scope narrowing + dept isolation only | add union, no-leakage, maker-checker, exclusions, restricted-records, cross-company |
| SoD | 19×19 matrix, grant-time check | none | new `lib/sod.js` + grant guard |
| Governance | 17 controls, reviews, expiry, KPIs | licensing expiry only | new `lib/governance.js` + review console |
| Sample org | Apex Group (7 companies, 10 locs, 12 depts) | KOMOREBI/ABC/Northwind seed | re-seed or add Apex as a tenant |

**What already lines up well** (reuse, don't rebuild):
- Hierarchy Group > Company > Location > Department is identical.
- `V/C/E/D/A` verbs are a subset of the 8 — additive, not a rewrite.
- Scope-narrowing + department isolation already implement rules R2/R3 partially.
- The pure-lib + `scripts/verify` pattern is exactly the right home for the
  11-rule engine and the SoD matrix.

---

## 9. Suggested build stages (if we proceed to implement)

Each stage keeps `npm run verify` green before moving on.

1. **Rights model**: extend verbs to 8 (add S/X/M); no behaviour change for
   existing V/C/E/D/A. Add verify cases.
2. **Role catalogue**: grow to 19 roles with tier/category/policy metadata;
   keep existing roles as aliases so current views don't break.
3. **Module registry**: add the missing modules as data (M03/M04/M06/M11–M14/
   M21), gated by rights; stub screens where no UI exists yet.
4. **Scope model**: add S4/S7/S9/S10; generalise `resolveScope` for
   includeChild + exclusions.
5. **Assignments + union resolver**: introduce the `assignments` collection and
   `effectivePermissions` = union; migrate the single-role users to one row.
6. **Resolution rules**: maker-checker, restricted-records, cross-company,
   assigned-item access.
7. **SoD**: matrix + grant-time check + User Summary conflict flags.
8. **Governance**: review cadence, expiry/auto-flag, access-KPI report, JML.

Stages 1–4 are low-risk and additive. Stage 5 is the structural pivot
(single-role → multi-row). Stages 6–8 add the assurance layer.

---

*Source: ERM_Role_Rights_Access_Matrix.xlsx — sheets Read Me, Role Master,
Rights Matrix, Scope Model, Role-Scope Map, Assignment Patterns, SoD Matrix,
Governance Controls, Org Master. Sample company/user data in the workbook is
illustrative (Apex Group) and would be replaced with real data at
configuration time. Content paraphrased for this architecture summary.*
