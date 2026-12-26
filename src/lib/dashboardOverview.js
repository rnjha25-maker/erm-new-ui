/**
 * Adapters for the ERM dashboard overview API (GET /erm/dashboard/overview).
 *
 * The backend speaks the UI data contract (ERM_DASHBOARD_UI_DATA_CONTRACT.md):
 * COUNT ITEMs `{ key, displayLabel, count }`, BREAKDOWN ROWs
 * `{ key, displayLabel, total, breakdown[] }`, a precomputed heatmap, status
 * rows and so on. The existing chart/table components speak `{ label, value }`
 * / `{ label, <series> }`. These pure helpers translate between the two and
 * bake in the contract's rules:
 *
 *   - `displayLabel` is always the text shown (never `key`).
 *   - Colour/tone is derived from the (uppercased) `key`, not the label.
 *   - Null metrics stay null — never coerced to 0 (the UI shows "Not
 *     configured" / hides the card instead).
 *   - Empty sections are empty arrays, not errors.
 */

/* ----------------------------------------------------- key → tone / colour */

/** Severity-band tone from a normalised rating/level key. */
export function bandTone(key = "") {
  const k = String(key)
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (k.includes("CRITICAL")) return "warn";
  if (k.includes("VERY_HIGH")) return "warn";
  if (k === "HIGH" || k.endsWith("_HIGH")) return "secondary";
  if (k.includes("MEDIUM") || k.includes("MODERATE")) return "info";
  if (k.includes("VERY_LOW")) return "neutral";
  if (k.includes("LOW") || k.includes("MINOR") || k.includes("INSIGNIFICANT"))
    return "accent";
  return "neutral";
}

/** CSS colour token for a severity band — for charts that take `color`. */
export function bandColor(key = "") {
  return {
    warn: "var(--color-warn)",
    secondary: "var(--color-accent-2)",
    info: "var(--color-info)",
    accent: "var(--color-accent)",
    neutral: "var(--color-muted)",
  }[bandTone(key)];
}

// Chart slice palette — all SOLID, opaque tokens. `--color-ink-dim` is a
// near-transparent mix meant for dividers, not fills, so it's deliberately
// excluded: a 6th category was coming out nearly invisible. `--color-accent-2`
// and the strong/pale accent variants give enough distinct opaque colours for
// the 6-category sections (riskByCategory) without any slice disappearing.
export const CYCLE = [
  "var(--color-accent)",
  "var(--color-info)",
  "var(--color-warn)",
  "var(--color-accent-2)",
  "var(--color-muted)",
  "var(--color-accent-strong)",
  "var(--color-accent-pale)",
];

/* ------------------------------------------------------------- count items */

/** COUNT ITEM[] → bar data `[{ label, value }]` (keeps zeros for fixed axes). */
/**
 * A bucket the backend could not classify (UNKNOWN / not assessed). It is drawn
 * in neutral grey and never as a status colour, so it can't be read as "within
 * appetite", "breached" or any other real state.
 */
export const NEUTRAL_UNKNOWN_COLOR = "var(--color-muted)";
export function isUnknownKey(key) {
  return /^(unknown|not[\s_-]?assessed|unassessed)$/i.test(String(key ?? "").trim());
}

export function toBarData(items = []) {
  return (items ?? []).map((it) => ({
    label: it.displayLabel ?? it.key ?? "",
    value: Number(it.count) || 0,
    key: it.key,
    ...(isUnknownKey(it.key) ? { color: NEUTRAL_UNKNOWN_COLOR } : {}),
  }));
}

/** COUNT ITEM[] → coloured pie/donut data `[{ label, value, color }]`. */
export function toPieData(items = [], { byBand = false } = {}) {
  return (items ?? []).map((it, i) => ({
    label: it.displayLabel ?? it.key ?? "",
    value: Number(it.count) || 0,
    color: isUnknownKey(it.key)
      ? NEUTRAL_UNKNOWN_COLOR
      : byBand
        ? bandColor(it.key)
        : CYCLE[i % CYCLE.length],
    key: it.key,
  }));
}

