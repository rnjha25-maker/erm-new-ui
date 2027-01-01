# App Workflow — Step by Step (Kya + Kyun + Graph Impact) — Hindi

Yeh file har step ko gehrai se samjhaati hai:
- **Kya karna hai** (action)
- **Us step ka main kaam / motive kya hai** (kyun zaroori hai)
- **Graph / dashboard par kya impact padega** (kya badlega)

Khaas focus: **Risk kaise create hota hai**, uska **main kaam**, phir
**Escalation** — har risk ke saath uska kya kaam hai aur **kyun**.

---

## ⚠️ Pehle yeh samajho — abhi data KHAALI hai (fresh start)

Abhi seed **blank** hai — `risks`, `treatments`, `kris`, aur dynamic
collections (`catrec-3915`, `catrec-9372`, `catrec-55482` …) sab **khaali `[]`**
hain.

**Iska matlab:**
- Dashboard par graph **tabhi** aayenge jab aap **records banaoge**.
- Ek bhi risk nahi → register khaali, Total = 0, donut/heatmap khaali.
- Jaise-jaise aap data entry karoge, graph **live** bharte jaayenge.

Yani yeh demo "**sab khud banao**" mode mein hai — perfect hai step-by-step
dikhane ke liye: har record ke baad graph ka badalna saaf dikhega.

---

## WORKFLOW KA PURA MAP (ek nazar)

```
SETUP            →  RISK CREATE    →  RATE/CONTROL/TREAT/REVIEW  →  KRI/KPI  →  ESCALATION  →  APPROVE  →  DASHBOARD
(Admin)             (Analyst)          (Manager)                     (Monitor)   (Manager)      (Head)      (CRO/Auditor)
org+users+cat       risk banta hai     risk ka size + control        indicators  critical/Red   maker-      graph live
                    (sabka aadhaar)    + residual                     track       upar bhejo     checker     mirror
```

**Golden rule:** har stage **Risk Title** se judta hai. Pehle risk banao, tabhi
baaki stages mein woh risk dropdown mein aayega.

---

## STEP 1 — SETUP (Super Admin)

- **Kya karna hai:** Org banao (Group → Company → Location → Department), Users +
  Roles banao, aur Category Management se categories/fields confirm karo.
- **Main kaam / kyun:** Risk ko ek "ghar" chahiye — kis company, location,
  department ka hai, aur kaun banayega. Setup ke bina risk ko tag karne ki jagah
  nahi hoti, aur scope (kaun kya dekhega) decide nahi hota.
- **Graph impact:** Direct graph nahi, **par** location/department/owner ke
  dropdown yahin se bharein — inhi se aage "by department", "by location",
  "by owner" wale charts bante hain.

---

## STEP 2 — RISK CREATE (Risk Identification) ⭐ sabse important

**Yahin se poora ERM shuru hota hai.**

- **Login:** Risk Analyst (`neha.kulkarni@abcmfg.co.in`)
- **Kahan:** Data entry → **Risk Identification** → New record
- **Kaise create hota hai (fields):**

  | Field | Kya daalo | Kyun |
  |---|---|---|
  | **Risk Title** | Khud type karo (jaise `Warehouse fire hazard`) | Risk ka naam — **baaki saare stages isi se jude** |
  | **Sub Risk** | Khud add karo (type + Enter, kai chip) | Ek risk ke andar ke pehlu |
  | Risk Source | Internal/External/Regulatory… | Risk kahan se aaya |
  | Risk Categories | Operational/Financial/… | Donut chart isi se banta hai |
  | Department / Location | Live records se chuno | Scope + "by dept/location" charts |
  | Risk Owner / Champion | Live users | Kaun zimmedar hai |

- **Risk ka MAIN KAAM (motive):**
  - Risk register mein ek **official entry** banana — "yeh khatra humne pehchana".
  - Har aage ka kaam (rate karna, control, treatment, escalation) **isi risk ke
    upar** chalega. Risk hi **center** hai; baaki sab uske saath jude data hain.

- **Graph impact (turant):**
  - Risk register mein **nayi row** (+1).
  - **Total risks** chip +1.
  - **Risk by category** donut mein us category ka slice badhta hai.
  - **Risk by department / source** bars update.
  - Heatmap par point abhi nahi aayega — **woh assessment ke baad aata hai**
    (likelihood × impact chahiye). Isliye agla step zaroori hai.

> Yaad: abhi tak risk ka sirf "naam + jagah" hai. Woh **kitna bada** hai, yeh
> Step 3 decide karta hai.

