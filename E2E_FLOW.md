# KOMOREBI ERM — End-to-End Real-Time Flow

One continuous story that follows a **single risk** from the moment it is typed
to the moment the CRO sees it on the dashboard — tracing every screen, every
actor, and what happens behind the scenes **in real time**.

Scenario: a fire-safety risk at the Mumbai plant travels the full ERM lifecycle.

---

## The cast (real demo accounts)

| Step | Actor | Email | Role |
|---|---|---|---|
| Configure | Ananya Iyer | `ananya.iyer@komorebi.io` | Super Admin |
| Create | Neha Kulkarni | `neha.kulkarni@abcmfg.co.in` | Risk Analyst (Mumbai · Operations) |
| Approve | Farah Khan | `farah.khan@abcmfg.co.in` | Department Head (Operations) |
| Assess + treat | Kabir Shah | `kabir.shah@abcmfg.co.in` | Risk Manager (ABC Mfg) |
| Monitor | Meera Joshi | `meera.joshi@abcmfg.co.in` | KRI Monitor |
| Decide | Devika Rao | `devika.rao@conglomerate.co.in` | Executive / CRO |
| Audit | Imran Qureshi | `imran.qureshi@conglomerate.co.in` | Auditor |

---

## The whole journey at a glance

```
   T0            T1              T2             T3              T4            T5           T6
 ┌──────┐    ┌─────────┐     ┌─────────┐    ┌──────────┐    ┌────────┐   ┌────────┐   ┌───────┐
 │ Super│    │ Analyst │     │  Dept   │    │   Risk    │    │  KRI   │   │  CRO   │   │Auditor│
 │ Admin│──▶ │ creates │ ──▶ │  Head   │──▶ │  Manager  │──▶ │Monitor │──▶│ reads  │──▶│ checks│
 │config│    │  risk   │     │approves │    │assess+treat│    │watches │   │+decides│   │ trail │
 └──────┘    └─────────┘     └─────────┘    └──────────┘    └────────┘   └────────┘   └───────┘
     │            │               │               │              │            │           │
 category      catrec-3915     approval        catrec-4843    catrec-9372   dashboard   auditLog
 + fields      +1 record       status set      + catrec-3784  readings      recomputes  entries
     │            │               │               │              │            │
     └────────────┴───────────────┴───────────────┴──────────────┴────────────┘
                        every save writes a record; the dashboard
                        recomputes from those records on next render
```

---

## T0 — Super Admin configures what to capture

**Who:** Ananya (Super Admin). **Screen:** System → **Category management**.

1. Sign in `ananya.iyer@komorebi.io`.
2. Open **Category management**. The nine ERM-lifecycle categories are listed.
3. Open **Risk Identification**. Its fields define the form everyone will fill:
   Risk Title, Sub Risk, Risk Source, Risk Categories, Department, Location,
   Risk Owner, Risk Champion, Risk Register Types, Risk Creation Date, …
4. (Optional) add a field — e.g. a `Risk Treatment Strategy` dropdown on the
   Treatment category. The instant it is saved, the Data entry form and the
   dashboard "all fields" table for that category gain the new field.

> **Real-time fact:** forms are generated from the category. Change the
> category → the form and dashboard columns change with no code change.

---

## T1 — Risk Analyst creates the risk

**Who:** Neha (Risk Analyst · Mumbai · Operations).
**Screen:** ERM lifecycle → **Data entry** → **Risk Identification**.

1. Sign in `neha.kulkarni@abcmfg.co.in`.
2. Sidebar → **Data entry** → pick **Risk Identification** in the rail.
3. Click **New record** and fill:

   | Field | Value |
   |---|---|
   | Risk Title | `Warehouse fire hazard` |
   | Sub Risk | `Flammable storage`, `Blocked exits` |
   | Risk Source | `Internal` |
   | Risk Categories | `Operational` |
   | Department | `Operations` |
   | Location | `Mumbai Plant` |
   | Risk Owner | `Neha Kulkarni` |
   | Risk Champion | `Farah Khan` |
   | Risk Register Types | `Functional Level Risk` |
   | Risk Creation Date | today |

4. Click **Save**.

**What happens the instant Save is clicked:**

```
Save ─▶ create(module, values)
         ├─ nextId(db,'catrec-3915','risk')      → new id, e.g. risk-015
         ├─ attach scope: group=Conglomerate, company=ABC Mfg,
         │                 location=Mumbai, department=Operations
         ├─ insertRecord(db,'catrec-3915', record)  → stored
         └─ audit('create', 'catrec-3915', id)       → audit log entry
```

The new row appears **immediately** in the Risk Identification table, and the
category's record-count badge ticks up. No reload.

> **Scope note:** because Neha sits in Operations, the record is auto-placed in
> ABC Mfg → Mumbai → Operations. Only people whose scope covers that box will
> see it.

---

## T2 — Department Head approves

**Who:** Farah (Department Head · Operations). **Screen:** Governance →
**Approval inbox** (and Data entry to view).

1. Sign in `farah.khan@abcmfg.co.in`.
2. She sees Operations risks, including Neha's `Warehouse fire hazard`.
3. She reviews and **approves** the departmental submission; status updates.

