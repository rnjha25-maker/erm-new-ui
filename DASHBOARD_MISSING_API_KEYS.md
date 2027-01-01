# Dashboard: API keys the UI needs that are not in the contract

Endpoint: `GET /erm/dashboard/overview`

The UI reads each key below from the response. If a key is absent, the graph or
card shows "Not configured". If the key is present but the list is empty, it
shows "No data in range." The Data coverage scorecard at the top of the
dashboard shows the live status of every key.

The key names in this file are the ones the UI looks for today. They are not in
`ERM_DASHBOARD_UI_DATA_CONTRACT.md` except where marked. If the backend uses
other names, tell the frontend and the lookup will be changed.

## 1. Graphs

| Graph                                               | Key                    | Shape                | Contract section |
| --------------------------------------------------- | ---------------------- | -------------------- | ---------------- |
| Department-wise risk exposure (stacked by band)     | `departmentExposure`   | BREAKDOWN ROW[]      | §17              |
| Risk Acceptance Level                               | `ratingsByLevel`       | BREAKDOWN ROW[]      | §17              |
| Risk Rating by Category                             | `ratingsByCategoryBar` | BREAKDOWN ROW[]      | §17              |
| Category-wise ratings (x = band, series = category) | `categoryByBand`       | BREAKDOWN ROW[]      | §17              |
| Target vs actual performance: KPI                   | `kpiPerformanceSeries` | PERFORMANCE SERIES[] | not in contract  |
| Risk register type                                  | `riskByRegisterType`   | COUNT ITEM[]         | not in contract  |

The Risk register type graph also accepts `riskRegisterTypeStatus` or
`riskRegisterTypes` as the key.

## 2. Headline cards

| Card                       | Key                     | Type   | Contract section                                                                    |
| -------------------------- | ----------------------- | ------ | ----------------------------------------------------------------------------------- |
| Total No. of Risk          | `totalRisks`            | number | §2                                                                                  |
| Total No. of Critical Risk | `criticalRisks`         | number | not in contract. If absent, the UI uses the CRITICAL count from `riskLevelSummary`. |
| Within Risk Appetite       | `withinRiskAppetite`    | number | §2                                                                                  |
| Risk Tolerance Breached    | `riskToleranceBreached` | number | §2                                                                                  |
| No of Acceptable Risk      | `acceptableRisks`       | number | not in contract                                                                     |
| No of Unacceptable Risk    | `unacceptableRisks`     | number | not in contract                                                                     |

These contract keys may come back `null` because the backend marks them as
business-undefined: `overdueEvaluations`, `upcomingReview`, `totalKris`,
`highRiskKris`.

## 3. Response shapes

### COUNT ITEM (`riskByRegisterType`)

```json
"riskByRegisterType": [
  { "key": "ENTITY",     "displayLabel": "Entity Level Risk",     "count": 12 },
  { "key": "FUNCTIONAL", "displayLabel": "Functional Level Risk", "count": 7 },
  { "key": "LOCATION",   "displayLabel": "Location Level Risk",   "count": 4 }
]
```

### BREAKDOWN ROW (`departmentExposure`, `ratingsByLevel`, `ratingsByCategoryBar`, `categoryByBand`)

```json
"departmentExposure": [
  {
    "key": "14386",
    "displayLabel": "Finance",
    "total": 7,
    "breakdown": [
      { "key": "Critical", "displayLabel": "Critical", "count": 1 },
      { "key": "High",     "displayLabel": "High",     "count": 2 },
      { "key": "Medium",   "displayLabel": "Medium",   "count": 2 },
      { "key": "Low",      "displayLabel": "Low",      "count": 2 }
    ]
  }
]
```

For `categoryByBand`, each row is a band (Critical, High, Medium, Low, Very Low)
and `breakdown` lists the categories (Strategic, Operational, Compliance,
Financial, Reporting) with their counts.

For `ratingsByLevel`, each row is an acceptance level (Acceptable Risk,
Acceptable With Mitigation, Acceptable With Monitoring, Unacceptable Risk) and
the `breakdown` holds the counts.

### PERFORMANCE SERIES (`kpiPerformanceSeries`)

Same shape as the existing `performanceSeries` used by the KRI graph.

