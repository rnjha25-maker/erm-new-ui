import { useEffect, useRef, useState } from 'react'

/**
 * True once the element has come within `rootMargin` of the viewport, and stays
 * true afterwards. Heavy content (charts, long tables) waits for this instead of
 * mounting on first paint. Without IntersectionObserver (old browsers, test
 * runners) it is true at once, so nothing is ever withheld.
 *
 *   const [ref, seen] = useSeen()
 *   <div ref={ref}>{seen ? <Heavy /> : null}</div>
 */
export function useSeen(rootMargin = '300px') {
  const ref = useRef(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen) return undefined
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, rootMargin])
  return [ref, seen]
}
