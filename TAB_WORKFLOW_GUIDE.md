# Har Tab Ka User Workflow (Hindi) — Create, Review, Approve, Graphs

Sidebar ki har tab ka poora workflow: kaun use karta hai, kya karta hai, kaise
(step), aur graph/dashboard par kya dikhta hai. Yeh app ki asli screens ke
hisaab se hai.

Login users (demo):
- Super Admin — `ananya.iyer@komorebi.io`
- Group Admin — `rohan.mehta@conglomerate.co.in`
- Company Admin — `priya.nair@abcmfg.co.in`
- Risk Analyst — `neha.kulkarni@abcmfg.co.in`
- Risk Manager — `kabir.shah@abcmfg.co.in`
- Dept Head — `farah.khan@abcmfg.co.in`
- CRO — `devika.rao@conglomerate.co.in`
- Auditor — `imran.qureshi@conglomerate.co.in`

---

## Poora flow ek nazar mein

```
SETUP (Admin)                 ENTRY (Analyst/Mgr)        GOVERN (Head/Approver)     READ (CRO/Auditor)
Org hierarchy  ─┐             Data entry:                Approval inbox             ERM Dashboard
Users & roles   ├──────────▶  Risk Identification ─────▶ (approve/reject) ────────▶ (graphs update live)
Category mgmt  ─┘             Risk Assessment            Audit log                  Reports & export
                             Control/Treatment/Review                               Notifications
                             KRI/KPI/Escalation/Maturity
```

---

## TAB 1 — ERM Dashboard (sabse upar)

- **Kaun:** sab (har role). CRO/Auditor sabse zyada.
- **Kaam:** saara data graphs/tables mein dekhna. Yahan kuch banate nahi — yeh
  **mirror** hai Data entry ka.
- **Kaise:** sidebar → ERM Dashboard. Left mein **Filters** (company/location/
  department/category/band) se drill karo. Upar **Inherent/Residual** toggle.
- **Graphs jo dikhte hain:**
  - Risk register (har field + rating + treatment)
  - Risk level summary (Critical/High/Medium/Low counts)
  - Heatmap (likelihood × impact)
  - Risk by category (donut), by source (pie), by department (bars)
  - Top 10 risks, Treatment plan status, Control effectiveness
  - KRI monitoring/evaluation/appetite, KRA & KPI
  - Escalation matrix, ERM maturity scorecard
  - Har category ki "all fields" table
- **Real-time:** Data entry mein record banao → yahan turant count/row/chart badalta hai.

---

## TAB 2 — Org hierarchy setup (6 screens)

Screens: Group companies · Companies · Locations · Branches/Departments ·
Business segments · Business verticals.

- **Kaun:** Super Admin (sab), Company Admin (apni company ke andar).
- **Kaam:** company ka dhaancha banana — jiske andar risk darj hoga.
- **Kaise (order):** Group company → Company → Location → Department. Har screen
  par **New** → **Quick fill template** se bharo → Save.
- **Graph:** direct graph nahi, par in dropdowns se risk ka scope + "by location/
  department" charts bante hain.
- **Motive:** risk ko "kahan + kis team" ka tag milta hai; access scope isi se.

---

## TAB 3 — User & role management (4 screens)

Screens: Users · Roles · Permissions · User rights.

- **Kaun:** Super Admin / Group Admin / Company Admin.
- **Kaam:**
  - **Users** — naya user banao (naam, email, role, org placement).
  - **Roles** — kaunse role kya kar sakte (RRAM matrix dekho).
  - **Permissions** — har role ka page-wise access.
  - **User rights** — ek user ko extra grant/deny.
- **Kaise:** Users → New → role chuno (Risk Analyst/Manager…) → org chuno → Save.
- **Motive:** kaun data banayega/approve karega; scope aur maker-checker isi se.

---

## TAB 4 — ERM lifecycle → Data entry (ASLI kaam yahan)

Yeh ek screen hai, par andar **9 categories** hmain (rail se chuno). Har category
ka apna form.

### 4.1 Risk Identification — RISK CREATE hota hai
- **Kaun:** Risk Analyst / Manager.
- **Kaise:** Data entry → Risk Identification → **New record** → template/🎲 se
  bharo (ya khud): Risk Title + **Sub Risk khud add** (type+Enter) + Source +
  Category + Department/Location/Owner → **Save**.
- **Graph:** Dashboard Risk register +1 row, Total +1, category donut + dept chart.

### 4.2 Risk Assessment — RISK RATE hota hai
- **Kaun:** Analyst / Manager.
- **Upar:** Qualitative/Quantitative toggle (Quant = paise wale fields).
- **Kaise:** New → **Risk Title = Step 4.1 ke risks** → Sub Risk auto → Likelihood
  + Velocity + 5 Impacts → Save.
