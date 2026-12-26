/**
 * Small status / category pill.
 *
 * Tones map to the semantic palette rather than raw colour, so badges
 * retint with the theme.
 */

const TONES = {
  accent: 'bg-accent-tint text-accent-strong',
  secondary: 'bg-accent-2-soft text-accent-2',
  info: 'bg-info-soft text-info',
  warn: 'bg-warn-soft text-warn',
  neutral: 'bg-ink-faint text-muted',
}

/**
 * Status strings used across the seed data, mapped to a tone.
 * Anything unrecognised falls back to neutral.
 */
const STATUS_TONES = {
  Active: 'accent',
  Closed: 'accent',
  Onboarding: 'info',
  Monitoring: 'info',
  Mitigating: 'secondary',
  Planned: 'secondary',
  Open: 'warn',
  Suspended: 'warn',
  Inactive: 'neutral',
}

export function statusTone(status) {
  return STATUS_TONES[status] ?? 'neutral'
}

/** Risk categories get a stable tone so the same category reads alike. */
const CATEGORY_TONES = {
  Strategic: 'info',
  Operational: 'accent',
  Financial: 'secondary',
  Compliance: 'warn',
  'Cyber & IT': 'info',
  Reputational: 'secondary',
  ESG: 'accent',
}

export function categoryTone(category) {
  return CATEGORY_TONES[category] ?? 'neutral'
}

export default function Badge({ children, tone = 'neutral', Icon, className = '' }) {
  return (
    <span
      className={`font-head inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold whitespace-nowrap ${
        TONES[tone] ?? TONES.neutral
      } ${className}`}
    >
      {Icon && <Icon className="size-3" />}
      {children}
    </span>
  )
}

/** A dot + label, for dense permission matrices where a pill is too heavy. */
export function Dot({ tone = 'neutral', className = '' }) {
  const DOT_TONES = {
    accent: 'bg-accent',
    secondary: 'bg-accent-2',
    info: 'bg-info',
    warn: 'bg-warn',
    pale: 'bg-accent-pale',
    neutral: 'bg-ink-dim',
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-block size-1.75 shrink-0 rounded-full ${
        DOT_TONES[tone] ?? DOT_TONES.neutral
      } ${className}`}
    />
  )
}
