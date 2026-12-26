/**
 * ERM auto-calculation — the client-side formulas from the ERM Management
 * contract §2.
 *
 * These run as the form changes and again at save time, mirroring the Angular
 * reference (erm.component.ts). Every computed field is derived from the raw
 * inputs, so the UI shows them read-only and the save payload always carries a
 * consistent set of numbers regardless of what the user touched.
 *
 * Fields are matched by NORMALISED name (lowercase, alphanumerics only), so a
 * form keyed by `systemFieldName` (financialImpact) and a record keyed by the
 * human `fieldName` (Financial Impact) both resolve the same way.
 */

/* ----------------------------------------------------------- numeric maps */

/** Qualitative impact band → 1–5. */
export const QUALITATIVE_TO_QUANTITATIVE = {
  catastrophic: 5,
  major: 4,
  moderate: 3,
  minor: 2,
  insignificant: 1,
};

/** Likelihood → 1–5. */
export const LIKELIHOOD_TO_NUMERIC = {
  "almost certain": 5,
  likely: 4,
  "less likely": 3,
  unlikely: 2,
  rare: 1,
};

/** Velocity → 1–5. */
export const VELOCITY_TO_NUMERIC = {
  "very fast": 5,
  fast: 4,
  medium: 3,
  slow: 2,
  "very slow": 1,
};

/** Revised impact → 1–5 (bands plus VERY_HIGH…VERY_LOW synonyms). */
export const REVISED_IMPACT_TO_NUMERIC = {
  catastrophic: 5,
  very_high: 5,
  "very high": 5,
  major: 4,
  high: 4,
  moderate: 3,
  medium: 3,
  minor: 2,
  low: 2,
  insignificant: 1,
  very_low: 1,
  "very low": 1,
};

/** Likelihood → probability band. */
export const LIKELIHOOD_TO_PROBABILITY = {
  "almost certain": "80-100%",
  likely: "60-80%",
  "less likely": "40-60%",
  unlikely: "20-40%",
  rare: "0-20%",
};

/** Control effectiveness band → weightage (midpoint). */
export const CONTROL_EFFECTIVENESS_TO_WEIGHTAGE = {
  "90-100%": 95,
  "70-90%": 80,
  "50-70%": 60,
  "0-50%": 25,
};

/** Control effectiveness band → evaluation status. */
export const CONTROL_EFFECTIVENESS_TO_STATUS = {
  "90-100%": "Effective",
  "70-90%": "Largely Effective",
  "50-70%": "Partially Effective",
  "0-50%": "Not Effective",
};

/** The five impact dimensions that sum into a gross/revised impact score. */
const IMPACT_KEYS = [
  "financialimpact",
  "operationalimpact",
  "customerimpact",
  "reputationalimpact",
  "legalcomplianceimpact",
];
const REVISED_IMPACT_KEYS = [
  "revisedfinancialimpact",
  "revisedoperationalimpact",
  "revisedcustomerimpact",
  "revisedreputationalimpact",
  "revisedlegalcomplianceimpact",
];

/** Fields the UI shows read-only (computed), never hand-edited. */
export const AUTO_CALC_FIELDS = [
  "grossimpactscore",
  "riskratingscore",
  "inherentriskratingscore",
  "riskrating",
  "inherentriskrating",
  "reviseimpactscore",
  "residualriskscorerange",
  "residualriskrating",
  "controleffectivenessweightage",
  "annuallossexpectancy",
  "yearlylossexpectancy",
  "riskpriority",
  "residualriskratingcriteria",
  "likelihoodprobability",
  "controlevaluationstatus",
];

/* ------------------------------------------------------------- utilities */

