import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
    RadarChart,
  ReferenceArea,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import ClientOnly from './ClientOnly'

/**
 * Recharts-based dashboard charts.
 *
 * Each chart is wrapped in <ClientOnly> with a plain-text fallback, because
 * Recharts renders nothing during server-side rendering (it measures the DOM
 * in a post-mount effect). The fallback keeps the page meaningful on the
 * server and first paint; the chart swaps in once mounted in the browser.
 *
 * Colours are the theme's semantic tokens via CSS custom properties, so every
 * chart retints when the palette changes.
 */

const C = {
  accent: 'var(--color-accent)',
  accent2: 'var(--color-accent-2)',
  info: 'var(--color-info)',
  warn: 'var(--color-warn)',
  line: 'var(--color-line-strong)',
  muted: 'var(--color-muted)',
  ink: 'var(--color-ink)',
}

/** Shared axis styling. */
const AXIS = { fontSize: 11, fill: C.muted }

/** A compact chart tooltip that follows the theme surface. */
function ThemeTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-lg px-2.5 py-1.5 text-xs shadow-glass">
      {label != null && <p className="font-head mb-0.5 font-semibold">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
          <span className="text-muted">{p.name}</span>
          <span className="font-head ml-auto font-bold tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  )
}

/** Short textual summary for the SSR / pre-mount fallback. */
function Fallback({ summary, height = 220 }) {
  return (
    <div
      className="grid place-items-center rounded-xl bg-sheen px-4 text-center text-xs text-muted"
      style={{ height }}
    >
      {summary}
    </div>
  )
}

/* ------------------------------------------------------- donut (appetite) */

const DONUT_COLORS = [C.accent, C.info, C.warn, C.accent2, C.muted]

export function ChartDonut({ data, height = 240, centerValue, centerLabel }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={data.map((d) => `${d.label}: ${d.value}`).join(' · ') || 'No data'}
        />
      }
    >
      <div className="relative w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} debounce={1}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="58%"
              outerRadius="82%"
              paddingAngle={2}
              stroke="none"
            >
              {data.map((d, i) => (
                <Cell key={d.label} fill={d.color ?? DONUT_COLORS[i % DONUT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<ThemeTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        {(centerValue != null || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="font-head text-2xl font-bold tabular-nums">{centerValue ?? total}</p>
              <p className="text-2xs text-muted">{centerLabel ?? 'total'}</p>
            </div>
          </div>
        )}
      </div>
    </ClientOnly>
  )
}

/* --------------------------------------------- line (target vs actual) */

export function ChartLine({ data, series, height = 240 }) {
  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={`${series.map((s) => s.label).join(' vs ')} over ${data.length} periods`}
        />
      }
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: C.line }} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={32} />
          <Tooltip content={<ThemeTooltip />} />
          <Legend wrapperStyle={{ fontSize: 11 }} iconType="plainline" />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={{ r: 3, strokeWidth: 0, fill: s.color }}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}

/* ---------------------------------- stacked bar (department exposure) */

const SEVERITY_SERIES = [
  { key: 'Low', color: C.accent },
  { key: 'Medium', color: C.info },
  { key: 'High', color: C.accent2 },
  { key: 'Critical', color: C.warn },
]

