import { MATURITY_DIMENSIONS } from '../lib/options'
import { ChartBar, ChartRadar } from './RiskCharts'

/**
 * ERM maturity assessment scorecard — the reference's COSO-framework report
 * card. A document-style header, a meta block, a radar of deployment maturity
 * across the §5.7 dimensions, a component-wise bar of the same dimensions as a
 * percentage, and a maturity-band legend footer.
 *
 * Driven by one maturity assessment record plus its computed overall score.
 */

/** The five maturity bands with their ranges and colours, 1–5. */
const BANDS = [
  { label: 'Nascent', range: '0–20%', n: 1, color: 'var(--color-warn)' },
  { label: 'Emerging', range: '20–40%', n: 2, color: 'var(--color-accent-2)' },
  { label: 'Developed', range: '40–60%', n: 3, color: '#d4b106' },
  { label: 'Integrated', range: '60–80%', n: 4, color: 'var(--color-accent)' },
  { label: 'Advanced', range: '80–100%', n: 5, color: 'var(--color-accent-strong)' },
]

function MetaRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted">{label}</span>
      <span className="font-head rounded border border-line px-2 py-0.5 font-semibold">{value}</span>
    </div>
  )
}

export default function MaturityScorecard({ assessment, overall, assessorName }) {
  if (!assessment || !overall) return null

  // Dimensions on the app's 1–5 scale → radar values and % for the bars.
  const radar = MATURITY_DIMENSIONS.map((d) => ({
    label: d.label.replace(/^Risk /, ''),
    value: Number(assessment[d.key]) || 0,
  }))
  const componentPct = MATURITY_DIMENSIONS.map((d) => ({
    label: d.label.replace(/^Risk /, ''),
    value: Math.round(((Number(assessment[d.key]) || 0) / 5) * 100),
  }))

  const auditScore = Math.round((Number(overall.score) / 5) * 100)
  const [from, to] = String(assessment.period ?? '').split('|')

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      {/* Orange title band */}
      <div className="bg-accent-2 px-4 py-2">
        <p className="font-head text-sm font-bold tracking-wide text-white">
          ERM maturity assessment &amp; evaluation
        </p>
      </div>

      <div className="p-4">
        {/* Header: title + document meta */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-3">
          <h3 className="font-head text-lg font-bold">ERM maturity assessment score card</h3>
          <div className="grid w-56 gap-1">
            <MetaRow label="Doc. No." value={assessment.code} />
            <MetaRow label="Issued by" value={assessorName ?? '—'} />
            <MetaRow label="Status" value={assessment.status} />
            <MetaRow label="Framework" value={assessment.framework} />
          </div>
        </div>

        {/* Function / assessor / framework + audit score */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 text-xs">
          <div className="grid gap-1">
            <p>
              <span className="text-muted">Assessment:</span>{' '}
              <span className="font-semibold">{assessment.name}</span>
            </p>
            <p>
              <span className="text-muted">Period:</span>{' '}
              <span className="font-semibold">{from} → {to}</span>
            </p>
          </div>
          <div className="text-right">
            <span className="text-muted">Audit score</span>
            <p className="font-head text-3xl font-bold text-accent-2">{auditScore}%</p>
          </div>
        </div>

        {/* Radar + component bars */}
        <div className="grid gap-4 py-3 lg:grid-cols-2">
          <div>
            <p className="font-head mb-1 text-center text-xs font-semibold">Framework deployment maturity</p>
            <ChartRadar data={radar} max={5} />
          </div>
          <div>
            <p className="font-head mb-1 text-center text-xs font-semibold">Framework component-wise score</p>
            <ChartBar data={componentPct} color="var(--color-accent-strong)" unit="%" />
          </div>
        </div>

        {/* Band legend footer */}
        <div className="mt-2 grid grid-cols-5 overflow-hidden rounded-lg">
          {BANDS.map((b) => (
            <div key={b.label} className="px-2 py-2 text-center text-white" style={{ background: b.color }}>
              <p className="font-head text-2xs font-bold">
                {b.label} ({b.range})
              </p>
              <p className="font-head text-base font-bold">{b.n}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
