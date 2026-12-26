import { useEffect, useMemo, useRef, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import EmptyState from './EmptyState'
import Panel from './Panel'
import { inBackground, riskApi } from '../api'
import { buildColumns, cellValue, normKey, recordId } from '../lib/ermApiAdapter'

/**
 * Risk Response & Treatment table for the dashboard.
 *
 * Reads the same endpoint as Data entry → Risk Response & Treatment
 * (GET /erm/risk-treatment/all?page&size), so the rows match that screen. Paging
 * is server-driven: Prev / Next re-query the API for the page asked for.
 *
 * Each record arrives as an array of { fieldName, systemFieldName, value }
 * entries, so the columns come from the records themselves (buildColumns). The
 * ones in the reference dashboard show first; "Columns" lets the user show any
 * other field the category captures.
 */

/** Columns the reference table opens with, matched by normalised label. */
const PREFERRED = [
  ['risktitle'],
  ['riskid'],
  ['subrisk'],
  ['controlpresence'],
  ['existingnewcontrol', 'existingcontrol'],
  ['controlgaps'],
]

const PAGE_SIZES = [10, 20, 50]

/** A cell value as readable text: lists joined, objects reduced to their name. */
function show(v) {
  if (v == null || v === '') return '—'
  if (Array.isArray(v)) {
    const parts = v.map(show).filter((x) => x !== '—')
    return parts.length ? parts.join(', ') : '—'
  }
  if (typeof v === 'object') {
    const named = v.subRiskName ?? v.controlSubTitle ?? v.name ?? v.label ?? v.displayLabel
    return named == null ? JSON.stringify(v) : String(named)
  }
  return String(v)
}

/** Keys of the columns to open with: the reference ones found, else the first few. */
function defaultKeys(columns) {
  const picked = []
  for (const names of PREFERRED) {
    const hit = columns.find(
      (c) =>
        !picked.includes(c.key) &&
        names.some((n) => normKey(c.label) === n || normKey(c.label).includes(n)),
    )
    if (hit) picked.push(hit.key)
  }
  return picked.length >= 2 ? picked : columns.slice(0, 6).map((c) => c.key)
}

export default function RiskResponseTreatmentPanel({ index, onOpen }) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const [state, setState] = useState({ records: [], total: null, hasNext: false, loading: true, error: null })
  const [chosen, setChosen] = useState(null) // Set of column keys, or null = defaults
  const [pickerOpen, setPickerOpen] = useState(false)
  const pickerRef = useRef(null)

  // Close the Columns list on a click outside it, or on Escape.
  useEffect(() => {
    if (!pickerOpen) return undefined
    const onDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setPickerOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setPickerOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [pickerOpen])

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    // Background: this must not raise the full-screen loader over the dashboard.
    inBackground(() => riskApi.getAllRiskTreatments({ page, size }))
      .then((d) => {
        if (cancelled) return
        const records = Array.isArray(d) ? d : (d?.content ?? d?.data ?? [])
        let hasNext = records.length >= size
        if (typeof d?.hasNext === 'boolean') hasNext = d.hasNext
        else if (typeof d?.last === 'boolean') hasNext = !d.last
        else if (d?.totalPages != null) hasNext = page + 1 < d.totalPages
        setState({
          records,
          total: Array.isArray(d) ? null : (d?.totalElements ?? null),
          hasNext,
          loading: false,
          error: null,
        })
      })
      .catch((err) => {
        if (cancelled) return
        setState({
          records: [],
          total: null,
          hasNext: false,
          loading: false,
          error: err?.message || 'Could not load Risk Response & Treatment records.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [page, size])

  const { records, total, hasNext, loading, error } = state
  // Columns come from the loaded page; keep the last known set while the next page loads.
  const columns = useMemo(() => buildColumns(null, records), [records])
  const visibleKeys = chosen ?? new Set(defaultKeys(columns))
  const shown = columns.filter((c) => visibleKeys.has(c.key))

  const from = records.length === 0 ? 0 : page * size + 1
  const to = page * size + records.length

  function toggle(key) {
    const next = new Set(visibleKeys)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    if (next.size > 0) setChosen(next)
  }

  const picker =
    columns.length > 0 ? (
      <span className="relative" ref={pickerRef}>
        <Button size="sm" variant="ghost" onClick={() => setPickerOpen((v) => !v)} aria-expanded={pickerOpen}>
          Columns
        </Button>
        {pickerOpen && (
          <div
            className="absolute right-0 z-30 mt-1 max-h-72 w-60 overflow-y-auto rounded-xl border border-line-strong p-2 shadow-chip"
            style={{ background: 'var(--color-surface)' }}
          >
            {columns.map((c) => (
              <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-sheen">
                <input type="checkbox" checked={visibleKeys.has(c.key)} onChange={() => toggle(c.key)} />
                <span className="truncate">{c.label}</span>
              </label>
            ))}
            <button
              type="button"
              onClick={() => setChosen(null)}
              className="font-head mt-1 w-full rounded-lg px-2 py-1 text-left text-2xs font-semibold text-accent hover:bg-sheen"
            >
              Reset to default
            </button>
          </div>
        )}
      </span>
    ) : null

  return (
    <Panel
      lazy
      title="Risk Response & Treatment"
      hint="from Data entry · Risk Response & Treatment"
      index={index}
      action={
        <span className="flex items-center gap-2">
          {total != null && <Badge tone="info">{total} records</Badge>}
          {picker}
        </span>
      }
    >
      {error ? (
        <EmptyState>{error}</EmptyState>
      ) : loading && records.length === 0 ? (
        <EmptyState>Loading Risk Response & Treatment…</EmptyState>
      ) : records.length === 0 ? (
        <EmptyState>No Risk Response & Treatment records yet.</EmptyState>
      ) : (
        <>
          <div className={`overflow-hidden rounded-2xl border border-line-strong ${loading ? 'opacity-60' : ''}`}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Risk Response & Treatment</caption>
                <thead>
                  <tr className="text-left text-white" style={{ background: 'var(--color-accent-strong)' }}>
                    <th className="px-3 py-2 text-2xs font-bold whitespace-nowrap">#</th>
                    {shown.map((c) => (
                      <th key={c.key} className="px-3 py-2 text-2xs font-bold whitespace-nowrap">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((row, i) => {
                    const id = recordId(row)
                    const title = show(cellValue(row, columns[0]?.key))
                    return (
                      <tr
                        key={id ?? `${page}-${i}`}
                        onClick={onOpen ? () => onOpen(id, title === '—' ? '' : title) : undefined}
                        title={onOpen ? 'Open in Data entry' : undefined}
                        className={`border-t border-line align-top transition-colors duration-fast hover:bg-sheen ${
                          onOpen ? 'cursor-pointer' : ''
                        }`}
                      >
                        <td className="px-3 py-2 text-xs text-muted tabular-nums">{page * size + i + 1}</td>
                        {shown.map((c, ci) => {
                          const text = show(cellValue(row, c.key))
                          return (
                            <td key={c.key} className="max-w-64 px-3 py-2" title={text}>
                              <span
                                className={`line-clamp-2 ${
                                  ci === 0 ? 'font-head text-sm font-semibold' : 'text-xs text-muted'
                                }`}
                              >
                                {text}
                              </span>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-2xs text-muted">
            <span className="tabular-nums">
              {total != null ? `${from}–${to} of ${total} records` : `${from}–${to} · page ${page + 1}`}
            </span>
            <span className="flex items-center gap-2">
              <label className="flex items-center gap-1.5">
                Rows
                <select
                  value={size}
                  onChange={(e) => {
                    setSize(Number(e.target.value))
                    setPage(0)
                  }}
                  className="rounded-lg border border-line-strong bg-field px-1.5 py-1 text-2xs text-ink"
                >
                  {PAGE_SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={page <= 0 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={!hasNext || loading}
                onClick={() => setPage((p) => p + 1)}
                className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
              >
                Next
              </button>
            </span>
          </div>
        </>
      )}
    </Panel>
  )
}