```json
"kpiPerformanceSeries": [
  {
    "recordId": 101300,
    "indicator": "Revenue Growth",
    "currency": "GBP",
    "valueUnit": "BILLION",
    "measurementUnit": "Count",
    "points": [
      { "period": "2026-01", "actual": 4, "target": 5 },
      { "period": "2026-02", "actual": 6, "target": 5 },
      { "period": "2026-03", "actual": null, "target": 5 }
    ]
  }
]
```

`period` can be `YYYY-MM` or a month name (Jan, January). The Q1 to Q4 filter and
the Calendar / Financial switch work from the month in `period`. Use `null`
for a missing reading, not `0`.

### Headline numbers

```json
{
  "totalRisks": 76,
  "criticalRisks": 2,
  "withinRiskAppetite": 26,
  "riskToleranceBreached": 13,
  "acceptableRisks": 40,
  "unacceptableRisks": 6
}
```

## 4. Not covered here

The Function wise Risk Summary and Rating by location graphs already read
`functionWiseCompliance` and `riskRatingByLocation`. Those are in the contract,
so they are not listed above. `riskByDepartment` is also a contract key (§20).
The "Risk by department" panel appears only when that key has data.

## 5. Missing list (consolidated)

### A. In the contract, but no graph or table in the UI yet

| #   | Contract section | Key                                               | What it is                              |
| --- | ---------------- | ------------------------------------------------- | --------------------------------------- |
| 1   | §27              | `velocityHeatmap`, `likelihoodAxis`, `impactAxis` | Heat map of risks by velocity (scatter) |
| 2   | §28              | `riskEscalationMatrix`, `escalationDefinitions`   | Priority-band grid with definitions     |
| 3   | §29              | `riskMovementSummary`                             | Risk movement summary                   |
| 4   | §38              | `allFieldsTables`                                 | Every captured field, per category      |

Partly covered: §25 `ermMaturity` (stepper, radar, dimension bars). The UI
reads `ermMaturityFunctionWise` and `ermMaturityCompanyWise` instead, so an
`ermMaturity` key from the backend would not be used.

### B. In the UI, but the key is not in the contract (backend must add it)

| #   | Graph or card                    | Key the UI reads                                   |
| --- | -------------------------------- | -------------------------------------------------- |
| 1   | Department-wise risk exposure    | `departmentExposure`                               |
| 2   | Risk Acceptance Level            | `ratingsByLevel`                                   |
| 3   | Risk Rating by Category          | `ratingsByCategoryBar`                             |
| 4   | Category-wise ratings            | `categoryByBand`                                   |
| 5   | Target vs actual: KPI            | `kpiPerformanceSeries`                             |
| 6   | Risk register type               | `riskByRegisterType`                               |
| 7   | Card: No of Acceptable Risk      | `acceptableRisks`                                  |
| 8   | Card: No of Unacceptable Risk    | `unacceptableRisks`                                |
| 9   | Card: Total No. of Critical Risk | `criticalRisks` (falls back to `riskLevelSummary`) |

### C. Contract keys that can come back null (shown as "Not configured")

`overdueEvaluations`, `upcomingReview`, `totalKris`, `highRiskKris`,
`dynamicCategoryRecords.count`.

### D. Not checked

Whether the live response contains each key. The endpoint needs a login, so the
live response was not read. The Data coverage scorecard at the top of the
dashboard shows each key as Bound, Empty or Missing.

## 6. Response shapes for the section 5A items (contract, no UI yet)

Copied from `ERM_DASHBOARD_UI_DATA_CONTRACT.md`. The backend should return these
under `GET /erm/dashboard/overview`.

### 6.1 `velocityHeatmap` (§27)

Scatter chart. x = impact, y = likelihood, colour = velocity.

```json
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

### 6.2 `riskEscalationMatrix` and `escalationDefinitions` (§28)

A table of priority bands, and a static table of risk level, consequence and
actions.

```json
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

### 6.3 `riskMovementSummary` (§29)

Table with a coloured rating pill per risk.

