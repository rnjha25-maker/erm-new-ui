/**
 * The app's button shapes. Kept in one place so every screen's primary,
 * secondary and destructive actions stay identical.
 *
 *   primary  gradient brand fill — one per screen
 *   ghost    hairline on a sheen wash — toolbar and form actions
 *   danger   warn-tinted, for deletes
 *   subtle   borderless, for row-level icon actions
 */

const VARIANTS = {
  primary:
    'bg-brand text-white shadow-chip hover:brightness-105 disabled:shadow-none',
  ghost:
    'border border-line-strong bg-sheen text-ink hover:border-accent/40 hover:bg-accent-faint',
  danger: 'border border-warn/35 bg-warn-soft text-warn hover:bg-warn/20',
  subtle: 'text-muted hover:bg-sheen hover:text-ink',
}

const SIZES = {
  sm: 'gap-1.5 rounded-lg px-2.5 py-1.5 text-2xs',
  md: 'gap-2 rounded-lg px-4 py-2.5 text-sm',
  icon: 'grid size-8 place-items-center rounded-lg',
}

export default function Button({
  variant = 'ghost',
  size = 'md',
  Icon,
  children,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`font-head inline-flex items-center justify-center font-semibold transition-[filter,scale,background-color,border-color,color] duration-fast ease-spring hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100 ${
        VARIANTS[variant] ?? VARIANTS.ghost
      } ${SIZES[size] ?? SIZES.md} ${className}`}
      {...props}
    >
      {Icon && <Icon className={size === 'md' ? 'size-3.5' : 'size-3.5'} />}
      {children}
    </button>
  )
}
