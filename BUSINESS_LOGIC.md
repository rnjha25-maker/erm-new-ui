# KOMOREBI ERM — Business Logic & What It Achieves

This document explains the **rules and calculations** the system runs behind the
screens, and the **business outcome** each one delivers. Every formula below is
the one actually implemented (`src/lib/risk.js`, `src/lib/access.js`), with its
BRD section noted.

Think of it in two halves:

```
┌─────────────────────────────┐     ┌──────────────────────────────┐
│   ACCESS LOGIC               │     │   RISK LOGIC                  │
│   who sees / does what,      │     │   how raw inputs become       │
│   over which records         │     │   ratings, scores, statuses   │
│   (Role × Permission × Scope)│     │   (the ERM calculations)      │
└─────────────────────────────┘     └──────────────────────────────┘
            guards                            computes
```

---

## PART A — ACCESS LOGIC (who can do what, where)

### A.1 The three-part model

Access is **not** just roles. It is three independent questions:

```
   Role        WHO you are        e.g. "Risk Manager"
   Permission  WHAT the action is e.g. "RISKID_CREATE"
   Scope       WHERE it applies   e.g. "their company"
```

So `Risk Manager + RISKID_CREATE + COMPANY` and
`Super Admin + RISKID_CREATE + ALL` are the **same permission** with different
boundaries. **Permission answers *whether*; scope answers *over which rows*.**

**Achieves:** one permission vocabulary reused at every org level — no need for
"company-create-risk" vs "group-create-risk" as separate permissions.

### A.2 Effective permissions (grant/deny resolution)

```
effective = (role's permissions)  + (user's extra grants)  − (user's denies)
                                                              ↑ deny always wins
```

**Achieves:** fine-grained exceptions without new roles — e.g. "take
RISK_DELETE away from this one admin" is a single deny, not a new role.

### A.3 Scope resolution — the containment chain

```
ALL ⊃ GROUP ⊃ COMPANY ⊃ LOCATION ⊃ DEPARTMENT
(a scope sees everything narrower than itself, nothing wider)
```

