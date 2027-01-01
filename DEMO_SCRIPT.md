# KOMOREBI ERM — Demo Script

A click-through walkthrough mapped to the BRD. Every account, risk, KRI and
approval named below is in the seed data, so you can run this live without
preparing anything. Password is ignored in the demo — any value signs in, or
click a role tile on the login screen.

Suggested length: 12–15 minutes. Section headings cite the BRD section each
part demonstrates.

---

## 0. Before you start

- Run `npm run dev` and open the app.
- Have this file open on a second monitor or printed.
- If you have made edits while clicking around, "Reset demo data" (sidebar →
  Session) puts everything back to this script's starting state.

The one sentence to open with:

> "KOMOREBI is a multi-tenant ERM platform. The thing that makes it an ERM
> platform rather than a shared spreadsheet is that **every record is anchored
> to a six-level org hierarchy, and what you see is decided by your role, your
> scope, and a page-level permission matrix.** I'll show that first, because
> everything else sits on top of it."

---

## 1. The access model — the spine of the product (BRD §3, §4)

**Sign in as the Super Admin — Ananya Iyer (`ananya.iyer@komorebi.io`).**

1. Point at the **left brand panel on the login screen**: the six levels, L1
   Group Company down to L6 Business Vertical. "This is BRD §3.1. Data lives
   somewhere on this chain."
2. Once in, open **Access hierarchy** (sidebar → Platform).
   - The **six rungs** are §3.1. Beside each is "N of M in scope" — as Super
     Admin you see all of them.
   - The **ERM lifecycle flow** below is §5, the seven modules in order.
   - The **scope table** at the bottom is §4.3 — the seven scope types and the
     access boundary each produces.
   - The **page-rights grid** (V C E D A per page) is §4.4 — "this is the
     permission matrix from the BRD, rendered live from the same codes the app
     actually checks."

> Takeaway: "Access is the intersection of three things — role, scope, and the
> page matrix. Hold that thought; I'll now sign in as narrower roles and you'll
> watch the app physically shrink."

---

## 2. Scope narrowing, level by level (BRD §4.3)

Sign in as each of these in turn. Each time, glance at the **top bar
breadcrumb** (the §3.1 chain to where they sit) and the **scope banner** on any
screen (role · scope · row counts).

| Sign in as                   | Email                            | What to point out                                                           |
| ---------------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| Group Admin — Rohan Mehta    | `rohan.mehta@conglomerate.co.in` | Breadcrumb: group only. Sees both companies' risks.                         |
| Company Admin — Priya Nair   | `priya.nair@abcmfg.co.in`        | Breadcrumb: group / ABC Manufacturing. Risk register drops to that company. |
| Location Head — Vikram Patil | `vikram.patil@abcmfg.co.in`      | Breadcrumb adds Mumbai Plant. Narrower again.                               |
| Department Head — Farah Khan | `farah.khan@abcmfg.co.in`        | Breadcrumb ends at Operations. Register shows only Operations risks.        |

> Takeaway: "Same build, same data. The sidebar and every table reshaped
> themselves to the signed-in person's boundary. Nothing is greyed out — it's
> gone, because it was never queried."

---

## 3. Department isolation — the hard guarantee (BRD §4.4)

