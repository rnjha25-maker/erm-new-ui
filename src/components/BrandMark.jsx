/**
 * The KOMOREBI logo mark — "komorebi" is sunlight filtering through leaves,
 * so the glyph is a sun disc behind a leaf, with light breaking through below.
 *
 * Inlined as JSX rather than loaded from /public so it can be tinted: the box
 * gradient runs from the live `--color-accent` to `--color-accent-2`, which
 * are the per-company brand colours set by useBranding. An <img> can't inherit
 * those, so the mark would be stuck on the default palette — inlining is what
 * lets the logo retint per company along with everything else.
 *
 * The same artwork ships as /public/favicon.svg (colours baked in) for the
 * browser tab, where no stylesheet is available.
 */
import { useId } from 'react'

export default function BrandMark({ className = '' }) {
  // The gradient needs a document-unique id — several marks render at once
  // (sidebar, login hero), and reusing one id makes the browser resolve every
  // `url(#...)` to the first definition, which is a subtle cross-instance bug.
  const gradientId = useId()

  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`size-8 shrink-0 rounded-md shadow-mark ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" />
          <stop offset="1" stopColor="var(--color-accent-2)" />
        </linearGradient>
      </defs>

      {/* Rounded tile, brand gradient */}
      <rect width="48" height="48" rx="13" fill={`url(#${gradientId})`} />

      {/* Sun disc */}
      <circle cx="24" cy="25" r="9.5" fill="#fff" fillOpacity="0.92" />

      {/* A single leaf blade filtering across the disc */}
      <path
        fill={`url(#${gradientId})`}
        d="M24 7c5.4 3.1 8.2 7.6 8.2 13.2 0 1.9-.4 3.7-1.1 5.3C27.6 23.8 25.2 20 24 15.3 22.8 20 20.4 23.8 16.9 25.5c-.7-1.6-1.1-3.4-1.1-5.3C15.8 14.6 18.6 10.1 24 7z"
      />

      {/* Light rays breaking through at the base */}
      <g stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeOpacity="0.85">
        <path d="M17 36l-2.2 3.4" />
        <path d="M24 37.5v4" />
        <path d="M31 36l2.2 3.4" />
      </g>
    </svg>
  )
}
