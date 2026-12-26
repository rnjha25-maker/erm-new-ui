import { inherent, kriStatus, readingsFor } from '../lib/risk'

/**
 * Report-style tables from the ERM reference pack:
 *   • RiskEscalationMatrix     — priority-band escalation grid + a risk-level
 *                                 → consequence → action definition table
 *   • RiskMovementSummary       — risk movement summary with coloured ratings
 *   • KriEvaluationTable        — KRI thresholds, current vs previous, status
 *   • KriAppetiteTable          — KRI vs risk-appetite bands and tolerance
 *
 * All read from the scope-filtered risks / KRIs the dashboard passes in, so
 * they respect the session scope and the filter bar.
 */

/* --------------------------------------------------- shared rating styling */

const RATING_FILL = {
  Critical: 'var(--color-warn)',
  High: 'var(--color-accent-2)',
  Medium: '#d4b106',
  Low: 'var(--color-accent)',
  'Very Low': 'var(--color-accent-strong)',
  Unscored: 'var(--color-ink-dim)',
}

/** Map an inherent band to the 5-level rating label used in these reports. */
function ratingLabel(band) {
  return band === 'Critical'
    ? 'Critical'
    : band === 'High'
      ? 'High'
      : band === 'Medium'
        ? 'Medium'
        : band === 'Low'
          ? 'Low'
          : 'Very Low'
}

function RatingPill({ label }) {
  return (
    <span
      className="font-head inline-block rounded px-2.5 py-1 text-2xs font-bold text-white"
      style={{ background: RATING_FILL[label] ?? RATING_FILL.Unscored }}
    >
      {label}
    </span>
  )
}

function RatingLegend() {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs">
      <span className="font-head font-semibold text-muted">Risk rating legend</span>
      {['Critical', 'High', 'Medium', 'Low', 'Very Low'].map((r) => (
        <span key={r} className="flex items-center gap-1 text-muted">
          <span className="size-2.5 rounded-full" style={{ background: RATING_FILL[r] }} aria-hidden="true" />
          {r}
        </span>
      ))}
    </span>
  )
}

/* ------------------------------------------------ 1. Risk escalation matrix */

const PRIORITY_BANDS = [
  { label: 'Very High Risk Priority', band: 'Critical' },
  { label: 'High Risk Priority', band: 'High' },
  { label: 'Moderate Risk Priority', band: 'Medium' },
  { label: 'Low Risk Priority', band: 'Low' },
  { label: 'Very Low Risk Priority', band: 'Very Low' },
]

const ESCALATION_DEFS = [
  {
    level: 'Extreme or High',
    consequence: 'Serious or imminent danger',
    actions: [
      'Immediate measures are required to combat the risk',
      'Identify and impose controls to reduce the risk to a reasonably low level',
    ],
  },
  {
    level: 'Medium',
    consequence: 'Moderate danger',
    actions: [
      'Immediate action is not required, but action should be implemented quickly',
      'Implement controls as soon as possible to reduce the risk to a reasonably low level',
    ],
  },
  {
    level: 'Low',
    consequence: 'Negligible danger',
    actions: ['Take preventive steps to mitigate the effects of risk'],
  },
]

