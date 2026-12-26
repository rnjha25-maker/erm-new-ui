/**
 * Every "Auto-calculated" and "Auto-displayed" field the BRD specifies.
 *
 * Collected here rather than spread across the views, because the same number
 * is read by the register, the heat map, the dashboard widgets and the email
 * report — and the BRD states exact band boundaries that must not be
 * re-guessed per consumer.
 *
 *   §5.2.1  inherent / residual risk score and rating
 *   §5.3.2  control effectiveness score and rating
 *   §5.5    change in risk level
 *   §5.6.2  KRI status, variance and trend
 *   §5.7    overall maturity score and level
 */

import { MATURITY_LEVELS, scaleValue } from "./options";

export const SCALE_MAX = 5;

/**
 * ERM reference §1 — the app has TWO independent severity scales:
 *
 *   Scale A  Rating / Priority / Residual
 *            score = (Likelihood + Velocity) × Gross Impact Score   range 10..250
 *            bands 50 / 100 / 150 / 200  →  Very Low..Critical
 *
 *   Scale B  Heatmap cells
 *            score = Likelihood position × Impact position          range 1..25
 *            bands 4 / 8 / 15 / 20
 *
 * They are computed from different inputs by different thresholds and are not
 * reconciled — a risk can sit in a Medium heatmap cell yet carry a High Risk
 * Priority. That is the documented behaviour of the system this mirrors.
 */

/**
 * Scale A bands (ERM reference §3.1). Risk Rating Score 10..250.
 * Checked highest-first; `min` is the inclusive lower edge of each band.
 */
export const BANDS = [
  { name: "Critical", min: 201, tone: "warn" },
  { name: "High", min: 151, tone: "secondary" },
  { name: "Medium", min: 101, tone: "info" },
  { name: "Low", min: 51, tone: "accent" },
  { name: "Very Low", min: 1, tone: "accent" },
];

/**
 * Scale B bands (ERM reference §3.2) for the heatmap, score 1..25.
 * Thresholds 4 / 8 / 15 / 20.
 */
export const HEATMAP_BANDS = [
  { name: "Critical", min: 20, tone: "warn" },
  { name: "High", min: 15, tone: "secondary" },
  { name: "Medium", min: 8, tone: "info" },
  { name: "Low", min: 4, tone: "accent" },
  { name: "Very Low", min: 1, tone: "accent" },
];

/** The band a Scale A rating score falls in. */
function bandForScore(score) {
  if (score <= 0) return { score: 0, band: "Unscored", tone: "neutral" };
  const band = BANDS.find((b) => score >= b.min) ?? BANDS[BANDS.length - 1];
  return { score, band: band.name, tone: band.tone };
}

/**
 * Scale B — `{ score, band, tone }` for a likelihood/impact position pair.
 * This is the HEATMAP scale (position × position, 1..25). Used by the heat
 * matrix; both inputs tolerate the "3 — Possible" labelled form.
 */
export function severity(likelihood, impact) {
  const l = scaleValue(likelihood);
  const i = scaleValue(impact);
  const score = l * i;

  if (score === 0) return { score: 0, band: "Unscored", tone: "neutral" };

  const band =
    HEATMAP_BANDS.find((b) => score >= b.min) ??
    HEATMAP_BANDS[HEATMAP_BANDS.length - 1];
  return { score, band: band.name, tone: band.tone };
}

/**
 * Scale A rating score (ERM reference §4.1): (Likelihood + Velocity) × Gross
 * Impact Score. Likelihood/velocity are 1..5; gross impact is the 5..25 sum of
 * the five impact dimensions. Falls back to `impact × 5` and a mid velocity
 * when a record only carries a single impact value.
 */
function ratingScore({ likelihood, velocity, gross, impact }) {
  const l = scaleValue(likelihood);
  if (l === 0) return 0;
  const v = scaleValue(velocity) || 3; // mid velocity when unknown
  const g = Number(gross) > 0 ? Number(gross) : scaleValue(impact) * 5;
  if (g <= 0) return 0;
  return (l + v) * g;
}

/** Scale A rating for the inherent (gross) position of a risk. */
export function inherent(record) {
  return bandForScore(
    ratingScore({
      likelihood: record?.likelihood,
      velocity: record?.velocity,
      gross: record?.grossImpact,
      impact: record?.impact,
    }),
  );
}

