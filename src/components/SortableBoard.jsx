import { Children, isValidElement, useMemo, useState } from 'react'
import Button from './Button'
import { applyOrder, dropAfter, isCustomLayout, moveNextTo, setWidth, stepOrder } from '../lib/boardOrder'

/**
 * A two-column grid whose direct children the user can rearrange, up/down and
 * left/right.
 *
  * - Blocks start FULL width (one per row) unless listed in `defaultHalf`, which
 *   start HALF width so pairs sit side by side and each can be dragged left or
 *   right. The "Half" / "Full" button in a block's handle changes its width.
 * - Hover a block and a handle appears above it. Drag the grip (⠿) and drop it
 *   on another block. Over a full-width block the top or bottom half decides
 *   (above / below); over a half-width block the left or right half decides
 *   (left of / right of). A line shows where it will land.
 * - The arrow buttons move a block one place and work from a keyboard and on
 *   touch screens, where drag and drop is unreliable. A full-width block gets
 *   up/down arrows; a half-width block gets left/right arrows.
 * - On narrow screens everything stacks in one column, in the same order.
 * - The layout (order and widths) is remembered in this browser under
 *   `storageKey`. "Reset layout" appears once it differs from the default.
 *
 * Each child needs a stable, unique `key`; that key is the block's identity.
 * A child without one still renders, but gets a position-based id, so its saved
 * place can shift if the code around it changes.
 */

const strings = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [])

/**
 * Saved layout: { order, widths }, where `widths` maps a block id to 'half' or
 * 'full' ONLY where the user chose something other than the default. Also reads
 * the older formats (a bare array of ids, or { order, half: [...] }).
 */
const readSaved = (storageKey) => {
  try {
    const raw = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(raw)) return { order: strings(raw), widths: {} }
    if (raw && typeof raw === 'object') {
      const widths = {}
      for (const id of strings(raw.half)) widths[id] = 'half'
      if (raw.widths && typeof raw.widths === 'object') {
        for (const [id, w] of Object.entries(raw.widths)) {
          if (w === 'half' || w === 'full') widths[id] = w
        }
      }
      return { order: strings(raw.order), widths }
    }
  } catch {
    /* unreadable or blocked: start from the default layout */
  }
  return { order: [], widths: {} }
}

const writeSaved = (storageKey, layout) => {
  try {
    if (layout.order.length || Object.keys(layout.widths).length) {
      window.localStorage.setItem(storageKey, JSON.stringify({ v: 3, ...layout }))
    } else {
      window.localStorage.removeItem(storageKey)
    }
  } catch {
    /* storage blocked: the layout just won't survive a reload */
  }
}

/** Flatten children (arrays included) into [{ id, node }], skipping empty slots. */
function collect(children) {
  const items = []
  const used = new Set()
  let n = 0
  Children.forEach(children, (child) => {
    n += 1
    if (!isValidElement(child)) return
    let id = child.key != null ? String(child.key) : `pos-${n}`
    while (used.has(id)) id = `${id}~`
    used.add(id)
    items.push({ id, node: child })
  })
  return items
}

/** "panel:risk-trend" → "risk trend", for screen-reader labels. */
const labelOf = (id) => id.split(':').pop().replace(/[-_~]+/g, ' ').trim() || id

const MOVE_BTN =
  'px-2 py-0.5 text-2xs hover:bg-sheen hover:text-ink disabled:cursor-not-allowed disabled:opacity-30'

