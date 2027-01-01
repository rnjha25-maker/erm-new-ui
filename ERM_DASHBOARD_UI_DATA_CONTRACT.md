# ERM Dashboard — UI Data Contract (graph-first)

This document is **UI-first**: it lists every graph / widget the ERM Dashboard
renders and, for each, the exact **data format** the frontend needs to draw it.
It is deliberately **independent of any API** — define the backend response to
match these shapes (or adapt with a thin mapper) and every chart renders.

How to read it:

- **Widget** — the panel title shown on the dashboard.
- **Chart type** — how it's drawn (StatCard / Bar / Grouped-Bar / Donut / Pie /
  Line / Heatmap / Stacked-breakdown / Table).
- **Shows** — the business meaning.
- **Data shape** — the JSON the UI consumes for that widget.
- **Example** — a concrete sample.

Two reusable shapes appear throughout, so they're named once:

```jsonc
// COUNT ITEM — one slice/bar: a label and its count.
{ "key": "OPERATIONAL", "displayLabel": "Operational", "count": 22 }

// BREAKDOWN ROW — an entity with a total and a per-band split.
{
  "key": "14318",
  "displayLabel": "ERM",
  "total": 3,
  "breakdown": [
    { "key": "Critical", "displayLabel": "Critical", "count": 2 },
    { "key": "Medium",   "displayLabel": "Medium",   "count": 1 }
  ]
}
```

Colour/tone is decided by the UI from the `key` (e.g. CRITICAL → red), so the
data only needs `key`, `displayLabel`, `count`/`total`/`breakdown`.

---

## 0. Filter rail (controls, not a graph)

The left rail drives the query for everything below. These are inputs the UI
sends; the backend echoes nothing for them.

| Filter               | Values                                                  | Purpose                        |
| -------------------- | ------------------------------------------------------- | ------------------------------ |
| Company              | `All` + company list                                    | Scope to one company           |
| Evaluation Frequency | All Charts / Monthly / Quarterly / Half-Yearly / Yearly | KRI/KPI series granularity     |
| Business Function    | All + departments                                       | Scope to a department/function |
| Location             | All + branches                                          | Scope to a branch              |
| Year                 | last 4 years                                            | Reporting year                 |
| Reporting Frequency  | Year / H1 / H2 / Q1–Q4                                  | Reporting period               |

**Request shape the UI would send (for reference):**

```jsonc
{
  "year": 2026,
  "periodType": "YEAR",
  "companyId": 14314,
  "branchId": null,
  "functionId": null,
  "frequency": "MONTHLY",
}
```

---

## 1. Top KPI cards — Risk Level Summary

- **Chart type:** StatCard × 4–5 (one per band)
- **Shows:** how many risks sit in each severity band
- **Data shape:**

```jsonc
"riskLevelSummary": [
  { "key": "CRITICAL",  "displayLabel": "Critical",  "count": 2 },
  { "key": "HIGH",      "displayLabel": "High",      "count": 2 },
  { "key": "MEDIUM",    "displayLabel": "Medium",    "count": 3 },
  { "key": "LOW",       "displayLabel": "Low",       "count": 10 },
  { "key": "VERY_LOW",  "displayLabel": "Very Low",  "count": 0 }
]
```

---

## 2. Headline totals (optional strip)

- **Chart type:** StatCard × 4
- **Shows:** programme posture at a glance
- **Data shape:**

```jsonc
{
  "totalRisks": 76,
  "withinRiskAppetite": 26,
  "riskToleranceBreached": 13,
  "overdueEvaluations": 27,
  "upcomingReview": 2,
  "totalKris": 2,
  "highRiskKris": 76,
}
```

---

## 3. Risk by Priority

- **Chart type:** Bar
- **Shows:** count of risks per priority band
- **Data shape:** array of COUNT ITEM

```jsonc
"riskSummaryPriorityBased": [
  { "key": "VERY_HIGH", "displayLabel": "Very High", "count": 0 },
  { "key": "HIGH",      "displayLabel": "High",      "count": 33 },
  { "key": "MODERATE",  "displayLabel": "Moderate",  "count": 20 },
  { "key": "LOW",       "displayLabel": "Low",       "count": 10 },
  { "key": "VERY_LOW",  "displayLabel": "Very Low",  "count": 0 }
]
```

---

## 4. Risk by Category

- **Chart type:** Donut
- **Shows:** distribution across risk categories
- **Data shape:** array of COUNT ITEM

