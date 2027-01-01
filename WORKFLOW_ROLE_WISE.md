# Role-wise Workflow (Escalation tak) + Graph Kaise Chalta Hai — Hindi

Yeh ek file mein do cheezein hain:

- **PART A** — poora ERM workflow, **setup se Escalation tak**, har user role ke
  hisaab se: kaun kya karta hai, kis order mein, aur kya access milta hai.
- **PART B** — dashboard ke **har graph ka data kahan se aata hai** aur kaise
  banta hai (formula + source), taaki aap samjha sako "graph kaise chalega".

> Sab kuch app ke asli code se verify kiya hua hai (roles, permissions, catrec
> collections, formulas). Login demo mein password ignore hota hai.

---

## PART A — Role-wise Workflow (Setup → Escalation)

### A.0 — Pehle poora picture (ek line mein)

```
SETUP            →  ENTRY (lifecycle)             →  GOVERN        →  READ
Super/Co. Admin     Analyst / Manager / KRI Monitor   Head/Approver    CRO/Auditor
(org+users+cat)     Identify→Assess→Control→Treat     approve/reject   dashboard
                    →Review→KRI→KPI→Escalation                          + audit
```

**Golden rule:** pehle **org + users** bante hain (Admin), phir uske andar
**risk** banta hai (Analyst/Manager), har agla stage **Risk Title** se judta
hai, aur **jisne banaya woh approve nahi kar sakta** (maker-checker).

---

### A.1 — 13 roles, scope aur access (asli matrix se)

Har role ka ek **scope** (kitna data dikhega) aur **page rights** hote hain.
Rights letters: **V**=View, **C**=Create, **E**=Edit, **D**=Delete,
**A**=Approve. (Code: `src/lib/rram.js`.)

| Role | Login (demo) | Scope (data boundary) | ERM lifecycle par rights | Approve? |
|---|---|---|---|---|
| **Super Admin** | `ananya.iyer@komorebi.io` | Saari entities | Full (VCEDA) + category/field banana | ✅ |
| **Group Admin** | `rohan.mehta@conglomerate.co.in` | Poora group | Full (lifecycle) | ✅ (apna nahi) |
| **Executive / CRO** | `devika.rao@conglomerate.co.in` | Poora group | Sirf View (data entry nahi) | ❌ (sirf appetite) |
| **Company Admin** | `priya.nair@abcmfg.co.in` | Apni company | View/Create/Edit (VCE) | ✅ (approval-workflow VA) |
| **Risk Manager** | `kabir.shah@abcmfg.co.in` | Apni company | Full lifecycle (VCEDSAXM) | ✅ (apna nahi) |
| **Location Head** | `vikram.patil@abcmfg.co.in` | Apni location | Mostly View; review/approve VA | ✅ (location) |
| **Risk Approver** | `sunita.deshpande@abcmfg.co.in` | Apni company | View + Approve (banana NAHI) | ✅ |
| **Risk Reviewer** | `harish.pillai@abcmfg.co.in` | Apni company | Read-only + comment | ❌ (review VA only) |
| **Department Head** | `farah.khan@abcmfg.co.in` | Apna department (strict) | VCE; review/approve VA | ✅ (dept) |
| **Risk Analyst** | `neha.kulkarni@abcmfg.co.in` | Apna department | View/Create/Edit (VCE) | ❌ |
| **KRI Monitor** | `meera.joshi@abcmfg.co.in` | Apni company | **Sirf KRI + Dashboard** | ❌ |
| **Auditor** | `imran.qureshi@conglomerate.co.in` | Poora group | Read-only sab + export | ❌ |
| **Custom Role** | (admin-defined) | Company (default) | Shuru mein dashboard-only | — |

**Scope ka matlab:** Mumbai ka Analyst Pune ka data nahi dekhta. Role jitna
upar, utna zyada data (Super Admin = sab, Dept Head = sirf apna dept).

**Sidebar bhi role ke hisaab se chhota/bada hota hai** — jis page ka
permission nahi, woh sidebar se **gayab** ho jaata hai (greyed nahi, hata diya
jaata hai). (Code: `src/lib/navigation.js` → `visibleNav`/`pruneNav`.)

---

### A.2 — ERM lifecycle ke stages (asli categories)

