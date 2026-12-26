# ERM Demo — Flow Kaise Chalta Hai (Real-Time Example, Hinglish)

Yeh file demo dete waqt bolne ke liye hai. Ek hi risk ka example leke poora
flow start se end tak samjhaya gaya hai — kaun login karega, kya bharega, aur
screen par turant kya dikhega.

> **Ek line mein:** Dashboard khud se kuch nahi banata. Jo data log "Data entry"
> mein bharte hain, dashboard usi ko real-time dikhata hai. Data entry badlo →
> dashboard turant badal jaata hai.

---

## Poora flow ek nazar mein

```
  LOGIN  ──▶  CATEGORY MANAGEMENT  ──▶  DATA ENTRY  ──▶  RISK DASHBOARD
 (kaun ho,    (kaunse field bharne    (form bharo →     (table + chart
  kya dikhega) hain woh decide)         record save)      turant update)
```

Example risk jo hum pura trace karenge:
**"Warehouse fire hazard" (Mumbai plant mein aag ka risk)**

---

## Kaun-kaun log flow mein aayenge

| Kaam | Naam | Email (login) | Role |
|---|---|---|---|
| Setup | Ananya | `ananya.iyer@komorebi.io` | Super Admin |
| Risk banana | Neha | `neha.kulkarni@abcmfg.co.in` | Risk Analyst |
| Approve | Farah | `farah.khan@abcmfg.co.in` | Department Head |
| Assess + treat | Kabir | `kabir.shah@abcmfg.co.in` | Risk Manager |
| Dekhna/decide | Devika | `devika.rao@conglomerate.co.in` | Executive / CRO |
| Audit | Imran | `imran.qureshi@conglomerate.co.in` | Auditor |

> Login mein password check nahi hota — bas email daal ke submit karo.

---

## STEP 1 — Super Admin setup karta hai (Ananya)

**Login:** `ananya.iyer@komorebi.io`
**Screen:** System → Category management

- Yahan 9 ERM category hain (Risk Identification, Assessment, Treatment, …).
- Har category ke andar jo **fields** hain, wahi aage Data entry ka form bante hain.
- Agar koi naya field add karo (jaise Treatment mein "Strategy" dropdown), toh
  turant Data entry ka form aur dashboard ki table mein woh field aa jaata hai.

**Bolne ke liye:** "Pehle Super Admin decide karta hai ki kya-kya data capture
karna hai. Yeh form code se nahi, is category screen se banta hai."

---

## STEP 2 — Risk Analyst naya risk banata hai (Neha)

**Login:** `neha.kulkarni@abcmfg.co.in`
**Screen:** ERM lifecycle → Data entry → Risk Identification

**New record** par click karke yeh bharo:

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
| Risk Creation Date | aaj ki date |

**Save** dabao.

**Turant kya hota hai:**
- Table mein ek nayi row aa jaati hai (reload nahi karna padta).
- Record apne aap ABC Mfg → Mumbai → Operations mein tag ho jaata hai (kyunki
  Neha wahin ki hai).

**Bolne ke liye:** "Neha sirf risk bana sakti hai, approve nahi — woh checker ka
kaam hai."

---

## STEP 3 — Department Head approve karta hai (Farah)

**Login:** `farah.khan@abcmfg.co.in`
**Screen:** Governance → Approval inbox

- Farah ko Operations ke risks dikhte hain, Neha wala bhi.
- Woh review karke **approve** kar deti hai.

**Important rule (maker-checker):** jisne risk banaya, wahi use approve nahi kar
sakta. Isliye Neha ka banaya risk Farah approve karti hai, Neha khud nahi.

---

## STEP 4 — Risk Manager assess aur treat karta hai (Kabir)

**Login:** `kabir.shah@abcmfg.co.in`

Yahan risk ki poori life aage badhti hai — **same Risk Title** se stages jud
jaati hain:

1. **Risk Assessment** → New record, Risk Title `Warehouse fire hazard`:
   - Likelihood `Likely`, Impact `Major`
   - System khud calculate karta hai: Likely × Major = **Inherent rating: High**
2. **Risk Response & Treatment** → New record, same title:
   - Control Effectiveness `70-90%`, Status `On Going`
   - System strategy nikalta hai: **Mitigate**

