/**
 * Risk band colour scale — the single source of truth for rating colours.
 *
 * Inherent/Residual Risk Rating, Risk Rating Criteria and Risk Priority all
 * use the same five-band scale. Score thresholds map to a band; each band has
 * a fixed fill + text colour. Medium and Very Low use dark text because white
 * fails contrast on amber / light-green.
 */

export const RISK_BANDS = [
  "Unassessed",
  "Very Low",
  "Low",
  "Medium",
  "High",
  "Critical",
];

/**
 * Band → { fill, text } colours. Fills are deliberately DARK/solid so chips
 * read clearly on the dark dashboard; white text on every band except
 * Unassessed, which keeps dark text on a light slate.
 */
export const RISK_BAND_COLORS = {
  Unassessed: { fill: "#94a3b8", text: "#1f2937" },
  // Reference palette. Amber + light-green use DARK text (white fails contrast
  // on those two); the darker bands keep white text.
  "Very Low": { fill: "#86efac", text: "#1f2937" },
  Low: { fill: "#22c55e", text: "#ffffff" },
  Medium: { fill: "#f59e0b", text: "#1f2937" },
  High: { fill: "#ea580c", text: "#ffffff" },
  Critical: { fill: "#dc2626", text: "#ffffff" },
};

/** Score → band. ≤0/invalid → Unassessed; ≤50 Very Low … >200 Critical. */
export function riskBandFromScore(score) {
  const n = Number(score);
  if (!Number.isFinite(n) || n <= 0) return "Unassessed";
  if (n <= 50) return "Very Low";
  if (n <= 100) return "Low";
  if (n <= 150) return "Medium";
  if (n <= 200) return "High";
  return "Critical";
}

/** Normalise 1–5 codes, labels, and enum keys to a band. */
export function normalizeRiskBand(value) {
  if (value == null || value === "") return "Unassessed";

  // Numeric 1–5 code.
  const n = Number(value);
  if (Number.isFinite(n) && String(value).trim() !== "") {
    if (n >= 1 && n <= 5) {
      return { 1: "Very Low", 2: "Low", 3: "Medium", 4: "High", 5: "Critical" }[
        n
      ];
    }
    // Larger numbers are scores → band by threshold.
    if (n > 5) return riskBandFromScore(n);
  }

  const s = String(value)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, " ");
  const map = {
    "very low": "Very Low",
    low: "Low",
    medium: "Medium",
    moderate: "Medium",
    high: "High",
    "very high": "Critical",
    critical: "Critical",
    unassessed: "Unassessed",
  };
  return map[s] ?? "Unassessed";
}

/** The readable band label for a raw value (expands 1–5 codes). */
export function riskBandLabel(value) {
  return normalizeRiskBand(value);
}

/** Fields that render as a coloured band badge (rating/priority). */
const BAND_FIELD_KEYS = [
  "riskrating",
  "inherentriskrating",
  "residualriskrating",
  "riskpriority",
  "residualriskratingcriteria",
  "riskratingcriteria",
];

/** Fields that are numeric scores (tinted by the band of their value). */
const SCORE_FIELD_KEYS = [
  "riskratingscore",
  "inherentriskratingscore",
  "residualriskscorerange",
  "grossimpactscore",
  "reviseimpactscore",
];