Data entry ek hi screen hai, par andar 9 categories (rail se chuno). Har
category ki apni DB collection (`catrec-<id>`) hai:

| # | Stage (category) | Collection | Mukhya kaam |
|---|---|---|---|
| 1 | Risk Identification | `catrec-3915` | Risk khud banao (Title + Sub Risk) |
| 2 | Risk Assessment | `catrec-4843` | Likelihood/Velocity/5 Impacts → rating |
| 3 | Control Identification & Assessment | `catrec-3731` | Control + effectiveness |
| 4 | Risk Response & Treatment | `catrec-3784` | Treatment status, control % |
| 5 | Risk Review & Evaluation | `catrec-20565` | Revised rating (residual) + appetite |
| 6 | Risk & KRI | `catrec-9372` | KRI + thresholds (appetite/tolerance) |
| 7 | KRA & KPI | `catrec-55347` | KPI vs target |
| 8 | **Risk Escalation** | `catrec-55482` | Priority, escalation required, action |
| 9 | ERM Maturity | `catrec-4638` | 9 parameters, maturity level |

---

### A.3 — Step by step, role ke saath (Escalation tak)

#### STEP 1 — Super Admin: setup
- **Kaun:** Super Admin (`ananya.iyer@komorebi.io`)
- **Kaam:** Org hierarchy (Group→Company→Location→Dept), Users+Roles, aur
  **Category Management** (categories/fields). Form yahin se bante hain.
- **Access:** sab kuch. Yeh zameen taiyaar karta hai.

#### STEP 2 — Analyst: Risk Identification (`catrec-3915`)
- **Kaun:** Risk Analyst (`neha.kulkarni@abcmfg.co.in`) — Create/Edit
- **Kaise:** Data entry → Risk Identification → New → Risk Title +
  **Sub Risk khud add** (type+Enter) + Source + Category + Department/Location/Owner → Save.
- **Real-time:** register +1 row, Total +1, category donut update.

#### STEP 3 — Analyst/Manager: Risk Assessment (`catrec-4843`)
- **Kaun:** Analyst ya Risk Manager (`kabir.shah@abcmfg.co.in`)
- **Kaise:** Risk Title = **Step 2 ke risks ka dropdown** → Sub Risk auto →
  Likelihood + Velocity + 5 Impacts (Qual/Quant toggle) → Save.
- **Yahan rating banta hai** (formula PART B mein).

#### STEP 4 — Risk Manager: Control (`catrec-3731`)
- **Kaise:** Risk chuno → Control Title + Control Effectiveness % → Save.
- **Real-time:** control effectiveness chart.

#### STEP 5 — Risk Manager: Treatment (`catrec-3784`)
- **Kaise:** Risk chuno → Treatment Status + Control % → Save.
- **Real-time:** register ka Treatment column, treatment status chart.

#### STEP 6 — Risk Manager/Reviewer: Review (`catrec-20565`)
- **Kaise:** Risk chuno → Revised Likelihood/Velocity/Impacts → Residual rating.
- **Yahan Risk Appetite / Tolerance Status** bhi set hota hai (appetite table).

#### STEP 7 — KRI Monitor: Risk & KRI (`catrec-9372`)
- **Kaun:** KRI Monitor (`meera.joshi@abcmfg.co.in`) — **sirf KRI + dashboard**
- **Kaise:** KRI banao + appetite/tolerance range + evaluation frequency.
- **Breach logic:** actual value threshold cross kare → Green/Amber/Red.

#### STEP 8 — Manager/Monitor: KRA & KPI (`catrec-55347`)
- **Kaise:** KPI + target + Q1–Q4 → KRA rating.

#### STEP 9 — ESCALATION (`catrec-55482`) ← yahan tak le jaana hai
- **Kaun:** Risk Manager / Approver (Approver "can escalate").
- **Fields (asli):** Priority, Description, **Escalation Required** (Yes/No),
  Assigned to Primary Responsible, Reporting Manager, Suggested Action,
  **Escalation Resolution Period** (Immediate / Within 48 Hours / Within 1 Week),
  Alert/Reminder, Status, Remarks.
