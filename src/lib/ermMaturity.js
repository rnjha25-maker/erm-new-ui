/**
 * ERM Maturity Assessment — the scoring model.
 *
 * Nine fixed assessment parameters, each with 5 levels carrying marks. Risk
 * Treatment & Mitigation is double-weighted (max 20); every other parameter
 * maxes at 10, so the total weightage is 100. The overall maturity level is
 * the % of total marks achieved, banded Nascent → Advanced.
 *
 * Saves via POST /erm/maturity/save with a `maturityRequest[]` carrying one
 * entry per parameter.
 */

/** The 9 parameters, in order, with marks for levels 1..5. */
export const MATURITY_PARAMETERS = [
  { key: 'riskIdentification', name: 'Risk Identification and Analysis', marks: [2, 4, 6, 8, 10] },
  { key: 'riskAssessmentFramework', name: 'Risk Assessment Framework', marks: [2, 4, 6, 8, 10] },
  { key: 'riskEvaluation', name: 'Risk Evaluation and Prioritization', marks: [2, 4, 6, 8, 10] },
  { key: 'riskTreatment', name: 'Risk Treatment and Mitigation', marks: [4, 8, 12, 16, 20] },
  { key: 'monitoringReview', name: 'Monitoring, Review & Reporting', marks: [2, 4, 6, 8, 10] },
  { key: 'riskCulture', name: 'Risk Culture & Communication', marks: [2, 4, 6, 8, 10] },
  { key: 'riskResourcing', name: 'Risk Resourcing & Capability', marks: [2, 4, 6, 8, 10] },
  { key: 'riskAppetite', name: 'Risk Appetite', marks: [2, 4, 6, 8, 10] },
  { key: 'operationalPolicies', name: 'Operational Policies & Procedures', marks: [2, 4, 6, 8, 10] },
]

/**
 * What each level means, per parameter (index 0 = Level 1 … index 4 = Level 5).
 * Only Risk Identification's Level 1 and Level 5 come from the source spec; the
 * rest are drafted wording. Replace them here with the approved text and the
 * form picks it up.
 */
export const LEVEL_DESCRIPTIONS = {
  "riskIdentification": [
    "Risks are not systematically identified.",
    "Risks are identified informally, mostly after an event occurs.",
    "A standard process identifies risks for the key areas.",
    "Risks are identified across all functions using a consistent method.",
    "Continuous monitoring and updating of risk profiles."
  ],
  "riskAssessmentFramework": [
    "There is no defined framework for assessing risks.",
    "Basic assessment criteria exist but are applied inconsistently.",
    "A documented framework with likelihood and impact scales is in use.",
    "The framework is applied consistently and reviewed periodically.",
    "The framework is embedded, benchmarked and improved continuously."
  ],
  "riskEvaluation": [
    "Risks are not evaluated or ranked.",
    "Evaluation is subjective and done only for major risks.",
    "Risks are ranked against agreed criteria.",
    "Prioritisation drives resource allocation and management attention.",
    "Prioritisation adapts dynamically to changing conditions and risk appetite."
  ],
  "riskTreatment": [
    "There is no planned response to risks.",
    "Responses are reactive and ad hoc.",
    "Treatment plans with owners and timelines exist for key risks.",
    "Treatments are tracked and their effectiveness is measured.",
    "Treatments are optimised continuously, balancing cost and benefit."
  ],
  "monitoringReview": [
    "There is no regular monitoring or reporting of risks.",
    "Occasional reviews with limited reporting.",
    "Periodic reviews and standard risk reports go to management.",
    "Regular reporting to senior management and the board, with KRIs.",
    "Real-time monitoring with proactive, insight-led reporting."
  ],
  "riskCulture": [
    "Risk is not discussed and awareness is low.",
    "Awareness is limited to a few individuals or teams.",
    "Risk responsibilities are defined and training is provided.",
    "Risk awareness is widespread and communicated openly.",
    "A risk-aware culture shapes every decision and behaviour."
  ],
  "riskResourcing": [
    "There are no dedicated people or budget for risk management.",
    "Resources are limited and capability depends on individuals.",
    "Roles are defined and a basic budget exists for risk management.",
    "A skilled, adequately funded risk function with tools and training.",
    "Capability is developed continuously and aligned with strategy."
  ],
  "riskAppetite": [
    "Risk appetite is not defined.",
    "Appetite is understood informally by senior management.",
    "Appetite is documented for key risk areas.",
    "Appetite and tolerance are approved, communicated and monitored.",
    "Appetite is embedded in strategy and reviewed regularly."
  ],
  "operationalPolicies": [
    "There are no risk policies or procedures.",
    "Some policies exist but are outdated or not followed.",
    "Policies and procedures are documented and available.",
    "Policies are followed, monitored for compliance and kept up to date.",
    "Policies are integrated into operations and improved continuously."
  ]
}

/** Meaning of a 1-based level for a parameter ('' when none is defined). */
export function levelDescription(param, level) {
  const list = LEVEL_DESCRIPTIONS[param.key] ?? []
  const i = Math.min(Math.max(Number(level) || 1, 1), 5) - 1
  return list[i] ?? ''
}

