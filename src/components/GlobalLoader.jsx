import { useEffect, useRef, useState } from 'react'
import { onLoadingChange } from '../api'
import ClaudeDots from './ClaudeDots'

/**
 * App-wide loading overlay.
 *
 * Subscribes to the API client's in-flight signal (onLoadingChange) and shows
 * a single fixed overlay while ANY request is running, so no call site needs
 * its own spinner. A short show-delay avoids a flash on very fast calls, and a
 * brief minimum visible time avoids a flicker when a call resolves instantly.
 */
export default function GlobalLoader() {
  const [visible, setVisible] = useState(false)
  const showTimer = useRef(null)
  const shownAt = useRef(0)
  const hideTimer = useRef(null)

  useEffect(() => {
    const SHOW_DELAY = 120 // don't flash for sub-120ms calls
    const MIN_VISIBLE = 350 // once shown, keep it up at least this long

    const clearTimers = () => {
      if (showTimer.current) clearTimeout(showTimer.current)
      if (hideTimer.current) clearTimeout(hideTimer.current)
      showTimer.current = null
      hideTimer.current = null
    }

    const unsubscribe = onLoadingChange((busy) => {
      if (busy) {
        if (hideTimer.current) {
          clearTimeout(hideTimer.current)
          hideTimer.current = null
        }
        if (!visible && !showTimer.current) {
          showTimer.current = setTimeout(() => {
            showTimer.current = null
            shownAt.current = Date.now()
            setVisible(true)
          }, SHOW_DELAY)
        }
      } else {
        // Idle: cancel a pending show, or schedule a hide respecting MIN_VISIBLE.
        if (showTimer.current) {
          clearTimeout(showTimer.current)
          showTimer.current = null
        }
        if (visible && !hideTimer.current) {
          const elapsed = Date.now() - shownAt.current
          const wait = Math.max(0, MIN_VISIBLE - elapsed)
          hideTimer.current = setTimeout(() => {
            hideTimer.current = null
            setVisible(false)
          }, wait)
        }
      }
    })

    return () => {
      clearTimers()
      unsubscribe()
    }
  }, [visible])

  if (!visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="animate-fade fixed inset-0 z-[100] grid place-items-center bg-ink/5 backdrop-blur-md"
    >
      <ClaudeDots size={48} />
    </div>
  )
}
