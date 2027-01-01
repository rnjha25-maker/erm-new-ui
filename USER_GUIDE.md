# KOMOREBI ERM — Complete User & Feature Guide

A full reference to **every user**, what each one does, real worked examples,
and how the features connect — with diagrams. All names, roles, scopes, and
org structures below are from the live demo.

---

## PART 1 — The organization (who sits where)

The demo models two groups, three companies, five locations, and eight
departments.

```
Conglomerate Holdings Ltd.  (grp-conglomerate)
├── ABC Manufacturing Pvt. Ltd.  (co-abc)
│   ├── Mumbai Plant  (loc-mumbai)
│   │   ├── Operations   (dept-ops)
│   │   └── Finance      (dept-fin-mum)
│   └── Pune Technology Office  (loc-pune)
│       └── Information Technology  (dept-it)
├── ABC Retail India Ltd.  (co-retail)
│   ├── Delhi HQ  (loc-delhi)
│   │   ├── Retail Operations  (dept-retail-ops)
│   │   └── Human Resources    (dept-hr)
│   └── Bengaluru Distribution Centre  (loc-blr)
│       └── Logistics  (dept-logistics)
│
Northwind Group Pte Ltd  (grp-northwind)
└── Northwind Technologies Pte Ltd  (co-nwt)
    └── Singapore HQ  (loc-sg)
        └── Engineering  (dept-eng)
```

**Scope rule:** a user only sees records that fall **inside their box** in this
tree. A Super Admin sees the whole tree; a Department Head sees one department.

---

## PART 2 — Every user (all 20)

Log in with the email (the demo does not check the password — just submit).

| # | Email | Name | Role | Where they sit | What they primarily do |
|---|---|---|---|---|---|
| 1 | `ananya.iyer@komorebi.io` | Ananya Iyer | **Super Admin** | Platform (all) | Configure categories/fields, manage tenants, see everything |
| 2 | `rohan.mehta@conglomerate.co.in` | Rohan Mehta | **Group Admin** | Conglomerate group | Manage all companies/users in the group; approve |
| 3 | `devika.rao@conglomerate.co.in` | Devika Rao | **Executive / CRO** | Conglomerate group | Read dashboards across all entities; set risk appetite |
| 4 | `imran.qureshi@conglomerate.co.in` | Imran Qureshi | **Auditor** | Conglomerate group | Read-only; export reports; review audit trail |
| 5 | `priya.nair@abcmfg.co.in` | Priya Nair | **Company Admin** | ABC Mfg | Manage ABC Mfg users/locations/departments |
| 6 | `kabir.shah@abcmfg.co.in` | Kabir Shah | **Risk Manager** | ABC Mfg / Mumbai / Finance | Create & complete risk records end-to-end |
| 7 | `sunita.deshpande@abcmfg.co.in` | Sunita Deshpande | **Risk Approver** | ABC Mfg | Approve/reject submissions; escalate; no create |
| 8 | `harish.pillai@abcmfg.co.in` | Harish Pillai | **Risk Reviewer** | ABC Mfg | Read-only + comments; no create/edit |
| 9 | `meera.joshi@abcmfg.co.in` | Meera Joshi | **KRI Monitor** | ABC Mfg | KRI module + dashboard only |
| 10 | `vikram.patil@abcmfg.co.in` | Vikram Patil | **Location Head** | ABC Mfg / Mumbai | Approve location-level submissions; aggregated view |
| 11 | `farah.khan@abcmfg.co.in` | Farah Khan | **Department Head** | ABC Mfg / Mumbai / Operations | Approve dept submissions; view dept risks |
| 12 | `arjun.menon@abcmfg.co.in` | Arjun Menon | **Department Head** | ABC Mfg / Pune / IT | Approve IT dept submissions |
| 13 | `neha.kulkarni@abcmfg.co.in` | Neha Kulkarni | **Risk Analyst** | ABC Mfg / Mumbai / Operations | Create/edit risks in Operations; cannot approve |
| 14 | `siddharth.bose@abcmfg.co.in` | Siddharth Bose | **Risk Analyst** | ABC Mfg / Mumbai / Finance | Create/edit risks in Finance |
| 15 | `lakshmi.venkat@abcretail.co.in` | Lakshmi Venkat | **Company Admin** | ABC Retail / Delhi | Manage ABC Retail org & users |
| 16 | `gaurav.sethi@abcretail.co.in` | Gaurav Sethi | **Department Head** | ABC Retail / Delhi / Retail Ops | Approve retail-ops submissions |
| 17 | `tara.bhatt@abcretail.co.in` | Tara Bhatt | **Risk Analyst** | ABC Retail / Bengaluru / Logistics | Create/edit logistics risks |
| 18 | `dinesh.varma@abcretail.co.in` | Dinesh Varma | **Risk Analyst** | ABC Retail / Delhi / HR | Create/edit HR risks |
| 19 | `weilin.tan@northwind.sg` | Wei Lin Tan | **Group Admin** | Northwind group | Manage Northwind group |
| 20 | `jonas.richter@northwind.sg` | Jonas Richter | **Custom Role** | Northwind / Singapore / Engineering | Dashboard-only until granted more |

