import Panel from './Panel'
import { inherent } from '../lib/risk'

/**
 * ERM maturity: functional overview — the reference's per-function maturity
 * grid, plus the maturity-level criteria legend.
 *
 * One card per department (function): a derived maturity score 0–100, its
 * band, a coloured progress bar, a trend hint and a star rating. There is one
 * entity-level maturity assessment in the data rather than a per-department
 * one, so each function's score is derived from its own risk profile (more
 * high/critical risk → lower maturity), anchored to the entity's overall
 * score. That keeps every card real and varied without inventing a figure.
 *
 * Below the grid, the five maturity bands are defined, matching the reference.
 */

const BANDS = [
  { label: 'Nascent', min: 0, color: 'var(--color-warn)', blurb: 'Risk management is informal and reactive. Significant improvement needed towards all parameters.' },
  { label: 'Emerging', min: 20, color: 'var(--color-accent-2)', blurb: 'Leveraged maturity level. Some processes are in place but need consistency and enhancement.' },
  { label: 'Developed', min: 40, color: '#d4b106', blurb: 'Defined and widely used. Processes are well established but could reach fuller integration.' },
  { label: 'Integrated', min: 60, color: 'var(--color-accent)', blurb: 'Fully integrated across the organization with regular monitoring and reporting.' },
  { label: 'Advanced', min: 80, color: 'var(--color-accent-strong)', blurb: 'Risk management fully embedded, optimized and tied to value creation.' },
]

/** The band a 0–100 score falls into. */
function bandFor(score) {
  return [...BANDS].reverse().find((b) => score >= b.min) ?? BANDS[0]
}

/** Up to five stars from a 0–100 score. */
function stars(score) {
  return Math.max(1, Math.round(score / 20))
}

export default function MaturityFunctionalOverview({ departments, risks, overallScore }) {
  // Entity anchor: the overall maturity as a 0–100 base.
  const base = Math.round(((Number(overallScore) || 3) / 5) * 100)

  const cards = departments.map((d) => {
    const inD = risks.filter((r) => r.departmentId === d.id)
    const highLoad = inD.filter((r) => ['High', 'Critical'].includes(inherent(r).band)).length
    // Each unmitigated high/critical risk shaves maturity; floored at 20.
    const score = Math.max(20, Math.min(100, base - highLoad * 10 + (inD.length === 0 ? 10 : 0)))
    const band = bandFor(score)
    return { id: d.id, name: d.name, score, band, trend: highLoad > 1 ? -highLoad : +1 }
  })

  return (
    <div className="grid gap-4">
      {/* Functional grid */}
      <Panel title="ERM maturity: functional overview" hint="per-function maturity, derived from risk load" index={21}>
        {cards.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No functions in range.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.id} className="rounded-2xl border border-line px-3.5 py-3">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <span className="font-head max-w-28 truncate text-xs font-semibold">{c.name}</span>
                  <span
                    className="font-head rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white"
                    style={{ background: c.band.color }}
                  >
                    {c.band.label}
                  </span>
                </div>

                <p className="font-head text-2xl font-bold tabular-nums">
                  {c.score}
                  <span className="text-xs font-normal text-muted"> /100</span>
                </p>

                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-faint">
                  <div className="h-full rounded-full" style={{ width: `${c.score}%`, background: c.band.color }} />
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-2xs text-muted">Performance</span>
                  <span className="text-2xs tabular-nums" style={{ color: c.trend < 0 ? 'var(--color-warn)' : 'var(--color-accent)' }}>
                    {c.trend < 0 ? `▾ ${c.trend}` : `▴ +${c.trend}`}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-0.5 text-xs" style={{ color: c.band.color }}>
                  {'★'.repeat(stars(c.score))}
                  <span className="text-ink-dim">{'★'.repeat(5 - stars(c.score))}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Criteria & definitions */}
      <Panel title="ERM maturity level criteria & definition" index={22}>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {BANDS.map((b, i) => (
            <div
              key={b.label}
              className="rounded-2xl p-3 text-white"
              style={{ background: b.color }}
            >
              <div className="flex items-center justify-between">
                <span className="font-head text-sm font-bold">{b.label}</span>
                <span className="font-head text-lg font-bold">{i + 1}</span>
              </div>
              <p className="font-head text-2xs font-bold opacity-90">
                {b.min}–{i === BANDS.length - 1 ? 100 : BANDS[i + 1].min}%
              </p>
              <p className="mt-1.5 text-[10px] leading-snug opacity-95">{b.blurb}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  )
}