export function ChartStackedBar({ data, height = 260 }) {
  return (
    <ClientOnly
      fallback={
        <Fallback height={height} summary={`${data.length} departments by severity`} />
      }
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: C.line }} interval={0} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <Tooltip content={<ThemeTooltip />} cursor={{ fill: 'var(--color-sheen)' }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {SEVERITY_SERIES.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              stackId="sev"
              fill={s.color}
              radius={i === SEVERITY_SERIES.length - 1 ? [3, 3, 0, 0] : 0}
              maxBarSize={46}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}

/* ------------------------------------------ bar (reporting frequency) */

export function ChartBar({ data, height = 260, color = C.accent, unit = '', onSelect }) {
  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={data.map((d) => `${d.label}: ${d.value}`).join(' · ') || 'No data'}
        />
      }
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: C.line }} interval={0} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <Tooltip content={<ThemeTooltip />} cursor={{ fill: 'var(--color-sheen)' }} />
          <Bar
            dataKey="value"
            name={unit || 'value'}
            fill={color}
            radius={[4, 4, 0, 0]}
            maxBarSize={54}
            onClick={onSelect ? (d) => onSelect(rowOf(d)) : undefined}
            style={onSelect ? { cursor: 'pointer' } : undefined}
          >
            {data.map((d) => (
              <Cell key={d.label} fill={d.color ?? color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}

/**
 * Recharts hands click handlers a sector/rectangle item whose original data
 * row sits under `payload`. Return that row (or the item itself).
 */
const rowOf = (d) => d?.payload ?? d

/* ----------------------------------------------- solid pie (summaries) */

/** A palette for categorical pies, cycled in order. */
const PIE_COLORS = [
  'var(--color-accent)', //    green
  'var(--color-warn)', //      red/orange
  'var(--color-info)', //      teal
  'var(--color-accent-2)', //  amber
  'var(--color-muted)', //     grey
  'var(--color-ink-dim)',
]

/**
 * A solid (non-donut) pie for the risk-summary cards, matching the reference
 * dashboard: coloured slices with the value drawn on each slice. The legend is
 * rendered by the caller so it can style it like the reference.
 */
export function ChartPie({ data, height = 200, onSelect, donut = false }) {
  const slices = data.filter((d) => d.value > 0)
  const total = slices.reduce((s, d) => s + d.value, 0)

  const renderLabel = ({ value, cx, cy, midAngle, innerRadius, outerRadius }) => {
    const RAD = Math.PI / 180
    const r = innerRadius + (outerRadius - innerRadius) * 0.55
    const x = cx + r * Math.cos(-midAngle * RAD)
    const y = cy + r * Math.sin(-midAngle * RAD)
    return (
      <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
        {value}
      </text>
    )
  }

  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={slices.map((d) => `${d.label}: ${d.value}`).join(' · ') || 'No data'}
        />
      }
    >
      {slices.length === 0 ? (
        <Fallback height={height} summary="No data in range" />
      ) : (
        <ResponsiveContainer width="100%" height={height} debounce={1}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius={donut ? '55%' : 0}
              outerRadius="90%"
              labelLine={false}
              label={renderLabel}
              stroke="var(--color-surface)"
              strokeWidth={2}
              isAnimationActive={false}
              onClick={onSelect ? (d) => onSelect(rowOf(d)) : undefined}
              style={onSelect ? { cursor: 'pointer' } : undefined}
            >
              {slices.map((d, i) => (
                <Cell key={d.label} fill={d.color ?? PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<ThemeTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </ClientOnly>
  )
}

/** The default categorical palette, exported so cards can colour their legends. */
export { PIE_COLORS }

/* ------------------------------ generic stacked/grouped bar (by series) */

/**
 * A bar chart with caller-defined series — used for the rating-wise status and
 * org-level breakdowns. `series` is `[{ key, label, color }]`; when `stacked`
 * is true the series stack, otherwise they sit side by side.
 */
export function ChartBarSeries({
  data,
  series,
  height = 240,
  stacked = true,
  horizontal = false,
  categoryWidth = 110,
  onSelect,
}) {
  const stackId = stacked ? 'stack' : undefined
  const barRadius = (i) =>
    stacked ? (i === series.length - 1 ? (horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]) : 0) : horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]

  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={`${series.map((s) => s.label).join(', ')} across ${data.length} groups`}
        />
      }
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <BarChart
          data={data}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 16, bottom: 4, left: horizontal ? 4 : -16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={{ stroke: C.line }} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="label"
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                width={categoryWidth}
                interval={0}
              />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: C.line }} interval={0} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            </>
          )}
          <Tooltip content={<ThemeTooltip />} cursor={{ fill: 'var(--color-sheen)' }} />
          {/* Swatch keeps the series colour; the label uses the normal text
              colour so dim series (grey, cyan) stay readable on dark. */}
          <Legend
            wrapperStyle={{ fontSize: 11 }}
            formatter={(value) => <span style={{ color: C.ink }}>{value}</span>}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color}
              stackId={stackId}
              radius={barRadius(i)}
              maxBarSize={horizontal ? 22 : 48}
              onClick={onSelect ? (d) => onSelect(rowOf(d), s) : undefined}
              style={onSelect ? { cursor: 'pointer' } : undefined}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}

/* --------------------------------------------------- radar (maturity) */

/**
 * A radar / spider chart — maturity across dimensions. `data` is
 * `[{ label, value }]`; `max` is the top of the scale (default 5).
 */