- **Kab trigger hota hai (motive):**
  - Risk **Critical/High priority** band mein aata hai, ya
  - KRI reading **Red** (breach) ho jaati hai, ya
  - Approval **overdue** (SLA cross).
- **Kaam:** us risk ko upar (Reporting Manager / CRO) tak le jaana ek
  resolution period aur suggested action ke saath.
- **Dashboard par:** **Risk Escalation Matrix** widget — har priority band ka
  top risk, escalation response (Critical/High/Medium = Yes), aur
  "Risk level → Consequence → Action" definitions table.

#### STEP 10 — Head/Approver: Approve (maker-checker)
- **Kaun:** Dept Head / Location Head / Risk Approver.
- **Rule (asli code):** jisne record banaya (maker) woh use **approve nahi kar
  sakta** — doosra checker karega. (`canOnRecord`: verb "A" + isMaker → false.)
- **SoD:** kuch role saath nahi ho sakte (jaise Auditor + Owner) — independence.

#### STEP 11 — CRO: Dashboard dekho / decide
- **Kaun:** CRO (`devika.rao@…`) — poora group, sirf View.
- **Kaise:** Filters (company/location/department/band) se drill; Inherent/
  Residual toggle.

#### STEP 12 — Auditor: Audit log
- **Kaun:** Auditor (`imran.qureshi@…`) — har create/update/approve ka trail.

---

### A.4 — Ek risk ka poora safar (roles ek saath)

```
Super Admin  → org + users + categories banata        (SETUP)
    ↓
Analyst      → Risk Identification (catrec-3915)       risk banta hai
    ↓
Analyst/Mgr  → Risk Assessment (catrec-4843)           rating banta hai
    ↓
Risk Manager → Control (3731) → Treatment (3784) → Review (20565)
    ↓
KRI Monitor  → Risk & KRI (9372) → KRA/KPI (55347)     indicators track
    ↓
Manager/Appr → Escalation (catrec-55482)               Red/Critical → upar bhejo
    ↓
Head/Approver→ Approval inbox (approve/reject)          maker-checker
    ↓
CRO          → Dashboard (filters + Inherent/Residual)  decision
    ↓
Auditor      → Audit log                                kisne kya kiya
```

---

## PART B — Dashboard Graph Kaise Chalta Hai (Data + Formula)

**Sabse badi baat:** Dashboard koi number **store nahi** karta. Har render par
woh `catrec-*` records ko padhta hai, unhe reshape (normalizers) karta hai,
scope + filters lagata hai, aur graph banata hai. Isliye jo bharoge, turant
dikh jaata hai.

**Data kahan se aata hai (normalizers, `src/lib/dynamicModule.js`):**
- `dynamicRisks(db)` — Risk Identification (3915) + Assessment (4843) + Review
  (20565) ko **Risk Title se jod** ke ek risk object banata hai.
- `dynamicTreatments(db)` — Treatment (3784) → status + strategy.
- `dynamicKris(db)` + `dynamicKriReadings(db)` — KRI (9372) + monthly readings.
- `dynamicControlAssessments(db)` — Control (3731) → design/operating score.
- `dynamicMaturity(db)` — Maturity (4638) → 6 dimensions.

Agar koi dynamic record nahi hai, toh dashboard seeded dummy par fall back
karta hai.

---

### B.1 — Scoring formula (yeh har rating graph chalati hai)

Do alag scales hain (`src/lib/risk.js`):

**Scale A — Risk Rating Score (register + prioritisation + escalation band):**
```
Gross Impact Score = 5 impacts ka sum                → 5..25
Rating Score       = (Likelihood + Velocity) × Gross → 10..250
Band: ≥201 Critical · ≥151 High · ≥101 Medium · ≥51 Low · else Very Low
```
(Dynamic form mein sirf 1 impact ho toh woh × 5 kar ke 5..25 band mein laaya
jaata hai.)

**Scale B — Heatmap Score (sirf heatmap):**
```
Score = Likelihood (1..5) × Impact (1..5)            → 1..25
Band: ≥20 Critical · ≥15 High · ≥8 Medium · ≥4 Low · else Very Low
```

Residual (controls ke baad) = wahi formula, par **revised** likelihood/
velocity/impacts se (Review stage, catrec-20565).

---

### B.2 — Har widget: data source + kaise banta hai