This is the single most important thing to land, because it's the BRD's
strictest rule ("a department user CANNOT view data from any other department
or location, even within the same company").

**Still as Farah Khan (Operations, Department Head):**

1. Open **Risk register**. Count the rows — three Operations risks.
2. Open the **Dashboard**. Try the **Department filter** — only Operations is
   offered. There is no way to even ask about another department.

**Now sign in as Neha Kulkarni (`neha.kulkarni@abcmfg.co.in`) — Risk Analyst,
also Operations:** she sees the same Operations risks, and can create/edit, but
the approve action is absent.

**Then Siddharth Bose (`siddharth.bose@abcmfg.co.in`) — Risk Analyst, Finance,
same company:** completely different risks. Same company, same role, different
department — zero overlap.

> Takeaway: "Two analysts, one company. Neither can see the other's register.
> That's enforced in the data layer, not hidden in the UI."

---

## 4. The ERM lifecycle — a risk end to end (BRD §5)

**Sign in as the Risk Manager — Kabir Shah (`kabir.shah@abcmfg.co.in`).** He has
full access to every lifecycle module within ABC Manufacturing, which makes him
the right narrator for the flow.

Walk one risk through the seven §5 modules. Use the press-line risk
`ABC-OPS-2026-001` as the thread:

1. **Risk Identification (§5.1)** — open the Risk register, open
   `ABC-OPS-2026-001`. Show the fields: category, source, root cause, the
   auto-generated ID in `[CO]-[DEPT]-[YEAR]-[SEQ]` format. Click **New risk** to
   show the full capture form (rich text, the dependent sub-category dropdown,
   the confidentiality toggle) — then cancel.
2. **Risk Assessment (§5.2)** — Risk Assessments. Show inherent likelihood ×
   impact giving a 1–25 score and its colour band, and residual below it.
3. **Control Identification + Assessment (§5.3)** — Controls, then Control
   Assessments. Design + operating effectiveness averaging to a rating.
4. **Risk Treatment (§5.4)** — Treatment plans. Open one and show the
   **repeating "actions" section** (owner, target date, priority per row) and
   the progress slider. Mention the Accept strategy forces a rationale.
5. **Risk Review (§5.5)** — Risk reviews. Updated score vs previous, the
   change-in-level indicator.
6. **KRI (§5.6)** — covered in detail in section 5 below.
7. **ERM Maturity (§5.7)** — Maturity assessments. Open the ABC one: six
   dimensions scored 1–5, overall score, target level, improvement roadmap.

> Takeaway: "Identify → assess → control → treat → review, plus KRIs and a
> maturity view. That's the ISO 31000 lifecycle the BRD specifies, each stage a
> real form with the BRD's exact fields."

---

## 5. KRIs and the alert story (BRD §5.6, §8)

**Sign in as the KRI Monitor — Meera Joshi (`meera.joshi@abcmfg.co.in`).** Note
her sidebar is tiny — §4.2 says this role is "KRI module and Dashboard only",
and that is exactly what she gets.

1. Open **KRI readings**. Point at the traffic-light status column — each
   reading auto-classified Green/Amber/Red against its thresholds, with a trend
   arrow and variance from the prior period.
2. The platform-error-budget KRI (`NWT-KRI-2026-010`) and the cold-chain one
   (`ARI-KRI-2026-009`) have readings that breached — show how the status
   computes from the threshold direction, not just "bigger is worse" (ERP
   availability breaches by going _below_ its threshold).

**Now the notification side — sign in as the CRO, Devika Rao
(`devika.rao@conglomerate.co.in`):**

3. The **bell icon** in the top bar carries an unread count (§8.1). Open it.
4. Open **Alerts & notifications**:
   - **Trigger matrix tab** — the 18 §8.2 events with recipients, priority and
     delivery mode. Toggle one on/off to show it's configurable per §8.1.
   - **Notification centre tab** — her inbox, including the Red-KRI escalation
     and the overdue-approval alert.
   - **Email preview tab** — the §8.3 scheduled email-dashboard configuration.

> Be honest here: "Nothing is actually emailed — there's no SMTP backend in a
> demo. This is the configuration and the in-app side of §8. The 'Not in this
> build' note on the page says so."

---

## 6. Approvals and separation of duties (BRD §6)

**Sign in as the Risk Approver — Sunita Deshpande
(`sunita.deshpande@abcmfg.co.in`).**

1. Open **Approval inbox**. Several items are waiting; one Risk Assessment is
   **Overdue** past its SLA — point at the ageing column.
2. Open an item assigned to her and **Approve** it with a comment. Show that
   approving moves the underlying record's status, not just the queue entry.
3. The key §4.2 point: find an item she can't act on and show the "no rights"
   state — **you cannot approve something you submitted** (separation of
   duties), and a role with no Approve right on that module can't decide at all.
4. Scroll to the **§6.2 standard chains table** — the default approval route and
   escalation trigger per module.

> Takeaway: "The workflow engine routes a submission through named stages with
> SLAs, and the platform enforces that the submitter and the approver are
> different people."

---

## 7. Dashboard and reporting (BRD §7, §10.1)

**Sign back in as the Company Admin — Priya Nair
(`priya.nair@abcmfg.co.in`)** for a full-company picture.

1. **Dashboard** — walk the widgets: heat map (toggle inherent/residual), risk
   by category, level-summary KPIs, top-10 table, KRI status, treatment status,
   approval queue, control effectiveness, maturity, overdue items, my actions.
2. Use the **filter bar** — pick a department and watch every widget narrow
   together. "This is §7.2; the filters cascade and all widgets share them."
3. **Reports & export** — export the Risk register to CSV. Note it only exports
   rows in scope, and the export is written to the audit log (§10.1).

> Honest note: §7.1 drag-and-drop layouts, saved tabs and PDF/PNG export are
> listed in the "Not in this build" panel — they need a persistence backend.

---

## 8. Close — what's real vs. what's scoped out

End on this, so expectations are clear:

**Fully working in the demo:**

- §3 six-level hierarchy with all config fields
- §4 the full RRAM matrix: 13 roles, 7 scopes, 80 page permissions, department
  isolation
- §5 all seven lifecycle modules with the BRD's fields and auto-calculations
- §6 approval inbox with SLA tracking and separation of duties
- §7 dashboard with the filter bar and widgets; CSV export
- §8 the trigger matrix, in-app notification centre and email-dashboard config

**Deliberately not built (needs a backend — §9 architecture):**

- Actual email/SMS sending, SSO/SAML/MFA, row-level DB security, Elasticsearch
  search, drag-and-drop dashboard layouts, PDF/Excel export, the geographic risk
  map. Each of these is surfaced in-app as a labelled "Not in this build" note
  rather than faked.

> Closing line: "Everything you clicked is driven by the same seed data and the
> same permission matrix the BRD specifies. The access model is the real work;
> the screens are the proof it holds."

---

## Quick reference — accounts by role

| Level | Role                      | Email                              |
| ----- | ------------------------- | ---------------------------------- |
| L0    | Super Admin               | `ananya.iyer@komorebi.io`          |
| L1    | Group Admin               | `rohan.mehta@conglomerate.co.in`   |
| L1    | Executive / CRO           | `devika.rao@conglomerate.co.in`    |
| L2    | Company Admin             | `priya.nair@abcmfg.co.in`          |
| L3    | Risk Manager              | `kabir.shah@abcmfg.co.in`          |
| L3    | Location Head             | `vikram.patil@abcmfg.co.in`        |
| L4    | Risk Approver             | `sunita.deshpande@abcmfg.co.in`    |
| L4    | Risk Reviewer             | `harish.pillai@abcmfg.co.in`       |
| L4    | Department Head           | `farah.khan@abcmfg.co.in`          |
| L5    | Risk Analyst (Operations) | `neha.kulkarni@abcmfg.co.in`       |
| L5    | Risk Analyst (Finance)    | `siddharth.bose@abcmfg.co.in`      |
| L5    | KRI Monitor               | `meera.joshi@abcmfg.co.in`         |
| L5    | Auditor                   | `imran.qureshi@conglomerate.co.in` |

The first six roles are one-click tiles on the login screen; the rest are under
"All 14 demo accounts".
