import { stagger } from '../lib/motion'
import { useSeen } from '../hooks/useSeen'

/**
 * Frosted card with a hairline-separated header.
 * `index` positions it within the page's entrance stagger.
 */
export default function Panel({
  title,
  hint,
  action,
  titleAddon,
  children,
  index = 0,
    bodyClassName = '',
  className = '',
  lazy = false,
  lazyHeight = 160,
}) {
  // `lazy` holds the body back until the panel is near the screen. The header
  // renders at once and the body keeps a minimum height, so the page doesn't
  // jump as panels fill in.
  const [bodyRef, seen] = useSeen()
  return (
    <section
      style={stagger(index, { step: 70, base: 120 })}
      className={`glass animate-surface-in overflow-hidden rounded-4xl ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-5 py-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {/* Optional control placed beside the title (e.g. a search box). It
            takes the free space, which pushes the hint and action to the right. */}
        {titleAddon && <div className="min-w-0 flex-1">{titleAddon}</div>}
        {hint && <span className="text-xs text-muted">{hint}</span>}
        {action}
      </div>

      <div
        ref={lazy ? bodyRef : undefined}
        className={`p-5 ${bodyClassName}`}
        style={lazy && !seen ? { minHeight: lazyHeight } : undefined}
      >
        {!lazy || seen ? children : null}
      </div>
    </section>
  )
}
