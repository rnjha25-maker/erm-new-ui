import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Horizontal swipe area for wide tables.
 *
 * - Touch: native swipe (the container just scrolls).
 * - Mouse: click and drag the table sideways.
 * - Arrow buttons appear on the side that still has more columns, and step the
 *   view by most of its width. Arrow keys work when the area is focused.
 * - Edge fades show there is more to see.
 */
const DRAG_THRESHOLD = 5 // px of movement before a press counts as a drag

export default function SwipeScroll({ children, className = '' }) {
  const ref = useRef(null)
  const drag = useRef({ active: false, moved: false, startX: 0, startScroll: 0 })
  const [edges, setEdges] = useState({ left: false, right: false })
  const [dragging, setDragging] = useState(false)

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    setEdges({
      left: el.scrollLeft > 2,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
    })
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    measure()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    if (el.firstElementChild) ro?.observe(el.firstElementChild)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  function onPointerDown(e) {
    // Touch and pen already swipe natively; only mouse needs drag handling.
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    if (e.target.closest('button, a, input, select, textarea, [draggable="true"]')) return
    const el = ref.current
    drag.current = { active: true, moved: false, startX: e.clientX, startScroll: el.scrollLeft }

    function onMove(ev) {
      const d = drag.current
      if (!d.active) return
      const dx = ev.clientX - d.startX
      if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD) return
      if (!d.moved) {
        d.moved = true
        setDragging(true)
      }
      el.scrollLeft = d.startScroll - dx
    }
    function onUp() {
      drag.current.active = false
      setDragging(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  // A drag that ends over a row must not also fire that row's click.
  function onClickCapture(e) {
    if (drag.current.moved) {
      e.stopPropagation()
      e.preventDefault()
      drag.current.moved = false
    }
  }

  function step(direction) {
    const el = ref.current
    el?.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.8), behavior: 'smooth' })
  }

  function onKeyDown(e) {
    if (e.target !== ref.current) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      step(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      step(-1)
    }
  }

  const arrow =
    'absolute top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-field text-ink shadow-chip transition-colors duration-fast hover:border-accent/40 hover:bg-accent-faint'

  return (
    <div className={`relative ${className}`}>
      {edges.left && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-8 bg-gradient-to-r from-field/80 to-transparent"
          />
          <button type="button" aria-label="Scroll table left" onClick={() => step(-1)} className={`${arrow} left-1`}>
            ‹
          </button>
        </>
      )}
      <div
        ref={ref}
        tabIndex={0}
        role="region"
        aria-label="Scrollable table. Swipe, drag or use the arrow keys to see more columns."
        onScroll={measure}
        onPointerDown={onPointerDown}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
        className={`overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-accent/50 ${
          edges.left || edges.right ? (dragging ? 'cursor-grabbing select-none' : 'cursor-grab') : ''
        }`}
      >
        {children}
      </div>
      {edges.right && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-8 bg-gradient-to-l from-field/80 to-transparent"
          />
          <button type="button" aria-label="Scroll table right" onClick={() => step(1)} className={`${arrow} right-1`}>
            ›
          </button>
        </>
      )}
    </div>
  )
}
