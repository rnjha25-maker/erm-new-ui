import { stagger } from '../lib/motion'

/**
 * Column chart. Bar heights are a percentage of the largest value, so the
 * shape stays correct when the data changes. Bars grow from their baseline
 * in sequence on mount.
 *
 * The bars themselves are decorative; each column exposes its value as
 * screen-reader text instead, which reads better than an `img` role.
 */
export default function BarChart({ data, unit = 'new members' }) {
  const peak = Math.max(...data.map((d) => d.value))

  return (
    <div className="flex h-37.5 items-end gap-3 pt-2.5">
      {data.map(({ label, value }, i) => (
        <div
          key={label}
          className="group flex h-full flex-1 cursor-default flex-col items-center justify-end gap-1.5"
        >
          <div
            aria-hidden="true"
            style={{ height: `${(value / peak) * 100}%`, ...stagger(i, { step: 80, base: 260 }) }}
            className="bg-brand-vertical animate-grow w-full origin-bottom rounded-t-sm rounded-b transition-[filter,scale] duration-fast ease-swift group-hover:scale-x-105 group-hover:brightness-110"
          />
          <span className="font-head text-2xs text-muted transition-colors duration-fast group-hover:text-ink">
            {label}
            <span className="sr-only">
              : {value} {unit}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}
