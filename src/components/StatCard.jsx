import { useCountUp } from '../hooks/useCountUp'
import { stagger } from '../lib/motion'

// Accent washes per tone. Keyed to theme tokens, never raw colour.
const TONES = {
  accent: { tint: 'bg-accent-soft', ink: 'text-accent' },
  secondary: { tint: 'bg-accent-2-soft', ink: 'text-accent-2' },
  info: { tint: 'bg-info-soft', ink: 'text-info' },
  warn: { tint: 'bg-warn-soft', ink: 'text-warn' },
}

export default function StatCard({
  value,
  label,
  delta,
  warn = false,
  tone = 'accent',
  Icon,
  index = 0,
  onClick,
}) {
  const { tint, ink } = TONES[tone] ?? TONES.accent

  // Counts up once the tile has finished sliding in. Writes straight to the
  // DOM node, so this doesn't re-render on every frame.
  const countRef = useCountUp(value, { delay: index * 60 + 140, duration: 700 })

  return (
    <div
      style={stagger(index, { step: 70 })}
      className={`glass animate-surface-in rounded-3xl px-5 py-4.5 transition-[translate,box-shadow] duration-fast ease-swift hover:lift ${
        onClick ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-accent/60' : ''
      }`}
      // Clickable cards behave as buttons: reachable by keyboard, Enter/Space opens.
      {...(onClick
        ? {
            role: 'button',
            tabIndex: 0,
            title: 'View details',
            onClick,
            onKeyDown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick(e)
              }
            },
          }
        : {})}
    >
      {Icon && (
        <span
          className={`mb-3 grid size-8.5 place-items-center rounded-md ${tint} ${ink} animate-pop`}
          style={stagger(index, { step: 70, base: 120 })}
        >
          <Icon className="size-4" />
        </span>
      )}

      {/* tabular-nums stops the width jittering while the value counts up.
          `value` is rendered as children so it's correct before the effect
          runs; useCountUp then animates textContent in place. */}
      <p ref={countRef} className="font-head text-4xl font-bold tracking-[-0.5px] tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted">{label}</p>

      {delta && (
        <p
          style={stagger(index, { step: 70, base: 260 })}
          className={`font-head animate-fade mt-2 text-xs font-semibold ${
            warn ? 'text-warn' : 'text-accent'
          }`}
        >
          {delta}
        </p>
      )}
    </div>
  )
}