```jsonc
"riskByCategory": [
  { "key": "OPERATIONAL",  "displayLabel": "Operational",  "count": 22 },
  { "key": "FINANCIAL",    "displayLabel": "Financial",    "count": 16 },
  { "key": "STRATEGIC",    "displayLabel": "Strategic",    "count": 22 },
  { "key": "COMPLIANCE",   "displayLabel": "Compliance",   "count": 7 },
  { "key": "REPUTATIONAL", "displayLabel": "Reputational", "count": 8 },
  { "key": "REPORTING",    "displayLabel": "Reporting",    "count": 1 }
]
```

---

## 5. Risk by Source

- **Chart type:** Pie (+ legend)
- **Shows:** where risks originate
- **Data shape:** array of COUNT ITEM

```jsonc
"riskBySource": [
  { "key": "External",   "displayLabel": "External",   "count": 35 },
  { "key": "Internal",   "displayLabel": "Internal",   "count": 18 },
  { "key": "Market",     "displayLabel": "Market",     "count": 9 },
  { "key": "Regulatory", "displayLabel": "Regulatory", "count": 8 },
  { "key": "Technology", "displayLabel": "Technology", "count": 6 }
]
```

---

## 6. Risk by Impact

- **Chart type:** Bar
- **Shows:** count per impact level
- **Data shape:** array of COUNT ITEM

```jsonc
"riskByImpact": [
  { "key": "CATASTROPHIC", "displayLabel": "Catastrophic", "count": 5 },
  { "key": "MAJOR",        "displayLabel": "Major",        "count": 11 },
  { "key": "MODERATE",     "displayLabel": "Moderate",     "count": 13 },
  { "key": "MINOR",        "displayLabel": "Minor",        "count": 9 },
  { "key": "INSIGNIFICANT","displayLabel": "Insignificant","count": 0 }
]
```

---

## 7. Treatment Strategy