/** Scale A rating for the residual position of a risk. */
export function residual(record) {
  return bandForScore(
    ratingScore({
      likelihood: record?.residualLikelihood,
      velocity: record?.revisedVelocity,
      gross: record?.residualGrossImpact,
      impact: record?.residualImpact,
    }),
  );
}

/** Risks whose residual score still sits above the configured appetite. */
export function aboveAppetite(risks, threshold) {
  return risks.filter((risk) => residual(risk).score > threshold);
}

/** §7.3 Risk Level Summary — counts per rating band, in band order. */
export function bandCounts(risks, { useResidual = false } = {}) {
  const score = useResidual ? residual : inherent;

  return BANDS.map((band) => ({
    name: band.name,
    tone: band.tone,
    count: risks.filter((risk) => score(risk).band === band.name).length,
  }));
}

/**
 * §7.3 Risk Heat Map — 5×5 matrix of risk counts.
 *
 * Impact descends down the rows and likelihood ascends across the columns,
 * which is the orientation risk committees expect — worst case top right.
 */
export function heatMatrix(risks, { useResidual = false } = {}) {
  const rows = [];

  for (let impact = SCALE_MAX; impact >= 1; impact--) {
    const cells = [];

    for (let likelihood = 1; likelihood <= SCALE_MAX; likelihood++) {
      const matches = risks.filter((risk) => {
        const l = scaleValue(
          useResidual ? risk.residualLikelihood : risk.likelihood,
        );
        const i = scaleValue(useResidual ? risk.residualImpact : risk.impact);
        return l === likelihood && i === impact;
      });

      cells.push({
        likelihood,
        impact,
        count: matches.length,
        risks: matches,
        ...severity(likelihood, impact),
      });
    }

    rows.push({ impact, cells });
  }

  return rows;
}

/** §7.3 Top 10 Risks — highest-scoring first. */
export function topRisks(risks, limit = 10) {
  return [...risks]
    .sort((a, b) => inherent(b).score - inherent(a).score)
    .slice(0, limit);
}

/** Average inherent score across a set, to one decimal place. */
export function averageScore(risks) {
  if (risks.length === 0) return "0.0";
  const total = risks.reduce((sum, risk) => sum + inherent(risk).score, 0);
  return (total / risks.length).toFixed(1);
}

/* --------------------------------------------- control effectiveness §4.4 */

/**
 * Control Effectiveness (ERM reference §4.4) — a LOOKUP, not arithmetic. One
 * "Control Effectiveness %" selection drives both the weightage and the
 * evaluation status. An unmatched selection yields weightage 0.
 */
export const CONTROL_EFFECTIVENESS_LOOKUP = [
  { match: "90-100", weightage: 95, rating: "Effective", tone: "accent" },
  { match: "70-90", weightage: 80, rating: "Largely Effective", tone: "info" },
  {
    match: "50-70",
    weightage: 60,
    rating: "Partially Effective",
    tone: "secondary",
  },
  { match: "0-50", weightage: 25, rating: "Not Effective", tone: "warn" },
];

/** Tones for the four named evaluation statuses, when a record stores those. */
const EFFECTIVENESS_STATUS_TONE = {
  effective: "accent",
  "largely effective": "info",
  "partially effective": "secondary",
  "not effective": "warn",
};

/** Normalise a "90-100%", "90-100", "90 to 100" selection to its lookup key. */
function effectivenessKey(value) {
  const digits = String(value ?? "").match(/\d+/g);
  if (!digits || digits.length < 2) return null;
  return `${digits[0]}-${digits[1]}`;
}

