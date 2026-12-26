/**
 * Shared motion helpers.
 *
 * Entrance animations are declared in CSS (`animate-rise`, `animate-fade`…);
 * these helpers only supply the per-item delay that turns a group of them
 * into a stagger.
 */

/** Delay for the nth item in a staggered group. */
export function stagger(index, { step = 55, base = 0 } = {}) {
  return { animationDelay: `${base + index * step}ms` }
}

/** True when the user has asked for reduced motion. */
export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
