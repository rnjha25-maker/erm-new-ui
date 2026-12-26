/**
 * Orbiting-planet loader.
 *
 * A central "planet" with two satellites orbiting at different speeds and
 * opposite directions. Used as the app's loading indicator — in the global
 * overlay and inline where a small loader is needed.
 *
 * The box is square; `size` is its width/height in px (default 44). The centre
 * planet colour comes from the theme accent so it retints per theme/brand;
 * pass `tone` to override. The two satellites use neutral greys, matching the
 * reference design.
 *
 * Note: the component keeps its historical name so existing call sites don't
 * need to change.
 */
export default function ClaudeDots({ size = 44, tone = 'var(--color-accent)', className = '', label = 'Loading' }) {
  // Scale every part off the box size so the loader stays proportional.
  const center = Math.round(size * 0.22)
  const sat1 = Math.round(size * 0.16)
  const sat2 = Math.round(size * 0.12)
  const inset = Math.round(size * 0.17)

  const dot = (d, color) => ({
    content: '""',
    position: 'absolute',
    top: 0,
    left: '50%',
    width: d,
    height: d,
    marginLeft: -d / 2,
    borderRadius: '9999px',
    background: color,
  })

  return (
    <span
      role="status"
      aria-label={label}
      className={`relative inline-block ${className}`}
      style={{ width: size, height: size }}
    >
      {/* centre planet */}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 rounded-full"
        style={{
          width: center,
          height: center,
          marginLeft: -center / 2,
          marginTop: -center / 2,
          background: tone,
        }}
      />
      {/* outer orbiting satellite */}
      <span aria-hidden="true" className="animate-orbit-spin absolute inset-0">
        <span style={dot(sat1, 'var(--color-ink-dim, #888)')} />
      </span>
      {/* inner satellite — faster, reversed */}
      <span
        aria-hidden="true"
        className="animate-orbit-spin absolute"
        style={{ inset, animationDuration: '1.2s', animationDirection: 'reverse' }}
      >
        <span style={dot(sat2, 'var(--color-muted, #bbb)')} />
      </span>
    </span>
  )
}