export function controlEffectiveness(assessment) {
  // Preferred: the reference's single Control Effectiveness % field.
  const key = effectivenessKey(
    assessment?.controlEffectiveness ??
      assessment?.f_control_effectiveness ??
      assessment?.effectiveness,
  );
  if (key) {
    const hit = CONTROL_EFFECTIVENESS_LOOKUP.find((e) => e.match === key);
    if (hit) {
      return {
        score: hit.weightage,
        display: String(hit.weightage),
        rating: hit.rating,
        tone: hit.tone,
        weightage: hit.weightage,
      };
    }
    return {
      score: 0,
      display: "0",
      rating: "Not assessed",
      tone: "neutral",
      weightage: 0,
    };
  }

  // A record may instead carry the named status directly.
  const statusText = String(
    assessment?.controlEvaluationStatus ?? assessment?.rating ?? "",
  ).toLowerCase();
  if (statusText) {
    const tone = EFFECTIVENESS_STATUS_TONE[statusText];
    if (tone) {
      return {
        score: 0,
        display: "—",
        rating: titleCase(statusText),
        tone,
        weightage: 0,
      };
    }
  }

  // Legacy fallback: average of a 1..5 design + operating pair, if present.
  const design = scaleValue(assessment?.designScore);
  const operating = scaleValue(assessment?.operatingScore);
  if (design || operating) {
    const avg = (design + operating) / 2;
    const rating =
      avg >= 4
        ? "Effective"
        : avg >= 3
          ? "Largely Effective"
          : avg >= 2
            ? "Partially Effective"
            : "Not Effective";
    const tone = EFFECTIVENESS_STATUS_TONE[rating.toLowerCase()] ?? "neutral";
    return {
      score: avg,
      display: avg.toFixed(1),
      rating,
      tone,
      weightage: 0,
    };
  }

  return {
    score: 0,
    display: "—",
    rating: "Not assessed",
    tone: "neutral",
    weightage: 0,
  };
}

