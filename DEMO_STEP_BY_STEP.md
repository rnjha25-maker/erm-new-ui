# Demo — Step by Step (Hindi, Run-Ready)

Yeh ek single sheet hai jise aap demo ke time saamne rakh ke bol sako. Har step
chhota hai, order mein hai, aur app ki asli screens/logins ke hisaab se hai.

Hum ek hi risk — **"Warehouse fire hazard"** — ko shuru se end tak le jaayenge:
banao → rate karo → control/treat → review → approve → dashboard → audit.

> Password demo mein ignore hota hai — kuch bhi daalo, ya login screen par role
> tile dabao.

---

## STEP 0 — Clean start (demo se pehle)

1. `npm run dev` chala ke app kholo.
2. Sidebar → neeche **Session → Reset demo data** dabao.
3. Turant original seed wapas (14 risks). Ab clean base taiyaar hai.

> ⚠️ Reset demo ke beech mat dabao — sirf shuru mein. Yeh aapka banaya naya data
> mita deta hai.

---

## STEP 1 — Super Admin: system dekho (setup already seeded)

- **Login:** `ananya.iyer@komorebi.io` (Super Admin)
- **Kahan:** Sidebar → Platform → **Access hierarchy**
- **Dikhao:** 6-level org hierarchy, ERM lifecycle ke 9 modules, aur page-rights
  grid (kaun kya kar sakta hai).
- **Bolo:** "Access = role + scope + permission matrix. Baaki sab iske upar hai."

> Org (group/company/location/dept) + users seed mein already bane hain, toh
> hum seedha risk banane ja sakte hain. (Fresh-from-zero chahiye toh
> `FRESH_START_DEMO.md` dekho.)

---

## STEP 2 — Analyst: risk banao (Risk Identification)

- **Login:** `neha.kulkarni@abcmfg.co.in` (Risk Analyst · Mumbai · Operations)
- **Kahan:** Sidebar → ERM lifecycle → **Data entry** → rail mein **Risk Identification**
- **Kaise:** **New record** → (ya "Quick fill template" / 🎲 Random) bharo:

  | Field | Value |
  |---|---|
  | Risk Title | `Warehouse fire hazard` |
  | Sub Risk | `Flammable storage`, `Blocked exits` (type + Enter, chip banta hai) |
  | Risk Source | `Internal` |
  | Risk Categories | `Operational` |
  | Department | `Operations` |
  | Location | `Mumbai Plant` |
  | Risk Owner | `Neha Kulkarni` |
  | Risk Register Types | `Functional Level Risk` |

- **Save** dabao.
- **Real-time:** table mein nayi row turant; dashboard par Total +1, donut update.

> Yaad: Sub Risk ab fixed list nahi — aap khud type karke add karte ho.

---

## STEP 3 — Analyst/Manager: risk ko rate karo (Risk Assessment)

- **Login:** wahi Neha, ya `kabir.shah@abcmfg.co.in` (Risk Manager)
- **Kahan:** Data entry → **Risk Assessment** → New record
- **Upar:** **Assessment Type** toggle — Qualitative (default) / Quantitative
  (Quantitative = paise wale 8 fields jodta hai).
- **Kaise:**
  - Risk Title = **dropdown mein Step 2 ka risk** chuno (`Warehouse fire hazard`)
  - Sub Risk = chune hue risk ke **apne aap** aa jaate hain
  - Likelihood `Likely`, Velocity `Fast`
  - 5 Impacts bharo (Financial `Major`, baaki jaisa theek lage)
- **Save** dabao.
- **Formula (asli):** Gross Impact = 5 impacts ka sum (5–25); Rating =
  (Likelihood + Velocity) × Gross Impact (10–250) → Very Low…Critical.
- **Real-time:** register ka Inherent rating + Prioritisation isi se banta hai;
  heatmap par point aa jaata hai.

---

## STEP 4 — Manager: Control → Treatment → Review

Sabhi mein **Risk Title = Step 2 ka risk**, Sub Risk chune hue risk ke dikhte hain.

- **Login:** `kabir.shah@abcmfg.co.in` (Risk Manager)

1. **Control Identification & Assessment** → New → control likho + **Effectiveness %**
   (jaise `70-90%`) → Save. → Control effectiveness chart update.
2. **Risk Response & Treatment** → New → Treatment Status `On Going`, control %
   → Save. → Register ka Treatment column + treatment status chart.
3. **Risk Review & Evaluation** → New → Revised Likelihood/Velocity/Impacts
   (controls ke baad kam) → Save. → Residual rating banta hai.

---

## STEP 5 — Head: approve karo (maker-checker)

- **Login:** `farah.khan@abcmfg.co.in` (Department Head · Operations)
- **Kahan:** Governance → **Approval inbox**
- **Kaise:** `Warehouse fire hazard` item kholo → **Approve** (comment ke saath).
- **Rule:** Jisne banaya (Neha) woh khud approve nahi kar sakti — isliye Farah
  karti hai. Record status "Approved" ho jaata hai.

---

## STEP 6 — CRO: dashboard dekho, decide karo

- **Login:** `devika.rao@conglomerate.co.in` (Executive / CRO — poora group)
- **Kahan:** Sidebar → **ERM Dashboard**
- **Dikhao:** Risk register mein nayi row (saare fields + Inherent rating +
  Treatment), category donut, heatmap par point, treatment status.
- **Filters:** left rail se Company = ABC Mfg, Location = Mumbai, Band = High —
  har chart/table live narrow hota hai.
- **Toggle:** Inherent / Residual se pehle-baad ka rating compare karo.
- **Bolo:** "Dashboard koi number store nahi karta — har render par records se
  bata hai. Isliye jo bhara, turant yahan dikha."

---

## STEP 7 — Auditor: trail check karo

- **Login:** `imran.qureshi@conglomerate.co.in` (Auditor, read-only)
- **Kahan:** Governance → **Audit log**
- **Dikhao:** har save ki entry (kisne banaya/update/approve kiya, kab) — newest
  first. Export bhi kar sakte ho.

---

## Poora flow ek nazar mein

```
Reset ─▶ Super Admin (access dekho)
             │
   Neha (Analyst) → Risk Identification  ──┐  risk banta hai
             │                              │
   Neha/Kabir     → Risk Assessment         │  rating banta hai
             │                              │  (sab ek Risk Title se jude)
   Kabir (Manager)→ Control / Treatment / Review
             │                              │
   Farah (Head)   → Approval inbox (approve)┘  status = Approved
             │
   Devika (CRO)   → Dashboard (graphs + filters se decide)
             │
   Imran (Auditor)→ Audit log (kisne kya kiya)
```

---

## Demo bolne ki 5 lines

1. **Reset** = clean start, turant original seed wapas.
2. **Order** = pehle risk banao, phir assess/control/treat/review — sab Risk
   Title se jude.
3. **Sub Risk** = khud add hota hai; aage ke stage mein chune hue risk ke hi dikhte.
4. **Approve** = maker-checker; jisne banaya woh approve nahi karta.
5. **Dashboard** = Data entry ka live mirror; jo bharoge turant dikhega.

---

## Demo accounts (quick reference)

| Role | Email |
|---|---|
| Super Admin | `ananya.iyer@komorebi.io` |
| Risk Analyst (Operations) | `neha.kulkarni@abcmfg.co.in` |
| Risk Manager | `kabir.shah@abcmfg.co.in` |
| Department Head | `farah.khan@abcmfg.co.in` |
| Executive / CRO | `devika.rao@conglomerate.co.in` |
| Auditor | `imran.qureshi@conglomerate.co.in` |