---

## STEP 3 — RISK ASSESSMENT (risk ka size)

- **Login:** Analyst ya Risk Manager (`kabir.shah@abcmfg.co.in`)
- **Kahan:** Data entry → **Risk Assessment** → New record
- **Kaise:** Risk Title = **Step 2 ke risks ka dropdown** → Sub Risk auto →
  Likelihood + Velocity + 5 Impacts (Financial/Operational/Customer/
  Reputational/Legal). Upar **Qualitative/Quantitative** toggle.
- **Main kaam / kyun:** Risk ko **number** dena — kitni sambhavna (likelihood),
  kitni jaldi (velocity), kitna nuksan (impact). Isse pata chalta hai kis risk
  par pehle dhyaan dena hai.
- **Formula (asli app):**
  ```
  Gross Impact = 5 impacts ka sum           → 5..25
  Rating Score = (Likelihood + Velocity) × Gross Impact → 10..250
  Band: ≥201 Critical · ≥151 High · ≥101 Medium · ≥51 Low · else Very Low
  Heatmap alag: Likelihood × Impact (1..25)
  ```
- **Graph impact:**
  - Register mein us risk ka **Inherent rating** (Critical/High/…) aa jaata hai.
  - **Heatmap** par ab point aata hai (Likelihood × Impact cell).
  - **Risk level summary** (Critical/High/Medium/Low counts) update.
  - **Top 10 risks** mein high-score risk upar aata hai.
  - **Prioritisation / escalation band** isi score se decide hota hai.

---

## STEP 4 — CONTROL (risk ko rokne ka intezaam)

- **Login:** Risk Manager
- **Kaise:** Risk chuno → Control Title + **Control Effectiveness %** → Save.
- **Main kaam / kyun:** Risk ko kam karne ke liye kaunsa control hai aur woh
  kitna effective hai — yeh darj karna.
- **Graph impact:** **Control effectiveness** chart update. Lookup:
  `90-100% → 95`, `70-90% → 80`, `50-70% → 60`, `0-50% → 25`.

---

## STEP 5 — TREATMENT (kya karenge)

- **Login:** Risk Manager
- **Kaise:** Risk chuno → Treatment Status (On Going/Closed/Deferred…) +
  control % → Save.
- **Main kaam / kyun:** Risk ko handle karne ki strategy aur uski progress —
  Mitigate/Accept/Transfer/Avoid.
- **Graph impact:**
  - Register ka **Treatment column** bhar jaata hai.
  - **Treatment plan status** chart (Not Started/In Progress/Completed/Overdue).
  - **Overdue items** / **compliance (Timely/Pending/Late)** update.

---

## STEP 6 — REVIEW (controls ke baad bacha risk)

- **Login:** Risk Manager / Reviewer
- **Kaise:** Risk chuno → Revised Likelihood/Velocity/Impacts → Residual rating,
  aur **Risk Appetite / Tolerance Status**.
- **Main kaam / kyun:** Control lagne ke baad risk **ab kitna bacha** (residual)?
  Kya woh appetite (bardaasht ki seema) ke andar hai?
- **Graph impact:**
  - **Inherent/Residual toggle** par ab residual rating dikhega (pehle vs baad).
  - **Risk appetite** table (Within/Breached) bharti hai.
  - Heatmap residual mode mein naya (kam) point dikhata hai.

---

## STEP 7 — KRI (indicators) + STEP 8 — KPI

- **Login:** KRI Monitor (`meera.joshi@abcmfg.co.in`) — **sirf KRI + dashboard**
- **Kaise:** KRI banao + appetite/tolerance range + evaluation frequency; KPI +
  target + Q1–Q4.
- **Main kaam / kyun:** Risk ko **lagataar naapna** — ek number (jaise error %)
  jo threshold cross kare toh alarm. KPI performance track karta hai.
- **Breach logic (asli):**
  ```
  "Above" KRI → actual ≥ Red = Red; ≥ Amber = Amber; warna Green
  "Below" KRI → actual ≤ Red = Red; ≤ Amber = Amber; warna Green
  ```
- **Graph impact:**
  - **KRI monitoring** table mein Green/Amber/Red status.
  - **Target vs actual** line (actual vs amber target).
  - **Reporting frequency** bars.
  - **Red/Amber KRI** → "breaches" list → **escalation** ka trigger (Step 9).

---

## STEP 9 — ESCALATION ⭐ (har risk ka iske saath kya kaam hai + kyun)

