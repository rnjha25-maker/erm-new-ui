# Demo Ready Guide — Data Reset + Poora Workflow (Hindi)

Demo dene se pehle aur demo ke dauraan har cheez pata honi chahiye: data clear
kaise hota hai, kitna time lagta hai, kaunsi cheez pehle banani hai, har field
ka origin (kahan se aata hai) aur motive (kyun hai), aur naya data dashboard par
real-time kaise map hota hai.

---

## PART 1 — Data Clear / Reset (sabse pehle yeh samajho)

### Kya hota hai
- App ka saara data browser ke **localStorage** mein rehta hai (`erm:db:v1`).
- **Reset demo data** button: Sidebar → neeche "Session" section → "Reset demo data".
- Dabate hi: localStorage saaf → `seed.json` se fresh original data load → aap
  **sign out** ho jaate ho → dubara login karo.

### Kitna time
- **Lagbhag turant** — 1 second se bhi kam. Koi page reload ki zaroorat nahi.
- Fresh data wahi original seed hota hai (20 users, saari categories, 14 dummy
  risks + assessments + treatments + …).

### Kab apne aap reset hota hai
- Jab bhi seed ka `meta.version` badalta hai (abhi **version 8**), purana
  localStorage apne aap invalid ho jaata hai aur fresh seed load hota hai.
- Matlab: naye fields add hone par aap ko kuch nahi karna — bas page **refresh**.

### Demo se pehle checklist
1. Reset demo data dabao (clean start).
2. Login karo (Super Admin: `ananya.iyer@komorebi.io`).
3. Confirm dashboard par 14 risks dikh rahe hain.
4. Ab aap live data bana ke dikha sakte ho.

> ⚠️ Reset aapka banaya hua naya data mita deta hai. Demo ke beech reset mat
> karo — sirf shuru mein ya jab clean start chahiye.

---

## PART 2 — Workflow: kis order mein banana hai

ERM lifecycle ka data hamesha **isi order** mein banta hai, kyunki har agla
step pichle par depend karta hai:

```
1. Risk Identification   → risk khud banao (title + sub-risks)
        │ (risk title se jude)
        ▼
2. Risk Assessment       → us risk ko rate karo (likelihood, velocity, 5 impacts)
        │
        ▼
3. Control Identification → control likho + effectiveness
        │
        ▼
4. Risk Response/Treatment → treatment status, control %
        │
        ▼
5. Risk Review           → revised rating (controls ke baad residual)
        │
        ▼
6. Risk & KRI → 7. KRA & KPI → 8. Escalation → 9. ERM Maturity
```

**Golden rule:** pehle **Risk Identification** mein risk banao. Uske baad hi
baaki stages mein woh risk dropdown mein aayega.

---

## PART 3 — Step by step, origin + motive + real-time mapping

### STEP 1 — Risk Identification (risk banao)

**Kahan:** Sidebar → Data entry → Risk Identification → New record.

| Field | Origin (kahan se) | Motive (kyun) |
| --- | --- | --- |
| Risk Title | Aap khud type karte ho | Risk ka naam — baaki saare stages isi se jude |
| Sub Risk | **Free entry (tag)** — type karke Enter | Ek risk ke kai pehlu; aap apne sub-risk khud add karte ho |
| Risk Source | Fixed list (Internal/External/…) | Risk kahan se aaya |
| Risk Categories | Fixed list (Operational/Financial/…) | Dashboard donut isi se banta hai |
| Department / Location | **Live** — asli org records | Scope + "by department" charts |
| Risk Owner / Champion | **Live** — asli users | Kaun zimmedar hai |

**Real-time map:** Save karte hi → dashboard Risk register mein nayi row, Total
count +1, category donut aur department chart update.

**Yaad rakho (naya):** Sub Risk ab fixed list nahi — aap **apne sub-risk khud
type karke add** karte ho (type karo, Enter dabao, chip ban jaata hai).

---

### STEP 2 — Risk Assessment (risk ko rate karo)

**Kahan:** Data entry → Risk Assessment → New record.

