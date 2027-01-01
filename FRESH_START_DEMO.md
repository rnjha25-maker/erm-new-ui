# Fresh Start Demo — Purana Data Hatao, Naya Banao (Step by Step, Hindi)

Yeh guide demo ke liye hai: pehle sab clean karo, phir **shuru se** har cheez
khud banao — har step par kaun banata hai, woh cheez kahan se aati hai (origin)
aur kyun banate hain (motive), aur dashboard par real-time kaise dikhti hai.

---

## PART 0 — Purana data kaise hataayein (fresh start)

Do tareeke hain. Demo ke liHae **Tareeka 1** aasaan hai.

### Tareeka 1 — Reset (original dummy data wapas)
- Sidebar → neeche **Session → Reset demo data**.
- Turant original seed data wapas (14 risks etc.). Yeh "demo-ready" start hai.
- Use karo jab aap bana-banaya data dikhana chahte ho.

### Tareeka 2 — Bilkul khaali (sab khud banao)
Agar aap **zero se** har cheez banate dikhana chahte ho:
1. Reset karo (clean base).
2. Har screen par records ko **delete** (trash icon) karke hata do — ya
3. (Behtar) Main aapke liye ek **"blank seed"** bana sakta hoon jisme sirf 1
   company + 1 user ho, baaki sab khaali — bolo toh bana dun.

> Demo ke liye suggestion: **Tareeka 1 (Reset)** se start karo, phir ek **naya
> risk khud banao** — isse "clean base + live creation" dono dikh jaata hai.

---

## PART 1 — Kaun kya banata hai (role ka kaam)

System ek pyramid hai. Upar wala neeche wale ke liye zameen banata hai.

```
Super Admin      → Org hierarchy (group, company, location, dept),
                   categories, users/roles banata hai.  [setup]
     │
Group Admin      → apne group ki companies/users manage, approve.
Company Admin    → apni company ke location/dept/users manage.
     │
Risk Analyst /   → ASLI risk data banate hain (Data entry).  [makers]
Risk Manager
     │
Dept/Location    → risk ko approve/check karte hain.  [checkers]
Head, Approver
     │
CRO / Auditor    → dashboard padhte hain, decide/jaanch.  [readers]
```

**Yaad rakho:** org hierarchy pehle banti hai (Super/Company Admin), phir uske
andar risk banta hai (Analyst/Manager). Risk ke bina koi assessment nahi.

---

## PART 2 — Fresh start ka poora order (kya pehle, kya baad mein)

```
1. Group Company   (Super Admin)   — sabse upar ki entity
2. Company         (Super/Group)   — group ke andar
3. Location        (Company Admin) — company ke andar (plant/office)
4. Department      (Company Admin) — location ke andar
5. User + Role     (Admin)         — kaun kaam karega
      │  (ab zameen taiyaar — risk banana shuru)
6. Risk Identification (Analyst)   — risk khud banao
7. Risk Assessment     (Analyst)   — risk ko rate karo
8. Control / Treatment / Review    — aage ke stage
9. KRI / KPI / Escalation / Maturity
```

---

## PART 3 — Step by step, ORIGIN + MOTIVE + real-time

> Tip: har form par **"Quick fill from a template"** ya **🎲 Random sample**
> use karo — type karne ki zaroorat nahi, turant bhar jaata hai.

### STEP 1 — Group Company banao
- **Kaun:** Super Admin (`ananya.iyer@komorebi.io`)
- **Kahan:** Sidebar → Org hierarchy → **Group companies** → New
- **Origin:** aap khud banate ho — yeh sabse upar ki entity (jaise "Reliance Group")
- **Motive:** poore ERM ka sabse upar ka container; iske andar companies aati hain
- **Real-time:** org tree mein top node ban jaata hai; aage companies isi se judengi

### STEP 2 — Company banao
- **Kaun:** Super Admin / Group Admin
- **Kahan:** Org hierarchy → **Companies** → New
- **Origin:** Group company dropdown se parent chuno (Step 1 wala)
- **Motive:** actual business unit jiska risk track hoga
- **Real-time:** company dropdown har jagah available ho jaati hai (scope ke liye)

### STEP 3 — Location banao
- **Kaun:** Company Admin
- **Kahan:** Org hierarchy → **Locations** → New
- **Origin:** Company chuno (Step 2); plant/office ka naam
- **Motive:** risk kahan hai (Mumbai plant, Delhi HQ) — "by location" charts isi se
- **Real-time:** location dropdown + dashboard location filter active

### STEP 4 — Department banao
- **Kaun:** Company Admin
- **Kahan:** Org hierarchy → **Departments** → New
- **Origin:** Location chuno (Step 3); dept ka naam (Operations/Finance)
- **Motive:** risk kis team ka hai; department-wise exposure chart isi se
- **Real-time:** department dropdown + "by department" chart taiyaar

### STEP 5 — User + Role banao
- **Kaun:** Admin
- **Kahan:** User & role management → **Users** → New
- **Origin:** naam/email + role chuno (Risk Analyst, Manager…) + org placement
- **Motive:** kaun data banayega/approve karega; scope isi se decide hota hai
- **Real-time:** woh user ab login karke apne scope ka kaam kar sakta hai

