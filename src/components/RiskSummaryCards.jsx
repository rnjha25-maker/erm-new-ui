import Panel from './Panel'
import { ChartPie, PIE_COLORS } from './RiskCharts'

/**
 * The six risk-summary pie cards from the reference dashboard.
 *
 * Each card is one slice of the register, counted a different way, with a
 * total and a colour-matched legend beneath the pie:
 *   • ERM Risk Summary          — risks by category
 *   • Risk Summary              — risks by organizational level
 *   • Risk Summary: Priority    — risks by priority band
 *   • Treatment Strategy        — treatment plans by strategy
 *   • Risk Summary by Impact    — risks by impact level
 *   • Risk Ratings Status       — risks by rating band
 *
 * All counts come from the scope-filtered `risks` / `treatments` the dashboard
 * already computed, so every card respects the session's scope and the filter
 * bar. `scoreOf` is inherent() or residual() depending on the dashboard toggle.
 */

/** Parse the leading number from a scale label like "4 — Likely" → 4. */
function scaleNum(v) {
  const m = String(v ?? '').match(/\d+/)
  return m ? Number(m[0]) : 0
}

/** Build a `{label, value, color}` series by counting rows per bucket. */
function tally(rows, buckets, countFn) {
  return buckets
    .map((b, i) => ({ label: b.label, value: countFn(b), color: PIE_COLORS[i % PIE_COLORS.length] }))
    .filter((s) => s.value > 0)
}

function Legend({ data }) {
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-x-3 gap-y-1 p-0">
      {data.map((d) => (
        <li key={d.label} className="flex items-center gap-1.5 text-2xs text-muted">
          <span className="size-2.5 shrink-0 rounded-sm" style={{ background: d.color }} aria-hidden="true" />
          {d.label}
        </li>
      ))}
    </ul>
  )
}

function SummaryCard({ title, subtitle, data, index }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <Panel title={title} index={index}>
      <p className="-mt-1 mb-1 text-xs text-muted">{subtitle}</p>
      <p className="font-head mb-2 text-sm font-semibold text-accent">Total: {total}</p>
      <ChartPie data={data} />
      <Legend data={data} />
    </Panel>
  )
}

export default function RiskSummaryCards({
  risks,
  treatments,
  assessments = [],
  scoreOf,
  startIndex = 0,
}) {
  // 1. By category.
  const byCategory = tally(
    risks,
    [...new Set(risks.map((r) => r.category))].filter(Boolean).map((c) => ({ label: c })),
    (b) => risks.filter((r) => r.category === b.label).length,
  )

  // 2. By organizational level — where the risk is pinned in the hierarchy.
  const byLevel = tally(
    risks,
    [
      { label: 'Entity', test: (r) => r.companyId && !r.locationId && !r.departmentId },
      { label: 'Location', test: (r) => r.locationId && !r.departmentId },
      { label: 'Functional', test: (r) => r.departmentId },
    ],
    (b) => risks.filter(b.test).length,
  )

  // 3. By priority band — derived from the (inherent/residual) score band.
  const byPriority = tally(
    risks,
    ['Critical', 'High', 'Medium', 'Low'].map((label) => ({ label })),
    (b) => risks.filter((r) => scoreOf(r).band === b.label).length,
  )

  // 4. By treatment strategy.
  const byStrategy = tally(
    treatments,
    [...new Set(treatments.map((t) => t.strategy))].filter(Boolean).map((s) => ({ label: s })),
    (b) => treatments.filter((t) => t.strategy === b.label).length,
  )

  // 5. By impact level (the 1–5 impact scale, named).
  const IMPACT_NAMES = { 1: 'Insignificant', 2: 'Minor', 3: 'Moderate', 4: 'Major', 5: 'Catastrophic' }
  const byImpact = tally(
    risks,
    [5, 4, 3, 2, 1].map((n) => ({ label: IMPACT_NAMES[n], n })),
    (b) => risks.filter((r) => Number(r.impact) === b.n).length,
  )

  // 6. Risk ratings status — the same band breakdown, framed as ratings.
  const byRating = tally(
    risks,
    ['Critical', 'High', 'Medium', 'Low'].map((label) => ({ label })),
    (b) => risks.filter((r) => scoreOf(r).band === b.label).length,
  )

  // 7. Qualitative vs quantitative — assessment methodology split. Anything
  // with "quantitative" in the name (incl. Semi-Quantitative) counts as
  // quantitative; the rest as qualitative.
  const byMethodology = tally(
    assessments,
    [
      { label: 'Qualitative', test: (m) => !/quantitative/i.test(m) },
      { label: 'Quantitative', test: (m) => /quantitative/i.test(m) },
    ],
    (b) => assessments.filter((a) => b.test(String(a.methodology ?? ''))).length,
  )

  // 8. Value at Risk (in Cr) — financial exposure before vs after controls.
  // Inherent = sum of worst-case loss (lossMax). Residual = inherent scaled by
  // the average residual-to-inherent severity ratio, so controls visibly cut
  // exposure. Converted to crores (1 Cr = 10,000,000).
  const CR = 10_000_000
  const inherentExposure = assessments.reduce((s, a) => s + (Number(a.lossMax) || 0), 0)
  const sevRatios = assessments
    .map((a) => {
      const inh = scaleNum(a.likelihood) * scaleNum(a.impact)
      const res = scaleNum(a.residualLikelihood) * scaleNum(a.residualImpact)
      return inh > 0 ? res / inh : null
    })
    .filter((x) => x != null)
  const avgRatio = sevRatios.length
    ? sevRatios.reduce((s, x) => s + x, 0) / sevRatios.length
    : 0.6
  const residualExposure = inherentExposure * avgRatio
  const varData = [
    { label: 'Inherent Risk', value: Math.round(inherentExposure / CR), color: PIE_COLORS[3] },
    { label: 'Residual Risk', value: Math.round(residualExposure / CR), color: PIE_COLORS[1] },
  ].filter((d) => d.value > 0)

  const cards = [
    { title: 'ERM risk summary', subtitle: 'Distribution of risks across categories', data: byCategory },
    { title: 'Risk summary', subtitle: 'Risk distribution by organizational level', data: byLevel },
    { title: 'Risk summary: priority-based', subtitle: 'Risk categorization by priority band', data: byPriority },
    { title: 'Risk summary by treatment strategy', subtitle: 'Distribution of treatment approaches', data: byStrategy },
    { title: 'Risk summary by impact', subtitle: 'Risk classification by potential impact', data: byImpact },
    { title: 'Risk ratings status overview', subtitle: 'Overall risk rating distribution', data: byRating },
    {
      title: 'Qualitative and quantitative risk analysis',
      subtitle: 'Distribution of risk analysis methodologies',
      data: byMethodology,
    },
    {
      title: 'Value at Risk (VaR) — in Cr',
      subtitle: 'Financial risk exposure, before vs after controls',
      data: varData,
    },
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {cards.map((c, i) => (
        <SummaryCard key={c.title} {...c} index={startIndex + i} />
      ))}
    </div>
  )
}
