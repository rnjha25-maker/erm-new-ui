import { stagger } from '../lib/motion'

/**
 * Donut split with a legend.
 *
 * Drawn as a single circle per slice using stroke-dasharray on a normalised
 * `pathLength`, so no arc maths is needed and each slice can animate in by
 * shifting its own dash offset.
 *
 * Slice colours come from the semantic tokens via `currentColor`, so they
 * retint with the theme.
 */

const TONE_TEXT = {
  accent: 'text-accent',
  secondary: 'text-accent-2',
  info: 'text-info',
  warn: 'text-warn',
  neutral: 'text-muted opacity-40',
}

export default function DonutChart({ data, total: totalProp, centerLabel, centerValue }) {
  const slices = data.filter((d) => d.value > 0)
  const total = totalProp ?? slices.reduce((sum, d) => sum + d.value, 0)

  let offset = 0

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0">
        <svg viewBox="0 0 42 42" className="size-32 -rotate-90" aria-hidden="true">
          <circle
            cx="21"
            cy="21"
            r="15.9"
            fill="none"
            strokeWidth="6"
            className="stroke-ink-faint"
          />

          {total > 0 &&
            slices.map((slice, i) => {
              const fraction = slice.value / total
              const dash = `${fraction} ${1 - fraction}`
              const thisOffset = offset
              offset += fraction

              return (
                <circle
                  key={slice.label}
                  cx="21"
                  cy="21"
                  r="15.9"
                  fill="none"
                  strokeWidth="6"
                  pathLength="1"
                  strokeDasharray={dash}
                  strokeDashoffset={-thisOffset}
                  stroke="currentColor"
                  style={stagger(i, { step: 90, base: 240 })}
                  className={`animate-fade ${TONE_TEXT[slice.tone] ?? TONE_TEXT.neutral}`}
                />
              )
            })}
        </svg>

        {(centerValue || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="font-head text-xl font-bold tabular-nums">{centerValue}</p>
              <p className="text-2xs text-muted">{centerLabel}</p>
            </div>
          </div>
        )}
      </div>

      <ul className="m-0 min-w-0 flex-1 list-none space-y-1.5 p-0">
        {data.map((slice, i) => (
          <li
            key={slice.label}
            style={stagger(i, { step: 50, base: 300 })}
            className="animate-slide-in flex items-center gap-2.5 text-sm"
          >
            <span
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-full bg-current ${
                TONE_TEXT[slice.tone] ?? TONE_TEXT.neutral
              }`}
            />
            <span className="min-w-0 flex-1 truncate">{slice.label}</span>
            <span className="font-head shrink-0 font-bold tabular-nums">{slice.value}</span>
            <span className="w-9 shrink-0 text-right text-xs text-muted tabular-nums">
              {total > 0 ? Math.round((slice.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
