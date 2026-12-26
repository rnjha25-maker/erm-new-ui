import { useEffect, useRef, useState } from 'react'
import { stagger } from '../lib/motion'
import { THEMES } from '../lib/themes'
import { CheckIcon, PaletteIcon } from './icons'

export default function ThemePicker({ theme, onChange, brand = null }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return

    const onPointerDown = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const active = THEMES.find((t) => t.id === theme)

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Change theme (current: ${active?.label ?? theme})`}
        className="grid size-9.5 place-items-center rounded-md border border-glass-border bg-sheen transition-[scale,background-color] duration-fast ease-spring hover:scale-105 active:scale-95"
      >
        <PaletteIcon className="size-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme"
          className="floating animate-rise-sm absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl p-1.5"
        >
          {THEMES.map((item, i) => {
            const isActive = item.id === theme

            return (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => {
                  onChange(item.id)
                  setOpen(false)
                }}
                style={stagger(i, { step: 35 })}
                className={`animate-slide-in flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors duration-fast ${
                  isActive ? 'bg-accent-tint' : 'hover:bg-sheen'
                }`}
              >
                {/* data-theme re-scopes the CSS variables, so each swatch shows
                    its own palette without duplicating any colour in JS. */}
                <span
                  data-theme={item.id}
                  aria-hidden="true"
                  className="flex shrink-0 items-center gap-0.5 rounded-full bg-(--canvas-base) p-1 ring-1 ring-line-strong"
                >
                  <span className="size-2.5 rounded-full bg-accent" />
                  <span className="size-2.5 rounded-full bg-accent-2" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">{item.label}</span>
                  <span className="block truncate text-xs text-muted">{item.note}</span>
                </span>

                {isActive && <CheckIcon className="size-3.5 shrink-0 text-accent" />}
              </button>
            )
          })}

          {/* The accent in every swatch above is the live company brand, so
              the picker already previews it. This note says why light/dark is
              a personal choice while the colour comes from the company. */}
          {brand && (
            <p className="mt-1 flex items-center gap-2 border-t border-line px-2.5 pt-2 pb-1 text-2xs text-muted">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full border border-line-strong"
                style={{ backgroundColor: brand.color }}
              />
              <span className="min-w-0">
                Accent is <span className="font-semibold text-ink">{brand.name}</span>'s
                brand colour. Light or dark is yours to choose.
              </span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
