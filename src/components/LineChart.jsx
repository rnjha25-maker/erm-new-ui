import { useId } from 'react'

/**
 * A compact SVG line chart with an area fill.
 *
 * Data is `[{ label, value }]`. The path is built on a 0–100 viewBox and
 * stretched with `preserveAspectRatio="none"`, so it fills any container width
 * without arc maths. Colours come from the theme's accent token via
 * `currentColor`, so the chart retints with the palette.
 *
 * Decorative by design: the series is also exposed as screen-reader text, and
 * each point value is labelled below the x-axis.
 */
export default function LineChart({ data = [], unit = '', height = 150 }) {
  const gradId = useId()
  const points = data.filter((d) => Number.isFinite(d.value))

  if (points.length < 2) {
    return (
      <p className="animate-fade grid h-32 place-items-center text-sm text-muted">
        Not enough data points to plot a trend.
      </p>
    )
  }

  const peak = Math.max(1, ...points.map((d) => d.value))
  const stepX = 100 / (points.length - 1)

  // y is inverted (SVG origin top-left); leave 6% headroom top and bottom.
  const toY = (v) => 94 - (v / peak) * 88 + 3
  const coords = points.map((d, i) => [i * stepX, toY(d.value)])

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ')
  const areaPath = `${linePath} L 100 100 L 0 100 Z`

  return (
    <div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ height }}
        className="text-accent w-full"
        role="img"
        aria-label={`Trend of ${points.map((p) => `${p.label}: ${p.value} ${unit}`).join(', ')}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill={`url(#${gradId})`} className="animate-fade" />
        <path
          d={linePath}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="animate-fade"
        />
        {coords.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.6"
            fill="currentColor"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <div className="mt-1.5 flex justify-between">
        {points.map((d) => (
          <span key={d.label} className="font-head text-2xs text-muted tabular-nums">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  )
}