| Widget | Data source | Kaise banta hai (compute) |
|---|---|---|
| **Risk register** (table) | `dynamicRisks` | Har risk ki row; Inherent + Residual = Scale A band |
| **Risk level summary** (counts) | risks | Har band (Critical/High/…) mein kitne risk — `bandCounts` |
| **Risk Heat Map** (5×5) | risks | Likelihood × Impact cell par count — `heatMatrix` (Scale B) |
| **Scatter heatmap** | risks + assessments | Har risk ek dot (impact, likelihood), rang = velocity |
| **Risk by category** (donut) | risks | Category-wise count (Operational/Financial/…) |
| **Risk by source** (pie) | risks | Internal vs External count |
| **Risk by department** (bars) | risks + departments | Dept-wise count (top 8) |
| **Department exposure** (stacked) | risks | Dept × rating band (Low/Med/High/Critical) |
| **Top 10 risks** | risks | Inherent score se sort, top 10 — `topRisks` |
| **Risk trend** (line) | risks | `identifiedOn` date se cumulative count per month |
| **Rating-wise status** (stacked) | risks | Band × Open/In Progress/Closed (status se map) |
| **Ratings by location/group/category/owner/function/level** | risks + org | Entity × rating band stacked bars |
| **Treatment plan status** | `dynamicTreatments` | Not Started/In Progress/Completed/Overdue count |
| **Control effectiveness** | `dynamicControlAssessments` | Effectiveness % → lookup (90-100→95, 70-90→80, 50-70→60, 0-50→25) |
| **Function-wise compliance** | treatments + departments | Timely/Pending/Late buckets per dept |
| **KRI monitoring** (table) | `dynamicKris` + readings | Status Green/Amber/Red — `kriStatus` (direction-aware) |
| **Target vs actual** (line) | KRI readings | Actual vs amber-threshold target per period |
| **Reporting frequency** (bars) | KRIs | Daily/Weekly/Monthly/… count |
| **Risk Escalation Matrix** | risks (per band) | Har priority band ka top risk + escalation response (Critical/High/Medium = Yes) + definitions table |
| **Risk movement summary** | risks | Risk ID/title/sub + rating pill |
| **ERM maturity** (scorecard/stepper) | `dynamicMaturity` | 6 dimensions, Marks Achieved → level 1–5 → % → Nascent…Advanced |
| **Overdue items** | treatments + approvals | Status "Overdue" wale items |
| **My actions** | treatments | Jo tumhare naam (ownerId) + not Completed |

**KRI breach kaise decide hota hai (`kriStatus`, direction-aware):**
```
"Above threshold" KRI → actual ≥ Red = Red; ≥ Amber = Amber; warna Green
"Below threshold" KRI → actual ≤ Red = Red; ≤ Amber = Amber; warna Green
```
Red/Amber hone par woh KRI "breaches" list mein aata hai → **escalation**
trigger ka ek source.

---

### B.3 — Filters aur toggle (sab graphs ek saath chalte hain)

- **Left filter rail** (§7.2): company / location / department / category /
  band chuno → **har** graph+table ek saath narrow hota hai (shared filters).
- **Inherent / Residual toggle:** sab rating-based graph pehle (gross) ya baad
  (residual, controls ke baad) ka rating dikhane lagte hain.
- **Scope:** jo bhi dikhta hai woh pehle aapke role ke scope se cut hota hai —
  Dept Head ko sirf apna dept, CRO ko poora group.

---

## Yaad rakhne wali baatein (summary)

1. **Order:** org+users → identify → assess → control → treat → review → KRI →
   KPI → **escalation** → approve → dashboard → audit.
2. **Role = kaam + scope.** Analyst banata, Head approve karta, CRO/Auditor
   dekhte; sabko sirf apne scope ka data.
3. **Escalation** = Critical/High risk ya **Red KRI** ya overdue approval ko
   Reporting Manager/CRO tak le jaana (catrec-55482) ek resolution period ke saath.
4. **Graph store nahi hota** — records se live banta hai; formula Scale A
   (rating) + Scale B (heatmap); filters + Inherent/Residual sab par asar.
5. **Maker-checker:** jisne banaya woh approve nahi kar sakta.