```json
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

### 6.4 `allFieldsTables` (§38)

One table per lifecycle category. The columns come from `fields`. Relation ids
are shown as names.

```json
"allFieldsTables": {
  "riskAssessment": {
    "displayLabel": "Risk Assessment",
    "fields": [
      { "key": "risktitle",  "label": "Risk Title" },
      { "key": "likelihood", "label": "Likelihood" },
      { "key": "impact",     "label": "Impact" },
      { "key": "riskowner",  "label": "Risk Owner", "relation": { "collection": "users" } },
      { "key": "department", "label": "Department", "relation": { "collection": "departments" } }
    ],
    "records": [
      {
        "id": 96561,
        "risktitle": "Increasing Ransomware Attack",
        "likelihood": 5,
        "impact": 4,
        "riskowner": 2101,
        "department": 14386
      }
    ]
  }
}
```

The same shape is used under `riskReview`, `treatment`, `control`, `maturity`,
`escalation`, `kri` and `kraKpi`.

### 6.5 `ermMaturity` (§25, partly covered)

The UI does not read this key yet. It reads `ermMaturityFunctionWise` and
`ermMaturityCompanyWise`.

```json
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

## 7. Check against a live response (org "Demo1", 4 risks)

This replaces section 5D. The response was a real `GET /erm/dashboard/overview`
payload with `status: SUCCESS`.

### 7.1 Section 5B keys (the UI already has a graph or card)

| Key                    | In response | Note                                                                                    |
| ---------------------- | ----------- | --------------------------------------------------------------------------------------- |
| `departmentExposure`   | Yes         | 3 departments                                                                           |
| `ratingsByLevel`       | Yes         | 5 acceptance levels                                                                     |
| `ratingsByCategoryBar` | Yes         | 6 categories                                                                            |
| `categoryByBand`       | Yes         | 5 bands                                                                                 |
| `riskByRegisterType`   | Yes         | 3 types                                                                                 |
| `kpiPerformanceSeries` | Yes         | 1 series, but every `actual` and `target` is `null`, so the chart has no points to draw |
| `criticalRisks`        | Yes         | 1                                                                                       |
| `acceptableRisks`      | Yes         | 2                                                                                       |
| `unacceptableRisks`    | Yes         | 2                                                                                       |

### 7.2 Section 5A keys (contract has them, the UI has no graph or table yet)

| Key                            | In response | Note                                                                                                                   |
| ------------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `velocityHeatmap`              | Yes         | 1 row. `velocityBand` is `null`                                                                                        |
| `likelihoodAxis`, `impactAxis` | Yes         | 5 positions each                                                                                                       |
| `riskEscalationMatrix`         | Yes         | 3 rows. `band`, `escalationResponse` and `targetDate` are `null`. `primaryResponsible` is an id ("110721"), not a name |
| `escalationDefinitions`        | Yes         | 3 rows                                                                                                                 |
| `riskMovementSummary`          | Yes         | `year` and 4 rows                                                                                                      |
| `ermMaturity`                  | Yes         | 4 dimensions. `targetLevel` and `priorScore` are `null`                                                                |
| `allFieldsTables`              | **No**      | Withheld by the backend until role-specific field permissions exist (see `unavailableMetrics.allFieldsTables`)         |

### 7.3 Values that are `null` or empty

- `overdueEvaluations`, `upcomingReview`, `totalKris`, `highRiskKris`: `null`.
  `unavailableMetrics` says the rules are not agreed.
- `dynamicCategoryRecords[].count`: `null` for all 9 categories.
- `financialExposureByRisk`: empty list (no quantitative risks).
- `approvalQueue`, `overdueItems`, `myActionItems`: empty lists.
- `controlEffectiveness`: `averageScore` is `null`, `byRating` is empty.
- `performanceSeries`: the System Downtime series is all `null`. Customer
  Complaints has actuals but every `target` is `null`.

### 7.4 Data problems for the backend

- `riskByDepartment[].displayLabel` is the id ("108193"), not the department
  name. `ratingsByDepartment` already returns names ("Finance"), so the same
  lookup is needed here.
- `riskEscalationMatrix[].primaryResponsible` is a user id, not a name.
- `riskEscalationMatrix[].key` is the same ("CRITICAL") for all 3 rows, so it is
  not unique per row.
- `functionWiseCompliance` has 7 of 8 items under "Unassigned".
- `riskRegister[].likelihood` and `status` are `null` for all 4 risks.

## 8. Backend requirement: Risk category and Risk level filters

### 8.1 Why

The dashboard filter rail has "Risk category" and "Risk level" dropdowns. Today
the overview request does not send them, so choosing a value changes nothing on
the live dashboard. The filters must be applied by the backend so every graph
and table uses the same filtered set of risks.

### 8.2 Endpoint

Extend the existing endpoint. No new route is needed.

```
GET /erm/dashboard/overview
```

