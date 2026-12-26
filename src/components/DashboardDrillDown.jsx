import { useEffect, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import ClaudeDots from './ClaudeDots'
import EmptyState from './EmptyState'
import Modal from './Modal'
import { bandTone } from '../lib/dashboardOverview'
import { fetchAllRegisterRows, matchesAll } from '../lib/dashboardDrill'

/**
 * The list behind a dashboard click.
 *
 * `drill` = {
 *   title        heading, e.g. "High risks"
 *   description  what was clicked, in words
 *   rows?        preset rows (heatmap cell) — skips the register read
 *   filters?     [{ field, item }] applied to the full register
 *   listCategory Data entry category for the "Open full list" button
 * }
 * Clicking a risk opens that record in Data entry (onOpenRecord).
 */
const pretty = (s) =>
  String(s ?? '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())

const num = (v) => (v == null || v === '' ? '—' : Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : v)

export default function DashboardDrillDown({ drill, query, onClose, onOpenRecord, onOpenList }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!drill) return undefined
    setError(null)
    if (drill.rows) {
      setRows(drill.rows)
      return undefined
    }
    setRows(null)
    let cancelled = false
    fetchAllRegisterRows(query)
      .then((all) => {
        if (!cancelled) setRows(all.filter((r) => matchesAll(r, drill.filters)))
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Could not load the risks.')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill])

  if (!drill) return null
  const loading = rows == null && !error

  return (
    <Modal
      open
      wide
      title={drill.title}
      description={drill.description}
      onClose={onClose}
      footer={
        <>
          {drill.listCategory && (
            <Button variant="ghost" onClick={() => onOpenList(drill.listCategory)} className="mr-auto">
              Open full list in Data entry
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {error ? (
        <EmptyState>{error}</EmptyState>
      ) : loading ? (
        <div className="flex items-center justify-center gap-3 py-8">
          <ClaudeDots size={40} />
          <span className="font-head text-sm font-semibold text-muted">Loading risks…</span>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState>No risks match this selection in the current filters.</EmptyState>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted">
            {rows.length} risk{rows.length === 1 ? '' : 's'} · click a row to open its details
          </p>
          <div className="overflow-x-auto rounded-2xl border border-line-strong">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-sheen text-left">
                  {['Risk', 'Category', 'Owner', 'Rating', 'Status', 'Inherent', 'Residual', ''].map((h) => (
                    <th key={h} className="font-head px-3 py-2 text-2xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.riskId}
                    onClick={() => onOpenRecord(r.riskId)}
                    className="cursor-pointer border-t border-line transition-colors duration-fast hover:bg-sheen"
                  >
                    <td className="font-head max-w-64 truncate px-3 py-2 font-semibold" title={r.riskTitle}>
                      {r.riskTitle ?? `Risk #${r.riskId}`}
                    </td>
                    <td className="px-3 py-2 text-xs">{r.category ? pretty(r.category) : '—'}</td>
                    <td className="px-3 py-2 text-xs text-muted">{r.owner ?? '—'}</td>
                    <td className="px-3 py-2">
                      {r.rating ? <Badge tone={bandTone(r.rating)}>{pretty(r.rating)}</Badge> : <span className="text-muted">—</span>}
                    </td>
                    <td className="px-3 py-2 text-xs">{r.status ? pretty(r.status) : '—'}</td>
                    <td className="px-3 py-2 text-xs tabular-nums">{num(r.inherentScore)}</td>
                    <td className="px-3 py-2 text-xs tabular-nums">{num(r.residualScore)}</td>
                    <td className="px-3 py-2">
                      <span className="font-head text-2xs font-semibold whitespace-nowrap text-accent">Open →</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  )
}