---

## PART 3 — What each role can do (the permission ladder)

Roles are ordered by privilege. Higher roles delegate to lower ones; the
"maker-checker" rule means **no one approves their own submission**.

```
Tier 0  Super Admin ........ configure platform, all data, all orgs
Tier 1  Group Admin ........ manage group orgs/users, approve
        Company Admin ...... manage one company's orgs/users, approve
        Location Head ...... approve location submissions
        Risk Approver ...... approve/reject only (no create)
Tier 2  Risk Manager ....... create + complete all ERM records in scope
        KRI Monitor ........ KRI module + dashboard
Tier 3  Risk Analyst ....... create/edit records in own department
        Department Head .... approve department submissions
Tier 4  Executive / CRO .... read dashboards, set appetite
        Auditor ............ read-only everywhere, export
Tier 5  Risk Reviewer ...... read-only + comments
        Custom Role ........ dashboard-only until granted per page
```

| Role | Create | Edit | Approve | View | Notes |
|---|---|---|---|---|---|
| Super Admin | ✅ | ✅ | ✅ | ✅ all | Also configures categories/fields |
| Group / Company Admin | ✅ | ✅ | ✅ | ✅ scope | Cannot approve own work |
| Risk Manager | ✅ | ✅ | ❌ own | ✅ scope | Completes records; approval goes to approver |
| Risk Analyst | ✅ | ✅ (own dept) | ❌ | ✅ dept | Entry-level maker |
| Location / Dept Head | ❌ | limited | ✅ (their area) | ✅ area | Checker for their area |
| Risk Approver | ❌ | ❌ | ✅ | ✅ | Pure checker |
| Risk Reviewer | ❌ | ❌ | ❌ | ✅ | Can comment |
| KRI Monitor | KRI only | KRI only | ❌ | ✅ KRI+dash | Focused on indicators |
| Executive / CRO | ❌ | ❌ | appetite only | ✅ all dash | Decision maker |
| Auditor | ❌ | ❌ | ❌ | ✅ all | Independence preserved |
| Custom | per grant | per grant | per grant | dashboard+ | Least privilege by default |

---

## PART 4 — The data flow (the heart of the system)

```
   LOGIN                 CATEGORY MANAGEMENT          DATA ENTRY                RISK DASHBOARD
┌──────────┐           ┌─────────────────────┐    ┌───────────────┐        ┌──────────────────┐
│ identity │  ───────▶ │ define the fields of │──▶ │ fill the form  │ ─────▶ │ tables + charts  │
│ + scope  │           │ each ERM category    │    │ → save record  │        │ recompute live   │
└──────────┘           └─────────────────────┘    └───────────────┘        └──────────────────┘
    Ananya                     Ananya                 Kabir / Neha              Devika / Imran
  (Super Admin)             (Super Admin)             (makers)                 (readers)
```