export function ChartRadar({ data, max = 5, height = 300, color = C.accent }) {
  return (
    <ClientOnly
      fallback={
        <Fallback
          height={height}
          summary={data.map((d) => `${d.label}: ${d.value}`).join(' · ') || 'No data'}
        />
      }
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke={C.line} />
          <PolarAngleAxis dataKey="label" tick={{ fontSize: 10, fill: C.muted }} />
          <PolarRadiusAxis domain={[0, max]} tick={{ fontSize: 9, fill: C.muted }} axisLine={false} />
          <Radar
            dataKey="value"
            stroke={color}
            fill={color}
            fillOpacity={0.3}
            strokeWidth={2}
            isAnimationActive={false}
          />
          <Tooltip content={<ThemeTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}

/* --------------------------------------- scatter heatmap (velocity) */

/** A labelled dot: name beside the point, colour from the datum. */
function ScatterLabel({ x, y, name }) {
  if (x == null || y == null) return null
  return (
    <text x={x + 8} y={y + 3} fontSize={9} fill="var(--color-muted)">
      {name}
    </text>
  )
}

/**
 * A dot with its risk's name beside it. Recharts does not hand a datum's own
 * fields to a Scatter `label`, so the name is drawn here, from the datum, as
 * part of the dot. The text has a halo in the panel colour so it stays legible
 * over the tinted cells and the grid lines.
 */
function labelledDot(props) {
  const { cx, cy, payload } = props
  if (cx == null || cy == null) return null
  const left = Boolean(payload?.labelLeft)
  return (
    <g>
      {payload?.hollow ? (
        // no value for the colour dimension: an open, dashed ring instead of a filled dot
        <circle cx={cx} cy={cy} r={payload?.r ?? 7} fill="var(--color-field)" stroke={payload?.color} strokeWidth={2} strokeDasharray="3 2" />
      ) : (
        <circle cx={cx} cy={cy} r={payload?.r ?? 7} fill={payload?.color} stroke="var(--color-field)" strokeWidth={2} />
      )}
      {payload?.name ? (
        <text
          x={left ? cx - 12 : cx + 12}
          y={cy + 3.5}
          textAnchor={left ? 'end' : 'start'}
          fontSize={10}
          fontWeight={600}
          fill="var(--color-ink)"
          stroke="var(--color-field)"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {payload.name}
        </text>
      ) : null}
    </g>
  )
}

/**
 * Risk scatter heatmap: each risk a dot on a Likelihood × Impact grid, dot
 * colour showing a third dimension (here, risk velocity). `data` is
 * `[{ x, y, name, color }]`.
 *
 * Optional, all off by default so existing callers look exactly as before:
 *   zones   [{ x, y, color }]  tint each grid cell (x = impact, y = likelihood, 1–5)
 *           behind the dots, so the dangerous corner reads at a glance
 *   labels  draw each risk's name beside its dot
  * A datum may also carry `where` (text for the tooltip's position line), `r`
 * (dot radius), `hollow` (an open dashed ring, for "no value") and `labelLeft`
 * (put the name on the dot's left). With `labels`, 140px is left free on the right
 * so the names of the last column's dots fit beside them.
 */
export function ChartScatter({
  data,
  height = 360,
  xLabel = 'Impact',
  yLabel = 'Likelihood',
  xTicks = null, // optional [{ value, label }] axis names from the API
  yTicks = null,
  zones = null,
  labels = false,
}) {
  const labelFor = (ticks) => (v) => ticks?.find((t) => t.value === v)?.label ?? v
  const tight = Array.isArray(zones) && zones.length > 0 // cells fill the plot exactly
  const domain = tight ? [0.5, 5.5] : [0, 6]
  return (
    <ClientOnly
      fallback={<Fallback height={height} summary={`${data.length} risks plotted by likelihood × impact`} />}
    >
      <ResponsiveContainer width="100%" height={height} debounce={1}>
        <ScatterChart margin={{ top: 16, right: labels ? 140 : 24, bottom: 24, left: 8 }}>
          <CartesianGrid stroke={C.line} strokeOpacity={tight ? 0.4 : 1} />
          {tight &&
            zones.map((z) => (
              <ReferenceArea
                key={`${z.x}-${z.y}`}
                x1={z.x - 0.5}
                x2={z.x + 0.5}
                y1={z.y - 0.5}
                y2={z.y + 0.5}
                fill={z.color}
                fillOpacity={z.opacity ?? 0.2}
                stroke={z.color}
                strokeOpacity={0.35}
                ifOverflow="hidden"
              />
            ))}
          <XAxis
            type="number"
            dataKey="x"
            name={xLabel}
            domain={domain}
            ticks={xTicks ? xTicks.map((x) => x.value) : [1, 2, 3, 4, 5]}
            tickFormatter={xTicks ? labelFor(xTicks) : undefined}
            interval={0}
            tick={{ fontSize: 10, fill: C.muted }}
            label={{ value: `${xLabel} (low → high)`, position: 'bottom', fontSize: 10, fill: C.muted }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={yLabel}
            domain={domain}
            ticks={yTicks ? yTicks.map((y) => y.value) : [1, 2, 3, 4, 5]}
            tickFormatter={yTicks ? labelFor(yTicks) : undefined}
            width={yTicks ? 84 : 60}
            tick={{ fontSize: 10, fill: C.muted }}
            label={{ value: yLabel, angle: -90, position: 'left', fontSize: 10, fill: C.muted }}
          />
          <ZAxis range={[120, 120]} />
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="glass rounded-lg px-2.5 py-1.5 text-xs shadow-glass">
                  <p className="font-head font-semibold">{payload[0].payload.fullName ?? payload[0].payload.name}</p>
                  <p className="text-muted">
                    {payload[0].payload.where ??
                      `Likelihood ${payload[0].payload.y} · Impact ${payload[0].payload.x}`}
                  </p>
                  <p className="text-muted">{payload[0].payload.velocity}</p>
                </div>
              ) : null
            }
          />
          <Scatter
            data={data}
            shape={labels ? labelledDot : 'circle'}
            label={labels ? undefined : <ScatterLabel />}
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </ClientOnly>
  )
}