- **Formula:** Gross Impact = 5 impacts ka sum (5–25); Rating = (Likelihood+
  Velocity) × Gross Impact (10–250) → Very Low…Critical.
- **Graph:** Inherent rating + Prioritisation register mein; heatmap mein point.

### 4.3 Control Identification & Assessment
- **Kaun:** Risk Manager.
- **Kaise:** Risk chuno → control + **Effectiveness %** → Save.
- **Graph:** Control effectiveness chart (90-100→95, 70-90→80, 50-70→60, 0-50→25).

### 4.4 Risk Response & Treatment
- **Kaun:** Risk Manager.
- **Kaise:** Risk chuno → Treatment status + control % → Save.
- **Graph:** Register ka Treatment column, Treatment plan status chart.

### 4.5 Risk Review & Evaluation — RISK REVIEW hota hai
- **Kaun:** Risk Manager / Reviewer.
- **Upar:** Qual/Quant toggle.
- **Kaise:** Risk chuno → Revised Likelihood/Velocity/Impacts → Residual rating.
- **Motive:** controls ke baad bacha hua (residual) risk.
- **Graph:** Residual rating, rating & appetite table (Inherent vs Residual).

### 4.6–4.9 KRI · KRA & KPI · Escalation · ERM Maturity
- **Kaun:** KRI Monitor / Manager.
- **Graph:** KRI tables, KPI rating, escalation matrix, maturity scorecard.

---

## TAB 5 — Governance → Approval inbox — APPROVE hota hai

- **Kaun:** Dept Head / Location Head / Risk Approver.
- **Kaam:** jo risk/records banaye gaye unhe **approve ya reject** karna.
- **Kaise:** Governance → Approval inbox → item kholo → Approve / Reject.
- **Rule (maker-checker):** jisne banaya woh approve nahi kar sakta — doosra karega.
- **Graph:** approve hote hi record status "Approved"; rating-wise status chart update.

---

## TAB 6 — Governance → Audit log — JAANCH

- **Kaun:** Auditor (read-only), Admins.
- **Kaam:** kisne kya banaya/badla/approve kiya — poora trail.
- **Kaise:** Governance → Audit log → list dekho (newest first).
- **Motive:** accountability — har action record hota hai.

---

## TAB 7 — Analytics & reporting → Reports & export

- **Kaun:** CRO / Admin / Auditor.
- **Kaam:** risk reports dekhna aur export karna (board/committee ke liye).
- **Kaise:** Analytics → Reports & export → report chuno.

---

## TAB 8 — Notifications → Alerts & notifications

- **Kaun:** sab (apne alerts).
- **Kaam:** overdue items, licence expiry, approval pending jaise alerts.
- **Kaise:** sidebar → Notifications (ya top-bar bell icon).

---

## TAB 9 — System (3 screens)

Screens: Licensing · System configuration · Category management.

- **Kaun:** Super Admin.
- **Kaam:**
  - **Licensing** — plan/seats manage.
  - **System configuration** — ERM settings.
  - **Category management** — categories aur unke **fields** banao/badlo. Yahin se
    Data entry ke forms bante hain. Naya field add karo → turant form + dashboard
    column aa jaata hai.
- **Motive:** poora system configure karna (code change ke bina).

---

## TAB 10 — Platform → Access hierarchy

- **Kaun:** sab (apni jagah dekhne ke liye).
- **Kaam:** org tree + role access ko ek jagah dekhna — "main kahan baithta hoon".

---

## Ek risk ka poora journey (sab tabs ek saath)

```
Admin: Org hierarchy + Users banao (Tab 2,3)
   ↓
Analyst: Data entry → Risk Identification → risk banao (Tab 4.1)   → Dashboard +1
   ↓
Analyst: Risk Assessment → rate karo (Tab 4.2)                     → rating + heatmap
   ↓
Manager: Control + Treatment + Review (Tab 4.3–4.5)                → control/treatment/residual
   ↓
Head: Approval inbox → approve (Tab 5)                             → status Approved
   ↓
CRO: ERM Dashboard → graphs dekho, decide (Tab 1)                  → filters se drill
   ↓
Auditor: Audit log → kisne kya kiya (Tab 6)
```

---

## Yaad rakhne wali 4 baatein

1. **Setup pehle** (org + users + categories) — Admin karta hai.
2. **Risk banao** Data entry mein — Analyst/Manager. Risk ke baad hi assess/review.
3. **Approve** Head/Approver karta hai — banane wala khud nahi (maker-checker).
4. **Dashboard** sab ka live mirror — jo bharoge turant graph mein dikhega.
