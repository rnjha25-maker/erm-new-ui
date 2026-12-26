import { stagger } from '../lib/motion'

/**
 * Ranked horizontal bars.
 *
 * Preferred over the column chart wherever the category labels are words
 * rather than short dates — "Cyber & IT" doesn't fit under a column.
 *
 * Bar widths are a share of the largest value so the shape holds when the
 * data changes, and the row is a plain definition list for screen readers.
 */

const TONE_BG = {
  accent: 'bg-accent',
  secondary: 'bg-accent-2',
  info: 'bg-info',
  warn: 'bg-warn',
  neutral: 'bg-ink-dim',
}

export default function HorizontalBars({ data, unit = 'risks', tone = 'accent' }) {
  const peak = Math.max(1, ...data.map((d) => d.value))

  return (
    <dl className="m-0 space-y-2.5">
      {data.map((item, i) => (
        <div key={item.label} className="group grid grid-cols-[7.5rem_1fr_2rem] items-center gap-2.5 max-md:grid-cols-[5.5rem_1fr_1.75rem]">
          <dt className="truncate text-sm text-muted transition-colors duration-fast group-hover:text-ink">
            {item.label}
          </dt>

          <dd className="m-0 h-4 overflow-hidden rounded-sm bg-ink-faint">
            <div
              style={{ width: `${(item.value / peak) * 100}%`, ...stagger(i, { step: 60, base: 260 }) }}
              className={`animate-fade h-full rounded-sm transition-[filter] duration-fast group-hover:brightness-110 ${
                TONE_BG[item.tone ?? tone] ?? TONE_BG.accent
              }`}
            />
          </dd>

          <dd className="font-head m-0 text-right text-sm font-bold tabular-nums">
            {item.value}
            <span className="sr-only"> {unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
