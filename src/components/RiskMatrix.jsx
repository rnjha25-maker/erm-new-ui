import { stagger } from '../lib/motion'
import { SCALE_MAX, heatMatrix } from '../lib/risk'

/**
 * 5x5 likelihood/impact heat matrix.
 *
 * Impact descends down the rows and likelihood ascends across the columns, so
 * the worst cell sits top right — the orientation risk committees read.
 *
 * Cell fill comes from the severity band rather than a per-cell colour, which
 * keeps the matrix consistent with the badges used in the register.
 */

const BAND_FILL = {
  warn: 'bg-warn-soft text-warn',
  secondary: 'bg-accent-2-soft text-accent-2',
  info: 'bg-info-soft text-info',
  accent: 'bg-accent-soft text-accent',
}

export default function RiskMatrix({ risks, useResidual = false, onSelect }) {
  const rows = heatMatrix(risks, { useResidual })
  const likelihoods = Array.from({ length: SCALE_MAX }, (_, i) => i + 1)

  return (
    <div>
      <div className="flex gap-2">
        {/* Impact axis */}
        <div className="flex flex-col items-center justify-center">
          <span className="font-head rotate-180 text-2xs tracking-wide text-muted [writing-mode:vertical-rl]">
            IMPACT
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <table className="w-full border-separate border-spacing-1">
            <caption className="sr-only">
              {useResidual ? 'Residual' : 'Inherent'} risk counts by likelihood and impact
            </caption>

            <tbody>
              {rows.map((row, r) => (
                <tr key={row.impact}>
                  <th
                    scope="row"
                    className="font-head w-5 pr-1 text-right text-2xs font-semibold text-muted"
                  >
                    {row.impact}
                  </th>

                  {row.cells.map((cell, c) => (
                    <td key={cell.likelihood} className="p-0">
                      <button
                        type="button"
                        disabled={cell.count === 0 || !onSelect}
                        onClick={() => onSelect?.(cell)}
                        style={stagger(r * SCALE_MAX + c, { step: 14, base: 260 })}
                        title={`Likelihood ${cell.likelihood} × impact ${cell.impact} — score ${cell.score} (${cell.band}), ${cell.count} risk${
                          cell.count === 1 ? '' : 's'
                        }`}
                        className={`animate-pop grid aspect-square w-full place-items-center rounded-md text-center transition-[scale,filter] duration-fast ease-spring enabled:hover:scale-110 enabled:hover:brightness-105 disabled:cursor-default ${
                          BAND_FILL[cell.tone] ?? BAND_FILL.accent
                        } ${cell.count === 0 ? 'opacity-35' : ''}`}
                      >
                        <span className="font-head text-base font-bold tabular-nums">
                          {cell.count > 0 ? cell.count : ''}
                        </span>
                        <span className="sr-only">
                          likelihood {cell.likelihood}, impact {cell.impact}, {cell.count} risks
                        </span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}

              <tr>
                <td />
                {likelihoods.map((l) => (
                  <th
                    key={l}
                    scope="col"
                    className="font-head pt-0.5 text-center text-2xs font-semibold text-muted"
                  >
                    {l}
                  </th>
                ))}
              </tr>
            </tbody>
          </table>

          <p className="font-head mt-1 text-center text-2xs tracking-wide text-muted">LIKELIHOOD</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5">
        {[
          { band: 'Low', tone: 'accent' },
          { band: 'Medium', tone: 'info' },
          { band: 'High', tone: 'secondary' },
          { band: 'Critical', tone: 'warn' },
        ].map(({ band, tone }) => (
          <span key={band} className="flex items-center gap-1.5 text-2xs text-muted">
            <span className={`size-2.5 rounded-sm ${BAND_FILL[tone]}`} aria-hidden="true" />
            {band}
          </span>
        ))}
      </div>
    </div>
  )
}
