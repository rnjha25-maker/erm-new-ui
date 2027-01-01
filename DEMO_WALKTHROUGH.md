# KOMOREBI — 10-Minute Demo (one story)

One real scenario, five people, told the way the BRD intends it. No feature
tour — just follow the risk and let each screen explain itself.

> **The story:** A press line at ABC Manufacturing's Mumbai plant keeps breaking
> down and halting car-part production. Follow that one risk from the factory
> floor up to the Chief Risk Officer, and you've seen the whole platform.

Password is ignored — any value signs in, or click a role tile on the login
screen. "Reset demo data" (sidebar → Session) restores everything.

---

## The cast (sign in as each when the story reaches them)

| # | Person | Role | Email |
|---|--------|------|-------|
| 1 | Farah Khan | Department Head, Operations | `farah.khan@abcmfg.co.in` |
| 2 | Kabir Shah | Risk Manager | `kabir.shah@abcmfg.co.in` |
| 3 | Sunita Deshpande | Risk Approver | `sunita.deshpande@abcmfg.co.in` |
| 4 | Meera Joshi | KRI Monitor | `meera.joshi@abcmfg.co.in` |
| 5 | Devika Rao | Chief Risk Officer | `devika.rao@conglomerate.co.in` |

---

## Scene 1 — The floor manager owns the risk  (BRD §3, §4)

**Sign in as Farah Khan.**

Say: *"Farah runs Operations at the Mumbai plant. Watch what she can see."*

- Point at the **top bar**: the breadcrumb ends at **Operations**. That's her
  whole world.
- Open **Risk register**. Only **Operations** risks — three of them. Open
  **`ABC-OPS-2026-001`, "Critical press-line breakdown."**
- One line to land §4: *"Farah literally cannot see Finance or IT risks. Not
  greyed out — not loaded. In the BRD this is the department-isolation rule, and
  it's the whole reason this isn't a shared spreadsheet."*

**90 seconds. Move on.**

---

## Scene 2 — The risk manager works the lifecycle  (BRD §5)

**Sign in as Kabir Shah.** His sidebar is much bigger — he runs risk for the
whole company.

Say: *"Kabir takes Farah's risk through the ISO 31000 lifecycle. Same risk,
four stages."*

1. **Risk register** → open `ABC-OPS-2026-001`. "Identified — category, cause,
   owner. Step one."
2. **Risk assessments** → "Scored it: likelihood × impact. High. Step two."
3. **Treatment plans** → open **"Press-line resilience programme."** Show the
   progress bar at **65%** and the action list. "He's funding a fix and tracking
   it. Step three."
4. **KRI readings** → "And he set an early-warning signal — press-line downtime.
   If it climbs, he knows before the line stops again."

One line to land §5: *"Identify, assess, treat, monitor. That's the ERM
lifecycle the BRD asks for, and it's the same risk flowing through all of it."*

**3 minutes. This is the core — don't rush it.**

---

## Scene 3 — A second risk needs sign-off  (BRD §6)

**Sign in as Sunita Deshpande.**

Say: *"Nothing serious gets approved by the person who raised it. Sunita is the
approver."*

- Open **Approval inbox**. Point at the item that's **Overdue** — "past its SLA;
  the system is tracking the clock."
- Approve one item with a comment.
- The point to make: find an item she can't act on → *"She can't approve things
  she submitted herself. The BRD calls this separation of duties — the platform
  enforces it, she can't switch it off."*

**90 seconds.**

---

## Scene 4 — The warning light goes amber  (BRD §5.6, §8)

**Sign in as Meera Joshi.** Her sidebar is tiny — *"Meera only watches
indicators. That's all her role can reach."*

- Open **KRI readings**. Point at the **Green / Amber / Red** dots. "Each reading
  grades itself automatically against its thresholds."
- Find an **Amber or Red** one. "When this trips, it doesn't just sit here —"

**Sign in as Devika Rao, the CRO.**

- Point at the **bell icon** with its unread count.
- Open **Alerts & notifications** → her inbox has the escalation. *"A red
  indicator and an overdue approval both bubbled up to the CRO automatically.
  That's §8 — the right person hears about it without anyone forwarding an
  email."*

Be honest: *"No email actually leaves the system in this demo — there's no mail
server. This is the alerting logic and the in-app side; the app says so on the
page."*

**2 minutes.**

---

## Scene 5 — The executive view  (BRD §7)

**Stay as Devika Rao (CRO).**

- Open the **Dashboard**. *"Devika never touches a single risk form. She sees the
  whole group: the heat map, the worst risks, which treatments are slipping,
  which indicators are red."*
- Use the **filter bar** — pick a company or department and watch every chart
  move together.

One line to close: *"Farah on the factory floor and Devika in the boardroom are
in the same app, looking at the same data — each sees exactly their slice, and
no more. That's enterprise risk management."*

**90 seconds. Stop here.**

---

## If someone asks "is this the whole BRD?"

Short answer:

> "The access model, the six-level hierarchy, all seven lifecycle modules, the
> approval workflow, the dashboard and the alert logic are all here and working
> on real data. What's not built is the infrastructure a demo can't fake —
> actual email/SMS, single sign-on, PDF export. Those are flagged inside the app
> as 'Not in this build' rather than mocked up."

---

## Cheat sheet (tape this to your monitor)

```
Scene 1  Farah Khan      farah.khan@abcmfg.co.in       -> Risk register (isolation)
Scene 2  Kabir Shah      kabir.shah@abcmfg.co.in       -> Register, Assessments, Treatment 65%, KRI
Scene 3  Sunita Deshpande sunita.deshpande@abcmfg.co.in -> Approval inbox (overdue + sep. of duties)
Scene 4  Meera Joshi     meera.joshi@abcmfg.co.in      -> KRI readings (amber/red)
         Devika Rao      devika.rao@conglomerate.co.in -> bell + Alerts
Scene 5  Devika Rao      (same)                        -> Dashboard + filter
```

Risk to follow the whole way: **ABC-OPS-2026-001 — "Critical press-line breakdown"**