/** Normalise a field name: lowercase, alphanumerics only. */
export function norm(name) {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Is a (normalised) field name an auto-calculated one? */
export function isAutoCalcField(name) {
  return AUTO_CALC_FIELDS.includes(norm(name));
}

/** Control-effectiveness fields auto-calculated ONLY on Risk Treatment. */
const TREATMENT_ONLY_COMPUTED = new Set([
  "controleffectivenessweightage",
  "controlevaluationstatus",
]);

/**
 * Is a field read-only/computed for THIS category?
 *
 * Most auto-calc fields are computed wherever they appear, but the control
 * effectiveness weightage/status are computed only on Risk Treatment — on
 * Control Identification they are plain user-selected dropdowns.
 */
export function isComputedFieldForCategory(name, categoryName) {
  const nk = norm(name);
  if (!AUTO_CALC_FIELDS.includes(nk)) return false;
  if (TREATMENT_ONLY_COMPUTED.has(nk)) {
    const cat = String(categoryName ?? "").toLowerCase();
    const isTreatment = cat.includes("treatment") || cat.includes("response");
    return isTreatment; // editable on Control, computed on Treatment
  }
  return true;
}

/**
 * Read a value from a values object by any of several candidate names,
 * matching on the normalised key so systemFieldName / fieldName both work.
 */
function pick(normalized, ...candidates) {
  for (const c of candidates) {
    const key = c;
    if (
      normalized[key] !== undefined &&
      normalized[key] !== "" &&
      normalized[key] !== null
    ) {
      return normalized[key];
    }
  }
  return undefined;
}

/** Build a normalised view: { normKey: value } from raw { key: value }. */
function normalizedValues(values) {
  const out = {};
  for (const [k, v] of Object.entries(values ?? {})) out[norm(k)] = v;
  return out;
}

function mapBand(map, raw) {
  if (raw == null) return undefined;
  const key = String(raw).trim().toLowerCase();
  return map[key];
}

function numOr0(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/* ---------------------------------------- risk priority / residual labels */

/** Risk Rating Score → { riskPriority, residualRiskRatingCriteria }. */
function priorityFromRatingScore(score) {
  if (score <= 50) return { priority: "Very Low", criteria: 1 };
  if (score <= 100) return { priority: "Low", criteria: 2 };
  if (score <= 150) return { priority: "Medium", criteria: 3 };
  if (score <= 200) return { priority: "High", criteria: 4 };
  return { priority: "Critical", criteria: 5 };
}

/** Residual Risk Score Range → rating label. */
function residualRatingFromScore(score) {
  if (score > 200) return "Critical";
  if (score > 150) return "High";
  if (score > 100) return "Medium";
  if (score > 50) return "Low";
  return "Very Low";
}

/* ------------------------------------------------------- the calculators */

/**
 * Risk Assessment (contract §2.1).
 *
 * @param values  raw form values
 * @param mode    'Qualitative' | 'Quantitative'. In Qualitative the five
 *                impacts are band labels mapped 1–5; in Quantitative they are
 *                raw numbers summed directly, and the ALE calculation runs.
 * Returns a partial map of normalised field name → computed value.
 */
export function computeAssessment(values, mode) {
  const n = normalizedValues(values);
  const out = {};
  const resolvedMode =
    String(
      mode ?? pick(n, "riskanalysistype") ?? "Qualitative",
    ).toLowerCase() === "quantitative"
      ? "Quantitative"
      : "Qualitative";
  const isQuant = resolvedMode === "Quantitative";

  // Likelihood probability auto-fill (both modes).
  const likelihood = pick(n, "likelihood");
  const prob = mapBand(LIKELIHOOD_TO_PROBABILITY, likelihood);
  if (prob) out.likelihoodprobability = prob;

  // Gross impact score — sum of the five impacts.
  //   Qualitative : each label mapped 1–5.
  //   Quantitative: each entered as a raw number, summed directly.
  // Impacts are band dropdowns in both modes. A plain 1–5 number (legacy
  // quantitative records) is still accepted.
  const impactNums = IMPACT_KEYS.map((k) => {
    const band = mapBand(QUALITATIVE_TO_QUANTITATIVE, n[k]);
    if (band != null) return band;
    if (n[k] === "" || n[k] == null) return null;
    const num = Number(n[k]);
    return Number.isFinite(num) ? num : null;
  });
  if (impactNums.every((x) => x != null && !Number.isNaN(x))) {
    const gross = impactNums.reduce((a, b) => a + b, 0);
    out.grossimpactscore = gross;

    // Risk rating score = (Likelihood + Velocity) × Gross Impact Score.
    const l = mapBand(LIKELIHOOD_TO_NUMERIC, likelihood);
    const vel = mapBand(VELOCITY_TO_NUMERIC, pick(n, "velocity"));
    if (l != null && vel != null) {
      const rating = (l + vel) * gross;
      // Emit under several aliases so it lands whether the backend field is
      // named riskRatingScore or inherentRiskRatingScore (label "Inherent…").
      out.riskratingscore = rating;
      out.inherentriskratingscore = rating;
      const { priority, criteria } = priorityFromRatingScore(rating);
      out.riskpriority = priority;
      out.residualriskratingcriteria = criteria;
      // Inherent Risk Rating label (same bands as priority).
      const ratingLabel = residualRatingFromScore(rating);
      out.riskrating = ratingLabel;
      out.inherentriskrating = ratingLabel;
    }
  }

  // Annual Loss Expectancy — QUANTITATIVE ONLY.
  // ALE = (Asset Value × % of Potential Loss × Yearly Frequency) / 100.
  if (isQuant) {
    const assets = numOr0(pick(n, "assetvalue", "assetsvalue"));
    const lossPct = numOr0(
      pick(n, "offpotentialloss", "ofpotentialloss", "perofpotentialloss"),
    );
    const freq = numOr0(pick(n, "yearlyfrequency"));
    if (assets && lossPct && freq) {
      const ale = Math.round(((assets * lossPct * freq) / 100) * 100) / 100;
      out.annuallossexpectancy = ale;
      out.yearlylossexpectancy = ale;
    }
  } else {
    // Switching to Qualitative clears the monetary expectancy fields.
    out.annuallossexpectancy = "";
    out.yearlylossexpectancy = "";
  }

  return out;
}

/**
 * Risk Review & Evaluation (contract §2.2).
 */
export function computeReview(values, mode) {
  const n = normalizedValues(values);
  const out = {};
  const isQuant =
    String(mode ?? pick(n, "reviewtype") ?? "Qualitative").toLowerCase() ===
    "quantitative";

  // Likelihood Probability auto-fill from Revised Likelihood.
  const revLikelihood = pick(n, "revisedlikelihood");
  const prob = mapBand(LIKELIHOOD_TO_PROBABILITY, revLikelihood);
  if (prob) out.likelihoodprobability = prob;

  const impactNums = REVISED_IMPACT_KEYS.map((k) =>
    mapBand(REVISED_IMPACT_TO_NUMERIC, n[k]),
  );
  if (impactNums.every((x) => x != null)) {
    const revImpact = impactNums.reduce((a, b) => a + b, 0);
    out.reviseimpactscore = revImpact;

    const l = mapBand(LIKELIHOOD_TO_NUMERIC, revLikelihood);
    const vel = mapBand(
      VELOCITY_TO_NUMERIC,
      pick(n, "revisedvelocity", "velocity"),
    );
    if (l != null && vel != null) {
      const range = (l + vel) * revImpact;
      out.residualriskscorerange = range;
      // Kept as a STRING label (never parsed to a number).
      out.residualriskrating = residualRatingFromScore(range);
    }
  }

  // Annual Loss Expectancy — QUANTITATIVE ONLY (review field names).
  if (isQuant) {
    const assets = numOr0(pick(n, "assetsvalue", "assetvalue"));
    const lossPct = numOr0(
      pick(n, "perofpotentialloss", "ofpotentialloss", "offpotentialloss"),
    );
    const freq = numOr0(pick(n, "yearlyfrequency"));
    if (assets && lossPct && freq) {
      const ale = Math.round(((assets * lossPct * freq) / 100) * 100) / 100;
      out.annuallossexpectancy = ale;
    }
  } else {
    out.annuallossexpectancy = "";
  }

  return out;
}

/**
 * ensureResidualRiskRating — final safety net before a review POST.
 *
 * The review category may not even render a residualRiskRating control, but
 * the backend wants it. Derive it from residualRiskScoreRange (or recompute
 * from revised likelihood/velocity/impact) and stamp it as a STRING. Also
 * back-fill residualRiskScoreRange when missing.
 */
export function ensureResidualRiskRating(payload) {
  const n = normalizedValues(payload);
  let range = Number(pick(n, "residualriskscorerange"));

  if (!Number.isFinite(range) || range <= 0) {
    const impactNums = REVISED_IMPACT_KEYS.map((k) =>
      mapBand(REVISED_IMPACT_TO_NUMERIC, n[k]),
    );
    const l = mapBand(LIKELIHOOD_TO_NUMERIC, pick(n, "revisedlikelihood"));
    const vel = mapBand(
      VELOCITY_TO_NUMERIC,
      pick(n, "revisedvelocity", "velocity"),
    );
    if (impactNums.every((x) => x != null) && l != null && vel != null) {
      range = (l + vel) * impactNums.reduce((a, b) => a + b, 0);
    }
  }

  const result = { ...payload };
  if (Number.isFinite(range) && range > 0) {
    // Only back-fill the score range key if the payload actually has one.
    for (const key of Object.keys(result)) {
      if (
        norm(key) === "residualriskscorerange" &&
        (result[key] === "" || result[key] == null)
      ) {
        result[key] = range;
      }
    }
    const label = residualRatingFromScore(range);
    let hasRatingField = false;
    for (const key of Object.keys(result)) {
      if (norm(key) === "residualriskrating") {
        result[key] = label; // string label
        hasRatingField = true;
      }
    }
    if (!hasRatingField) result.residualRiskRating = label;
  }
  return result;
}

/**
 * Risk Treatment — control effectiveness (contract §2.3).
 */
export function computeTreatment(values) {
  const n = normalizedValues(values);
  const out = {};
  const eff = pick(n, "controleffectiveness");
  if (eff != null && eff !== "") {
    const band = String(eff).trim();
    if (CONTROL_EFFECTIVENESS_TO_WEIGHTAGE[band] != null) {
      out.controleffectivenessweightage =
        CONTROL_EFFECTIVENESS_TO_WEIGHTAGE[band];
    }
    if (CONTROL_EFFECTIVENESS_TO_STATUS[band] != null) {
      out.controlevaluationstatus = CONTROL_EFFECTIVENESS_TO_STATUS[band];
    }
  }
  return out;
}

/* ------------------------------------------------- category dispatch */

/** Pick the calculator for a category by its name. */
function calculatorForCategory(categoryName) {
  const name = String(categoryName ?? "").toLowerCase();
  if (
    name.includes("assessment") &&
    !name.includes("control") &&
    !name.includes("maturity")
  ) {
    return computeAssessment;
  }
  if (name.includes("review") || name.includes("evaluation"))
    return computeReview;
  // Risk Treatment / Response — the ONLY form where control effectiveness is
  // auto-mapped to weightage + status. Control Identification is intentionally
  // excluded: there those fields are plain user-selected dropdowns.
  if (name.includes("treatment") || name.includes("response"))
    return computeTreatment;
  // Control Identification & Assessment: NO numeric calculations.
  return null;
}

/**
 * Compute all derived values for a category and merge them back into the raw
 * values object under whatever key each field already uses.
 *
 * @param values        raw form values keyed by the form's field keys
 * @param schema        the form schema [{ key, label, ... }] (to locate keys)
 * @param categoryName  the category's name, selects the calculator
 * @param mode          'Qualitative' | 'Quantitative' (assessment/review only)
 * @returns a NEW values object with derived fields overwritten
 */
export function applyAutoCalc(values, schema, categoryName, mode) {
  const calc = calculatorForCategory(categoryName);
  if (!calc) return values;

  // Assessment/Review calculators accept the mode; others ignore the arg.
  const derived = calc(values, mode); // { normKey: value }
  if (!derived || Object.keys(derived).length === 0) return values;

  // Map each derived normKey back onto the real form key (match by schema
  // key or label), so the written key matches what the backend expects.
  const next = { ...values };
  const keyByNorm = new Map();
  for (const f of schema ?? []) {
    keyByNorm.set(norm(f.key), f.key);
    keyByNorm.set(norm(f.label), f.key);
  }
  // Also allow writing onto an existing raw key even if not in the schema.
  for (const k of Object.keys(values ?? {})) keyByNorm.set(norm(k), k);

  for (const [normKey, val] of Object.entries(derived)) {
    const realKey = keyByNorm.get(normKey);
    if (realKey) next[realKey] = val;
    // If the field isn't present on this form at all, skip — we only fill
    // fields the category actually has (ensureResidualRiskRating still stamps
    // residual rating on Review because that key exists there).
  }

  return next;
}