New optional query parameters, added to the existing ones (`year`, `yearType`,
`periodType`, `companyId`, `branchId`, `functionId`, `indicator`, `frequency`,
`page`, `size`, `performancePage`, `performanceSize`, `performanceRecordId`):

| Parameter   | Type   | Allowed values                                                                     | Default                  |
| ----------- | ------ | ---------------------------------------------------------------------------------- | ------------------------ |
| `category`  | string | `FINANCIAL`, `OPERATIONAL`, `STRATEGIC`, `COMPLIANCE`, `REPUTATIONAL`, `REPORTING` | omitted = all categories |
| `riskLevel` | string | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `VERY_LOW`                                    | omitted = all levels     |

Example:

```
GET /erm/dashboard/overview?year=2026&periodType=YEAR&category=OPERATIONAL&riskLevel=HIGH
```

The CSV export must accept the same two parameters, so the downloaded file
matches the screen:

```
GET /erm/dashboard/erm-summary/risk-register.csv?...&category=OPERATIONAL&riskLevel=HIGH
```

### 8.3 Rules

1. **Meaning:** Keep only the risks whose category equals `category` and whose
   level equals `riskLevel`. When both are sent, both must match (AND).
2. **Level basis:** Use the same rating as `riskLevelSummary` and
   `riskRegister[].rating`. That is the residual rating, falling back to the
   inherent rating when there is no residual one.
3. **Unrated risks:** A risk with no rating is left out when `riskLevel` is set.
   It still counts when `riskLevel` is omitted.
4. **Case:** Accept any letter case. Treat `very low` and `VERY_LOW` as the
   same value.
5. **Invalid value:** Return HTTP 400 with a message that lists the allowed
   values. Do not ignore it silently.
6. **Existing scope and permissions:** Company, branch, function and role
   scoping still apply first. The new filters only narrow what the user can
   already see.
7. **Everything uses the filtered risk set:** Compute every risk-based section
   from the same filtered list, so the graphs agree with each other. That covers
   the headline totals, `riskLevelSummary`, `riskSummaryPriorityBased`,
   `riskByCategory`, `riskBySource`, `riskByImpact`, `treatmentStrategy`,
   `assessmentType`, `riskAppetiteStatus`, `ratingWiseStatus`, `riskHeatmap`,
   `velocityHeatmap`, every rating breakdown (`riskRatingBy*`,
   `ratingsBy*`, `departmentExposure`, `categoryByBand`), `riskByDepartment`,
   `riskByStatus`, `riskByRegisterType`, `riskTrend`, `riskRegister` (and its
   page counts), `topRisks`, `riskRatingAppetite`, `riskMovementSummary`,
   `riskEscalationMatrix`, `financialExposureByRisk`,
   `treatmentPlanStatus`, `functionWiseCompliance` and `quickStats`.
8. **Linked indicators:** KRI sections (`kriEvaluation`, `kriStatusOverview`,
   `kriAppetiteEvaluation`, `performanceSeries`) are filtered through their
   `riskId`. A KRI is kept only if its risk is kept.
9. **Not risk-based, so not filtered:** `ermMaturity*`, `kraKpiEvaluation`,
   `kpiPeriodical` and `kpiPerformanceSeries` have `riskId: null`, so they are
   not tied to a risk. Leave them unfiltered.
10. **Fixed axes stay:** Keep every key on a fixed axis with a count of 0, such
    as all five bands in `riskLevelSummary` and all six categories in
    `riskByCategory`. A filter should not remove bars from a chart.
11. **Paging:** `riskRegisterPage.totalElements` is the filtered count.
12. **Echo the filters:** Add an `appliedFilters` object to `data` so the UI can
    show what was applied:

    ```json
    "appliedFilters": { "category": "OPERATIONAL", "riskLevel": "HIGH" }
    ```

    Return `null` for a filter that was not sent.

13. **Empty result:** Return `200` with the same keys, zero counts and empty
    lists. Do not return an error when no risk matches.

### 8.4 Acceptance checks (using the sample data, 4 risks)

| Risk                  | Category     | Level    |
| --------------------- | ------------ | -------- |
| Customer Service Risk | REPUTATIONAL | CRITICAL |
| Global Conflicts      | FINANCIAL    | LOW      |
| Brand Reputation Risk | STRATEGIC    | HIGH     |
| Cyber Risk            | OPERATIONAL  | HIGH     |