function titleCase(s) {
  return String(s).replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ------------------------------------------------------ §5.5 risk review */

/** Change in Risk Level — "Increased / Decreased / Unchanged". */
export function changeInLevel(previousScore, updatedScore) {
  const before = Number(previousScore) || 0;
  const after = Number(updatedScore) || 0;

  if (after > before) return { label: "Increased", tone: "warn", direction: 1 };
  if (after < before)
    return { label: "Decreased", tone: "accent", direction: -1 };
  return { label: "Unchanged", tone: "neutral", direction: 0 };
}

/* --------------------------------------------------------- §5.6.2 KRI */

/**
 * KRI Status — "Green / Amber / Red based on thresholds".
 *
 * Direction matters: §5.6.1 lets a KRI breach either by rising above a
 * threshold (error rate) or by falling below one (service uptime), so the
 * comparison flips rather than assuming bigger is worse.
 */
export function kriStatus(kri, value) {
  const actual = Number(value);
  if (!kri || Number.isNaN(actual)) {
    return { status: "No data", tone: "neutral" };
  }

  const below = String(kri.direction ?? "").startsWith("Below");
  const breached = (limit) =>
    below ? actual <= Number(limit) : actual >= Number(limit);

  if (breached(kri.redThreshold)) return { status: "Red", tone: "warn" };
  if (breached(kri.amberThreshold))
    return { status: "Amber", tone: "secondary" };
  return { status: "Green", tone: "accent" };
}

/** Variance from Previous Period — "Absolute and percentage change". */
export function kriVariance(current, previous) {
  const now = Number(current);
  const before = Number(previous);

  if (Number.isNaN(now) || Number.isNaN(before)) return null;

  const absolute = now - before;
  const percent = before === 0 ? null : (absolute / Math.abs(before)) * 100;

  return {
    absolute,
    percent,
    display:
      percent === null
        ? `${absolute >= 0 ? "+" : ""}${round(absolute)}`
        : `${absolute >= 0 ? "+" : ""}${round(absolute)} (${percent >= 0 ? "+" : ""}${round(percent)}%)`,
  };
}

/**
 * Trend Direction — "Improving / Stable / Deteriorating".
 *
 * Which way counts as improving depends on the KRI's threshold direction, so
 * a falling error rate and a rising uptime both read as Improving.
 */
export function kriTrend(kri, current, previous) {
  const variance = kriVariance(current, previous);
  if (!variance || variance.absolute === 0) {
    return { label: "Stable", tone: "info", arrow: "→" };
  }

  const below = String(kri?.direction ?? "").startsWith("Below");
  const rising = variance.absolute > 0;
  const improving = below ? rising : !rising;

  return improving
    ? { label: "Improving", tone: "accent", arrow: rising ? "↑" : "↓" }
    : { label: "Deteriorating", tone: "warn", arrow: rising ? "↑" : "↓" };
}

/** The readings for one KRI, newest period first. */
export function readingsFor(readings, kriId) {
  return readings
    .filter((r) => r.kriId === kriId)
    .sort((a, b) => String(b.period).localeCompare(String(a.period)));
}

/* --------------------------------------------------- ERM maturity §4.5 */

/**
 * The nine maturity parameters (ERM reference §4.5). Eight are scored 1..5 and
 * max out at 10 marks (level × 2); "Risk Treatment & Mitigation" is weighted
 * double and maxes at 20 (level × 4). Total weightage = 8×10 + 20 = 100.
 */
export const MATURITY_PARAMETERS = [
  { key: "pIdentification", label: "Risk Identification & Analysis", max: 10 },
  { key: "pAssessment", label: "Risk Assessment Framework", max: 10 },
  { key: "pEvaluation", label: "Risk Evaluation & Prioritization", max: 10 },
  { key: "pTreatment", label: "Risk Treatment & Mitigation", max: 20 },
  { key: "pMonitoring", label: "Monitoring, Review & Reporting", max: 10 },
  { key: "pCulture", label: "Risk Culture & Communication", max: 10 },
  { key: "pResourcing", label: "Risk Resourcing & Capability", max: 10 },
  { key: "pAppetite", label: "Risk Appetite", max: 10 },
  { key: "pPolicies", label: "Operational Policies & Procedures", max: 10 },
];

/** Maturity % → level (ERM reference §4.5, the form's canonical order). */
export const MATURITY_PERCENT_LEVELS = [
  { name: "Advanced", min: 80, tone: "accent" },
  { name: "Integrated", min: 60, tone: "info" },
  { name: "Developed", min: 40, tone: "secondary" },
  { name: "Emerging", min: 20, tone: "warn" },
  { name: "Nascent", min: 0, tone: "warn" },
];

/** Per-level status label (ERM reference §4.5, getStatusLabel). */
export const MATURITY_STATUS_LABELS = [
  "Initial",
  "Basic",
  "Intermediate",
  "Advanced",
  "Optimized",
];

/** The level name for a maturity percentage (0..100). */
export function levelForPercent(pct) {
  const hit =
    MATURITY_PERCENT_LEVELS.find((l) => pct >= l.min) ??
    MATURITY_PERCENT_LEVELS[MATURITY_PERCENT_LEVELS.length - 1];
  return hit;
}

/**
 * Overall Maturity Score (ERM reference §4.5).
 *
 * Maturity % = (Σ marks achieved / Σ max marks) × 100, then mapped to the five
 * reference levels. Accepts either the nine weighted parameters, or any list of
 * `{ key, max? }` dimensions — each dimension's value is read as a 1..5 level
 * and converted to marks (level × its per-mark weight). When no `max` is given
 * a dimension is treated as a plain 1..5 (max 5) contributor, so the existing
 * six-dimension dashboard data still produces a sensible percentage.
 */
export function maturityScore(assessment, dimensions = MATURITY_PARAMETERS) {
  let marks = 0;
  let maxTotal = 0;
  let answered = 0;

  for (const dim of dimensions) {
    const level = Number(assessment?.[dim.key]) || 0; // 1..5
    const max = dim.max ?? 5; // marks ceiling for this dimension
    const perMark = max / 5; // marks earned per level
    maxTotal += max;
    if (level > 0) {
      marks += level * perMark;
      answered += 1;
    }
  }

  if (answered === 0 || maxTotal === 0) {
    return {
      score: 0,
      percent: 0,
      display: "—",
      level: "Not assessed",
      tone: "neutral",
    };
  }

  const percent = (marks / maxTotal) * 100;
  const level = levelForPercent(percent);

  return {
    score: percent, // kept as `score` for existing consumers
    percent,
    display: `${Math.round(percent)}%`,
    level: level.name,
    tone: level.tone,
  };
}

/**
 * Legacy helper: a 1..5 score → one of the five configured level names. Kept
 * for callers that pass an averaged 1..5 value rather than a percentage.
 */
export function levelOf(score) {
  const index =
    Math.min(MATURITY_LEVELS.length, Math.max(1, Math.round(score))) - 1;
  return MATURITY_LEVELS[index];
}

/* ------------------------------------------------------------- helpers */

function round(n) {
  return Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
}
