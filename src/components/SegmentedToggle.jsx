/**
 * Small segmented control for switching a panel between two or three views.
 *
 * Sits in a Panel's `action` slot. Options are `{ id, label }`.
 */
export default function SegmentedToggle({ value, onChange, options, label }) {
  return (
    <span
      role="group"
      aria-label={label}
      className="flex shrink-0 overflow-hidden rounded-lg border border-line-strong"
    >
      {options.map((option) => {
        const active = value === option.id

        return (
          <button
            key={String(option.id)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`font-head px-3 py-1.5 text-2xs font-semibold whitespace-nowrap transition-colors duration-fast ${
              active ? 'bg-brand text-white' : 'text-muted hover:bg-sheen hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </span>
  )
}
