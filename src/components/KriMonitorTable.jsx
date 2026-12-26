import Badge from './Badge'

/**
 * KRI monitoring table — the reference dashboard's "KRI Monitoring" grid.
 *
 * One row per indicator with a Target-vs-Actual mini bar, the amber threshold,
 * reporting cadence, and a colour-coded status rating (Green / Amber / Red,
 * mapped from the KRI's thresholds via lib/risk.kriStatus). The mini bar's fill
 * colour follows the status, so the whole table reads as a heat strip the way
 * the reference does.
 *
 * `rows` is the dashboard's precomputed `kriRows`:
 *   { kri, latest, status, tone }
 */

/** Status → fill colour (CSS var) for the mini bar + badge tone. */
const STATUS_FILL = {
  Green: 'var(--color-accent)',
  Amber: 'var(--color-accent-2)',
  Red: 'var(--color-warn)',
  'No data': 'var(--color-ink-dim)',
}

const STATUS_LABEL = {
  Green: 'Within appetite',
  Amber: 'Near threshold',
  Red: 'Breached',
  'No data': 'No data',
}

export default function KriMonitorTable({ rows, label }) {
  if (!rows || rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No indicators in range.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong text-left">
            {['KRI ID', 'Indicator', 'Category', 'Target vs actual', 'Threshold', 'Frequency', 'Status'].map(
              (h) => (
                <th
                  key={h}
                  className="font-head px-2.5 py-2 text-2xs font-semibold tracking-wide text-muted uppercase"
                >
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ kri, latest, status }) => {
            const actual = Number(latest?.actual)
            const target = Number(kri.amberThreshold) || 0
            // Scale the mini bar against the red threshold (the ceiling) so
            // actual and target share one axis.
            const ceiling = Math.max(Number(kri.redThreshold) || 1, target, actual || 0)
            const pct = (v) => `${Math.min(100, (Number(v) / ceiling) * 100 || 0)}%`
            const fill = STATUS_FILL[status] ?? STATUS_FILL['No data']

            return (
              <tr
                key={kri.id}
                className="border-b border-line transition-colors duration-fast last:border-0 hover:bg-sheen"
              >
                <td className="px-2.5 py-2.5">
                  <code className="font-head rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs font-semibold whitespace-nowrap">
                    {kri.code}
                  </code>
                </td>
                <td className="px-2.5 py-2.5">
                  <span className="font-head block max-w-48 truncate font-semibold">{kri.name}</span>
                  <span className="block text-2xs text-muted">{kri.unit}</span>
                </td>
                <td className="px-2.5 py-2.5">
                  <Badge tone="neutral">{kri.kriCategory}</Badge>
                </td>
                <td className="px-2.5 py-2.5">
                  <div className="w-36">
                    <div className="mb-1 flex justify-between text-2xs text-muted tabular-nums">
                      <span>Target {target}</span>
                      <span className="font-semibold text-ink">
                        Actual {Number.isNaN(actual) ? '—' : actual}
                      </span>
                    </div>
                    {/* actual bar over a muted track, with a target tick */}
                    <div className="relative h-2 overflow-hidden rounded-full bg-ink-faint">
                      <div
                        className="h-full rounded-full"
                        style={{ width: pct(actual), background: fill }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute top-0 h-full w-0.5 bg-ink"
                        style={{ left: pct(target) }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-2.5 py-2.5 text-xs tabular-nums text-muted">
                  G {kri.greenThreshold} / A {kri.amberThreshold} / R {kri.redThreshold}
                </td>
                <td className="px-2.5 py-2.5 text-xs">{kri.frequency}</td>
                <td className="px-2.5 py-2.5">
                  <span
                    className="font-head inline-block rounded-full px-2.5 py-1 text-2xs font-semibold text-white"
                    style={{ background: fill }}
                  >
                    {STATUS_LABEL[status] ?? status}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {label && <p className="mt-2 text-2xs text-muted">{label}</p>}
    </div>
  )
}
