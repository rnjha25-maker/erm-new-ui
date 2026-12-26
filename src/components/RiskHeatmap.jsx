import { SCALE_MAX, heatMatrix } from '../lib/risk'

/**
 * Risk heatmap — Likelihood vs Impact, in the solid-fill style of the
 * reference dashboard.
 *
 * Unlike the soft-tinted RiskMatrix, EVERY cell is filled by its severity
 * band (green → yellow → orange → red as likelihood × impact rises) and shows
 * its risk count, zeros included, so the whole 5×5 grid reads as a heat map.
 *
 * Impact runs down the rows (worst at top), likelihood across the columns
 * (worst at right), so the hottest corner is top-right — the orientation risk
 * committees read.
 */

/** Solid fills per severity band — strong colour, white numerals. */
const BAND_FILL = {
  accent: 'var(--color-accent)', //    Low      — green
  info: 'var(--color-info)', //        Medium   — teal/blue
  secondary: 'var(--color-accent-2)', // High    — amber
  warn: 'var(--color-warn)', //        Critical — red
  neutral: 'var(--color-ink-dim)',
}

const SCALE_WORDS = {
  1: 'Very Low',
  2: 'Low',
  3: 'Medium',
  4: 'High',
  5: 'Very High',
}

export default function RiskHeatmap({ risks, useResidual = false, onSelect }) {
  const rows = heatMatrix(risks, { useResidual })
  const likelihoods = Array.from({ length: SCALE_MAX }, (_, i) => i + 1)

  return (
    <div>
      <div className="flex gap-2">
        {/* Impact axis label */}
        <div className="grid place-items-center">
          <span className="font-head text-2xs tracking-wide text-muted [writing-mode:vertical-rl] rotate-180">
            IMPACT
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <table className="w-full border-separate border-spacing-1">
            <caption className="sr-only">
              {useResidual ? 'Residual' : 'Inherent'} risk counts by likelihood and impact
            </caption>
            <tbody>
              {rows.map((row) => (
                <tr key={row.impact}>
                  <th
                    scope="row"
                    className="font-head w-16 pr-2 text-right text-2xs font-semibold text-muted"
                  >
                    {SCALE_WORDS[row.impact]}
                  </th>

                  {row.cells.map((cell) => {
                    const fill = BAND_FILL[cell.tone] ?? BAND_FILL.neutral
                    return (
                      <td key={cell.likelihood} className="p-0">
                        <button
                          type="button"
                          disabled={!onSelect || cell.count === 0}
                          onClick={() => onSelect?.(cell)}
                          title={`Likelihood ${cell.likelihood} × impact ${cell.impact} — score ${cell.score} (${cell.band}), ${cell.count} risk${cell.count === 1 ? '' : 's'}`}
                          className="grid aspect-square w-full place-items-center rounded-md text-white transition-[scale,filter] duration-fast ease-spring enabled:hover:scale-105 enabled:hover:brightness-110 disabled:cursor-default"
                          style={{ background: fill }}
                        >
                          <span className="font-head text-base font-bold tabular-nums">
                            {cell.count}
                          </span>
                          <span className="sr-only">
                            likelihood {cell.likelihood}, impact {cell.impact}, {cell.count} risks
                          </span>
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}

              {/* Likelihood axis — word labels under each column */}
              <tr>
                <td />
                {likelihoods.map((l) => (
                  <th
                    key={l}
                    scope="col"
                    className="font-head pt-1 text-center text-2xs font-semibold text-muted"
                  >
                    {SCALE_WORDS[l]}
                  </th>
                ))}
              </tr>
            </tbody>
          </table>

          <p className="font-head mt-1 text-center text-2xs tracking-wide text-muted">
            LIKELIHOOD
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
        {[
          { band: 'Low', tone: 'accent' },
          { band: 'Medium', tone: 'info' },
          { band: 'High', tone: 'secondary' },
          { band: 'Critical', tone: 'warn' },
        ].map(({ band, tone }) => (
          <span key={band} className="flex items-center gap-1.5 text-2xs text-muted">
            <span
              className="size-3 rounded-sm"
              style={{ background: BAND_FILL[tone] }}
              aria-hidden="true"
            />
            {band}
          </span>
        ))}
      </div>
    </div>
  )
}