**The golden rule:** the dashboard stores **no typed numbers**. Every number,
bar, and row is computed from Data entry records, scoped to the viewer, and
updated the instant a record is saved. The dashboard is a *mirror* of Data entry.

---

## PART 5 — The nine ERM-lifecycle categories

Each stage is a category with its own fields and records, linked to the next
**by Risk Title**.

```
1. Risk Identification ─▶ 2. Risk Assessment ─▶ 4. Control Identification
        │                        │                        │
        │                        ▼                        ▼
        │               (inherent rating)      3. Risk Response & Treatment
        │                                                 │
        ▼                                                 ▼
5. Risk Review & Evaluation ◀───────────────── (residual rating after controls)
        │
        ▼
6. Risk & KRI ─▶ 7. KRA & KPI ─▶ 8. Risk Escalation ─▶ 9. ERM Maturity
```

| Category | Records | Feeds |
|---|---|---|
| Risk Identification | 14 | Register, Top-10, heatmap, category/department charts |
| Risk Assessment | 14 | Inherent ratings, heatmap |
| Risk Response & Treatment | 14 | Treatment status, strategy, Treatment column |
| Control Identification & Assessment | 14 | Control effectiveness |
| Risk Review & Evaluation | 14 | Residual ratings, rating & appetite |
| Risk & KRI | 14 | KRI monitoring / evaluation / appetite |
| KRA & KPI Review & Evaluation | 4 | KPI rating, periodical KPI |
| Risk Escalation | 4 | Escalation matrix |
| ERM Maturity Assessment | 6 | Maturity stepper, scorecard, overview |

---

## PART 6 — REAL WORKED EXAMPLES (per role)

### Example 1 — Risk Analyst creates a risk (Neha Kulkarni)

**Who:** Neha, Risk Analyst, ABC Mfg → Mumbai → Operations.
**Goal:** log a new operational risk.

1. Sign in `neha.kulkarni@abcmfg.co.in`.
2. Sidebar → ERM lifecycle → **Data entry** → category **Risk Identification**.
3. Click **New record**, fill:
   - Risk Title: `Warehouse fire hazard`
   - Sub Risk: `Flammable storage`, `Blocked exits`
   - Risk Source: `Internal`
   - Risk Categories: `Operational`
   - Department: `Operations` · Location: `Mumbai Plant`
   - Risk Owner: `Neha Kulkarni` · Risk Champion: `Farah Khan`
   - Risk Register Types: `Functional Level Risk` · date: today
4. **Save**. The row appears instantly in the table.
5. Because Neha is in Operations, the record is placed in
   ABC Mfg → Mumbai → Operations automatically.

**What Neha cannot do:** approve the risk. That is the checker's job (Farah or
Vikram).

---

### Example 2 — Department Head approves (Farah Khan)

**Who:** Farah, Department Head, ABC Mfg → Mumbai → Operations.
**Goal:** review and approve Neha's submission.

