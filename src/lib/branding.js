/**
 * Per-company branding — BRD §3.2.1 (company logo) and §8.3.1 ("logo and
 * colours from the Company configuration").
 *
 * A company stores one brand hex. The whole UI already keys off a small accent
 * family (`--color-accent` and three relatives), so rather than restyle
 * anything we derive that family from the brand colour and set it as inline
 * custom properties on <html>. That layers over the active light/dark theme:
 * the theme still supplies the ground, surfaces and ink, and only the accent
 * family is replaced.
 *
 * Everything is derived in Oklab, the same space the themes use for their own
 * mixes, so a company's "strong" and "pale" variants relate to its accent the
 * way the built-in ones do.
 *
 * No React here, so the maths can be checked on its own.
 */

/* --------------------------------------------------------------- colour maths */

const srgbToLinear = (c) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const linearToSrgb = (c) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

/** "#rrggbb" (or "#rgb") to linear-light RGB in 0..1. Null if unparseable. */
function hexToLinear(hex) {
  const parsed = parseHex(hex);
  if (!parsed) return null;
  return parsed.map((c) => srgbToLinear(c / 255));
}

function parseHex(hex) {
  if (typeof hex !== "string") return null;
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function linearToHex(linear) {
  return (
    "#" +
    linear
      .map((c) => {
        const v = Math.round(Math.min(1, Math.max(0, linearToSrgb(c))) * 255);
        return v.toString(16).padStart(2, "0");
      })
      .join("")
  );
}

/* linear sRGB <-> Oklab (Ottosson) */
const cbrt = Math.cbrt;

function toOklab([r, g, b]) {
  const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toLinear([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Nudge an Oklab colour's lightness, holding its hue and chroma. */
function withLightness([, A, B], L) {
  return toLinear([L, A, B]);
}

/* ------------------------------------------------------------- WCAG contrast */

const wcagLum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function contrast(linA, linB) {
  const a = wcagLum(linA);
  const b = wcagLum(linB);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Reference grounds the accent must stand against, light theme and dark. */
const LIGHT_GROUND = hexToLinear("#faf7f1");
const DARK_GROUND = hexToLinear("#101410");

/**
 * Pull an accent toward whichever lightness clears 3:1 (large-text / UI AA)
 * against both grounds, so a company that picks near-white or near-black still
 * gets a usable accent rather than an invisible one. Hue and chroma are kept;
 * only lightness moves, and only as far as needed.
 */
function ensureUsable(oklab) {
  let [L, A, B] = oklab;

  for (let i = 0; i < 24; i += 1) {
    const lin = toLinear([L, A, B]);
    const okLight = contrast(lin, LIGHT_GROUND) >= 3;
    const okDark = contrast(lin, DARK_GROUND) >= 3;
    if (okLight && okDark) break;

    // Too light to read on paper -> darken; too dark to read on the dark
    // canvas -> lighten. If pinned between the two, favour the light theme,
    // which is the default.
    if (!okLight) L -= 0.03;
    else if (!okDark) L += 0.03;
    L = Math.min(0.85, Math.max(0.35, L));
  }

  return [L, A, B];
}

/* ---------------------------------------------------------------- public API */

/** The custom properties a brand hex overrides. Keep in sync with index.css. */
export const BRAND_VARS = [
  "--color-accent",
  "--color-accent-strong",
  "--color-accent-pale",
  "--color-accent-2",
];

/**
 * Derive the accent family from a company brand hex.
 *
 * Returns a `{ cssVar: hex }` map ready to set on an element's style, or null
 * if the hex is unparseable (caller then leaves the theme's own accent).
 *
 *   accent         the brand colour, nudged into a legible lightness
 *   accent-strong  a darker press/active variant
 *   accent-pale    a light tint for faint dots and rings
 *   accent-2       the gradient partner, hue-rotated for a two-tone brand mark
 */
export function brandAccents(hex) {
  const linear = hexToLinear(hex);
  if (!linear) return null;

  const base = ensureUsable(toOklab(linear));
  const [L, A, B] = base;

  // accent-2: rotate the hue in the a/b plane so the gradient has two notes
  // rather than a flat wash. ~40 degrees reads as a related-but-distinct hue.
  const angle = (40 * Math.PI) / 180;
  const a2A = A * Math.cos(angle) - B * Math.sin(angle);
  const a2B = A * Math.sin(angle) + B * Math.cos(angle);

  return {
    "--color-accent": linearToHex(toLinear(base)),
    "--color-accent-strong": linearToHex(
      withLightness(base, Math.max(0.3, L - 0.1)),
    ),
    "--color-accent-pale": linearToHex(
      withLightness(base, Math.min(0.92, L + 0.28)),
    ),
    "--color-accent-2": linearToHex(
      toLinear([Math.min(0.82, L + 0.06), a2A, a2B]),
    ),
  };
}

/** Contrast of a derived accent against both reference grounds, for checks. */
export function accentContrast(hex) {
  const linear = hexToLinear(hex);
  if (!linear) return null;

  const accent = toLinear(ensureUsable(toOklab(linear)));
  return {
    onLight: contrast(accent, LIGHT_GROUND),
    onDark: contrast(accent, DARK_GROUND),
  };
}

/**
 * Resolve the brand hex that applies to a session, walking up the hierarchy:
 * a company's own brand wins, else its group company's, else none.
 *
 * Branding is inherited the way §3.1 containment works — a company with no
 * brand of its own shows its group's, so a group can brand all its companies
 * at once by setting the colour once at L1.
 */
export function brandForSession(session) {
  // Company-wise brand colour is DISABLED: the UI uses the selected theme's
  // own accent everywhere, regardless of the company/group brand. Returning
  // null here switches it off in one place — useBranding clears the accent
  // override, and the TopBar / ThemePicker brand note disappear too.
  //
  // To restore per-company branding, return:
  //   session?.scope.company?.brandColor || session?.scope.group?.brandColor || null
  return null;
}