export function RiskEscalationMatrix({ risks }) {
  // The headline risk in each band gives the matrix a real "key issue".
  const topInBand = (band) => {
    const inBand = risks.filter((r) => ratingLabel(inherent(r).band) === band)
    return inBand.sort((a, b) => inherent(b).score - inherent(a).score)[0]
  }

  return (
    <div className="grid gap-4">
      <div className="overflow-x-auto rounded-2xl border border-line-strong">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-white">
              <th className="bg-accent-strong px-3 py-2 text-2xs font-bold">Priority</th>
              <th className="bg-accent-strong px-3 py-2 text-2xs font-bold">Key issue</th>
              <th className="bg-accent-strong px-3 py-2 text-2xs font-bold">Escalation response</th>
              <th className="bg-accent-2 px-3 py-2 text-2xs font-bold">Primary responsible</th>
              <th className="bg-accent-2 px-3 py-2 text-2xs font-bold">Action plan</th>
              <th className="bg-accent-strong px-3 py-2 text-2xs font-bold">Target date</th>
              <th className="bg-accent-strong px-3 py-2 text-2xs font-bold">Status</th>
            </tr>
          </thead>
          <tbody>
            {PRIORITY_BANDS.map(({ label, band }) => {
              const top = topInBand(band)
              return (
                <tr key={label} className="border-t border-line">
                  <td className="px-3 py-2.5">
                    <span
                      className="font-head block rounded px-2 py-1 text-2xs font-bold text-white"
                      style={{ background: RATING_FILL[band] }}
                    >
                      {label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {top ? <span className="block max-w-56 truncate">{top.title}</span> : <span className="text-muted">— no risk in band —</span>}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted">{band === 'Critical' || band === 'High' ? 'Yes' : band === 'Medium' ? 'Yes' : 'No'}</td>
                  <td className="px-3 py-2.5 text-xs text-muted">—</td>
                  <td className="px-3 py-2.5 text-xs text-muted">Treatment plan</td>
                  <td className="px-3 py-2.5 text-xs text-muted">dd-mm-yyyy</td>
                  <td className="px-3 py-2.5 text-xs">
                    {band === 'Critical' ? 'Open' : band === 'High' ? 'Closed' : band === 'Medium' ? 'In Progress' : 'Open'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Risk level → consequence → action definitions */}
      <div className="overflow-x-auto rounded-2xl border border-line-strong">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong text-left">
              <th className="px-3 py-2 text-2xs font-semibold tracking-wide text-muted uppercase">Risk level</th>
              <th className="px-3 py-2 text-2xs font-semibold tracking-wide text-muted uppercase">Consequence</th>
              <th className="px-3 py-2 text-2xs font-semibold tracking-wide text-muted uppercase">Action</th>
            </tr>
          </thead>
          <tbody>
            {ESCALATION_DEFS.map((d) => (
              <tr key={d.level} className="border-t border-line align-top">
                <td className="px-3 py-2.5 font-head font-semibold">{d.level}</td>
                <td className="px-3 py-2.5 font-head font-semibold">{d.consequence}</td>
                <td className="px-3 py-2.5">
                  <ul className="m-0 grid list-none gap-1 p-0 text-xs">
                    {d.actions.map((a) => (
                      <li key={a} className="flex gap-1.5">
                        <span className="text-accent" aria-hidden="true">➤</span>
                        {a}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ----------------------------------------------- 2. Risk movement summary */

export function RiskMovementSummary({ risks, year = '2026-27' }) {
  if (risks.length === 0) return <p className="py-6 text-center text-sm text-muted">No risks in range.</p>
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      <div className="flex items-center justify-between bg-[#d4b106] px-4 py-2 text-white">
        <span className="font-head text-sm font-bold">Risk movement summary</span>
        <span className="font-head text-sm font-bold">{year}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-accent-strong text-left text-white">
              <th className="px-3 py-2 text-2xs font-bold">Risk ID</th>
              <th className="px-3 py-2 text-2xs font-bold">Risk title</th>
              <th className="px-3 py-2 text-2xs font-bold">Risk sub title</th>
              <th className="px-3 py-2 text-right text-2xs font-bold">Risk rating</th>
            </tr>
          </thead>
          <tbody>
            {risks.map((r, i) => (
              <tr key={r.id} className="border-t border-line hover:bg-sheen">
                <td className="px-3 py-2 text-xs text-muted tabular-nums">{i + 1}</td>
                <td className="px-3 py-2">
                  <span className="font-head block max-w-56 truncate font-semibold">{r.title}</span>
                </td>
                <td className="px-3 py-2 text-xs text-muted">{r.subCategory || r.category}</td>
                <td className="px-3 py-2 text-right">
                  <RatingPill label={ratingLabel(inherent(r).band)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------------------------------------------------- 3. KRI evaluation */

export function KriEvaluationTable({ kris, allReadings }) {
  if (!kris || kris.length === 0) return <p className="py-6 text-center text-sm text-muted">No indicators in range.</p>
  return (
    <div className="overflow-x-auto rounded-2xl border border-line-strong">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-accent-strong text-left text-white">
            {['KRI', 'Indicator', 'Source', 'UOM', 'Threshold', 'Current', 'Previous', 'Status'].map((h) => (
              <th key={h} className="px-3 py-2 text-2xs font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {kris.map((kri) => {
            const history = readingsFor(allReadings, kri.id)
            const current = history[0]?.actual
            const previous = history[1]?.actual
            const { status } = kriStatus(kri, current)
            const label = status === 'Red' ? 'Critical' : status === 'Amber' ? 'Medium' : 'Low'
            return (
              <tr key={kri.id} className="border-t border-line hover:bg-sheen">
                <td className="px-3 py-2">
                  <span className="font-head block max-w-44 truncate font-semibold">{kri.name}</span>
                </td>
                <td className="px-3 py-2 text-xs text-muted">{kri.kriCategory}</td>
                <td className="px-3 py-2 text-xs">{kri.dataSource}</td>
                <td className="px-3 py-2 text-xs">{kri.unit}</td>
                <td className="px-3 py-2 text-xs tabular-nums">{kri.amberThreshold}</td>
                <td className="px-3 py-2 text-xs font-semibold tabular-nums">{current ?? '—'}</td>
                <td className="px-3 py-2 text-xs tabular-nums text-muted">{previous ?? '—'}</td>
                <td className="px-3 py-2"><RatingPill label={label} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* --------------------------------------------- 4. KRI & risk appetite */

export function KriAppetiteTable({ kris, allReadings }) {
  if (!kris || kris.length === 0) return <p className="py-6 text-center text-sm text-muted">No indicators in range.</p>
  return (
    <div className="overflow-x-auto rounded-2xl border border-line-strong">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-accent-2 text-left text-white">
            {['KRI', 'Indicator', 'UOM', 'Green', 'Amber', 'Red', 'Actual', 'Tolerance status'].map((h) => (
              <th key={h} className="px-3 py-2 text-2xs font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {kris.map((kri) => {
            const current = readingsFor(allReadings, kri.id)[0]?.actual
            const { status } = kriStatus(kri, current)
            const tol =
              status === 'Red'
                ? 'Risk Appetite Breached'
                : status === 'Amber'
                  ? 'Breached but within Tolerance'
                  : 'Within Risk Appetite'
            const tolColor = status === 'Red' ? 'var(--color-warn)' : status === 'Amber' ? '#d4b106' : 'var(--color-accent)'
            return (
              <tr key={kri.id} className="border-t border-line hover:bg-sheen">
                <td className="px-3 py-2">
                  <span className="font-head block max-w-44 truncate font-semibold">{kri.name}</span>
                </td>
                <td className="px-3 py-2 text-xs text-muted">{kri.kriCategory}</td>
                <td className="px-3 py-2 text-xs">{kri.unit}</td>
                <td className="px-3 py-2 text-xs tabular-nums">≤ {kri.greenThreshold}</td>
                <td className="px-3 py-2 text-xs tabular-nums">≤ {kri.amberThreshold}</td>
                <td className="px-3 py-2 text-xs tabular-nums">≥ {kri.redThreshold}</td>
                <td className="px-3 py-2 text-xs font-semibold tabular-nums">{current ?? '—'}</td>
                <td className="px-3 py-2">
                  <span className="font-head text-2xs font-semibold" style={{ color: tolColor }}>
                    {tol}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export { RatingLegend }

/* ------------------------------------------- 5. KRA & KPI evaluation */

/** KPI rating from current vs threshold (closer to/above target = better). */
function kpiRating(kri, current) {
  const { status } = kriStatus(kri, current)
  if (current == null) return null
  return status === 'Green'
    ? { label: 'Exceed Expectation', color: 'var(--color-accent-strong)' }
    : status === 'Amber'
      ? { label: 'Needs Improvement', color: 'var(--color-accent-2)' }
      : { label: 'Unsatisfactory', color: 'var(--color-warn)' }
}

export function KpiRatingLegend() {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs">
      <span className="font-head font-semibold text-muted">KPI rating legend</span>
      {[
        ['Unsatisfactory', 'var(--color-warn)'],
        ['Needs Improvement', 'var(--color-accent-2)'],
        ['Meet Expectation', 'var(--color-info)'],
        ['Satisfactory', 'var(--color-accent)'],
      ].map(([label, color]) => (
        <span key={label} className="flex items-center gap-1 text-muted">
          <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
          {label}
        </span>
      ))}
    </span>
  )
}

export function KraKpiTable({ kris, allReadings }) {
  if (!kris || kris.length === 0) return <p className="py-6 text-center text-sm text-muted">No indicators in range.</p>
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      <div className="bg-accent-2 px-4 py-2">
        <p className="font-head text-sm font-bold text-white">Performance measurement — KPI rating</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-info text-left text-white">
              {['Risk ID', 'Key risk title', 'Key performance indicators', 'UOM', 'Threshold', 'Current', 'Previous', 'KRA rating'].map((h) => (
                <th key={h} className="px-3 py-2 text-2xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kris.map((kri, i) => {
              const history = readingsFor(allReadings, kri.id)
              const current = history[0]?.actual
              const previous = history[1]?.actual
              const rating = kpiRating(kri, current)
              return (
                <tr key={kri.id} className="border-t border-line hover:bg-sheen">
                  <td className="px-3 py-2 text-xs text-muted tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2"><span className="font-head block max-w-40 truncate font-semibold">{kri.name}</span></td>
                  <td className="px-3 py-2 text-xs text-muted">{kri.description?.slice(0, 40) || kri.kriCategory}</td>
                  <td className="px-3 py-2 text-xs">{kri.unit}</td>
                  <td className="px-3 py-2 text-xs tabular-nums">{kri.amberThreshold}</td>
                  <td className="px-3 py-2 text-xs font-semibold tabular-nums bg-info-soft/40">{current ?? '—'}</td>
                  <td className="px-3 py-2 text-xs tabular-nums text-muted">{previous ?? '—'}</td>
                  <td className="px-3 py-2">
                    {rating ? (
                      <span className="font-head inline-block rounded px-2 py-1 text-2xs font-bold text-white" style={{ background: rating.color }}>
                        {rating.label}
                      </span>
                    ) : (
                      <span className="text-2xs text-muted">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ----------------------------------- 6. Risk & KPI evaluation (periodical) */

export function KpiPeriodicalTable({ kris, allReadings }) {
  if (!kris || kris.length === 0) return <p className="py-6 text-center text-sm text-muted">No indicators in range.</p>
  // Pull the four most recent readings as Q1–Q4 for each KRI.
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      <div className="bg-accent-2 px-4 py-2">
        <p className="font-head text-sm font-bold text-white">Performance measurement — periodical KPI</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-info text-left text-white">
              {['Risk ID', 'Key risk title', 'Key performance indicators', 'UOM', 'Threshold', 'Q1', 'Q2', 'Q3', 'Q4'].map((h) => (
                <th key={h} className="px-3 py-2 text-2xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kris.map((kri, i) => {
              const history = readingsFor(allReadings, kri.id).slice(0, 4).reverse()
              const q = [0, 1, 2, 3].map((n) => history[n]?.actual)
              return (
                <tr key={kri.id} className="border-t border-line hover:bg-sheen">
                  <td className="px-3 py-2 text-xs text-muted tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2"><span className="font-head block max-w-40 truncate font-semibold">{kri.name}</span></td>
                  <td className="px-3 py-2 text-xs text-muted">{kri.kriCategory}</td>
                  <td className="px-3 py-2 text-xs">{kri.unit}</td>
                  <td className="px-3 py-2 text-xs tabular-nums">{kri.amberThreshold}</td>
                  {q.map((v, idx) => (
                    <td key={idx} className="px-3 py-2 text-xs tabular-nums bg-accent-soft/30">{v ?? '—'}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ------------------------ 7. Risk movement — rating & appetite (wide) */

export function RiskRatingAppetiteTable({ risks }) {
  if (risks.length === 0) return <p className="py-6 text-center text-sm text-muted">No risks in range.</p>
  // Residual uses the residual scale; appetite level + statuses derived from
  // the gap between inherent and residual ratings.
  const residualBand = (r) => {
    const l = Number(String(r.residualLikelihood ?? '').match(/\d+/)?.[0]) || 0
    const i = Number(String(r.residualImpact ?? '').match(/\d+/)?.[0]) || 0
    const score = l * i
    return score >= 20 ? 'Critical' : score >= 12 ? 'High' : score >= 6 ? 'Medium' : score >= 3 ? 'Low' : 'Very Low'
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      <div className="bg-[#d4b106] px-4 py-2">
        <p className="font-head text-sm font-bold text-white">Risk movement summary — risk rating &amp; appetite</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-info text-left text-white">
              {['Risk ID', 'Risk title', 'Inherent rating', 'Residual rating', 'Appetite level', 'Tolerance status', 'Acceptance status'].map((h) => (
                <th key={h} className="px-3 py-2 text-2xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {risks.map((r, i) => {
              const inhBand = ratingLabel(inherent(r).band)
              const resBand = residualBand(r)
              const reduced = ['Critical', 'High', 'Medium', 'Low', 'Very Low'].indexOf(resBand) >
                ['Critical', 'High', 'Medium', 'Low', 'Very Low'].indexOf(inhBand)
              const tolerance = resBand === 'Critical' ? 'Risk Tolerance Breached' : resBand === 'High' ? 'Risk Tolerance Breached' : resBand === 'Medium' ? 'Breached but within Tolerance' : 'Within Risk Appetite'
              const acceptance = resBand === 'Critical' ? 'Unacceptable Risk' : reduced || resBand === 'Low' || resBand === 'Very Low' ? 'Acceptable with Mitigation' : 'Acceptable Risk'
              const appetite = ['Very High', 'High', 'Moderate', 'Low', 'Very Low'][['Critical', 'High', 'Medium', 'Low', 'Very Low'].indexOf(inhBand)] ?? 'Moderate'
              return (
                <tr key={r.id} className="border-t border-line hover:bg-sheen">
                  <td className="px-3 py-2 text-xs text-muted tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2"><span className="font-head block max-w-48 truncate font-semibold">{r.title}</span></td>
                  <td className="px-3 py-2"><RatingPill label={inhBand} /></td>
                  <td className="px-3 py-2"><RatingPill label={resBand} /></td>
                  <td className="px-3 py-2 text-xs">{appetite}</td>
                  <td className="px-3 py-2 text-xs text-muted">{tolerance}</td>
                  <td className="px-3 py-2 text-xs text-muted">{acceptance}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