1. Sign in `farah.khan@abcmfg.co.in`.
2. She sees the Operations risks (including Neha's new one).
3. She reviews and **approves** the departmental submission.
4. Maker-checker holds: Farah could not approve a risk she created herself.

---

### Example 3 — Risk Manager completes the lifecycle (Kabir Shah)

**Who:** Kabir, Risk Manager, ABC Mfg.
**Goal:** take "Warehouse fire hazard" through assessment → treatment.

1. Sign in `kabir.shah@abcmfg.co.in`.
2. **Risk Assessment** → New record, Risk Title `Warehouse fire hazard`,
   Likelihood `Likely`, Financial Impact `Major` → inherent rating becomes **High**.
3. **Risk Response & Treatment** → New record, same Risk Title,
   Control Effectiveness `70-90%`, Treatment Status `On Going`.
4. Open **Risk dashboard** → the register row for "Warehouse fire hazard" now
   shows Inherent rating **High** and Treatment **Mitigate** — pulled from the
   records Kabir just entered.

This is the lifecycle linking by title: identification → assessment → treatment
all converge on one dashboard row.

---

### Example 4 — KRI Monitor tracks indicators (Meera Joshi)

**Who:** Meera, KRI Monitor, ABC Mfg.
**Goal:** watch key risk indicators.

1. Sign in `meera.joshi@abcmfg.co.in`.
2. She sees only the **KRI module** and the **dashboard** (role-restricted).
3. On the dashboard, the **KRI monitoring / evaluation / appetite** tables and
   the **KRA & KPI** tables are driven by the Risk & KRI and KRA & KPI records.
4. She cannot create risks — her job is monitoring.

---

### Example 5 — Executive / CRO reads for decisions (Devika Rao)

**Who:** Devika, Executive / CRO, group-wide.
**Goal:** understand group risk posture.

1. Sign in `devika.rao@conglomerate.co.in`.
2. She opens **Risk dashboard** and sees **all** companies aggregated.
3. She uses the **Filters** rail (company / location / department / band) to
   drill into ABC Retail vs ABC Mfg.
4. She has no Data entry rights — pure read + appetite setting.

---

### Example 6 — Auditor verifies the trail (Imran Qureshi)

**Who:** Imran, Auditor, group-wide, read-only.
**Goal:** confirm who changed what.

1. Sign in `imran.qureshi@conglomerate.co.in`.
2. He reviews the **audit log** and dashboards, read-only.
3. He can **export** reports but cannot create or edit — independence preserved.

---

### Example 7 — Super Admin changes the form itself (Ananya Iyer)

**Who:** Ananya, Super Admin.
**Goal:** add a new field that everyone then captures.

1. Sign in `ananya.iyer@komorebi.io`.
2. **Category Management** → open **Risk Response & Treatment** →
   add a Dropdown field `Risk Treatment Strategy` with options
   `Accept / Avoid / Mitigate / Transfer`.
3. Immediately, the Data entry form for that category offers the new field, and
   the "all fields" dashboard table for Treatment gains a new column.

This shows the system is **configuration-driven**: change the category, and the
forms, tables, and dashboard follow — no code change.

---

## PART 7 — Feature map (what to click, what it does)

```
Sidebar
├── Risk dashboard ........ all tables + charts (mirror of Data entry)
│     ├── Filters rail ..... company / location / department / category / band
│     ├── Risk register .... every Risk Identification field + rating + treatment
│     ├── Top-10 risks ..... highest scored
│     ├── Heatmap .......... likelihood × impact
│     ├── KRI tables ....... monitoring / evaluation / appetite
│     ├── KRA & KPI ........ performance vs threshold
│     ├── Escalation ....... priority bands
│     ├── Maturity ......... stepper + scorecard
│     └── "All fields" ..... complete record set per category
│
├── ERM lifecycle
│     └── Data entry ....... pick a category → form → records table
│
├── Category Management .... define categories & fields (Super Admin)
├── Access / Hierarchy ..... org tree + role access
└── Audit ................. who did what
```

---

## PART 8 — The real-time loop in one picture

```
  Neha saves "Warehouse fire hazard"
                │
                ▼
   catrec-3915 gains one record
                │
   ┌────────────┼─────────────────────────────┐
   ▼            ▼                               ▼
 Register    Risk-by-category donut        Heatmap cell
 +1 row      Operational slice grows       new point at L×I
                │
                ▼
   Devika (CRO) opens dashboard → sees the new risk immediately
```

**Takeaway:** every user plays a part in one connected loop — analysts and
managers *enter* data, heads and approvers *check* it, executives and auditors
*read* it, and the Super Admin *shapes* what gets captured. The dashboard is
always a live reflection of what everyone has entered.