- **Chart type:** Bar
- **Shows:** Accept / Avoid / Mitigate / Transfer counts
- **Data shape:** array of COUNT ITEM (normalise casing server-side so
  "accept" and "Accept" don't split into two bars)

```jsonc
"treatmentStrategy": [
  { "key": "Mitigate", "displayLabel": "Mitigate", "count": 24 },
  { "key": "Accept",   "displayLabel": "Accept",   "count": 16 },
  { "key": "Avoid",    "displayLabel": "Avoid",    "count": 11 },
  { "key": "Transfer", "displayLabel": "Transfer", "count": 5 }
]
```

---

## 8. Assessment Type (Qualitative vs Quantitative)

- **Chart type:** Pie
- **Shows:** how risks were assessed
- **Data shape:** array of COUNT ITEM

```jsonc
"assessmentType": [
  { "key": "QUALITATIVE",  "displayLabel": "Qualitative",  "count": 32 },
  { "key": "QUANTITATIVE", "displayLabel": "Quantitative", "count": 4 }
]
```

---

## 9. Risk Appetite Status

- **Chart type:** Donut
- **Shows:** within appetite / appetite breached / tolerance breached
- **Data shape:** array of COUNT ITEM

```jsonc
"riskAppetiteStatus": [
  { "key": "WITHIN",            "displayLabel": "Within Risk Appetite", "count": 16 },
  { "key": "APPETITE_BREACHED", "displayLabel": "Appetite Breached but within Tolerance", "count": 10 },
  { "key": "TOLERANCE_BREACHED","displayLabel": "Risk Tolerance Breached", "count": 3 }
]
```

---

## 10. Rating-wise Status Overview

- **Chart type:** Grouped / Stacked Bar (x = band, series = Open / In Progress / Closed)
- **Shows:** lifecycle status within each rating band
- **Data shape:** rows keyed by band, with a value per status series

```jsonc
"ratingWiseStatus": [
  { "label": "Critical", "Open": 1, "In Progress": 1, "Closed": 0 },
  { "label": "High",     "Open": 0, "In Progress": 1, "Closed": 1 },
  { "label": "Medium",   "Open": 2, "In Progress": 0, "Closed": 1 },
  { "label": "Low",      "Open": 3, "In Progress": 2, "Closed": 5 }
]
```

---

## 11. Risk Heat Map (5×5)

- **Chart type:** Heatmap grid (likelihood × impact)
- **Shows:** concentration of risks by likelihood/impact, coloured by level
- **Data shape:** axes + cells (count + dominant level + risk ids per cell)

```jsonc
"riskHeatmap": {
  "likelihoodAxis": [
    { "position": 5, "key": "LIKELY",      "displayLabel": "Likely" },
    { "position": 4, "key": "LESS_LIKELY", "displayLabel": "Less Likely" },
    { "position": 3, "key": "MODERATE",    "displayLabel": "Moderate" },
    { "position": 2, "key": "UNLIKELY",    "displayLabel": "Unlikely" },
    { "position": 1, "key": "RARE",        "displayLabel": "Rare" }
  ],
  "impactAxis": [
    { "position": 5, "key": "CATASTROPHIC", "displayLabel": "Catastrophic" },
    { "position": 4, "key": "MAJOR",        "displayLabel": "Major" },
    { "position": 3, "key": "MODERATE",     "displayLabel": "Moderate" },
    { "position": 2, "key": "MINOR",        "displayLabel": "Minor" },
    { "position": 1, "key": "INSIGNIFICANT","displayLabel": "Insignificant" }
  ],
  "cells": [
    {
      "key": "L5-I4",
      "likelihoodPosition": 5,
      "impactPosition": 4,
      "cellScore": 20,
      "cellLevelKey": "CRITICAL",
      "dominantRiskLevelKey": "CRITICAL",
      "count": 5,
      "riskIds": [96561, 96133, 96016, 81710, 67758]
    }
    // ... one object per cell (25 cells for a 5×5)
  ],
  "totalRisks": 76,
  "plottedRisks": 41
}
```

> The UI colours each cell from `dominantRiskLevelKey` (fallback
> `cellLevelKey`) and prints `count`. Empty cells have `count: 0`.

---

## 12. KRI / KPI Performance (target vs actual)

- **Chart type:** Line (two series: Actual, Target)
- **Shows:** indicator performance over periods
- **Data shape:** rows with a period label + actual + target

```jsonc
"performance": [
  { "period": "Jan", "actual": 4, "target": 5 },
  { "period": "Feb", "actual": 6, "target": 5 },
  { "period": "Mar", "actual": 3, "target": 5 }
]
```

(Alternative accepted shape: `{ "periods": ["Jan","Feb"], "actual": [4,6], "target": [5,5] }`.)

---

## 13. Rating breakdown panels (Location / Category / Function / Owner)

Four panels, same shape — each a list of BREAKDOWN ROW. The UI shows the
entity, its total, and coloured chips per band.

- **Chart type:** Stacked-breakdown list
- **Data shape:**

```jsonc
"riskRatingByLocation": [
  {
    "key": "14315", "displayLabel": "Gurugram", "total": 3,
    "breakdown": [
      { "key": "Critical", "displayLabel": "Critical", "count": 2 },
      { "key": "Medium",   "displayLabel": "Medium",   "count": 1 }
    ]
  }
]
// same shape for: riskRatingByCategory, functionWiseRiskRating, riskRatingByOwner
```

---

## 14. Financial Exposure by Risk

- **Chart type:** Table (sortable by loss)
- **Shows:** annual loss expectancy per risk
- **Data shape:**

```jsonc
"financialExposureByRisk": [
  { "riskId": 96576, "riskTitle": "Increasing Ransomware Attack", "annualLossExpectancy": 120.0, "currency": "INR" },
  { "riskId": 63251, "riskTitle": "India 2047 key challenges",    "annualLossExpectancy": 120.0, "currency": "USD" }
]
```

---

## 15. ERM Maturity (function-wise)

- **Chart type:** Table (or scorecard)
- **Shows:** maturity score + level per function
- **Data shape:**

```jsonc
"ermMaturityFunctionWise": [
  { "ermMaturityId": "14314_14386", "displayLabel": "Supply Chain", "totalWeightageScore": 80.0, "overallMaturityLevel": "Advanced" },
  { "ermMaturityId": "14314_14318", "displayLabel": "ERM",          "totalWeightageScore": 52.0, "overallMaturityLevel": "Developed" }
]
```

Optional company-wide variant:

```jsonc
"ermMaturityCompanyWise": [
  { "ermMaturityId": "14314", "displayLabel": "Airtel", "totalWeightageScore": 26.0, "overallMaturityLevel": "Emerging" }
]
```

---

## 16. Risk Register (detail table, optional)

- **Chart type:** Paginated table
- **Shows:** the underlying risks feeding the charts
- **Data shape:**

```jsonc
"riskRegister": [
  {
    "riskId": 96561,
    "riskTitle": "Risk of company",
    "category": "FINANCIAL",
    "owner": "Priya Sharma",
    "likelihood": 5,
    "impact": 20,
    "inherentScore": 100,
    "residualScore": 160,
    "rating": "HIGH",
    "status": "APPROVED"
  }
]
```

---

## One combined response (recommended)

To power the whole dashboard in a single call, wrap all sections under one
object. The UI reads each key independently, so sections can be added/omitted
without breaking others:

```jsonc
{
  "status": "SUCCESS",
  "message": null,
  "data": {
    "totalRisks": 76,
    "withinRiskAppetite": 26,
    "riskToleranceBreached": 13,
    "overdueEvaluations": 27,
    "upcomingReview": 2,
    "totalKris": 2,
    "highRiskKris": 76,

    "riskLevelSummary": [
      /* §1  COUNT ITEM[] */
    ],
    "riskSummaryPriorityBased": [
      /* §3  COUNT ITEM[] */
    ],
    "riskByCategory": [
      /* §4  COUNT ITEM[] */
    ],
    "riskBySource": [
      /* §5  COUNT ITEM[] */
    ],
    "riskByImpact": [
      /* §6  COUNT ITEM[] */
    ],
    "treatmentStrategy": [
      /* §7  COUNT ITEM[] */
    ],
    "assessmentType": [
      /* §8  COUNT ITEM[] */
    ],
    "riskAppetiteStatus": [
      /* §9  COUNT ITEM[] */
    ],
    "ratingWiseStatus": [
      /* §10 status rows  */
    ],
    "riskHeatmap": {
      /* §11 axes + cells */
    },
    "performance": [
      /* §12 line rows    */
    ],

    "riskRatingByLocation": [
      /* §13 BREAKDOWN ROW[] */
    ],
    "riskRatingByCategory": [
      /* §13 BREAKDOWN ROW[] */
    ],
    "functionWiseRiskRating": [
      /* §13 BREAKDOWN ROW[] */
    ],
    "riskRatingByOwner": [
      /* §13 BREAKDOWN ROW[] */
    ],

    "financialExposureByRisk": [
      /* §14 */
    ],
    "ermMaturityFunctionWise": [
      /* §15 */
    ],
    "riskRegister": [
      /* §16 */
    ],
  },
}
```

---

## Rules worth baking into the backend

1. **Every section is independent.** The UI renders what's present and shows a
   small "No data" note for anything empty — it never crashes on a missing key.
2. **`key` + `displayLabel` on every item.** `key` is stable (for colour/logic),
   `displayLabel` is what the user sees. Don't send only one.
3. **Normalise casing** on strategy/source/category so "accept" and "Accept"
   collapse into one bar.
4. **Counts are integers; money is a number** (`annualLossExpectancy`) with a
   separate `currency` string.
5. **Heatmap is fully pre-computed server-side** — the UI does not recompute
   likelihood×impact; it just paints `cells`.
6. **Scope filters** (companyId / branchId / functionId) narrow every section
   together; omit a filter (rather than send 0) to mean "all".
7. **Empty band/level keys** should still be returned with `count: 0` where the
   axis is fixed (priority, impact, level), so bars/axes stay stable.

---

# Static dashboard — additional widgets (§17+)

Sections §1–§16 describe the **live API overview** (`GET /erm/dashboard/overview`).
The **static** (seed-driven) dashboard renders a richer set of report tables and
analysis charts that aren't covered above. Each one below lists the shape the UI
consumes so the backend can serve the same screen when wired to the API.

Same conventions apply: every item carries `key` + `displayLabel`; the UI picks
colour/tone from `key`; empty sections render a "No data" note rather than crash.

---

## 17. Risk ratings — alternate cuts (bar / stacked-bar)

Same idea as §13 but drawn as bar charts, one panel per cut. Each is a list of
BREAKDOWN ROW (an entity + total + per-band `breakdown`). The band keys are
`Critical / High / Medium / Low` (+ `Very Low` where present).

- **Chart type:** Stacked / grouped bar (horizontal or vertical)
- **Panels, each its own key:**

```jsonc
"ratingsByLevel":        [ /* Entity / Functional / Location, by band */ ],
"ratingsByGroupCompany": [ /* one row per group company, by band     */ ],
"ratingsByCategoryBar":  [ /* one row per risk category, by band      */ ],
"categoryByBand":        [ /* x = band, series = category             */ ],
"departmentExposure":    [ /* one row per department, by band         */ ]
```

- **BREAKDOWN ROW example (reused across every panel above):**

```jsonc
{
  "key": "FUNCTIONAL",
  "displayLabel": "Functional Level",
  "total": 7,
  "breakdown": [
    { "key": "Critical", "displayLabel": "Critical", "count": 2 },
    { "key": "High", "displayLabel": "High", "count": 3 },
    { "key": "Medium", "displayLabel": "Medium", "count": 2 },
  ],
}
```

---

## 18. Risk trend (cumulative by month)

- **Chart type:** Line
- **Shows:** risks identified, running total per month
- **Data shape:** rows with a month label + cumulative value

```jsonc
"riskTrend": [
  { "key": "2026-01", "displayLabel": "Jan", "value": 4 },
  { "key": "2026-02", "displayLabel": "Feb", "value": 9 },
  { "key": "2026-03", "displayLabel": "Mar", "value": 13 }
]
```

---

## 19. Risk by status (lifecycle)

- **Chart type:** Horizontal bar
- **Shows:** where risks sit in the workflow
- **Data shape:** array of COUNT ITEM (Draft / Submitted / Under Review / Approved)

```jsonc
"riskByStatus": [
  { "key": "DRAFT",        "displayLabel": "Draft",        "count": 5 },
  { "key": "SUBMITTED",    "displayLabel": "Submitted",    "count": 8 },
  { "key": "UNDER_REVIEW", "displayLabel": "Under Review", "count": 6 },
  { "key": "APPROVED",     "displayLabel": "Approved",     "count": 20 }
]
```

---

## 20. Risk by department (ranked) & Reporting-frequency distribution

Two independent bar panels.

- **Chart type:** Horizontal bar (department) / Bar (frequency)
- **Data shape:** array of COUNT ITEM

```jsonc
"riskByDepartment": [
  { "key": "14386", "displayLabel": "Supply Chain", "count": 12 },
  { "key": "14318", "displayLabel": "ERM",          "count": 9 }
],
"reportingFrequencyDistribution": [
  { "key": "DAILY",     "displayLabel": "Daily",     "count": 1 },
  { "key": "MONTHLY",   "displayLabel": "Monthly",   "count": 6 },
  { "key": "QUARTERLY", "displayLabel": "Quarterly", "count": 3 }
]
```

---

## 21. Top 10 risks (table)

- **Chart type:** Table
- **Shows:** highest-scored risks with owner + treatment status
- **Data shape:**

```jsonc
"topRisks": [
  {
    "riskId": 96561,
    "code": "RISK-001",
    "riskTitle": "Increasing Ransomware Attack",
    "owner": "Priya Sharma",
    "score": 20,
    "band": "Critical",
    "treatmentStatus": "Overdue"
  }
]
```

---

## 22. KRI status overview (list)

- **Chart type:** Status list (coloured dot + current reading + status pill)
- **Data shape:**

```jsonc
"kriStatusOverview": [
  {
    "kriId": 1201,
    "displayLabel": "Days to patch",
    "period": "Mar",
    "actual": 7,
    "greenThreshold": 3,
    "amberThreshold": 7,
    "redThreshold": 10,
    "status": "Amber"
  }
]
```

---

## 23. Treatment plan status & Approval queue

- **Chart type:** Horizontal bar (treatment) / grouped list (approvals)
- **Data shape:**

```jsonc
"treatmentPlanStatus": [
  { "key": "NOT_STARTED", "displayLabel": "Not Started", "count": 3 },
  { "key": "IN_PROGRESS", "displayLabel": "In Progress", "count": 8 },
  { "key": "COMPLETED",   "displayLabel": "Completed",   "count": 11 },
  { "key": "OVERDUE",     "displayLabel": "Overdue",     "count": 5 }
],
"approvalQueue": [
  { "key": "risk",      "displayLabel": "Risk Identification", "count": 4, "overdue": 1 },
  { "key": "treatment", "displayLabel": "Risk Treatment",      "count": 2, "overdue": 0 }
]
```

---

## 24. Control effectiveness

- **Chart type:** Scorecard (mean) + horizontal bar (by rating)
- **Data shape:**

```jsonc
"controlEffectiveness": {
  "averageScore": 3.6,
  "assessmentCount": 14,
  "byRating": [
    { "key": "HIGHLY_EFFECTIVE",   "displayLabel": "Highly Effective",   "count": 4 },
    { "key": "EFFECTIVE",          "displayLabel": "Effective",          "count": 6 },
    { "key": "PARTIALLY_EFFECTIVE","displayLabel": "Partially Effective","count": 3 },
    { "key": "INEFFECTIVE",        "displayLabel": "Ineffective",        "count": 1 }
  ]
}
```

---

## 25. ERM maturity — stepper, scorecard & dimensions

The static dashboard shows maturity three ways (beyond §15's function-wise table):
a level stepper, a COSO-framework scorecard (radar), and per-dimension bars.

- **Chart type:** Stepper / Radar / Dimension bars
- **Data shape:**

```jsonc
"ermMaturity": {
  "overallScore": 52.0,
  "overallLevel": "Developed",
  "targetLevel": 4,
  "priorScore": 40.0,
  "levels": ["Initial", "Emerging", "Developed", "Advanced", "Optimised"],
  "currentLevelIndex": 3,
  "dimensions": [
    { "key": "GOVERNANCE",   "displayLabel": "Governance",   "score": 4 },
    { "key": "RISK_PROCESS", "displayLabel": "Risk Process", "score": 3 },
    { "key": "CULTURE",      "displayLabel": "Culture",      "score": 2 }
  ]
}
```

---

## 26. Overdue items & My action items

- **Chart type:** Alert list / owned-tasks list
- **Data shape:**

```jsonc
"overdueItems": [
  { "key": "treatment", "id": 5521, "type": "Treatment", "displayLabel": "Patch rollout", "due": "2026-09-30" },
  { "key": "approval",  "id": 6610, "type": "Approval",   "displayLabel": "Risk — Review", "due": "2026-10-01" }
],
"myActionItems": [
  { "id": 5521, "displayLabel": "Patch rollout", "due": "2026-09-30", "priority": "High", "progress": 40 }
]
```

---

## 27. Heatmap — risks by velocity (scatter)

- **Chart type:** Scatter (x = impact, y = likelihood, colour = velocity)
- **Data shape:**

```jsonc
"velocityHeatmap": [
  {
    "riskId": 96561,
    "displayLabel": "Increasing Ransomware Attack",
    "impact": 5,
    "likelihood": 4,
    "velocity": "Immediate",
    "velocityBand": "Very Rapid"
  }
]
```

---

## 28. Risk escalation matrix (priority-band grid + definitions)

- **Chart type:** Table (priority bands) + a static risk-level → consequence →
  action definition table
- **Data shape:**

```jsonc
"riskEscalationMatrix": [
  {
    "key": "VERY_HIGH",
    "priorityLabel": "Very High Risk Priority",
    "band": "Critical",
    "keyIssue": "Increasing Ransomware Attack",
    "escalationResponse": "Yes",
    "primaryResponsible": "CISO",
    "actionPlan": "Treatment plan",
    "targetDate": "2026-12-31",
    "status": "Open"
  }
],
"escalationDefinitions": [
  {
    "key": "EXTREME_HIGH",
    "level": "Extreme or High",
    "consequence": "Serious or imminent danger",
    "actions": [
      "Immediate measures are required to combat the risk",
      "Identify and impose controls to reduce the risk to a reasonably low level"
    ]
  }
]
```

---

## 29. Risk movement summary

- **Chart type:** Table (coloured rating pill per risk)
- **Shows:** each risk's title/sub-title and current rating for the reporting year
- **Data shape:**

```jsonc
"riskMovementSummary": {
  "year": "2026-27",
  "rows": [
    {
      "riskId": 96561,
      "riskTitle": "Increasing Ransomware Attack",
      "riskSubTitle": "Technology",
      "rating": "Critical"
    }
  ]
}
```

---

## 30. KRI evaluation (table)

- **Chart type:** Table
- **Shows:** thresholds, current vs previous reading, derived status
- **Data shape:**

```jsonc
"kriEvaluation": [
  {
    "kriId": 1201,
    "displayLabel": "Days to patch",
    "indicator": "Operational",
    "source": "SIEM",
    "uom": "days",
    "threshold": 7,
    "current": 7,
    "previous": 5,
    "status": "Medium"
  }
]
```

---

## 31. KRI & risk appetite evaluation (table)

- **Chart type:** Table
- **Shows:** green/amber/red bands, actual, tolerance status
- **Data shape:**

```jsonc
"kriAppetiteEvaluation": [
  {
    "kriId": 1201,
    "displayLabel": "Days to patch",
    "indicator": "Operational",
    "uom": "days",
    "greenThreshold": 3,
    "amberThreshold": 7,
    "redThreshold": 10,
    "actual": 7,
    "toleranceStatus": "Breached but within Tolerance"
  }
]
```

---

## 32. KRA & KPI evaluation (table)

- **Chart type:** Table
- **Shows:** KPI reading vs threshold with a KRA rating
- **Data shape:**

```jsonc
"kraKpiEvaluation": [
  {
    "riskId": 96561,
    "keyRiskTitle": "Increasing Ransomware Attack",
    "keyPerformanceIndicator": "Mean time to patch",
    "uom": "days",
    "threshold": 7,
    "current": 6,
    "previous": 8,
    "kraRating": "Needs Improvement"
  }
]
```

---

## 33. Risk & KPI evaluation — periodical (Q1–Q4)

- **Chart type:** Table (four quarter columns)
- **Data shape:**

```jsonc
"kpiPeriodical": [
  {
    "riskId": 96561,
    "keyRiskTitle": "Increasing Ransomware Attack",
    "keyPerformanceIndicator": "Operational",
    "uom": "days",
    "threshold": 7,
    "q1": 8, "q2": 7, "q3": 6, "q4": 5
  }
]
```

---

## 34. Risk monitoring & reporting — rating & appetite (wide table)

- **Chart type:** Table
- **Shows:** inherent vs residual rating, appetite level, tolerance & acceptance
- **Data shape:**

```jsonc
"riskRatingAppetite": [
  {
    "riskId": 96561,
    "riskTitle": "Increasing Ransomware Attack",
    "inherentRating": "Critical",
    "residualRating": "Medium",
    "appetiteLevel": "Very High",
    "toleranceStatus": "Breached but within Tolerance",
    "acceptanceStatus": "Acceptable with Mitigation"
  }
]
```

---

## 35. KRI monitoring (heat-strip table)

- **Chart type:** Table with per-indicator target-vs-actual bar (tick marks the
  amber threshold / target)
- **Data shape:** same per-KRI shape as §22 plus the reading history used to draw
  the strip:

```jsonc
"kriMonitoring": [
  {
    "kriId": 1201,
    "displayLabel": "Days to patch",
    "greenThreshold": 3,
    "amberThreshold": 7,
    "redThreshold": 10,
    "status": "Amber",
    "readings": [
      { "period": "Jan", "actual": 4 },
      { "period": "Feb", "actual": 6 },
      { "period": "Mar", "actual": 7 }
    ]
  }
]
```

---

## 36. Function-wise risk summary (treatment compliance)

- **Chart type:** Horizontal stacked bar (Timely / Pending / Late) with a Total row
- **Shows:** treatment-plan compliance per function
- **Data shape:**

```jsonc
"functionWiseCompliance": [
  { "key": "TOTAL",  "displayLabel": "Total",        "timely": 11, "pending": 8, "late": 5 },
  { "key": "14386",  "displayLabel": "Supply Chain", "timely": 4,  "pending": 2, "late": 1 }
]
```

---

## 37. Dynamic category records summary

- **Chart type:** Horizontal bar
- **Shows:** record counts per Super-Admin-configured category (Category
  Management → Data entry)
- **Data shape:** array of COUNT ITEM

```jsonc
"dynamicCategoryRecords": [
  { "key": "3915",  "displayLabel": "Risk Identification", "count": 22 },
  { "key": "4843",  "displayLabel": "Risk Assessment",     "count": 18 },
  { "key": "3784",  "displayLabel": "Risk Treatment",      "count": 9 }
]
```

---

## Combined response — static additions

The static widgets slot into the same single-object response as §1–§16; the UI
reads each key independently, so these can be added incrementally:

```jsonc
{
  "data": {
    // ... §1–§16 keys ...

    "ratingsByLevel": [
      /* §17 BREAKDOWN ROW[] */
    ],
    "ratingsByGroupCompany": [
      /* §17 */
    ],
    "ratingsByCategoryBar": [
      /* §17 */
    ],
    "categoryByBand": [
      /* §17 */
    ],
    "departmentExposure": [
      /* §17 */
    ],
    "riskTrend": [
      /* §18 */
    ],
    "riskByStatus": [
      /* §19 */
    ],
    "riskByDepartment": [
      /* §20 */
    ],
    "reportingFrequencyDistribution": [
      /* §20 */
    ],
    "topRisks": [
      /* §21 */
    ],
    "kriStatusOverview": [
      /* §22 */
    ],
    "treatmentPlanStatus": [
      /* §23 */
    ],
    "approvalQueue": [
      /* §23 */
    ],
    "controlEffectiveness": {
      /* §24 */
    },
    "ermMaturity": {
      /* §25 */
    },
    "overdueItems": [
      /* §26 */
    ],
    "myActionItems": [
      /* §26 */
    ],
    "velocityHeatmap": [
      /* §27 */
    ],
    "riskEscalationMatrix": [
      /* §28 */
    ],
    "escalationDefinitions": [
      /* §28 */
    ],
    "riskMovementSummary": {
      /* §29 */
    },
    "kriEvaluation": [
      /* §30 */
    ],
    "kriAppetiteEvaluation": [
      /* §31 */
    ],
    "kraKpiEvaluation": [
      /* §32 */
    ],
    "kpiPeriodical": [
      /* §33 */
    ],
    "riskRatingAppetite": [
      /* §34 */
    ],
    "kriMonitoring": [
      /* §35 */
    ],
    "functionWiseCompliance": [
      /* §36 */
    ],
    "dynamicCategoryRecords": [
      /* §37 */
    ],
  },
}
```

---

## 38. All-fields tables (every captured field per category)

Beneath the purpose-built report tables, the Risk Register / Escalation / KRI /
KRA-KPI panels also render an **AllFieldsTable** for each lifecycle category. It
shows _every_ field captured against that category (not just the derived report
columns), one column per field, with relation ids (owner / department /
location / sub-risk) resolved to names.

Panels that render an all-fields table:
Risk Assessment · Risk Review & Evaluation · Risk Response & Treatment ·
Control Identification & Assessment · ERM Maturity Assessment · Risk Escalation ·
Risk & KRI · KRA & KPI Review & Evaluation.

- **Chart type:** Table (dynamic columns from the category's field schema)
- **Data shape:** a `fields` schema (column definitions) + a `records` array of
  raw records keyed by field `key`. Relation fields carry a `relation` hint so
  the UI knows to resolve the id to a display name.

```jsonc
"allFieldsTables": {
  "riskAssessment": {
    "displayLabel": "Risk Assessment",
    "fields": [
      { "key": "risktitle",    "label": "Risk Title" },
      { "key": "likelihood",   "label": "Likelihood" },
      { "key": "impact",       "label": "Impact" },
      { "key": "riskowner",    "label": "Risk Owner",  "relation": { "collection": "users" } },
      { "key": "department",   "label": "Department",  "relation": { "collection": "departments" } }
    ],
    "records": [
      {
        "id": 96561,
        "risktitle": "Increasing Ransomware Attack",
        "likelihood": 5,
        "impact": 4,
        "riskowner": 2101,          // resolved to "Priya Sharma" via relation
        "department": 14386         // resolved to "Supply Chain"
      }
    ]
  }
  // same shape under: riskReview, treatment, control, maturity,
  //                   escalation, kri, kraKpi
}
```

> Columns are driven by the category's field schema, so this table adapts
> automatically when a Super Admin adds/removes fields in Category Management.
> Array fields (e.g. Sub Risk) are joined with commas; empty values render `—`.

---

## 39. Quick stats (left-rail summary)

- **Chart type:** Small definition list (label → value) in the filter rail
- **Shows:** at-a-glance counts for the current scope
- **Data shape:** array of label/value pairs (or a flat object)

```jsonc
"quickStats": [
  { "key": "ACTIVE_KRIS",  "displayLabel": "Active KRIs",  "value": 12 },
  { "key": "DEPARTMENTS",  "displayLabel": "Departments",  "value": 8 },
  { "key": "RISK_OWNERS",  "displayLabel": "Risk owners",  "value": 15 }
]
```

---

## Non-data / static panels (no API shape needed)

These panels render on the dashboard but don't consume API data, so the backend
sends nothing for them:

| Panel                  | Why no data shape                                                                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Not in this build**  | Lists BRD §7.1 features that need a persistence/render backend (drag-and-drop layouts, named dashboard tabs, PDF/PNG export, auto-refresh, saved filter presets, geographic risk map). Static copy only. |
| **Contact & support**  | Static contact/support block at the bottom of the page.                                                                                                                                                  |
| **Live status banner** | A client-side diagnostic (API on/off, token present, fetch state). Derived from runtime state, not the response.                                                                                         |

---

## Combined response — final additions (§38–§39)

```jsonc
{
  "data": {
    // ... §1–§37 keys ...

    "allFieldsTables": {
      /* §38 — per-category { fields, records } */
    },
    "quickStats": [
      /* §39 */
    ],
  },
}
```

---

## Coverage note

With §1–§39 every data-driven widget, chart and table on both the **live** and
**static** ERM dashboards now has a documented shape. The only panels without a
shape are the three non-data/static panels listed above, which is intentional.
