# Reliance Group — Ek Real-Time Example (Hindi, Poora Flow)

> Note: Yeh sirf **samajhne ke liye example** hai. Reliance ka naam sirf story
> samajhne ke liye liya gaya hai — asli data nahi hai. Aap apna demo isi tarah
> dikha sakte ho.

Is example mein hum ek hi risk ko shuru se aakhir tak follow karenge:
**"Jamnagar refinery mein aag lagne ka khatra (fire hazard)."**

---

## Pehle company ka structure (kaun kahan baithta hai)

```
Reliance Group (sabse upar)
│
├── Reliance Industries (Petrochem company)
│   ├── Jamnagar Refinery (location)
│   │   ├── Operations (department)
│   │   └── Safety (department)
│   └── Mumbai HO (location)
│
└── Reliance Retail (dusri company)
    └── Delhi HO (location)
        └── Store Operations (department)
```

**Access ka rule yaad rakho:** har banda sirf apne "box" ka data dekhta hai.
Jamnagar ka banda Delhi Retail ka data nahi dekhega.

---

## Is example ke log (kaun kya karega)

| Kaam | Naam | Role | Kya karega |
|---|---|---|---|
| Setup | Ambani Admin | **Super Admin** | System set karta hai |
| Risk banana | Ramesh | **Risk Analyst** (Jamnagar · Safety) | Risk likhta hai |
| Approve | Suresh | **Department Head** (Safety) | Risk approve karta hai |
| Assess + treat | Priya | **Risk Manager** (Reliance Industries) | Rating + ilaaj jodti hai |
| Dekhna/decide | Anil | **CRO** (Group level) | Dashboard dekhta hai |
| Jaanch | Meena | **Auditor** | Kisne kya kiya check karti hai |

---

## FLOW — Ek nazar mein

```
Ramesh         Suresh          Priya            Anil            Meena
(Analyst)      (Head)          (Manager)        (CRO)           (Auditor)
risk LIKHTA ─▶ APPROVE ─────▶ RATING + ────▶ DASHBOARD ────▶ TRAIL
hai            karta hai       TREATMENT       par DEKHTA      CHECK karti
                               jodti hai       hai             hai
```

---

## STEP 1 — Ramesh risk likhta hai (Analyst)

**Login:** Ramesh (Risk Analyst, Jamnagar · Safety)
**Screen:** Data entry → Risk Identification → **New record**

Ramesh yeh bharta hai:

| Field | Value |
|---|---|
| Risk Title | `Jamnagar refinery fire hazard` |
| Sub Risk | `Flammable storage`, `Pipeline leak` |
| Risk Source | `Internal` |
| Risk Category | `Operational` |
| Department | `Safety` |
| Location | `Jamnagar Refinery` |
| Risk Owner | `Ramesh` |
| Date | aaj |

**Save** dabata hai.

**Turant kya hota hai:**
- Table mein nayi row aa jaati hai.
- Risk apne aap Reliance Industries → Jamnagar → Safety mein tag ho jaata hai.

**Yaad rakho:** Ramesh sirf risk **bana** sakta hai, **approve nahi**.

---

## STEP 2 — Suresh approve karta hai (Department Head)

**Login:** Suresh (Dept Head, Safety)

- Suresh ko Safety department ke sare risk dikhte hain, Ramesh wala bhi.
- Woh dekh ke **approve** kar deta hai.

**Golden rule:** Ramesh ne banaya, isliye Ramesh khud approve nahi kar sakta —
Suresh (uska Head) approve karega. Ise **maker-checker** kehte hain (koi apna
kaam khud approve na kare).

---

## STEP 3 — Priya rating aur ilaaj jodti hai (Risk Manager)

**Login:** Priya (Risk Manager, Reliance Industries)

Ab risk ki poori life aage badhti hai. **Same title** se stages judti hain:

1. **Risk Assessment** → Risk Title `Jamnagar refinery fire hazard`:
   - Likelihood `Likely`, Impact `Major`
   - System khud hisaab lagata hai: Likely × Major = **Rating: High**
