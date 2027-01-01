# KOMOREBI ERM — End-to-End Walkthrough (Real-Time Example)

This guide shows the **complete flow**: how a user signs in, configures a
category, enters a record, and sees that exact record drive the Risk dashboard
tables and charts **in real time**. Every name, field, and value below is from
the live demo, so you can follow along click-by-click.

---

## 1. The big picture — how data flows

```
┌────────────┐     ┌──────────────────────┐     ┌───────────────┐     ┌────────────────────────┐
│   LOGIN    │ ──▶ │  CATEGORY MANAGEMENT │ ──▶ │  DATA ENTRY   │ ──▶ │     RISK DASHBOARD      │
│ (identity, │     │  (define the fields  │     │ (fill the form│     │ (tables + charts update │
│  scope,    │     │   of each ERM-       │     │  → record is  │     │  the instant a record   │
│  rights)   │     │   lifecycle category)│     │  saved)       │     │  is saved)              │
└────────────┘     └──────────────────────┘     └───────────────┘     └────────────────────────┘
       │                      │                         │                          │
   who you are          what to capture           the actual data          what it means
```

**Key idea:** the dashboard holds **no hand-typed numbers**. Every table and
chart is computed from the records users create in **Data entry**. Change a
record → the dashboard changes on the next render. This is the "real-time" loop.

---

## 2. Who logs in (identities & what they can do)

Sign in at the login screen with any of these demo accounts (password is not
checked in the demo — just enter the email and submit):

| Email | Person | Role | Scope they see |
|---|---|---|---|
| `ananya.iyer@komorebi.io` | Ananya Iyer | **Super Admin** | Everything, all organizations |
| `rohan.mehta@conglomerate.co.in` | Rohan Mehta | Group Admin | The whole group |
| `devika.rao@conglomerate.co.in` | Devika Rao | Executive / CRO | Group, read-heavy |
| `priya.nair@abcmfg.co.in` | Priya Nair | Company Admin | ABC Manufacturing only |
| `kabir.shah@abcmfg.co.in` | Kabir Shah | Risk Manager | ABC Mfg — creates risks |
| `sunita.deshpande@abcmfg.co.in` | Sunita Deshpande | Risk Approver | ABC Mfg — approves |
| `harish.pillai@abcmfg.co.in` | Harish Pillai | Risk Reviewer | ABC Mfg — reviews |
| `imran.qureshi@conglomerate.co.in` | Imran Qureshi | Auditor | Read-only audit trail |

**Scope matters:** what a user sees in Data entry and the dashboard is filtered
to their place in the hierarchy. A Super Admin sees all records; a company user
sees only records placed in their company / location / department.

---

## 3. The ERM lifecycle — the nine categories

"Category Management" defines **what** each stage of the ERM lifecycle captures.
These nine categories ship pre-configured, each already holding demo records:

| # | Category | What it captures | Feeds these dashboard widgets |
|---|---|---|---|
| 1 | **Risk Identification** | The risk itself: title, sub risks, source, owner, where it sits | Risk register, Top-10, heatmap, by-category/department charts |
| 2 | **Risk Assessment** | Likelihood, financial impact, inherent rating | Inherent ratings, heatmap, VaR context |
| 3 | **Risk Response & Treatment** | Controls, effectiveness %, treatment status | Treatment plan status, Treatment column, strategy pie |
| 4 | **Control Identification & Assessment** | Control titles, design/operating strength | Control effectiveness chart |
| 5 | **Risk Review & Evaluation** | Revised likelihood/impact after controls | Residual ratings, rating & appetite table |
| 6 | **Risk & KRI** | Key Risk Indicators + thresholds | KRI monitoring / evaluation / appetite tables |
| 7 | **KRA & KPI Review & Evaluation** | KPI performance vs threshold | KRA & KPI evaluation, periodical KPI |
| 8 | **Risk Escalation** | Priority bands, escalation response | Risk escalation matrix |
| 9 | **ERM Maturity Assessment** | Maturity marks per area | Maturity stepper, scorecard, functional overview |

Each category also has an **"all fields" table** on the dashboard, so the
complete record set for every category is always visible.

---

## 4. REAL-TIME WORKED EXAMPLE

Follow this exactly to watch one record travel the whole system.

### Step A — Sign in as the Risk Manager

1. Open the app.
2. Enter `kabir.shah@abcmfg.co.in` and submit.
3. You land scoped to **ABC Manufacturing**.

### Step B — Open Data entry → Risk Identification

1. In the left sidebar, under **ERM lifecycle**, click **Data entry**.
2. In the category rail, pick **Risk Identification**.
3. You see a table of existing risks (14 demo records) and a **New record** button.

### Step C — Create a new risk

Click **New record** and fill the generated form. The form fields come straight
from the category definition — Risk Identification has these:

