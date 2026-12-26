/**
 * Theme registry.
 *
 * Only ids and labels live here — every colour stays in index.css. The picker
 * renders its swatches by setting `data-theme` on a nested element, which
 * re-scopes the CSS variables, so no hex value is ever duplicated in JS.
 *
 * To add a theme: add a block in index.css section 3, then add its id here.
 */
export const THEMES = [
  // Ids are internal and stay as-is — they're baked into the pre-paint script
  // in index.html, the `data-theme` selectors in index.css and the key already
  // in users' local storage. Only these labels are user-facing.
  // Only four themes are offered: the first two (Komorebi light / dark) and
  // the last two (Midnight / Ember). `cyber` and `nocturne` were removed from
  // the picker; any stored id falls back to a default via THEME_IDS below.
  { id: "orbit", label: "Komorebi", note: "Warm paper · green" },
  { id: "orbit-dark", label: "Komorebi Dark", note: "Inverted · green" },
  { id: "midnight", label: "Midnight", note: "Blue-black · electric blue" },
  { id: "ember", label: "Ember", note: "Sandstone · terracotta" },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export const DEFAULT_LIGHT = "orbit";
export const DEFAULT_DARK = "orbit-dark";

/** Must match the key used by the inline bootstrap script in index.html. */
export const STORAGE_KEY = "orbit:theme";