function norm(name) {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function isRiskBandField(key, label) {
  return (
    BAND_FIELD_KEYS.includes(norm(key)) || BAND_FIELD_KEYS.includes(norm(label))
  );
}

export function isRiskScoreField(key, label) {
  return (
    SCORE_FIELD_KEYS.includes(norm(key)) ||
    SCORE_FIELD_KEYS.includes(norm(label))
  );
}

/** Inline style object for a band badge (React style). */
export function riskBandBadgeStyle(band) {
  const b = RISK_BANDS.includes(band) ? band : normalizeRiskBand(band);
  const c = RISK_BAND_COLORS[b] ?? RISK_BAND_COLORS.Unassessed;
  return {
    backgroundColor: c.fill,
    color: c.text,
    padding: "2px 10px",
    borderRadius: "12px",
    fontSize: "12px",
    fontWeight: 600,
    display: "inline-block",
    whiteSpace: "nowrap",
  };
}

/**
 * Solid band style applied to a FORM CONTROL (select/input) itself, so the
 * closed control shows the band colour of its value — mirroring the Angular
 * getRiskPriorityStyle. Returns null for non-coloured fields.
 *
 * The LINKED-SOURCE rule (so a rating label and its score never disagree):
 *   - riskRatingScore + residualRiskRatingCriteria → colour from riskRatingScore
 *   - residualRiskScoreRange + residualRiskRating  → colour from residualRiskScoreRange
 *   - any other score field                        → colour from its own value (by threshold)
 *   - any other band field (Risk Priority, …)      → colour from its own value (by label/code)
 *
 * @param field   { key, label }
 * @param values  the current form values keyed by field key
 */
export function riskControlStyle(field, values = {}) {
  const key = field?.key;
  const label = field?.label;
  const nk = norm(key);
  const nl = norm(label);

  // Resolve the value a field's colour should be driven by (linked source).
  const valueOf = (candidateNorm) => {
    // Find a form value whose key/label normalises to candidateNorm.
    for (const [k, v] of Object.entries(values)) {
      if (norm(k) === candidateNorm) return v;
    }
    return undefined;
  };

  const isCriteria =
    nk === "residualriskratingcriteria" ||
    nl === "residualriskratingcriteria" ||
    nk === "riskratingcriteria" ||
    nl === "riskratingcriteria";
  const isResidualRating =
    nk === "residualriskrating" || nl === "residualriskrating";

  // (a) Rating Criteria + Risk Rating Score → both from riskRatingScore.
  if (isCriteria || nk === "riskratingscore" || nl === "riskratingscore") {
    const score = valueOf("riskratingscore") ?? values[key];
    return controlStyleForBand(riskBandFromScore(score));
  }

  // (b) Residual Rating + Residual Score Range → both from residualRiskScoreRange.
  if (
    isResidualRating ||
    nk === "residualriskscorerange" ||
    nl === "residualriskscorerange"
  ) {
    const score = valueOf("residualriskscorerange") ?? values[key];
    return controlStyleForBand(riskBandFromScore(score));
  }

  // (c) Other score fields → from their own numeric value.
  if (isRiskScoreField(key, label)) {
    return controlStyleForBand(riskBandFromScore(values[key]));
  }

  // (d) Other band fields (Risk Priority, Inherent Risk Rating, …) → own value.
  if (isRiskBandField(key, label)) {
    return controlStyleForBand(normalizeRiskBand(values[key]));
  }

  return null;
}

/** Solid control style for a band, or null when Unassessed/empty. */
function controlStyleForBand(band) {
  const b = RISK_BANDS.includes(band) ? band : normalizeRiskBand(band);
  if (b === "Unassessed") return null;
  const c = RISK_BAND_COLORS[b];
  return {
    backgroundColor: c.fill,
    color: c.text,
    borderColor: c.fill,
    fontWeight: 700,
    // Calculated fields are disabled; override the disabled fade so the band
    // colour stays solid and high-contrast (inline style beats the class).
    opacity: 1,
  };
}

/**
 * Score cell style, from the band its number falls into. Uses the band's SOLID
 * fill (dark, high-contrast) so score chips read the same as the band badges in
 * both lists and dropdowns — rather than a washed-out light tint.
 */
export function riskScoreTintStyle(score) {
  const band = riskBandFromScore(score);
  if (band === "Unassessed") return null;
  const c = RISK_BAND_COLORS[band];
  return {
    backgroundColor: c.fill,
    color: c.text,
    padding: "2px 10px",
    borderRadius: "12px",
    fontWeight: 600,
    display: "inline-block",
    whiteSpace: "nowrap",
  };
}