- **Login:** Risk Manager / Approver (Approver "can escalate").
- **Kahan:** Data entry → **Risk Escalation** (`catrec-55482`) → New record.
- **Fields (asli):** Priority, Description, **Escalation Required** (Yes/No),
  Assigned to Primary Responsible, Reporting Manager, Suggested Action,
  **Escalation Resolution Period** (Immediate / Within 48 Hours / Within 1 Week),
  Alert/Reminder, Status, Remarks.

### Har risk ka Escalation se kya rishta hai?
Har risk escalate **nahi** hota. Sirf woh risk upar bheje jaate hain jo khud
handle nahi ho pa rahe. Escalation ek risk ko uske **Reporting Manager / CRO**
tak le jaata hai, taaki upar wala faisla le.

### Escalation KAB aur KYUN hota hai?
```
Risk escalate karo agar:
  1. Risk ka band = Critical ya High          (bahut bada risk)
  2. KRI reading = Red (threshold breach)     (indicator alarm de raha)
  3. Approval / Treatment OVERDUE (SLA cross) (samay par nahi hua)
```
**Kyun:** Bade ya bigadte risk ko neeche wala akela handle nahi kar sakta — use
sahi authority tak time-bound le jaana zaroori hai, warna nuksan ho sakta hai.
Escalation = "yeh mere bas ka nahi, upar wale dekhein, itne time mein".

### Graph impact:
- **Risk Escalation Matrix** widget: har priority band ka **top risk**, uski
  **escalation response** (Critical/High/Medium = Yes, warna No), aur
  "Risk level → Consequence → Action" definitions table.
- Note: abhi yeh matrix mukhyatah **top risks per band** se banta hai; kuch cells
  (Primary responsible, Target date) placeholder hain. Escalation records se
  seedha jodna ho toh woh ek chhota enhancement hai (bata dena).

---

## STEP 10 — APPROVE (maker-checker)

- **Login:** Dept Head / Location Head / Risk Approver
- **Main kaam / kyun:** Galti/cheating rokna. **Jisne record banaya woh khud
  approve nahi kar sakta** — doosra checker karega.
- **Graph impact:** record status "Approved" → **rating-wise status** chart mein
  Open → Closed shift.

---

## STEP 11 — DASHBOARD (CRO) + STEP 12 — AUDIT (Auditor)

- **CRO:** poora group dekhta hai, filters (company/location/dept/band) +
  Inherent/Residual toggle se drill karta hai, decision leta hai.
- **Auditor:** audit log mein har create/update/approve ka trail dekhta hai.
- **Graph impact:** Filters lagao → **saare graph ek saath narrow** hote hain
  (shared filters). Toggle → inherent vs residual.

---

## RISK = CENTER (ek chitra se samjho)

```
                      ┌──────────────────┐
                      │   RISK (Step 2)  │   ← yeh banta hai sabse pehle
                      │  "Warehouse fire"│
                      └────────┬─────────┘
          ┌──────────┬─────────┼─────────┬──────────┬───────────┐
          ▼          ▼         ▼         ▼          ▼           ▼
      Assessment  Control  Treatment  Review     KRI        Escalation
      (size)      (rokna)  (plan)    (residual) (naapna)   (upar bhejo)
          │          │         │         │          │           │
          └──────────┴─────────┴─────────┴──────────┴───────────┘
                      sab Risk Title se jude; dashboard inko
                      jod ke ek risk ki poori kahani dikhata hai
```

---

## GRAPH KAISE "CHALTA" HAI (short)

- Dashboard koi number **store nahi** karta. Har baar woh records padhta hai,
  reshape karta hai (normalizers), aapke **scope + filters** lagata hai, phir
  graph banata hai.
- Isliye: **record banao → dashboard kholo → change already dikh raha hoga.**
- Khaali data = khaali graph. Jitna banaoge, utna graph bharenge.

---

## YAAD RAKHNE WALI 6 BAATEIN

1. Abhi data **khaali** hai — graph tab aayenge jab aap records banaoge.
2. **Risk sabse pehle** banta hai (Step 2); woh poore ERM ka **center** hai.
3. Risk ka **rating** Assessment (Step 3) mein banta hai — tabhi heatmap/band aata hai.
4. **Residual** = controls ke baad bacha risk (Review, Step 6).
5. **Escalation** = Critical/High risk ya **Red KRI** ya overdue ko upar bhejo,
   time-bound, taaki authority faisla le.
6. **Graph live mirror** hai — har save turant graph badal deta hai; filters +
   Inherent/Residual sab par asar.
