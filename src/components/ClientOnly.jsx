import { useEffect, useState } from 'react'

/**
 * Renders its children only once mounted in the browser.
 *
 * Recharts measures the DOM and draws its SVG in a post-mount effect, so it
 * produces nothing during server-side rendering (where the app's render smoke
 * test runs). This gate shows a lightweight `fallback` on the server and first
 * paint — real text, so the page still has content — then swaps to the chart
 * once the component has mounted client-side.
 */
export default function ClientOnly({ fallback = null, children }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // Swap in after two animation frames, so the browser has completed layout
    // and the container has a real width/height before a chart library
    // (Recharts) measures it. Measuring a zero-width container is what makes
    // charts collapse into a corner.
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setMounted(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [])

  return mounted ? children : fallback
}
