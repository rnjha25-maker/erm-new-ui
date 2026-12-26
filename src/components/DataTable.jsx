import { useState } from 'react'
import { stagger } from '../lib/motion'
import EmptyState from './EmptyState'

/**
 * The table every list screen uses.
 *
 * Deliberately dumb: the caller supplies a `cell` renderer, because formatting
 * a cell needs the db (relation labels, risk scores) and this component
 * shouldn't know about either.
 */

const headCell =
  'font-head border-b border-line px-2.5 pb-2.5 text-left text-2xs font-semibold text-muted whitespace-nowrap'

const bodyCell = 'border-t border-line px-2.5 py-3 align-middle'

export default function DataTable({
  columns,
  rows,
  cell,
  rowKey = (row) => row.id,
  actions,
  caption,
  empty = 'Nothing to show here yet.',
  // Column reordering: when set, headers can be dragged onto another header
  // (or moved with Alt + Left/Right). Called as onReorder(fromKey, toKey).
  onReorder,
}) {
  const [dragKey, setDragKey] = useState(null)
  const [overKey, setOverKey] = useState(null)
  if (rows.length === 0) return <EmptyState>{empty}</EmptyState>

  function endDrag() {
    setDragKey(null)
    setOverKey(null)
  }

  function onHeaderKeyDown(e, index) {
    if (!onReorder || !e.altKey) return
    const target = e.key === 'ArrowLeft' ? columns[index - 1] : e.key === 'ArrowRight' ? columns[index + 1] : null
    if (!target) return
    e.preventDefault()
    onReorder(columns[index].key, target.key)
    // Keep focus on the moved header after React re-renders it.
    const moved = columns[index].key
    requestAnimationFrame(() => document.querySelector(`[data-col="${CSS.escape(String(moved))}"]`)?.focus())
  }

  return (
    <table className="w-full border-collapse text-sm">
      {caption && <caption className="sr-only">{caption}</caption>}

      <thead>
        <tr>
          {columns.map((column, index) =>
            onReorder ? (
              <th
                key={column.key}
                scope="col"
                data-col={column.key}
                draggable
                tabIndex={0}
                title="Drag to move this column (or Alt + ← / →)"
                onDragStart={(e) => {
                  setDragKey(column.key)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(column.key))
                }}
                onDragOver={(e) => {
                  if (dragKey == null) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (overKey !== column.key) setOverKey(column.key)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragKey != null && dragKey !== column.key) onReorder(dragKey, column.key)
                  endDrag()
                }}
                onDragEnd={endDrag}
                onKeyDown={(e) => onHeaderKeyDown(e, index)}
                className={`${headCell} cursor-grab select-none focus-visible:outline-2 focus-visible:outline-accent/50 ${
                  dragKey === column.key ? 'opacity-40' : ''
                } ${
                  overKey === column.key && dragKey !== column.key
                    ? 'bg-accent-faint shadow-[inset_2px_0_0_var(--color-accent)]'
                    : ''
                }`}
              >
                <span aria-hidden="true" className="mr-1 text-ink-dim">⠿</span>
                {column.label}
              </th>
            ) : (
              <th key={column.key} scope="col" className={headCell}>
                {column.label}
              </th>
            ),
          )}
          {actions && (
            <th scope="col" className={`${headCell} text-right`}>
              <span className="sr-only">Actions</span>
            </th>
          )}
        </tr>
      </thead>

      <tbody>
        {rows.map((row, i) => (
          <tr
            key={rowKey(row)}
            style={stagger(i, { step: 35, base: 260 })}
            className="animate-rise-sm transition-colors duration-fast hover:bg-sheen"
          >
            {columns.map((column, c) =>
              c === 0 ? (
                <th key={column.key} scope="row" className={`${bodyCell} text-left font-normal`}>
                  {cell(row, column)}
                </th>
              ) : (
                <td key={column.key} className={bodyCell}>
                  {cell(row, column)}
                </td>
              ),
            )}

            {actions && (
              <td className={`${bodyCell} text-right whitespace-nowrap`}>
                <span className="inline-flex items-center justify-end gap-1">{actions(row)}</span>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
