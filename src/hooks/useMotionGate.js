import { useEffect } from 'react'

/**
 * Marks <html data-motion="running"> while an entrance is in flight, then
 * flips it to "settled".
 *
 * index.css uses that flag to suspend the frosted-surface backdrop blur for
 * the duration. Blur raster is the dominant cost of these transitions — the
 * main thread is essentially idle through them — so gating it is what makes
 * the motion smooth rather than any change to the animations themselves.
 *
 * @param deps      changing any of these restarts the gate (e.g. the view id)
 * @param duration  how long the choreography runs, in ms
 */
export function useMotionGate(deps, duration = 1150) {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.motion = 'running'

    const timer = window.setTimeout(() => {
      root.dataset.motion = 'settled'
    }, duration)

    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, duration])
}