- A role's `scope` is the **ceiling**.
- If a user lacks the assignment for their role's scope, the resolver **walks
  up** to the narrowest scope they actually hold (so a department-scoped role
  with no department doesn't blank the whole app).
- **Department Isolation Rule (BRD §4.4):** a department-scope user **cannot**
  see any other department or location, even in the same company. Enforced
  strictly — no silent widening to company level.

**Achieves:** correct data partitioning. Kabir (ABC Mfg) never sees Northwind's
risks; a department head never sees a sibling department's risks.

### A.4 Record-level rules (RRAM R7–R10)

Beyond scope, four record-level rules apply:

| Rule | What it does | Business outcome |
|---|---|---|
| **R7 Assigned-item** | Owners/assignees may View/Edit their own record even outside their org scope | A risk owner keeps access to their risk if they move teams |
| **R8 Restricted** | Confidential / fraud / whistle-blower / legal records visible only to maker, assignees, right-holders | Sensitive cases stay need-to-know |
| **R9 Maker-checker** | A user can **never approve** a record they created/submitted | Segregation of duties; no self-approval |
| **R10 Cross-company** | A record linked to several companies is visible if your scope covers **any** of them; editing needs the owning company | Shared/group risks visible to all stakeholders, edited by the owner |

**Achieves:** governance and audit integrity — the controls auditors expect
(SoD, least privilege, confidentiality) are enforced by code, not convention.

### A.5 Scope defaults on create

When a user creates a record, the org fields **at or above their scope are
pinned automatically** (a Mumbai-Operations analyst's new risk is auto-tagged
ABC Mfg → Mumbai → Operations; those fields aren't even shown).

**Achieves:** records can't "escape" their creator's scope, and data entry is
faster (fewer fields to pick).

---

## PART B — RISK LOGIC (how inputs become ratings)

All risk math lives in `src/lib/risk.js`. Inputs come from Data entry; outputs
drive the dashboard.

### B.1 Inherent & Residual Risk Rating (BRD §5.2.1)

```
score = Likelihood (1–5)  ×  Impact (1–5)        → 1 … 25

band:   Low      1–5
        Medium   6–12
        High     13–19
        Critical 20–25
```

- **Inherent** = likelihood × impact (before controls).
- **Residual** = revised likelihood × revised impact (after controls, from the
  Risk Review stage).

**Achieves:** a single, consistent risk score used everywhere (register,
heatmap, top-10, summaries) — committees never see two different numbers for the
same risk.

### B.2 Risk Heat Map (BRD §7.3)

A 5×5 grid: impact down the rows, likelihood across the columns, each cell
coloured by its `likelihood × impact` band, holding the count of risks there.

**Achieves:** the one-glance "where are our worst risks" view — worst case top
right.

### B.3 Top 10 Risks

Sort all risks by inherent score, descending; take 10.

**Achieves:** instant focus on the highest-scored exposures for the agenda.

### B.4 Control Effectiveness (BRD §5.3.2)

```
score = (Design score + Operating score) / 2        (each 1–5)

rating: Highly Effective   ≥ 4
        Effective          3 – 3.9
        Partially Effective 2 – 2.9
        Ineffective        < 2
```

**Achieves:** an objective measure of whether a control actually works, feeding
the residual rating and the control-effectiveness chart.

### B.5 Change in Risk Level (BRD §5.5)

```
after > before → Increased
after < before → Decreased
after = before → Unchanged
```

**Achieves:** shows whether treatment is working over time — a risk going
Decreased after controls is the proof point.

### B.6 KRI logic (BRD §5.6.2) — status, variance, trend

**Status (Green / Amber / Red)** — direction-aware:

```
if KRI breaches on the way UP  (e.g. error rate):  actual ≥ threshold → breach
if KRI breaches on the way DOWN (e.g. uptime):     actual ≤ threshold → breach

Red if red threshold breached, else Amber if amber breached, else Green
```

**Variance:** absolute change + percent change vs previous period.

**Trend (Improving / Stable / Deteriorating):** also direction-aware — a falling
error rate and a rising uptime both read as *Improving*.

**Achieves:** early-warning signals that are correct regardless of whether
"higher" or "lower" is bad — no false alarms from naïve bigger-is-worse logic.

### B.7 ERM Maturity (BRD §5.7)

```
overall score = average of the dimension scores (each 1–5, equal weight)
level         = nearest whole level (1…5) on the maturity scale
```

**Achieves:** a defensible maturity level for the board, with the weighting
choice stated explicitly rather than hidden.

### B.8 Risk Appetite

`aboveAppetite(risks, threshold)` = risks whose **residual** score still exceeds
the configured appetite threshold.

**Achieves:** flags the risks that remain unacceptable **after** treatment — the
list management must act on.

---

## PART C — HOW THE LOGIC FLOWS END-TO-END

```
DATA ENTRY (raw inputs)
   likelihood, impact, control design/operating,
   revised likelihood/impact, KRI readings, maturity marks
            │
            ▼
RISK LOGIC (src/lib/risk.js)
   severity() → inherent/residual band
   controlEffectiveness() → rating
   kriStatus()/kriTrend() → Green/Amber/Red + trend
   maturityScore() → level
            │
            ▼
ACCESS LOGIC (src/lib/access.js)
   scopeRows() trims to the viewer's scope
   canOnRecord() applies R7–R10
            │
            ▼
DASHBOARD
   register, heatmap, top-10, control chart, KRI tables,
   maturity scorecard — each a computed, scoped view
```

**One sentence:** raw numbers go in through Data entry → risk logic turns them
into ratings/scores/statuses → access logic trims them to who's looking → the
dashboard draws the result.

---

## PART D — WHAT THE SYSTEM ACHIEVES (business value)

| Capability | The logic behind it | Business value |
|---|---|---|
| **Consistent risk scoring** | §5.2.1 bands, computed once | Everyone sees the same rating for a risk |
| **Before/after view** | Inherent vs Residual | Proves controls reduce exposure |
| **Objective control rating** | §5.3.2 design+operating average | Know which controls actually work |
| **Early warning** | §5.6.2 direction-aware KRI status/trend | Act before a breach becomes a loss |
| **Board-ready maturity** | §5.7 weighted average → level | Defensible maturity reporting |
| **Appetite breach list** | residual > threshold | Focus management on what's still unacceptable |
| **Correct data partitioning** | Scope chain + dept isolation | Each entity sees only its own data |
| **Segregation of duties** | Maker-checker (R9) | No self-approval; audit-clean |
| **Least privilege + exceptions** | role + grants − denies | Precise access without role sprawl |
| **Configurable capture** | category-driven forms | Change what's captured with no code change |
| **Real-time dashboard** | computed-on-render from records | Decisions on current data, not stale reports |

---

## PART E — THE GOVERNANCE LOOP (what it all adds up to)

```
        ┌──────────────────────────────────────────────┐
        │                                                │
        ▼                                                │
   IDENTIFY ─▶ ASSESS ─▶ CONTROL ─▶ TREAT ─▶ REVIEW ─▶ MONITOR
   (register) (inherent) (effec-   (residual (change  (KRI status
              rating)    tiveness) rating)   in level) + trend)
        │                                                │
        └────────── escalation + maturity ───────────────┘
                 (above-appetite risks escalate;
                  maturity tracks the program itself)
```

The system turns scattered data entry into a **closed governance loop**: risks
are identified, scored, controlled, treated, re-scored, and monitored — with
access rules keeping every entity's data isolated and every approval honest, and
a dashboard that always reflects the current state.
```