/** COUNT ITEM[] → ranked horizontal-bar data `[{ label, value, tone }]`. */
export function toRankedBars(items = [], { byBand = false } = {}) {
  return (items ?? [])
    .map((it) => ({
      label: it.displayLabel ?? it.key ?? "",
      value: Number(it.count) || 0,
      tone: byBand ? bandTone(it.key) : undefined,
      key: it.key,
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
}

/* ------------------------------------------------- rating-wise status rows */

/**
 * Normalises ratingWiseStatus rows to the three lifecycle series the grouped
 * bar renders. The contract may add an `Unknown` bucket; it is carried through
 * so counts reconcile. Rows are returned as-is for the chart's `data`.
 */
export const RATING_STATUS_SERIES = [
  { key: "Open", label: "Open", color: "var(--color-accent-2)" },
  { key: "In Progress", label: "In Progress", color: "var(--color-info)" },
  { key: "Closed", label: "Closed", color: "var(--color-accent)" },
  { key: "Unknown", label: "Unknown", color: "var(--color-muted)" },
];

export function toRatingStatusRows(rows = []) {
  return (rows ?? []).map((r) => ({
    label: r.label ?? r.displayLabel ?? r.key ?? "",
    Open: Number(r.Open) || 0,
    "In Progress": Number(r["In Progress"]) || 0,
    Closed: Number(r.Closed) || 0,
    Unknown: Number(r.Unknown) || 0,
  }));
}

/** Only include the Unknown series if any row actually uses it. */
export function ratingStatusSeries(rows = []) {
  const hasUnknown = (rows ?? []).some((r) => (Number(r.Unknown) || 0) > 0);
  return hasUnknown
    ? RATING_STATUS_SERIES
    : RATING_STATUS_SERIES.filter((s) => s.key !== "Unknown");
}

/* --------------------------------------------------------- breakdown rows */

/**
 * BREAKDOWN ROW[] → grouped/stacked bar. Each row becomes one category; the
 * union of band keys across all rows becomes the series (so the stack is
 * consistent even when a row omits an empty band). Returns `{ data, series }`.
 */
export function toBreakdownChart(rows = []) {
  const list = rows ?? [];
  // Collect every band key in contract order of first appearance.
  const seen = new Map();
  for (const row of list)
    for (const b of row.breakdown ?? [])
      if (!seen.has(b.key)) seen.set(b.key, b.displayLabel ?? b.key);

  const series = [...seen.entries()].map(([key, label]) => ({
    key: label, // dataKey matches the per-row field we write below
    label,
    color: bandColor(key),
    _bandKey: key,
  }));

  const data = list.map((row) => {
    const out = {
      label: row.displayLabel ?? row.key ?? "",
      total: Number(row.total) || 0,
    };
    const byKey = new Map(
      (row.breakdown ?? []).map((b) => [b.key, Number(b.count) || 0]),
    );
    for (const s of series) out[s.label] = byKey.get(s._bandKey) || 0;
    return out;
  });

  return { data, series };
}

/* ------------------------------------------------------------- heatmap */

const SCALE_MAX = 5;

/**
 * Maps the contract's precomputed heatmap (axes + cells) onto the matrix shape
 * RiskHeatmap/RiskMatrix render internally — a row per impact (5→1) with a
 * cell per likelihood (1→5). Colour comes straight from the server's
 * `dominantRiskLevelKey` (fallback `cellLevelKey`); the UI does not recompute
 * likelihood × impact.
 *
 * Returns `null` when no usable heatmap is present so the caller can fall back.
 */
export function toHeatmapMatrix(heatmap) {
  if (!heatmap || !Array.isArray(heatmap.cells)) return null;
  const cellAt = new Map();
  for (const c of heatmap.cells) {
    const l = c.likelihoodPosition;
    const i = c.impactPosition;
    if (l == null || i == null) continue;
    cellAt.set(`${l}-${i}`, c);
  }
  // Risk titles per cell, so a cell can name what sits in it.
    const titlesByCell = new Map();
  const riskList = [];
  for (const r of heatmap.risks ?? []) {
    const risk = {
      id: r.riskId,
      title: r.riskTitle ?? String(r.riskId ?? ""),
      level: r.riskLevelKey ?? null,
      levelLabel: r.residualRiskRatingLabel ?? null,
      owner: r.ownerDisplayLabel ?? null,
      score: r.residualRiskScore ?? r.riskScore ?? null,
      basis: r.scoreBasis ?? null, // RESIDUAL | INHERENT
      likelihoodLabel: r.likelihoodLabel ?? null,
      impactLabel: r.impactLabel ?? null,
      velocityLabel: r.velocityLabel ?? null,
      fastMoving: Boolean(r.fastMoving),
      category: r.categoryKey ?? null,
      cellKey: r.cellKey ?? null,
    };
    riskList.push(risk);
    if (!r?.cellKey) continue;
    const list = titlesByCell.get(r.cellKey) ?? [];
    list.push(risk);
    titlesByCell.set(r.cellKey, list);
  }
  // Highest score first, so the list reads worst to least.
  riskList.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
  const rows = [];
  for (let impact = SCALE_MAX; impact >= 1; impact--) {
    const cells = [];
    for (let likelihood = 1; likelihood <= SCALE_MAX; likelihood++) {
      const c = cellAt.get(`${likelihood}-${impact}`);
      const levelKey = c?.dominantRiskLevelKey ?? c?.cellLevelKey ?? "";
      cells.push({
        likelihood,
        impact,
        count: Number(c?.count) || 0,
        score: c?.cellScore ?? likelihood * impact,
                band: levelKey || "—",
        // The level of the risk(s) in the cell (dominantRiskLevelKey). Empty cells
        // have none; they are tinted by their zone instead.
        riskLevelKey: c?.dominantRiskLevelKey ?? null,
        tone: bandTone(levelKey),
        // The zone's own severity (what the cell is worth), as opposed to the
        // level of the risk that happens to sit in it.
        zoneKey: c?.cellLevelKey ?? levelKey ?? "",
        fastMoving: Number(c?.fastMovingCount) || 0,
        riskIds: c?.riskIds ?? [],
        risks: titlesByCell.get(c?.key) ?? [],
      });
    }
    rows.push({ impact, cells });
  }
  return {
    rows,
    totalRisks: heatmap.totalRisks ?? null,
    plottedRisks: heatmap.plottedRisks ?? heatmap.plotted ?? null,
        unplottedRisks: heatmap.unplottedRisks ?? null,
    fastMovingRisks: heatmap.fastMovingRisks ?? null,
    residualScoredRisks: heatmap.residualScoredRisks ?? null,
    inherentScoredRisks: heatmap.inherentScoredRisks ?? null,
    riskList,
    riskLevelLegend: heatmap.riskLevelLegend ?? null,
    likelihoodAxis: heatmap.likelihoodAxis ?? null,
    impactAxis: heatmap.impactAxis ?? null,
  };
}
/* -------------------------------------------------------- performance line */

/**
 * The `performance` array is the single selected/only series:
 * `[{ period, actual, target }]`. Absent actuals stay null (gaps in the line);
 * zero stays zero. Returns chart rows `[{ label, Actual, Target }]`.
 */
export function toPerformanceLine(points = []) {
  return (points ?? []).map((p) => ({
    label: p.period ?? "",
    // null → null so Recharts draws a gap, never a fabricated 0.
    Actual: p.actual == null ? null : Number(p.actual),
    Target: p.target == null ? null : Number(p.target),
  }));
}

/* ---------------------------------------------------- financial exposure */

/**
 * Formats ALE with its currency + unit shown together (contract rule: never
 * display one without the other, no conversion). Null ALE renders as a dash,
 * never 0.
 */
export function formatExposure(row = {}) {
  if (row.annualLossExpectancy == null) return "—";
  const amount = Number(row.annualLossExpectancy).toLocaleString("en-IN");
  const unit = row.valueUnit ? ` ${titleCaseUnit(row.valueUnit)}` : "";
  const currency = row.currency ? `${row.currency} ` : "";
  return `${currency}${amount}${unit}`.trim();
}

function titleCaseUnit(u = "") {
  const s = String(u).toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Currency + value unit shown together (contract rule, same as exposure).
 * Returns '' when neither is present so callers can omit the chip entirely.
 */
export function formatCurrencyUnit({ currency, valueUnit } = {}) {
  const parts = [];
  if (currency) parts.push(currency);
  if (valueUnit) parts.push(titleCaseUnit(valueUnit));
  return parts.join(" · ");
}

/**
 * A disambiguating label for a performance series. The same indicator name can
 * repeat across many records (different currency / measurement unit), so the
 * recordId is appended to keep each option distinct and selectable.
 */
export function performanceSeriesLabel(s = {}) {
  const bits = [s.indicator || `Record ${s.recordId}`];
  const cu = formatCurrencyUnit(s);
  const meta = [s.measurementUnit, cu].filter(Boolean).join(" · ");
  if (meta) bits.push(`(${meta})`);
  bits.push(`#${s.recordId}`);
  return bits.join(" ");
}

/* -------------------------------------------------- §18 risk trend */

/**
 * §18 risk trend → line rows. The backend ships `cumulativeValue` (NOT
 * `value`), one row per month, already running-summed; empty months carry the
 * prior total. Returns `[{ label, Risks }]` for a single-series ChartLine.
 */
export function toTrendLine(rows = []) {
  return (rows ?? []).map((r) => ({
    label: r.displayLabel ?? r.key ?? "",
    Risks: Number(r.cumulativeValue ?? r.value) || 0,
  }));
}

/* -------------------------------------------------- §36 function compliance */

/**
 * §36 function-wise compliance → grouped-bar rows. Each row carries timely /
 * pending / late counts; the series is fixed so the stack stays stable.
 */
export const COMPLIANCE_SERIES = [
  { key: "timely", label: "Timely", color: "var(--color-accent)" },
  { key: "pending", label: "Pending", color: "var(--color-info)" },
  { key: "late", label: "Late", color: "var(--color-warn)" },
];

export function toComplianceRows(rows = []) {
  return (rows ?? []).map((r) => ({
    label: r.displayLabel ?? r.key ?? "",
    total: Number(r.total) || 0,
    timely: Number(r.timely) || 0,
    pending: Number(r.pending) || 0,
    late: Number(r.late) || 0,
  }));
}

/* -------------------------------------------------- §22/§30 KRI thresholds */

/**
 * A KRI/KPI evaluation row → a flat shape for the evaluation tables. The
 * backend sends green/amber/red thresholds + a `readings[]` history (NOT a
 * `current`/`threshold` pair), so the latest reading is derived here for a
 * "current" column. Status/tolerance are passed through verbatim — the UI
 * never recomputes them (contract rule: no higher-is-worse assumption).
 */
export function toKriRow(row = {}) {
  const readings = Array.isArray(row.readings) ? row.readings : [];
  const withActual = readings.filter((p) => p.actual != null);
  const last = withActual[withActual.length - 1] ?? null;
  const prev = withActual[withActual.length - 2] ?? null;
  return {
    id: row.id,
    riskId: row.riskId ?? null,
    indicator: row.indicator ?? "—",
    source: row.source ?? "—",
    uom: row.uom ?? null,
    green: row.greenThreshold ?? null,
    amber: row.amberThreshold ?? null,
    red: row.redThreshold ?? null,
    current: row.current ?? last?.actual ?? null,
    previous: row.previous ?? prev?.actual ?? null,
    status: row.status ?? null,
    toleranceStatus: row.toleranceStatus ?? null,
    period: last?.period ?? null,
  };
}

/**
 * A KRA/KPI periodical row → id/indicator + Q1–Q4 pulled from `readings`
 * keyed by period label. Quarters absent from the readings render as null.
 */
export function toKpiPeriodicalRow(row = {}) {
  const byPeriod = new Map(
    (Array.isArray(row.readings) ? row.readings : []).map((p) => [
      String(p.period).toUpperCase(),
      p.actual,
    ]),
  );
  return {
    id: row.id,
    indicator: row.indicator ?? "—",
    source: row.source ?? "—",
    uom: row.uom ?? null,
    status: row.status ?? null,
    q1: byPeriod.get("Q1") ?? null,
    q2: byPeriod.get("Q2") ?? null,
    q3: byPeriod.get("Q3") ?? null,
    q4: byPeriod.get("Q4") ?? null,
  };
}

/* -------------------------------------------------- coverage / bind report */

/**
 * Inspects an overview `data` object and reports, per contract section,
 * whether it is bound with data, present-but-empty, missing from the payload,
 * or intentionally unavailable (the business-undefined metrics).
 *
 * Status values:
 *   'bound'    — key present with >=1 item / a usable value
 *   'empty'    — key present but an empty array / all-null (nothing to draw)
 *   'missing'  — key absent from the response entirely
 *   'na'       — intentionally null (unavailableMetrics)
 *
 * Returns `{ rows, totals }` where totals counts each status, so the UI can
 * show "X of Y sections bound".
 */
export function analyzeCoverage(data) {
  if (!data || typeof data !== "object") {
    return {
      rows: [],
      totals: { bound: 0, empty: 0, missing: 0, na: 0, total: 0 },
    };
  }

  const has = (k) => Object.prototype.hasOwnProperty.call(data, k);
  const arr = (k) => (Array.isArray(data[k]) ? data[k] : null);
  // The backend explains every metric it deliberately leaves out. A value that
  // is null or absent for one of those reasons is "not configured", not a bug.
  const unavailable =
    data.unavailableMetrics && typeof data.unavailableMetrics === "object"
      ? data.unavailableMetrics
      : {};
  const reasonFor = (k) =>
    typeof unavailable[k] === "string" && unavailable[k] ? unavailable[k] : null;

  const arraySections = [
    ["riskLevelSummary", "Risk level summary"],
    ["riskSummaryPriorityBased", "Risk by priority"],
    ["riskByCategory", "Risk by category"],
    ["riskBySource", "Risk by source"],
    ["riskByImpact", "Risk by impact"],
    ["treatmentStrategy", "Treatment strategy"],
    ["assessmentType", "Assessment type"],
    ["riskAppetiteStatus", "Risk appetite status"],
    ["ratingWiseStatus", "Rating-wise status"],
    ["riskRatingByLocation", "Rating by location"],
    ["riskRatingByCategory", "Rating by category"],
    ["functionWiseRiskRating", "Function-wise rating"],
    ["riskRatingByOwner", "Rating by owner"],
    ["financialExposureByRisk", "Financial exposure"],
    ["ermMaturityFunctionWise", "Maturity (function)"],
    ["ermMaturityCompanyWise", "Maturity (company)"],
    ["riskRegister", "Risk register"],
    ["performanceSeries", "Performance series"],
    // §17–§39 additive sections.
    ["ratingsByGroupCompany", "Ratings by group company"],
    ["ratingsByCategory", "Ratings by category"],
    ["ratingsByDepartment", "Ratings by department"],
    ["riskTrend", "Risk trend"],
    ["riskByStatus", "Risk by status"],
    ["riskByDepartment", "Risk by department"],
    ["reportingFrequencyDistribution", "Reporting frequency"],
    ["topRisks", "Top risks"],
    ["treatmentPlanStatus", "Treatment plan status"],
    ["functionWiseCompliance", "Function-wise compliance"],
    ["kriEvaluation", "KRI evaluation"],
    ["kpiPeriodical", "KRA & KPI periodical"],
    ["riskRatingAppetite", "Risk rating & appetite"],
    ["dynamicCategoryRecords", "Dynamic category records"],
    ["quickStats", "Quick stats"],
    ["ratingsByDepartment", "Ratings by department"],
    ["kriStatusOverview", "KRI status overview"],
    ["kriAppetiteEvaluation", "KRI & appetite evaluation"],
    ["kraKpiEvaluation", "KRA & KPI evaluation"],
    ["approvalQueue", "Approval queue"],
    ["overdueItems", "Overdue items"],
    ["myActionItems", "My action items"],
    // Graphs that render only when the API returns the key.
    ["departmentExposure", "Department-wise risk exposure"],
    ["ratingsByLevel", "Risk Acceptance Level"],
    ["ratingsByCategoryBar", "Risk Rating by Category"],
    ["categoryByBand", "Category-wise ratings"],
    ["kpiPerformanceSeries", "Target vs actual: KPI"],
    ["riskByRegisterType", "Risk register type"],
  ];

  const rows = [];

  const scalar = (key, label) => {
    if (!has(key)) {
      const why = reasonFor(key);
      return why
        ? { key, label, status: "na", detail: why }
        : { key, label, status: "missing", detail: "key absent" };
    }
    const v = data[key];
    if (v == null)
      return {
        key,
        label,
        status: "na",
        detail: reasonFor(key) ?? "null (undefined metric)",
      };
    return { key, label, status: "bound", detail: String(v) };
  };
  rows.push(scalar("totalRisks", "Total risks"));
  rows.push(scalar("withinRiskAppetite", "Within risk appetite"));
  rows.push(scalar("riskToleranceBreached", "Tolerance breached"));
  rows.push(scalar("overdueEvaluations", "Overdue evaluations"));
  rows.push(scalar("upcomingReview", "Upcoming review"));
  rows.push(scalar("totalKris", "Total KRIs"));
  rows.push(scalar("highRiskKris", "High-risk KRIs"));

  for (const [key, label] of arraySections) {
    if (!has(key)) {
      const why = reasonFor(key);
      rows.push(
        why
          ? { key, label, status: "na", detail: why }
          : { key, label, status: "missing", detail: "key absent" },
      );
      continue;
    }
    const a = arr(key);
    if (!a) {
      rows.push({ key, label, status: "missing", detail: "not an array" });
      continue;
    }
    rows.push({
      key,
      label,
      status: a.length > 0 ? "bound" : "empty",
      detail: `${a.length} item${a.length === 1 ? "" : "s"}`,
    });
  }

  if (!has("riskHeatmap") || data.riskHeatmap == null) {
    rows.push({
      key: "riskHeatmap",
      label: "Risk heatmap",
      status: "missing",
      detail: "key absent",
    });
  } else {
    const cells = Array.isArray(data.riskHeatmap.cells)
      ? data.riskHeatmap.cells
      : [];
    const plotted = cells.filter((c) => (c.count || 0) > 0).length;
    rows.push({
      key: "riskHeatmap",
      label: "Risk heatmap",
      status: cells.length > 0 ? "bound" : "empty",
      detail: `${cells.length} cells · ${plotted} filled`,
    });
  }

  if (!has("controlEffectiveness") || data.controlEffectiveness == null) {
    rows.push({
      key: "controlEffectiveness",
      label: "Control effectiveness",
      status: "missing",
      detail: "key absent",
    });
  } else {
    const byRating = Array.isArray(data.controlEffectiveness.byRating)
      ? data.controlEffectiveness.byRating
      : [];
    rows.push({
      key: "controlEffectiveness",
      label: "Control effectiveness",
      status: byRating.length > 0 ? "bound" : "empty",
      detail: `${data.controlEffectiveness.assessmentCount ?? 0} assessed`,
    });
  }

  if (!has("performance")) {
    rows.push({
      key: "performance",
      label: "Performance line",
      status: "missing",
      detail: "key absent",
    });
  } else {
    const a = arr("performance") ?? [];
    rows.push({
      key: "performance",
      label: "Performance line",
      status: a.length > 0 ? "bound" : "empty",
      detail:
        a.length > 0 ? `${a.length} points` : "select a record to populate",
    });
  }

  // Anything else the backend lists as unavailable (nested metrics such as
  // ermMaturity.targetLevel, or sections like allFieldsTables) that has no row
  // yet: show it as "not configured" with the backend's own reason.
  const seen = new Set(rows.map((r) => r.key));
  for (const key of Object.keys(unavailable)) {
    if (seen.has(key) || !reasonFor(key)) continue;
    const label = key
      .replace(/\./g, " · ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/^./, (c) => c.toUpperCase());
    rows.push({ key, label, status: "na", detail: reasonFor(key) });
  }
  const totals = rows.reduce(
    (t, r) => {
      t[r.status] = (t[r.status] || 0) + 1;
      t.total += 1;
      return t;
    },
    { bound: 0, empty: 0, missing: 0, na: 0, total: 0 },
  );

  return { rows, totals };
}

/* ------------------------------------------- live vs static graph compare */

/**
 * The canonical catalogue of dashboard graphs/widgets, each tagged with:
 *   - `live`   : the overview `data` key that feeds it (null = not in the API)
 *   - `static` : whether the seed-based dashboard renders it
 *
 * This is the single source of truth for the Live-vs-Static comparison, so a
 * new graph is added in exactly one place.
 */
export const GRAPH_CATALOGUE = [
  // Headline metrics
  { name: "Total risks", live: "totalRisks", static: true, group: "Headline" },
  {
    name: "Within risk appetite",
    live: "withinRiskAppetite",
    static: false,
    group: "Headline",
  },
  {
    name: "Tolerance breached",
    live: "riskToleranceBreached",
    static: false,
    group: "Headline",
  },
  {
    name: "Overdue evaluations",
    live: "overdueEvaluations",
    static: true,
    group: "Headline",
  },
  {
    name: "Upcoming review",
    live: "upcomingReview",
    static: false,
    group: "Headline",
  },
  { name: "Total KRIs", live: "totalKris", static: true, group: "Headline" },
  {
    name: "High-risk KRIs",
    live: "highRiskKris",
    static: false,
    group: "Headline",
  },

  // Distribution charts
  {
    name: "Risk level summary",
    live: "riskLevelSummary",
    static: true,
    group: "Distribution",
  },
  {
    name: "Risk by priority",
    live: "riskSummaryPriorityBased",
    static: false,
    group: "Distribution",
  },
  {
    name: "Risk by category",
    live: "riskByCategory",
    static: true,
    group: "Distribution",
  },
  {
    name: "Risk by source",
    live: "riskBySource",
    static: true,
    group: "Distribution",
  },
  {
    name: "Risk by impact",
    live: "riskByImpact",
    static: false,
    group: "Distribution",
  },
  {
    name: "Treatment strategy",
    live: "treatmentStrategy",
    static: true,
    group: "Distribution",
  },
  {
    name: "Assessment type",
    live: "assessmentType",
    static: false,
    group: "Distribution",
  },
  {
    name: "Risk appetite status",
    live: "riskAppetiteStatus",
    static: true,
    group: "Distribution",
  },
  {
    name: "Rating-wise status overview",
    live: "ratingWiseStatus",
    static: true,
    group: "Distribution",
  },

  // Heatmap
  {
    name: "Risk heatmap (likelihood × impact)",
    live: "riskHeatmap",
    static: true,
    group: "Heatmap",
  },
  {
    name: "Heatmap — risks by velocity",
    live: null,
    static: true,
    group: "Heatmap",
  },

  // Rating breakdown panels
  {
    name: "Risk rating by location",
    live: "riskRatingByLocation",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Risk rating by category",
    live: "riskRatingByCategory",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Function-wise risk rating",
    live: "functionWiseRiskRating",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Risk rating by owner",
    live: "riskRatingByOwner",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Risk Acceptance Level",
    live: null,
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Risk ratings by group company",
    live: "ratingsByGroupCompany",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Category-wise ratings: by band",
    live: "ratingsByCategory",
    static: true,
    group: "Rating breakdown",
  },
  {
    name: "Department-wise ratings: by band",
    live: "ratingsByDepartment",
    static: true,
    group: "Rating breakdown",
  },

  // Exposure & maturity
  {
    name: "Financial exposure by risk",
    live: "financialExposureByRisk",
    static: false,
    group: "Exposure & maturity",
  },
  {
    name: "ERM maturity — function-wise",
    live: "ermMaturityFunctionWise",
    static: true,
    group: "Exposure & maturity",
  },
  {
    name: "ERM maturity — company-wise",
    live: "ermMaturityCompanyWise",
    static: false,
    group: "Exposure & maturity",
  },
  {
    name: "ERM maturity levels (entity stepper)",
    live: null,
    static: true,
    group: "Exposure & maturity",
  },
  {
    name: "ERM maturity framework scorecard",
    live: null,
    static: true,
    group: "Exposure & maturity",
  },

  // Performance
  {
    name: "KRI/KPI performance line",
    live: "performance",
    static: true,
    group: "Performance",
  },
  {
    name: "Performance series (per indicator)",
    live: "performanceSeries",
    static: false,
    group: "Performance",
  },

  // Register & tables
  {
    name: "Risk register",
    live: "riskRegister",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Top 10 risks",
    live: "topRisks",
    static: true,
    group: "Register & tables",
  },
  {
    name: "KRI monitoring",
    live: "kriStatusOverview",
    static: true,
    group: "Register & tables",
  },
  {
    name: "KRI evaluation",
    live: "kriEvaluation",
    static: true,
    group: "Register & tables",
  },
  {
    name: "KRI & appetite evaluation",
    live: "kriAppetiteEvaluation",
    static: true,
    group: "Register & tables",
  },
  {
    name: "KRA & KPI evaluation",
    live: "kraKpiEvaluation",
    static: true,
    group: "Register & tables",
  },
  {
    name: "KRA & KPI periodical",
    live: "kpiPeriodical",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Risk escalation matrix",
    live: null,
    static: true,
    group: "Register & tables",
  },
  {
    name: "Function-wise compliance summary",
    live: "functionWiseCompliance",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Treatment plan status",
    live: "treatmentPlanStatus",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Approval queue",
    live: "approvalQueue",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Control effectiveness",
    live: "controlEffectiveness",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Overdue items",
    live: "overdueItems",
    static: true,
    group: "Register & tables",
  },
  {
    name: "My action items",
    live: "myActionItems",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Reporting frequency distribution",
    live: "reportingFrequencyDistribution",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Department-wise risk exposure",
    live: "riskByDepartment",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Risk by status (lifecycle)",
    live: "riskByStatus",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Risk trend (cumulative)",
    live: "riskTrend",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Dynamic category records",
    live: "dynamicCategoryRecords",
    static: true,
    group: "Register & tables",
  },
  {
    name: "Risk rating & appetite",
    live: "riskRatingAppetite",
    static: false,
    group: "Register & tables",
  },
  {
    name: "Quick stats",
    live: "quickStats",
    static: false,
    group: "Register & tables",
  },
];

/**
 * Builds the Live-vs-Static comparison from the catalogue + the actual live
 * coverage. Each row gets a `liveStatus`:
 *   'bound' | 'empty' | 'na' | 'missing'  (from analyzeCoverage), or
 *   'n/a'   when the graph has no live counterpart (live === null).
 *
 * `onlyStatic` / `onlyLive` flag the gaps: graphs present in one view but not
 * the other, which is exactly what tells you what's missing where.
 */
export function compareGraphs(data) {
  const { rows } = analyzeCoverage(data);
  const statusByKey = new Map(rows.map((r) => [r.key, r.status]));

  const list = GRAPH_CATALOGUE.map((g) => {
    const liveStatus =
      g.live == null ? "n/a" : (statusByKey.get(g.live) ?? "missing");
    const liveHasData = liveStatus === "bound";
    const liveExists = g.live != null && liveStatus !== "missing";
    return {
      ...g,
      liveStatus,
      liveHasData,
      // present in static but the API doesn't provide/bind it
      onlyStatic: g.static && !liveExists,
      // the API provides it but the static dashboard doesn't have it
      onlyLive: liveExists && !g.static,
    };
  });

  const totals = {
    total: list.length,
    inBoth: list.filter((g) => g.static && g.liveHasData).length,
    onlyStatic: list.filter((g) => g.onlyStatic).length,
    onlyLive: list.filter((g) => g.onlyLive).length,
    liveBound: list.filter((g) => g.liveHasData).length,
    liveEmpty: list.filter((g) => g.liveStatus === "empty").length,
    liveNa: list.filter((g) => g.liveStatus === "na").length,
    liveMissing: list.filter(
      (g) => g.live != null && g.liveStatus === "missing",
    ).length,
    staticOnly: list.filter((g) => g.static).length,
    noLive: list.filter((g) => g.live == null).length,
  };

  return { list, totals };
}


/* ------------------------------------------------------------ appetite display */

/** Backend appetite buckets → the label shown for them. */
export const APPETITE_LABELS = {
  WITHIN: "Within Risk Appetite",
  APPETITE_BREACHED: "Appetite Breached but within Tolerance",
  TOLERANCE_BREACHED: "Risk Tolerance Breached",
};

/**
 * How to show a risk's appetite in the details window.
 *
 * The dashboard value is always what the backend returned; it is never replaced.
 * When the backend says UNKNOWN, `check` (what the Risk Review listing holds, or
 * the state of that lookup) is shown NEXT TO it so a mismatch is visible.
 *
 * @param backend the `appetite` the dashboard API returned
 * @param check   { state: 'loading'|'error'|'none'|'empty'|'found', raw?, key? }
 * @returns {{ text: string, note: string|null, mismatch: boolean }}
 */
export function appetiteDisplay(backend, check) {
  const b = String(backend ?? "").trim().toUpperCase();
  if (!b) return { text: "—", note: null, mismatch: false };
  if (b !== "UNKNOWN") {
    const pretty = b.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    return { text: APPETITE_LABELS[b] ?? pretty, note: null, mismatch: false };
  }
  const text = "Unknown";
  switch (check?.state) {
    case "loading":
      return { text, note: "checking the Risk Review listing…", mismatch: false };
    case "error":
      return { text, note: "Risk Review listing could not be read", mismatch: false };
    case "none":
      return { text, note: "no matching Risk Review record in the listing", mismatch: false };
    case "empty":
      return { text, note: "not filled in on the Risk Review record", mismatch: false };
    case "found":
      return {
        text,
        note: `Risk Review has “${check.raw}”${check.key ? "" : " (not a recognised value)"}`,
        mismatch: true,
      };
    default:
      return { text, note: null, mismatch: false };
  }
}