**Sabse upar: Assessment Type toggle — Qualitative / Quantitative** (naya):
- **Qualitative** (default): sirf rating fields.
- **Quantitative**: upar wale + 8 paise wale fields (Asset Value, % of Potential
  Loss, Yearly Frequency, Annual/Yearly Loss Expectancy, Currency, Value Unit,
  Currency Denomination).

| Field | Origin | Motive |
| --- | --- | --- |
| Risk Title | **Dropdown of Step-1 risks** | Kis risk ko assess kar rahe ho |
| Sub Risk | **Chune hue risk ke sub-risks** apne aap aate hain | Context carry hota hai |
| Likelihood | Fixed 1–5 (Rare…Almost Certain) | Scale A + heatmap ka input |
| Velocity | Fixed 1–5 (Very Slow…Very Fast) | Scale A ka input |
| 5 Impacts (Financial/Operational/Customer/Reputational/Legal) | Fixed 1–5 | Inko jod ke **Gross Impact (5–25)** |

**Formula (real app wala):**
```
Gross Impact  = 5 impacts ka sum            → 5..25
Rating Score  = (Likelihood + Velocity) × Gross Impact → 10..250
Priority band = 50/100/150/200 → Very Low…Critical
```

**Real-time map:** Risk register ka Inherent rating + Prioritisation isi se
banta hai. Heatmap alag scale par (Likelihood × Impact, 1–25).

**Important link (naya):** Step 2 ka Risk Title Step 1 ke risks se juda hai, aur
Sub Risk chune hue risk ke hi dikhte hain — galat sub-risk nahi chun sakte.

---

### STEP 3–5 — Control, Treatment, Review

Sabhi mein **Risk Title = Step-1 risks ka dropdown**, aur **Sub Risk = chune hue
risk ke sub-risks**. (Review mein bhi Qual/Quant toggle hai.)

| Step | Mukhya field | Real-time map |
| --- | --- | --- |
| Control Identification | Control + Effectiveness % | Control effectiveness chart (lookup: 90-100→95, 70-90→80, 50-70→60, 0-50→25) |
| Risk Treatment | Treatment status, control % | Register ka Treatment column, treatment status chart |
| Risk Review | Revised likelihood/velocity/impacts | Residual rating (controls ke baad) |

---

### STEP 6–9 — KRI, KPI, Escalation, Maturity

| Step | Origin | Real-time map |
| --- | --- | --- |
| Risk & KRI | KRI + thresholds | KRI monitoring / evaluation / appetite tables |
| KRA & KPI | KPI vs threshold | KPI rating table |
| Escalation | Priority band + response | Escalation matrix |
| ERM Maturity | 9 parameters, level 1–5 | Maturity stepper + scorecard (% → Nascent…Advanced) |

---

## PART 4 — Naya data map hone ka proof (demo ke liye)

Yeh karke dikhao, taaki real-time mapping saabit ho:

1. Reset karo → login → dashboard par Total risks note karo (jaise 14).
2. Risk Identification → naya risk `Warehouse fire hazard` banao, 2 sub-risk
   type karke add karo.
3. Dashboard kholo → **Total +1 (15)**, nayi row register mein, donut/heatmap
   update.
4. Risk Assessment → **same risk** chuno → Sub Risk apne aap aa gaye → Likelihood
   `Likely`, Velocity `Fast`, 5 impacts bharo → Save.
5. Dashboard → us risk ka Inherent rating ab Scale A se bana hua dikhega.
6. (Optional) Risk Assessment mein **Quantitative** toggle karke dikhao ki 8
   paise wale fields aa jaate hain.

---

## PART 5 — Demo bolne ke liye 1-line summary

- **Reset** = clean start, turant, original seed wapas (version badle to apne aap).
- **Order** = pehle risk banao, phir assess/treat/review — sab risk title se jude.
- **Sub Risk** = ab manually add hota hai; aage ke stage mein chune hue risk ke
  hi sub-risk dikhte hain.
- **Assessment/Review** = Qualitative/Quantitative toggle; Quantitative paise wale
  fields jodta hai.
- **Dashboard** = Data entry ka live mirror; jo bharoge, turant dikhega.