| Field | Type | Example value to type |
|---|---|---|
| Risk Title | text | `Warehouse fire hazard` |
| Sub Risk | text / multi | `Flammable storage`, `Blocked exits` |
| Risk Source | text | `Internal` |
| Risk Categories | dropdown | `Operational` |
| Risk Sub Categories | text | `Facilities` |
| Risk Factor | text | `Inadequate fire suppression` |
| Department | dropdown (live) | pick a real department, e.g. `Operations` |
| Business Segment | dropdown | pick one |
| Business Vertical | dropdown | pick one |
| Location | dropdown (live) | `Mumbai Plant` |
| Risk Owner | dropdown (live users) | `Kabir Shah` |
| Risk Champion | dropdown (live users) | `Harish Pillai` |
| Risk Register Types | dropdown | `Functional Level Risk` |
| Risk Creation Date | date | today |

> **Why dropdowns differ:** fields like *Risk Categories* use a fixed list;
> fields like *Department / Location / Risk Owner / Champion* are **live
> pickers** — they list the real organizations and users in the system, so the
> data is always current.

Click **Save**.

### Step D — See it instantly in the table

The new "Warehouse fire hazard" row appears **immediately** in the Risk
Identification table (now 15 records). The record count badge on the category
rail ticks up too.

### Step E — See it drive the Risk dashboard — in real time

1. In the sidebar, open **Risk dashboard**.
2. Observe — all of these now include your new risk, with **no extra steps**:
   - **Risk register** table: a new row "Warehouse fire hazard" with every field
     you entered (owner, department, location resolved to names), plus a derived
     **Inherent rating** band and **Treatment** strategy.
   - **Total risk count** chip increases.
   - **Risk by category** donut: the `Operational` slice grows.
   - **Risk by department** chart: `Operations` bar grows.
   - **Heatmap**: a new cell/point appears at its likelihood × impact position.
   - **"Risk Identification — all fields"** table: full row with all 14 fields.

That is the real-time loop: **Data entry record → dashboard, instantly.**

---

## 5. The full lifecycle for ONE risk (how the stages connect)

The stages link together **by risk title**, so one risk flows across categories:

```
Risk Identification         "Warehouse fire hazard"  (owner, location, source…)
          │  (same title)
          ▼
Risk Assessment             likelihood = Likely, impact = Major  → Inherent = High
          │
          ▼
Control Identification      control "Sprinkler upgrade", design/operating strength
          │
          ▼
Risk Response & Treatment   control effectiveness 70-90%, status "On Going"
          │                 → dashboard shows Treatment = "Mitigate"
          ▼
Risk Review & Evaluation    revised likelihood/impact after controls → Residual rating
          │
          ▼
Risk & KRI / KRA & KPI      indicators + thresholds tracked over time
          │
          ▼
Risk Escalation             if band = Very High, escalation response kicks in
```

To see this yourself, create matching records (same **Risk Title**) in Risk
Assessment and Risk Response & Treatment. The dashboard's Inherent rating,
Residual rating, and Treatment columns for that risk will all populate from
those linked records.

---

## 6. How "real-time" actually works (under the hood)

- Each category's records are stored in a per-category collection
  (`catrec-3915` for Risk Identification, `catrec-3784` for Treatment, etc.).
- The dashboard reads those collections through **normalizers** that reshape raw
  records into the chart/table shapes, then **scopes** them to the signed-in
  user and applies the dashboard filter bar.
- Because the dashboard derives everything on render, saving a record and
  navigating to the dashboard reflects the change immediately — no sync, no
  rebuild.
- Relation fields (owner, department, location) store an **id**; the dashboard
  resolves each id to the current **name** at display time, so renaming a
  department or user updates everywhere.

---

## 7. Try these variations to understand the feature

1. **Scope test:** sign in as `kabir.shah@abcmfg.co.in` vs
   `ananya.iyer@komorebi.io`. The Super Admin sees more records than the
   company-scoped Risk Manager.
2. **Filter test:** on the dashboard, use the left **Filters** rail (company /
   location / department / category / band). Every table and chart narrows live.
3. **Treatment link test:** add a Risk Response & Treatment record with the same
   Risk Title as an existing risk → the Risk register's **Treatment** column for
   that risk changes from "—" to a strategy (Mitigate / Accept / Transfer / Avoid).
4. **Delete test:** delete a Data entry record → it disappears from the table
   and the dashboard counts/charts drop accordingly.
5. **Category edit test (Super Admin):** in Category Management, add a new field
   to a category → the Data entry form for that category immediately offers the
   new field, and the "all fields" dashboard table gains a new column.

---

## 8. One-line summary for each role

- **Super Admin (Ananya):** configures categories/fields, sees everything.
- **Company/Group Admin:** manages their org's records and users.
- **Risk Manager (Kabir):** creates and maintains risks via Data entry.
- **Risk Approver / Reviewer:** approve and review what managers submit.
- **Executive / CRO:** reads dashboards for decisions.
- **Auditor:** read-only trail of who changed what.

> **Remember:** the dashboard is a *mirror* of Data entry. If a number looks
> wrong, fix the underlying record in Data entry — the dashboard follows.