```
Risk Identification ─┐
Risk Assessment      ├── sab "Warehouse fire hazard" title se jude ──▶ ek dashboard row
Risk Treatment      ─┘
```

**Bolne ke liye:** "Ek hi risk ko title se jod ke system pura picture banata hai
— identify, assess, treat sab ek row mein."

---

## STEP 5 — Dashboard real-time update ho jaata hai

**Screen:** Risk dashboard (koi bhi khole)

Bina kuch extra kiye, naya risk har jagah dikhne lagta hai:

```
         "Warehouse fire hazard" ab records mein hai
                        │
   ┌──────────┬─────────┼──────────┬─────────────┐
   ▼          ▼         ▼          ▼             ▼
 Risk       Total     Risk-by-   Heatmap      Treatment
 register   count     category   mein naya    column mein
 +1 row     +1        donut mein point         "Mitigate"
 (sare      chip      Operational (High zone)
 fields +   badhta    slice bada
 rating)    hai       hota hai
```

**Kyun turant hota hai:** dashboard koi number store nahi karta. Jab khulta hai
tab records padhta hai → calculation karta hai → aapke scope ke hisaab se
filter karta hai → chart/table bana deta hai. Isliye save karte hi change dikh
jaata hai.

---

## STEP 6 — CRO dekhta hai aur decide karta hai (Devika)

**Login:** `devika.rao@conglomerate.co.in`

- Devika ko poore group ka data dikhta hai (ABC Mfg + ABC Retail).
- Left side **Filters** se woh drill kar sakti hai:

```
Filter: Company = ABC Mfg, Location = Mumbai, Band = High
            │
            ▼
   sari table/chart turant sirf un risks par aa jaati hai —
   including "Warehouse fire hazard"
```

**Bolne ke liye:** "CRO sirf padhti hai aur decision leti hai — data entry nahi
karti."

---

## STEP 7 — Auditor trail check karta hai (Imran)

**Login:** `imran.qureshi@conglomerate.co.in`
**Screen:** Governance → Audit log

- Har save ne ek audit entry banayi hai.
- Imran dekh sakta hai: kisne, kya, kab banaya/approve kiya — sirf read-only.

```
Audit log:
  create  Risk Identification  by Neha    (Step 2)
  approve approval             by Farah   (Step 3)
  create  Risk Assessment      by Kabir   (Step 4)
  create  Risk Treatment       by Kabir   (Step 4)
```

---

## Poora loop ek picture mein

```
  Neha "Warehouse fire hazard" save karti hai
                 │
                 ▼
      record store ho jaata hai (catrec-3915)
                 │
   ┌─────────────┼───────────────────────────┐
   ▼             ▼                            ▼
 Register    Donut (Operational)         Heatmap point
 +1 row      slice bada                  (High zone)
                 │
                 ▼
   Devika (CRO) dashboard kholti hai → naya risk turant dikhta hai
```

---

## Demo dete waqt 5-minute live run (karke dikhao)

1. `neha.kulkarni@abcmfg.co.in` → Data entry → Risk Identification →
   `Warehouse fire hazard` banao. Table mein row aati dikhao.
2. **Risk dashboard** kholo → Risk register mein woh row dikhao; Total chip aur
   Operational donut slice bada hua dikhao.
3. `kabir.shah@abcmfg.co.in` → **same title** se Assessment + Treatment banao →
   dashboard dubara kholo → us row mein Inherent **High** aur Treatment
   **Mitigate** dikhao.
4. Dashboard par **Filters** = Mumbai / High lagao → sab live narrow hota dikhao.
5. `imran.qureshi@conglomerate.co.in` → Audit log → aapke save ki entries dikhao.

---

## Yaad rakhne wali ek baat

> Dashboard = Data entry ka **mirror** hai.
> Agar koi number galat lage, toh Data entry ka record theek karo —
> dashboard khud follow kar lega.

Har role ek hi loop ka hissa hai:
- **Super Admin** decide karta hai kya capture hoga,
- **Analyst / Manager** data bharte hain,
- **Head / Approver** check/approve karte hain,
- **CRO / Auditor** padhte hain.
```
