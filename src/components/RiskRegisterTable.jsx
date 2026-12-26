import Badge from './Badge'
import { inherent } from '../lib/risk'
import { categoryToModule } from '../lib/dynamicModule'

/**
 * Risk register — the comprehensive register table.
 *
 * Shows EVERY field a user captured against the Risk Identification category
 * (title, sub risk, source, category, owner, champion, dates, …) as columns,
 * resolving relation ids (owner/department/location) to names, plus two
 * report-only derived columns at the end: the computed Inherent rating band
 * and the linked Treatment strategy. The table scrolls horizontally.
 *
 * When no category is supplied (fallback / seeded mode) it renders the classic
 * fixed 7-column layout from the normalised `risks`.
 *
 * Everything is read from the scope-filtered `risks`/`treatments`, so the
 * register respects the session's scope and the dashboard filters.
 */

/** Band → solid pill colour + prioritisation label. */
const BAND_STYLE = {
  Critical: { fill: 'var(--color-warn)', priority: 'Very High Priority' },
  High: { fill: 'var(--color-accent-2)', priority: 'High Priority' },
  Medium: { fill: '#d4b106', priority: 'Moderate Priority' },
  Low: { fill: 'var(--color-accent)', priority: 'Low Priority' },
  Unscored: { fill: 'var(--color-ink-dim)', priority: '—' },
}

export default function RiskRegisterTable({
  risks,
  treatments,
  category = null,
  rawById = null,
  label = null,
  limit = 12,
}) {
  const rows = risks.slice(0, limit)
  const critical = risks.filter((r) => inherent(r).band === 'Critical').length
  const high = risks.filter((r) => inherent(r).band === 'High').length
  const strategyFor = (riskId) => treatments.find((t) => t.riskId === riskId)?.strategy ?? '—'

  if (risks.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No risks match the current filters.</p>
  }

  // All-fields mode: when we have the category + raw records, render every
  // category field as a column. Otherwise fall back to the fixed layout.
  const module = category ? categoryToModule(category) : null
  const fieldCols = module?.fields ?? null

  // Resolve a raw field value to display text, following relations to names.
  const resolve = (field, value) => {
    const rel = field?.relation?.collection
    const toText = (x) => (rel && label ? label(rel, x) : String(x))
    if (Array.isArray(value)) return value.length ? value.map(toText).join(', ') : '—'
    if (value == null || value === '') return '—'
    return toText(value)
  }

  const headerStrip = (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-4 py-3 text-white">
      <div>
        <p className="font-head text-sm font-bold">Risk register</p>
        <p className="text-2xs text-white/70">Comprehensive risk assessment &amp; treatment overview</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-head rounded-md bg-white/15 px-2 py-1 text-2xs font-semibold">
          Total {risks.length}
        </span>
        <span className="font-head rounded-md bg-warn px-2 py-1 text-2xs font-semibold">
          Critical {critical}
        </span>
        <span className="font-head rounded-md bg-accent-2 px-2 py-1 text-2xs font-semibold">
          High {high}
        </span>
      </div>
    </div>
  )

  const th =
    'font-head px-3 py-2 text-2xs font-semibold tracking-wide text-muted uppercase whitespace-nowrap'

  // ------------------------------------------------ all-fields dynamic mode
  if (fieldCols && rawById) {
    return (
      <div className="overflow-hidden rounded-2xl border border-line-strong">
        {headerStrip}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-ink-faint text-left">
                <th className={th}>#</th>
                {fieldCols.map((f) => (
                  <th key={f.key} className={th}>
                    {f.label}
                  </th>
                ))}
                <th className={th}>Inherent rating</th>
                <th className={th}>Prioritisation</th>
                <th className={th}>Treatment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const raw = rawById[r.id] ?? {}
                const band = inherent(r).band
                const style = BAND_STYLE[band] ?? BAND_STYLE.Unscored
                return (
                  <tr key={r.id} className="border-t border-line transition-colors duration-fast hover:bg-sheen">
                    <td className="px-3 py-2.5 text-xs text-muted tabular-nums">{i + 1}</td>
                    {fieldCols.map((f, ci) => (
                      <td key={f.key} className="px-3 py-2.5">
                        <span
                          className={
                            ci === 0
                              ? 'font-head block max-w-56 truncate font-semibold'
                              : 'block max-w-48 truncate text-xs whitespace-nowrap text-muted'
                          }
                        >
                          {resolve(f, raw[f.key])}
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-2.5">
                      <span
                        className="font-head inline-block rounded px-2.5 py-1 text-2xs font-bold text-white"
                        style={{ background: style.fill }}
                      >
                        {band}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap">{style.priority}</td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap">{strategyFor(r.id)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  // ------------------------------------------------- classic fixed-7 fallback
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      {headerStrip}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-ink-faint text-left">
              {['Risk ID', 'Key risk title', 'Sub title', 'Category', 'Inherent rating', 'Prioritisation', 'Treatment'].map(
                (h) => (
                  <th key={h} className={th}>
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const band = inherent(r).band
              const style = BAND_STYLE[band] ?? BAND_STYLE.Unscored
              return (
                <tr key={r.id} className="border-t border-line transition-colors duration-fast hover:bg-sheen">
                  <td className="px-3 py-2.5 text-xs text-muted tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2.5">
                    <span className="font-head block max-w-56 truncate font-semibold">{r.title}</span>
                    <code className="text-2xs text-muted">{r.code}</code>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="block max-w-48 truncate text-xs text-muted">{r.subCategory || '—'}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone="neutral">{r.category}</Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className="font-head inline-block rounded px-2.5 py-1 text-2xs font-bold text-white"
                      style={{ background: style.fill }}
                    >
                      {band}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs">{style.priority}</td>
                  <td className="px-3 py-2.5 text-xs">{strategyFor(r.id)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
