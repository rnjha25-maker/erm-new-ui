import { useEffect } from 'react'
import { BRAND_VARS, brandAccents, brandForSession } from '../lib/branding'

/**
 * Applies the signed-in user's company brand across the UI.
 *
 * The whole interface keys off the accent family (`--color-accent` and its
 * relatives), so a company brand is applied by setting those four custom
 * properties inline on <html>. That layers over the active light/dark theme:
 * the theme block still supplies the ground, surfaces and ink, and only the
 * accent family is overridden. Personal theme and company brand therefore
 * coexist — a user can be in dark mode *and* see their company's colour.
 *
 * The brand is scoped to the session. On sign-out, or for a user whose
 * company (and group) set no colour, the inline overrides are removed and the
 * theme's own accent takes back over.
 *
 * `brandForSession` walks the §3.1 chain — company colour first, then the
 * group's — so a group can brand all its companies at once.
 */
export function useBranding(session) {
  useEffect(() => {
    const root = document.documentElement
    const accents = brandAccents(brandForSession(session))

    if (!accents) {
      // No brand in scope: clear any override from a previous session so the
      // theme's built-in accent shows through.
      for (const name of BRAND_VARS) root.style.removeProperty(name)
      root.removeAttribute('data-branded')
      return
    }

    for (const [name, value] of Object.entries(accents)) {
      root.style.setProperty(name, value)
    }
    // A marker so the brand mark / shadows can opt out of brand tinting if
    // they ever need to, and so the state is inspectable.
    root.setAttribute('data-branded', 'true')

    return () => {
      for (const name of BRAND_VARS) root.style.removeProperty(name)
      root.removeAttribute('data-branded')
    }
  }, [session])
}