/** Max marks (weightage) for a parameter = its level-5 marks. */
export function maxMarksFor(param) {
  return param.marks[param.marks.length - 1]
}

/** Total weightage across all parameters (= 100). */
export const TOTAL_WEIGHTAGE = MATURITY_PARAMETERS.reduce((s, p) => s + maxMarksFor(p), 0)

/** Marks for a given 1-based level of a parameter (clamped to the range). */
export function marksForLevel(param, level) {
  const i = Math.min(Math.max(Number(level) || 1, 1), param.marks.length) - 1
  return param.marks[i]
}

/** Maturity level label from a 0–100 percentage. */
export function maturityLevelFromPercent(pct) {
  if (pct >= 80) return 'Advanced'
  if (pct >= 60) return 'Integrated'
  if (pct >= 40) return 'Developed'
  if (pct >= 20) return 'Emerging'
  return 'Nascent'
}

/** Colours (bg / border / text) per maturity level. */
export const MATURITY_LEVEL_COLORS = {
  Advanced: { bg: '#dcfce7', border: '#22c55e', text: '#166534' },
  Integrated: { bg: '#d1fae5', border: '#34d399', text: '#065f46' },
  Developed: { bg: '#fef9c3', border: '#facc15', text: '#854d0e' },
  Emerging: { bg: '#ffedd5', border: '#fb923c', text: '#9a3412' },
  Nascent: { bg: '#fecaca', border: '#f87171', text: '#991b1b' },
}

export function maturityColor(level) {
  return MATURITY_LEVEL_COLORS[level] ?? MATURITY_LEVEL_COLORS.Nascent
}

/** Level number (1..5) → status label for the payload. */
export function statusLabel(level) {
  return (
    { 1: 'Initial', 2: 'Basic', 3: 'Intermediate', 4: 'Advanced', 5: 'Optimized' }[
      Number(level)
    ] ?? 'Initial'
  )
}

/**
 * Score a selection map { paramKey: level(1..5) }.
 * Returns totals, overall level, and a per-parameter breakdown.
 */
export function scoreMaturity(levels = {}) {
  let totalMarks = 0
  const perParameter = MATURITY_PARAMETERS.map((p) => {
    const level = Number(levels[p.key]) || 1
    const marks = marksForLevel(p, level)
    const max = maxMarksFor(p)
    totalMarks += marks
    const pct = max > 0 ? (marks / max) * 100 : 0
    return {
      key: p.key,
      name: p.name,
      level,
      marks,
      max,
      level_label: maturityLevelFromPercent(pct),
    }
  })
  const totalWeightage = TOTAL_WEIGHTAGE
  const overallPct = totalWeightage > 0 ? (totalMarks / totalWeightage) * 100 : 0
  return {
    totalMarks,
    totalWeightage,
    overallPercent: Math.round(overallPct * 100) / 100,
    overallLevel: maturityLevelFromPercent(overallPct),
    perParameter,
  }
}

/** ISO date (YYYY-MM-DD), defaulting to today when empty. */
function isoDate(v) {
  if (!v) return new Date().toISOString().slice(0, 10)
  return String(v).slice(0, 10)
}

/**
 * Build the maturity save payload: one maturityRequest entry per parameter.
 *
 * @param opts.levels            { paramKey: level } selections
 * @param opts.organisationName  assessment area name (required)
 * @param opts.evaluationBy      assessor id/name (required)
 * @param opts.departmentIds     [deptId] or [0] for "All Department"
 * @param opts.companyId         scope company id
 * @param opts.frequency         QUARTERLY | HALF_YEARLY | ANNUAL (optional)
 * @param opts.dates             { dueDate, actualDate, lastAssessmentDate, nextAssessmentDate }
 */
export function buildMaturityPayload({
  levels = {},
  organisationName = '',
  evaluationBy = '',
  departmentIds = [0],
  companyId = 0,
  frequency = '',
  dates = {},
} = {}) {
  const score = scoreMaturity(levels)
  const d = {
    dueDate: isoDate(dates.dueDate),
    actualDate: isoDate(dates.actualDate),
    lastAssessmentDate: isoDate(dates.lastAssessmentDate),
    nextAssessmentDate: isoDate(dates.nextAssessmentDate),
  }

  const maturityRequest = MATURITY_PARAMETERS.map((p, i) => {
    const level = Number(levels[p.key]) || 1
    return {
      maturityId: 0,
      departmentIds: departmentIds.length ? departmentIds : [0],
      assessmentAreaName: organisationName,
      assessmentArea: i + 1,
      keyAssessmentParameters: p.name,
      status: statusLabel(level),
      weightageScore: String(maxMarksFor(p)),
      marksAchieved: marksForLevel(p, level),
      overallMaturityLevel: score.overallLevel,
      assessedBy: evaluationBy,
      ...(frequency ? { frequency } : {}),
      dueDate: d.dueDate,
      actualDate: d.actualDate,
      lastAssessmentDate: d.lastAssessmentDate,
      nextAssessmentDate: d.nextAssessmentDate,
    }
  })

  return {
    companyId: Number(companyId) || 0,
    maturityRequest,
  }
}