export default function SortableBoard({ storageKey, className = '', defaultHalf = [], children }) {
  const items = collect(children)
  const byId = new Map(items.map((it) => [it.id, it.node]))
  const defaultIds = items.map((it) => it.id)

  const [saved, setSaved] = useState(() => readSaved(storageKey))
  const order = useMemo(
    () => applyOrder(defaultIds, saved.order),
    // defaultIds is rebuilt every render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultIds.join('|'), saved.order],
  )
  const defaultHalfSet = useMemo(() => new Set(defaultHalf), [defaultHalf])
  // A block is half width when the user said so, else when it defaults to half.
  const isHalf = (id) => (saved.widths[id] ? saved.widths[id] === 'half' : defaultHalfSet.has(id))

  const [armed, setArmed] = useState(null) // the block whose handle is held down
  const [dragId, setDragId] = useState(null)
  const [over, setOver] = useState(null) // { id, after }

  function commit(nextOrder, nextWidths = saved.widths) {
    const next = { order: nextOrder, widths: nextWidths }
    setSaved(next)
    writeSaved(storageKey, next)
  }

  function reset() {
    const empty = { order: [], widths: {} }
    setSaved(empty)
    writeSaved(storageKey, empty)
  }

  function stopDragging() {
    setDragId(null)
    setOver(null)
    setArmed(null)
  }

  // Re-inserting a block drops keyboard focus; put it back on the button used.
  function refocus(selector) {
    requestAnimationFrame(() => document.querySelector(selector)?.focus())
  }

  function step(id, direction) {
    const next = stepOrder(order, id, direction)
    if (next === order) return
    commit(next)
    refocus(`[data-move="${CSS.escape(`${id}|${direction}`)}"]`)
  }

  function toggleWidth(id) {
    commit(order, setWidth(saved.widths, id, isHalf(id) ? 'full' : 'half', defaultHalfSet.has(id) ? 'half' : 'full'))
    refocus(`[data-width="${CSS.escape(id)}"]`)
  }

  const custom = isCustomLayout(defaultIds, order, saved.widths)

  return (
    <div className={`${className} grid-cols-1 lg:grid-cols-2`}>
      {custom && (
        <div className="flex items-center justify-end gap-2 text-2xs text-muted lg:col-span-2">
          <span>Layout customised. Drag the ⠿ handle above any block, or use Half / Full to place two side by side.</span>
          <Button size="sm" variant="ghost" onClick={reset}>
            Reset layout
          </Button>
        </div>
      )}
      {order.map((id, index) => {
        const node = byId.get(id)
        if (!node) return null
        const label = labelOf(id)
        const half = isHalf(id)
        const dragging = dragId === id
        const markHere = over?.id === id && dragId !== id
        const [prevIcon, nextIcon] = half ? ['←', '→'] : ['↑', '↓']
        const [prevWord, nextWord] = half ? ['left', 'right'] : ['up', 'down']
        return (
          <div
            key={id}
            data-block={id}
            data-width-mode={half ? 'half' : 'full'}
            draggable={armed === id}
            onDragStart={(e) => {
              setDragId(id)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', id)
            }}
            onDragEnd={stopDragging}
            onDragOver={(e) => {
              if (!dragId) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              const after = dropAfter(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY, half)
              if (over?.id !== id || over.after !== after) setOver({ id, after })
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragId && over) commit(moveNextTo(order, dragId, over.id, over.after))
              stopDragging()
            }}
            className={`group/block relative min-w-0 transition-opacity duration-fast ${
              half ? '' : 'lg:col-span-2'
            } ${dragging ? 'opacity-40' : ''}`}
          >
            {/* Drop line: vertical beside a half-width block, horizontal above/below a full one. */}
            {markHere && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute z-30 rounded-full bg-accent ${
                  half
                    ? `inset-y-0 w-1 ${over.after ? '-right-2.5' : '-left-2.5'}`
                    : `inset-x-0 h-1 ${over.after ? '-bottom-2.5' : '-top-2.5'}`
                }`}
              />
            )}

            {/* Handle: sits in the gap above the block, so it never covers content. */}
            <div className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2 opacity-0 transition-opacity duration-fast group-focus-within/block:opacity-100 group-hover/block:opacity-100 [@media(hover:none)]:opacity-100">
              <div className="pointer-events-auto flex items-center overflow-hidden rounded-full border border-line-strong bg-field text-muted shadow-chip">
                <button
                  type="button"
                  aria-label={`Move ${label} ${prevWord}`}
                  data-move={`${id}|-1`}
                  disabled={index === 0}
                  onClick={() => step(id, -1)}
                  className={MOVE_BTN}
                >
                  {prevIcon}
                </button>
                <span
                  title="Drag to move"
                  aria-hidden="true"
                  onPointerDown={() => setArmed(id)}
                  onPointerUp={() => setArmed(null)}
                  className="cursor-grab border-x border-line px-2.5 py-0.5 text-2xs select-none hover:bg-sheen hover:text-ink active:cursor-grabbing"
                >
                  ⠿
                </span>
                <button
                  type="button"
                  aria-label={`Move ${label} ${nextWord}`}
                  data-move={`${id}|1`}
                  disabled={index === order.length - 1}
                  onClick={() => step(id, 1)}
                  className={MOVE_BTN}
                >
                  {nextIcon}
                </button>
                <button
                  type="button"
                  aria-label={half ? `Make ${label} full width` : `Make ${label} half width`}
                  aria-pressed={half}
                  title={half ? 'Back to full width' : 'Half width, so two can sit side by side'}
                  data-width={id}
                  onClick={() => toggleWidth(id)}
                  className={`${MOVE_BTN} border-l border-line font-semibold`}
                >
                  {half ? 'Full' : 'Half'}
                </button>
              </div>
            </div>

            {node}
          </div>
        )
      })}
    </div>
  )
}