> Ab zameen taiyaar hai. Risk banana shuru.

### STEP 6 — Risk Identification (ASLI risk banao)
- **Kaun:** Risk Analyst (`neha.kulkarni@abcmfg.co.in`)
- **Kahan:** ERM lifecycle → **Data entry → Risk Identification** → New
- **Origin:**
  - Risk Title — khud type (jaise `Warehouse fire hazard`)
  - **Sub Risk — khud add karo** (type karke Enter, kai add kar sakte ho)
  - Department/Location/Owner — Step 3/4/5 ke live records se chuno
- **Motive:** risk ko register mein darj karna — baaki sab stages isi se judte hain
- **Real-time:** Dashboard Risk register mein nayi row, Total +1, donut/heatmap update

### STEP 7 — Risk Assessment (rate karo)
- **Kaun:** Risk Analyst / Manager
- **Kahan:** Data entry → **Risk Assessment** → New
- **Upar:** Qualitative / Quantitative toggle (Quant = paise wale fields jodta hai)
- **Origin:**
  - Risk Title — **Step 6 ke risks ka dropdown** (naya risk yahan dikhega)
  - Sub Risk — chune hue risk ke **apne aap** aate hain
  - Likelihood + Velocity + 5 Impacts — fixed 1–5 scales
- **Motive:** risk kitna bada hai — rating banana
- **Formula (real):** Gross Impact = 5 impacts ka sum (5–25); Rating = (Likelihood
  + Velocity) × Gross Impact (10–250) → Very Low…Critical
- **Real-time:** Risk register ka Inherent rating + Prioritisation isi se banta hai

### STEP 8 — Control / Treatment / Review
- **Kaun:** Risk Manager
- **Origin:** har jagah **Risk Title = Step 6 ke risks**, Sub Risk = chune risk ke
- **Motive:**
  - Control — risk ko rokne wale control + effectiveness %
  - Treatment — kya karenge (Mitigate/Accept…) + status
  - Review — controls ke baad residual (bacha hua) risk
- **Real-time:** Treatment column, control-effectiveness chart, residual rating

### STEP 9 — KRI / KPI / Escalation / Maturity
- **Kaun:** KRI Monitor / Manager
- **Motive:** indicators track karna, breach par escalate, program maturity naapna
- **Real-time:** KRI tables, escalation matrix, maturity scorecard

### STEP 10 — Approve karo (checker)
- **Kaun:** Department Head (`farah.khan@abcmfg.co.in`)
- **Kahan:** Governance → Approval inbox
- **Motive:** maker-checker — jisne banaya woh approve nahi kar sakta
- **Real-time:** record status Approved ho jaata hai

### STEP 11 — Dekho / Decide (reader)
- **Kaun:** CRO (`devika.rao@conglomerate.co.in`) — poora group dekhta hai
- **Motive:** dashboard se decision; filters se drill (company/location/band)
- **Auditor** (`imran.qureshi@…`) — audit log mein kisne kya kiya

---

## PART 4 — Naya data seed.json mein bhi save hota hai (naya)

- Jo bhi record aap **create/edit** karte ho, woh **`seed.json` file mein bhi
  save** ho jaata hai (dev server chalte waqt).
- Matlab reset ke baad bhi woh rehta hai, aur sab users ko dikhta hai.
- Yeh sirf `npm run dev` ke dauraan hota hai (demo/dev mode).

---

## PART 5 — Demo bolne ka order (1 line each)

1. **Reset** → clean start.
2. **Super Admin** se org banao: Group → Company → Location → Department.
3. **User** banao (Risk Analyst).
4. Analyst se **Risk Identification** → risk + sub-risks khud banao → dashboard +1.
5. **Risk Assessment** → same risk chuno → sub-risk auto → rating banta hai.
6. **Head** se approve, **CRO** se dashboard dekho, **Auditor** se trail.
7. Bolo: *"Dashboard = Data entry ka live mirror; har role apna kaam karta hai;
   org pehle, risk baad mein; sab seed.json mein save bhi hota hai."*

---

## PART 6 — Ek line mein origin & motive (yaad rakhne ke liye)

| Cheez | Origin (kahan se) | Motive (kyun) |
| --- | --- | --- |
| Group Company | Super Admin khud banata | Sabse upar ka container |
| Company | Group ke andar | Business unit jiska risk track ho |
| Location | Company ke andar | Risk kahan hai |
| Department | Location ke andar | Risk kis team ka |
| User/Role | Admin banata | Kaun kaam karega + scope |
| Risk | Analyst khud banata | Register mein darj; sab iska aadhaar |
| Sub Risk | Analyst khud add karta | Risk ke pehlu; aage auto-carry |
| Assessment | Risk se juda | Risk kitna bada (rating) |
| Treatment | Risk se juda | Risk ko kaise kam karein |
| Review | Risk se juda | Controls ke baad bacha risk |
| Approval | Head/Approver | Maker-checker, galti rokna |
| Dashboard | Sab data ka mirror | Decision + reporting |
