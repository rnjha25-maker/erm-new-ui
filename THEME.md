# Theming & Branding — Technical Reference

How KOMOREBI's visual theming works end to end: the two layers (personal theme
+ company brand), the files that drive them, how a theme is applied before first
paint, and how a company's single brand colour becomes the whole accent family.

For **who is allowed to change company branding** (roles & permissions), see
[`COMPANY_THEMING.md`](./COMPANY_THEMING.md). This file is the **how it works**
side.

---

## Two layers of "theme"

The UI is built from two independent layers that stack:

| Layer | What it controls | Scope | Where it lives |
|---|---|---|---|
| **Personal theme** | Light/dark palette (ground, surfaces, ink, default accent) | Just the signed-in user, their browser | `data-theme` on `<html>` + `localStorage` |
| **Company brand** | Only the accent family (`--color-accent` + 3 relatives) | Everyone in the company | `brandColor` on the company record → inline CSS vars on `<html>` |

Key idea: **the theme supplies the ground/surfaces/ink; the brand only overrides
the accent.** So a user can be in dark mode AND see their company's colour at the
same time — they don't conflict, they layer.

---

## Layer 1 — Personal theme

### The 5 themes (`src/lib/themes.js`)

Only ids + labels live in JS. Every actual colour (hex) lives in `index.css`
under `data-theme` selectors — no hex is duplicated in JavaScript.

| id | Label | Note |
|---|---|---|
| `orbit` | Komorebi | Warm paper · green (default light) |
| `orbit-dark` | Komorebi Dark | Inverted · green (default dark) |
| `cyber` | Cyber | Near-black · violet |
| `nocturne` | Nocturne | Deep navy · sky |
| `ember` | Ember | Sandstone · terracotta |

```js
export const DEFAULT_LIGHT = "orbit";
export const DEFAULT_DARK  = "orbit-dark";
export const STORAGE_KEY   = "orbit:theme";   // localStorage key
```

### How it's applied

1. **Before first paint** — an inline script in `index.html` reads
   `localStorage['orbit:theme']` (or the OS `prefers-color-scheme`) and sets
   `document.documentElement.dataset.theme`. This runs before React, so there's
   **no flash** of the default palette.

   ```js
   // index.html (inline, pre-paint)
   var ids = ['orbit','orbit-dark','cyber','nocturne','ember'];
   var stored = localStorage.getItem('orbit:theme');
   var dark = matchMedia('(prefers-color-scheme: dark)').matches;
   document.documentElement.dataset.theme =
     ids.indexOf(stored) > -1 ? stored : (dark ? 'orbit-dark' : 'orbit');
   ```

2. **At runtime** — `useTheme()` (`src/hooks/useTheme.js`) reads the current
   `data-theme`, and when the user picks a new theme it:
   - writes `data-theme` on `<html>` (CSS re-scopes instantly), and
   - persists the choice to `localStorage`.
   - While the user hasn't explicitly chosen, it follows OS light/dark changes.

   ```js
   const { theme, setTheme } = useTheme()
   setTheme('nocturne')   // guarded: only valid THEME_IDS are accepted
   ```

### Who can change it
**Every role.** It's a personal display preference (BRD §4.5). No permission
gate, no effect on anyone else or on company data.

---

## Layer 2 — Company brand colour

A company stores one hex in `brandColor`. The app derives the full accent family
from it and overlays it on top of whichever theme the user has chosen.

### The derivation (`src/lib/branding.js`)

A single brand hex becomes four CSS custom properties:

| CSS var | What it is | How it's derived |
|---|---|---|
| `--color-accent` | The brand colour itself | Nudged into a legible lightness |
| `--color-accent-strong` | Press / active variant | `L − 0.1` (darker) |
| `--color-accent-pale` | Faint tints, dots, rings | `L + 0.28` (lighter) |
| `--color-accent-2` | Gradient partner (brand mark) | Hue rotated ~40° in Oklab |

Notes on the maths:
- All mixing happens in **Oklab** (same space the built-in themes use), so a
  company's strong/pale variants relate to its accent like the built-in ones.
- **`ensureUsable()`** pulls the accent toward a lightness that clears **≥ 3:1
  WCAG contrast** against both the light ground (`#faf7f1`) and the dark ground
  (`#101410`). So a company that picks near-white or near-black still gets a
  readable accent instead of an invisible one. Hue/chroma are kept; only
  lightness moves, as far as needed.

```js
import { brandAccents, accentContrast } from './src/lib/branding'

brandAccents('#c026d3')
// → { '--color-accent': '#…', '--color-accent-strong': '#…',
//     '--color-accent-pale': '#…', '--color-accent-2': '#…' }

accentContrast('#c026d3')  // → { onLight: 4.1, onDark: 3.6 } (sanity check)
```

### How it's applied (`src/hooks/useBranding.js`)

`useBranding(session)` runs on session change:
1. `brandForSession(session)` resolves the hex — **company's own colour first,
   else its group's, else none** (§3.1 inheritance: a group can brand all its
   companies at once).
2. `brandAccents(hex)` derives the four vars.
3. They're set **inline on `<html>`** (overriding the theme's accent), and a
   `data-branded="true"` marker is added.
4. On sign-out, or for a company/group with no colour, the overrides are
   **removed** so the theme's own accent takes back over.

```js
// resolution order
session.scope.company?.brandColor || session.scope.group?.brandColor || null
```

Because only the accent vars are overridden, the active light/dark theme still
owns everything else.

### Who can change it
Gated by **Org-Hierarchy rights (`HIER_*`) + scope** — see `COMPANY_THEMING.md`.
Short version: Super Admin (any company), Group Admin (companies in their group),
Company Admin (their own company only). Everyone else only *sees* it.

---

## File map

| File | Role |
|---|---|
| `index.html` | Pre-paint inline script that sets `data-theme` (no FOUC) |
| `src/lib/themes.js` | Theme registry: ids, labels, defaults, `STORAGE_KEY` |
| `index.css` | The actual palettes — hex values under `data-theme` selectors |
| `src/hooks/useTheme.js` | Runtime read/write/persist of the personal theme |
| `src/lib/branding.js` | Oklab colour maths: brand hex → accent family (no React) |
| `src/hooks/useBranding.js` | Applies the company brand to `<html>` per session |
| `src/components/BrandMark.jsx` | Logo mark; gradient uses `--color-accent` → `--color-accent-2` |
| `COMPANY_THEMING.md` | Who is allowed to change company branding (roles) |

---

## Try it in the demo

Sign in as each and watch the sidebar/buttons/badges/logo retint (brand colour
overlaid on your chosen light/dark theme):

- `priya.nair@abcmfg.co.in` — company has **no** colour → inherits the group's blue
- `lakshmi.venkat@abcretail.co.in` — company sets its own **magenta**
- `jonas.richter@northwind.sg` — **sky blue**

Then flip your personal light/dark theme from the top-bar picker — the ground
changes, the brand accent stays.

---

## Adding a new theme

1. Add a `[data-theme="myid"] { … }` block in `index.css` (section 3) with the
   palette variables.
2. Add `{ id: "myid", label: "My Theme", note: "…" }` to `THEMES` in
   `src/lib/themes.js`.
3. Add the id to the `ids` array in the `index.html` pre-paint script (so it's
   honoured before first paint).

No JS hex anywhere — the CSS block is the single source of truth for colour.

---

## Current build status

- **Personal light/dark themes** — fully working for every role.
- **Company brand colour** — fully live; derived and applied across the UI.
- **Logo image upload** — records only a file name (no object storage in the
  demo), so the image itself doesn't render. The colour side of branding is
  fully functional.