> **Maker-checker:** Farah could approve this because Neha created it. Farah
> cannot approve a risk she created herself — a different checker must.

---

## T3 — Risk Manager assesses and treats (lifecycle links by title)

**Who:** Kabir (Risk Manager · ABC Mfg). **Screens:** Data entry →
**Risk Assessment**, then **Risk Response & Treatment**.

1. Sign in `kabir.shah@abcmfg.co.in`.
2. **Risk Assessment** → New record, **Risk Title `Warehouse fire hazard`**:
   - Likelihood `Likely`, Financial Impact `Major`
   - → stored in `catrec-4843`; the system reads Likely×Major = **Inherent High**.
3. **Risk Response & Treatment** → New record, same **Risk Title**:
   - Control Effectiveness `70-90%`, Treatment Status `On Going`
   - → stored in `catrec-3784`; the system derives strategy **Mitigate**.

**How the stages connect:** all three records share the Risk Title
`Warehouse fire hazard`. The dashboard joins them by title into one register row.

```
catrec-3915 (identification)  ─┐
catrec-4843 (assessment)       ├── joined by Risk Title ──▶ one dashboard row
catrec-3784 (treatment)       ─┘        "Warehouse fire hazard"
```

---

## T4 — The dashboard updates in real time

**Who:** anyone with dashboard access. **Screen:** **Risk dashboard**.

Open the dashboard and the new risk is already everywhere — no extra step:

```
                 "Warehouse fire hazard" now in catrec-3915/4843/3784
                                   │
     ┌───────────────┬────────────┼───────────────┬────────────────┐
     ▼               ▼            ▼                ▼                ▼
 Risk register   Total count   Risk-by-category   Heatmap        Treatment
 +1 row with     chip +1       Operational        new point at   column shows
 all fields +                  slice grows        Likely×Major   "Mitigate"
 Inherent=High                                    (High zone)
     │
     ▼
 "Risk Identification — all fields" table: full row, owner/dept/location
  resolved to names (Neha Kulkarni / Operations / Mumbai Plant)
```

**Why it is instant:** the dashboard stores no numbers. On render it reads the
`catrec-*` collections, reshapes them (normalizers), scopes them to the viewer,
applies the Filters rail, and draws. Saving a record + opening the dashboard =
the change is already reflected.

---

## T5 — KRI Monitor and CRO consume it

**KRI Monitor — Meera** (`meera.joshi@abcmfg.co.in`): sees the KRI module and
dashboard only. The **KRI monitoring / evaluation / appetite** and **KRA & KPI**
tables are driven by the Risk & KRI (`catrec-9372`) and KRA & KPI
(`catrec-55347`) records, tracked over time.

**Executive / CRO — Devika** (`devika.rao@conglomerate.co.in`): opens the
dashboard group-wide, sees ABC Mfg + ABC Retail aggregated, and uses the
**Filters** rail (company / location / department / band) to drill in. The new
fire-hazard risk is counted in the Mumbai / Operations / High-band figures.

```
Devika picks Company = ABC Mfg, Location = Mumbai, Band = High
            │
            ▼
every table + chart narrows live to just those risks — including
"Warehouse fire hazard"
```

---

## T6 — Auditor verifies the trail

**Who:** Imran (Auditor, read-only). **Screen:** Governance → **Audit log**.

Each save wrote an audit entry. Imran sees who created/updated/approved the
record and when, read-only, and can export — independence preserved.

```
auditLog (newest first)
  create  catrec-3915  risk-015  by Neha Kulkarni   @ T1
  approve approval     ...       by Farah Khan      @ T2
  create  catrec-4843  ...       by Kabir Shah      @ T3
  create  catrec-3784  ...       by Kabir Shah      @ T3
```

---

## The real-time loop (one sentence per layer)

```
  UI (form)         user types + clicks Save
      │
  Context           create(module, values) — adds scope + audit
      │
  Store (db)        insertRecord → db['catrec-3915'] gains the record
      │
  Normalizers       raw record reshaped into chart/table shape
      │
  Scope + filters   trimmed to the viewer and the Filters rail
      │
  Dashboard         tables + charts drawn from the result — live
```

**Bottom line:** data enters once (Data entry), flows through storage and
scoping, and surfaces everywhere relevant on the dashboard the moment it is
saved. Each role touches the same single loop — Super Admin shapes it, analysts
and managers feed it, heads and approvers gate it, executives and auditors read
it.

---

## Try it yourself (5-minute live run)

1. `neha.kulkarni@abcmfg.co.in` → Data entry → Risk Identification → create
   `Warehouse fire hazard`. Watch the table add a row.
2. Open **Risk dashboard** → find the new row in the Risk register; note the
   Total chip and Operational donut slice went up.
3. `kabir.shah@abcmfg.co.in` → add Risk Assessment + Treatment with the **same
   title** → reopen the dashboard → that row now shows Inherent **High** and
   Treatment **Mitigate**.
4. On the dashboard, set the **Filters** rail to Mumbai / High → everything
   narrows live.
5. `imran.qureshi@conglomerate.co.in` → Audit log → see the entries your saves
   created.
```