2. **Risk Treatment** → same title:
   - Control effectiveness `70-90%`, status `On Going`
   - System strategy nikalta hai: **Mitigate** (kam karo)

```
Risk likha (Ramesh)  ─┐
Rating (Priya)         ├── sab "Jamnagar refinery fire hazard" se jude
Treatment (Priya)     ─┘        ──▶ dashboard par EK row ban jaati hai
```

---

## STEP 4 — Dashboard turant update ho jaata hai

**Screen:** Risk dashboard (koi bhi khole)

Bina kuch extra kiye, naya risk har jagah dikhne lagta hai:

```
      "Jamnagar refinery fire hazard" ab system mein hai
                        │
   ┌──────────┬─────────┼──────────┬──────────────┐
   ▼          ▼         ▼          ▼              ▼
 Risk       Total     Operational Heatmap        Treatment
 register   risk      slice bada  mein naya      column mein
 +1 row     count +1  hua         point (High)   "Mitigate"
```

**Kyun turant?** Dashboard khud se number store nahi karta. Jab khulta hai tab
records padhta hai → hisaab lagata hai → aapke scope ke hisaab se filter karta
hai → chart bana deta hai. Isliye save karte hi change dikhta hai.

---

## STEP 5 — Anil (CRO) dashboard dekhta hai

**Login:** Anil (CRO, Group level)

- Anil ko **poore group** ka data dikhta hai (Reliance Industries + Retail).
- Left side **Filter** se woh drill kar sakta hai:

```
Filter: Company = Reliance Industries, Location = Jamnagar, Band = High
            │
            ▼
   sari table/chart turant sirf un risks par aa jaati hai —
   including "Jamnagar refinery fire hazard"
```

Anil decision leta hai — "Jamnagar ka fire risk High hai, extra budget do." Woh
sirf dekhta hai, data entry nahi karta.

---

## STEP 6 — Meena (Auditor) jaanch karti hai

**Login:** Meena (Auditor, read-only)
**Screen:** Audit log

- Har save ne ek audit entry banayi hai.
- Meena dekh sakti hai: kisne, kya, kab kiya — par woh kuch badal nahi sakti.

```
Audit log:
  create  Risk Identification   by Ramesh   (Step 1)
  approve approval              by Suresh   (Step 2)
  create  Risk Assessment       by Priya    (Step 3)
  create  Risk Treatment        by Priya    (Step 3)
```

---

## Poora loop ek picture mein

```
  Ramesh "Jamnagar fire hazard" save karta hai
                 │
                 ▼
      record store ho jaata hai
                 │
   ┌─────────────┼──────────────────────────┐
   ▼             ▼                           ▼
 Register    Operational slice           Heatmap point
 +1 row      bada hua                    (High zone)
                 │
                 ▼
   Anil (CRO) dashboard kholta hai → naya risk turant dikhta hai
   Meena (Auditor) → kisne kya kiya check karti hai
```

---

## Ek line mein — kaun kya karta hai

```
Analyst (Ramesh)  →  risk BANATA hai
Head (Suresh)     →  APPROVE karta hai
Manager (Priya)   →  rating + treatment JODTI hai
CRO (Anil)        →  dashboard DEKHTA hai, decision leta hai
Auditor (Meena)   →  kisne kya kiya CHECK karti hai
```

---

## 3 baatein jo yaad rakhni hain

1. **Role = kaam.** Analyst banata hai, Head approve karta hai, CRO dekhta hai.
2. **Access = apna box.** Jamnagar wala Jamnagar ka data dekhta hai, Delhi ka
   nahi. Jitna bada role, utna zyada data.
3. **Jo banaye woh approve na kare.** Hamesha doosra banda approve karta hai.

**Sabse badi baat:** Dashboard = Data entry ka **mirror** hai. Jo bharoge, wahi
real-time dikhega.