| Request                               | Expected `totalRisks` | Expected `riskRegister`           |
| ------------------------------------- | --------------------- | --------------------------------- |
| no filter                             | 4                     | all 4                             |
| `category=OPERATIONAL`                | 1                     | Cyber Risk                        |
| `riskLevel=HIGH`                      | 2                     | Brand Reputation Risk, Cyber Risk |
| `category=OPERATIONAL&riskLevel=HIGH` | 1                     | Cyber Risk                        |
| `category=OPERATIONAL&riskLevel=LOW`  | 0                     | empty                             |
| `category=bogus`                      | 400                   | n/a                               |

For `riskLevel=HIGH`, `riskLevelSummary` must read Critical 0, High 2,
Medium 0, Low 0, Very Low 0.

### 8.5 Frontend work once this exists

The frontend sends `category` and `riskLevel` from the two dropdowns, refetches
on change, resets the register page to 0, and passes both to the CSV export.
No other frontend change is needed.

## 9. Inherent rating is null in `riskRatingAppetite`

In the sample response every row of `riskRatingAppetite` has `"inherent": null`,
while `riskRegister[].inherentScore` has a value for the same risk (250, 216,
250 and 152). The backend should fill `inherent` with the rating for that score
(Critical, Critical, Critical, High), using the same bands as the residual rating:
up to 50 Very Low, up to 100 Low, up to 150 Medium, up to 200 High, above 200
Critical.

Until then the dashboard derives the rating from the register's `inherentScore`
when `inherent` is null. That only works for risks on the loaded register page.

## 10. Risk by status is not mapped

Checked against a live response with 5 risks.

### 10.1 What the response contains

| Section                      | Value                                                                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `riskByStatus`               | Draft 0, Submitted 0, Under Review 0, Approved 0, **Unknown 5**                                                               |
| `riskRegister[].status`      | `null` for all 5 risks                                                                                                        |
| `ratingWiseStatus`           | Critical: Closed 1. High: Unknown 2. Medium: Unknown 1. Low: Unknown 1                                                        |
| `topRisks[].treatmentStatus` | Customer Service Risk "Closed". The other four "On Going"                                                                     |
| `treatmentPlanStatus`        | On Going 6, Partially Closed 1                                                                                                |
| `notes`                      | "Lifecycle uses explicit Open/In Progress/Closed values only. Other statuses are Unknown, not inferred from approval status." |

### 10.2 Why nothing is mapped

1. **No status on the risk.** Every register row has `status: null`, so the
   backend puts all 5 risks in Unknown.
2. **The graph and the backend use different lists.** The graph has the buckets
   Draft, Submitted, Under Review, Approved. The backend note says it counts
   Open, In Progress and Closed. No value can land in the four graph buckets, so
   they will always be 0.
3. **Treatment status is only partly mapped.** In `ratingWiseStatus` the
   "Closed" treatment of the Critical risk is counted as Closed. The four
   "On Going" treatments are counted as Unknown, although "On Going" means work
   is in progress.

### 10.3 Backend requirement

Use one lifecycle list, Open / In Progress / Closed, for `riskByStatus`,
`ratingWiseStatus` and `riskRegister[].status`.

| Source value (risk status or treatment status)                   | Lifecycle status                 |
| ---------------------------------------------------------------- | -------------------------------- |
| Open, Not Started, Draft                                         | Open                             |
| In Progress, On Going, Under Review, Partially Closed, Delegated | In Progress                      |
| Closed, Permanently Closed, Completed                            | Closed                           |
| Deferred                                                         | Open (confirm with the business) |
| empty                                                            | Unknown                          |

Rules:

1. Take the status from the risk's own status field. When the risk has none,
   take it from its latest treatment status, using the table above.
2. Return `riskByStatus` with the keys `OPEN`, `IN_PROGRESS`, `CLOSED` and
   `UNKNOWN`, each with a count, so the frontend draws what the backend counts.
3. Fill `riskRegister[].status` with the same value.
4. Use the same mapping for `ratingWiseStatus`, so the two graphs agree.

For the sample data this gives Closed 1, In Progress 4, Unknown 0 (all five
risks have a treatment status).

### 10.4 Frontend work once this exists

None needed for the data. The graph draws whatever keys `riskByStatus` returns.
The Risk Status dropdown on the risk form should offer the same three values.
