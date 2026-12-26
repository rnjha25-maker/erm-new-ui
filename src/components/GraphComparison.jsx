import { useMemo, useState } from 'react'
import Badge from './Badge'
import EmptyState from './EmptyState'
import Button from './Button'
import Panel from './Panel'
import { ArrowDownIcon } from './icons'
import { compareGraphs } from '../lib/dashboardOverview'

/**
 * Live-vs-Static graph comparison.
 *
 * Lists every dashboard graph/widget by name and shows, side by side, whether
 * the STATIC (seed) dashboard renders it and whether the LIVE API binds it —
 * so you can see exactly which graphs exist in one view but not the other, and
 * which live graphs came back empty / missing / not-configured.
 *
 * `data` is the live overview payload (may be null before it loads).
 */

const LIVE_STATUS = {
  bound: { tone: 'accent', label: 'Bound' },
  empty: { tone: 'secondary', label: 'Empty' },
  missing: { tone: 'warn', label: 'Missing' },
  na: { tone: 'neutral', label: 'Not configured' },
  'n/a': { tone: 'neutral', label: 'No live source' },
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'both', label: 'In both' },
  { id: 'onlyStatic', label: 'Static only' },
  { id: 'onlyLive', label: 'Live only' },
  { id: 'gap', label: 'Live gaps' }, // empty / missing / not-configured
]

function Tick({ on, title }) {
  return (
    <span
      title={title}
      className={`font-head inline-grid size-5 place-items-center rounded-full text-2xs font-bold ${
        on ? 'bg-accent-soft text-accent' : 'bg-ink-faint text-muted'
      }`}
    >
      {on ? '✓' : '—'}
    </span>
  )
}

export default function GraphComparison({ data, index = 0 }) {
  const [filter, setFilter] = useState('all')
  // Collapsed on load: this is a diagnostic table, so it stays out of the way
  // until someone opens it.
  const [open, setOpen] = useState(false)
  const { list, totals } = useMemo(() => compareGraphs(data), [data])

  const filtered = useMemo(() => {
    switch (filter) {
      case 'both':
        return list.filter((g) => g.static && g.liveHasData)
      case 'onlyStatic':
        return list.filter((g) => g.onlyStatic)
      case 'onlyLive':
        return list.filter((g) => g.onlyLive)
      case 'gap':
        return list.filter(
          (g) => g.live != null && ['empty', 'missing', 'na'].includes(g.liveStatus),
        )
      default:
        return list
    }
  }, [list, filter])

  // group the filtered rows by their catalogue group, preserving order
  const grouped = useMemo(() => {
    const map = new Map()
    for (const g of filtered) {
      if (!map.has(g.group)) map.set(g.group, [])
      map.get(g.group).push(g)
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <Panel
      title="Graphs — live vs static"
      hint={`${totals.total} graphs · ${totals.inBoth} in both · ${totals.onlyStatic} static-only · ${totals.onlyLive} live-only`}
      index={index}
      action={
        <span className="flex flex-wrap items-center gap-2">
          {open && (
        <span role="group" aria-label="Filter graphs" className="flex flex-wrap overflow-hidden rounded-lg border border-line-strong">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`font-head px-2.5 py-1.5 text-2xs font-semibold whitespace-nowrap transition-colors duration-fast ${
                filter === f.id ? 'bg-brand text-white' : 'text-muted hover:bg-sheen hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </span>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="graph-comparison-body"
          >
            {open ? 'Hide' : 'Show'}
            <ArrowDownIcon className={`size-3.5 transition-transform duration-fast ${open ? 'rotate-180' : ''}`} />
          </Button>
        </span>
      }
    >
      {open && (
      <div id="graph-comparison-body">
      {/* headline counters */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {[
          { k: 'inBoth', label: 'In both' },
          { k: 'onlyStatic', label: 'Static only' },
          { k: 'onlyLive', label: 'Live only' },
          { k: 'liveEmpty', label: 'Live empty' },
          { k: 'liveMissing', label: 'Live missing' },
          { k: 'liveNa', label: 'Not configured' },
        ].map((c) => (
          <div key={c.k} className="rounded-xl border border-line px-3 py-2">
            <span className="block text-2xs text-muted">{c.label}</span>
            <span className="font-head mt-0.5 block text-xl font-bold tabular-nums">
              {totals[c.k]}
            </span>
          </div>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState>No graphs match this filter.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="font-head border-b border-line px-2.5 pb-2.5 text-left text-2xs font-semibold text-muted">
                  Graph
                </th>
                <th className="font-head border-b border-line px-2.5 pb-2.5 text-center text-2xs font-semibold text-muted">
                  Static
                </th>
                <th className="font-head border-b border-line px-2.5 pb-2.5 text-center text-2xs font-semibold text-muted">
                  Live
                </th>
                <th className="font-head border-b border-line px-2.5 pb-2.5 text-left text-2xs font-semibold text-muted">
                  Live status
                </th>
                <th className="font-head border-b border-line px-2.5 pb-2.5 text-left text-2xs font-semibold text-muted">
                  API key
                </th>
              </tr>
            </thead>
            <tbody>
              {grouped.map(([group, items]) => (
                <GroupRows key={group} group={group} items={items} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-2xs text-muted">
        <strong>Static</strong> = the seed dashboard draws it. <strong>Live</strong> = the API
        returns a usable value. <strong>Live only</strong> graphs are new from the API;{' '}
        <strong>Static only</strong> graphs have no API source yet. <strong>Empty</strong>/
        <strong>Missing</strong>/<strong>Not configured</strong> are the live gaps.
      </p>
      </div>
      )}
    </Panel>
  )
}

function GroupRows({ group, items }) {
  return (
    <>
      <tr>
        <td colSpan={5} className="border-t border-line bg-sheen/40 px-2.5 py-1.5">
          <span className="font-head text-2xs font-semibold tracking-wide text-muted uppercase">
            {group}
          </span>
        </td>
      </tr>
      {items.map((g) => {
        const meta = LIVE_STATUS[g.liveStatus] ?? LIVE_STATUS['n/a']
        const rowTone = g.onlyStatic
          ? 'bg-warn-soft/30'
          : g.onlyLive
            ? 'bg-info-soft/30'
            : ''
        return (
          <tr key={g.name} className={`transition-colors duration-fast hover:bg-sheen ${rowTone}`}>
            <th scope="row" className="border-t border-line px-2.5 py-2.5 text-left font-normal">
              <span className="font-semibold">{g.name}</span>
            </th>
            <td className="border-t border-line px-2.5 py-2.5 text-center">
              <Tick on={g.static} title={g.static ? 'In static dashboard' : 'Not in static dashboard'} />
            </td>
            <td className="border-t border-line px-2.5 py-2.5 text-center">
              <Tick
                on={g.live != null && g.liveStatus !== 'missing'}
                title={g.live == null ? 'No live source' : `Live status: ${g.liveStatus}`}
              />
            </td>
            <td className="border-t border-line px-2.5 py-2.5">
              <Badge tone={meta.tone}>{meta.label}</Badge>
            </td>
            <td className="border-t border-line px-2.5 py-2.5">
              {g.live ? (
                <code className="rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs text-muted">
                  {g.live}
                </code>
              ) : (
                <span className="text-2xs text-muted">—</span>
              )}
            </td>
          </tr>
        )
      })}
    </>
  )
}
