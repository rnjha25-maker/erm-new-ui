/**
 * Login screen assertions.
 *
 * Guards the two things that were wrong on the sign-in screen and are easy to
 * reintroduce:
 *
 *   1. `items-center` directly on the `overflow-y-auto` column clipped the top
 *      of the card when it outgrew the viewport, and the clipped part could
 *      not be scrolled to. Centering has to happen on a `min-h-full` wrapper
 *      inside the scroll container instead.
 *   2. The brand copy described "three admin levels", which stopped being
 *      true when the hierarchy became the BRD's six.
 */
import { renderToString } from 'react-dom/server'
import LoginCard from '../../src/components/LoginCard.jsx'
import { ErmProvider } from '../../src/context/ErmContext.jsx'
import { LEVELS } from '../../src/lib/hierarchy.js'

const store = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  setTimeout: () => 0,
  clearTimeout() {},
  addEventListener() {},
  removeEventListener() {},
}
globalThis.document = { documentElement: { dataset: {} }, activeElement: null, body: {} }
globalThis.localStorage = globalThis.window.localStorage
globalThis.matchMedia = globalThis.window.matchMedia

const problems = []
const html = renderToString(
  <ErmProvider>
    <LoginCard theme="orbit" onThemeChange={() => {}} />
  </ErmProvider>,
)

/* ----------------------------------------- 1. the scroll-clipping structure */

// The scroll container itself must not centre its children.
const main = html.match(/<main class="([^"]*)"/)?.[1] ?? ''
if (!main) problems.push('no <main> found on the login screen')
if (main.includes('items-center')) {
  problems.push(
    'the <main> scroll column centres its children again — this clips the top ' +
      'of an over-tall card and makes it unreachable',
  )
}
if (!main.includes('md:overflow-y-auto')) {
  problems.push('<main> is no longer its own scroll container')
}

// Centering must live on an inner wrapper that can grow past full height.
const wrapper = html.match(/<main[^>]*>\s*<div class="([^"]*)"/)?.[1] ?? ''
if (!wrapper.includes('min-h-full') || !wrapper.includes('items-center')) {
  problems.push(
    `the wrapper inside <main> must carry both min-h-full and items-center, got "${wrapper}"`,
  )
}

/**
 * The subtle one. `min-h-full` overrides a flex item's `min-height: auto`,
 * which is the only thing preventing `flex-shrink` from pinning the item to
 * exactly 100% of the container. A pinned wrapper cannot grow for a tall
 * card, so the card overflows and its top is clipped again — the same bug,
 * reintroduced by a combination that reads as harmless.
 */
if (main.includes('flex') && wrapper.includes('flex-1') && wrapper.includes('min-h-full')) {
  problems.push(
    '<main> is a flex container and its wrapper combines flex-1 with min-h-full — ' +
      'flex-shrink will pin the wrapper to 100% height and clip a tall card',
  )
}
if (wrapper.includes('flex-1')) {
  problems.push('the centring wrapper must not be flex-1; it has to be free to grow')
}

/* ------------------------------------------------- 2. copy matches the model */

if (/three admin levels/i.test(html)) {
  problems.push('brand copy still claims "three admin levels"')
}
if (!/six-level/i.test(html)) {
  problems.push('brand copy does not mention the six-level hierarchy')
}

// All six §3.1 levels should be listed, with their L1..L6 markers.
for (const level of LEVELS) {
  if (!html.includes(level.title)) problems.push(`level "${level.title}" missing from the panel`)
  if (!html.includes(`>${level.id}<`)) problems.push(`level marker ${level.id} missing`)
}

/* ------------------------------------------------------ 3. basic brand sanity */

if (!html.includes('KOMOREBI')) problems.push('wordmark missing')
if (!html.includes('&#174;') && !html.includes('®')) problems.push('registered mark missing')

const featured = (html.match(/OR PICK AN ACCESS LEVEL/g) ?? []).length
if (featured !== 1) problems.push(`expected one quick-pick divider, found ${featured}`)

console.log(`login screen rendered: ${(html.length / 1024).toFixed(0)} KB`)
console.log(`main classes: ${main}`)
console.log(`levels listed: ${LEVELS.map((l) => l.id).join(' ')}`)

if (problems.length) {
  console.log(`\n${problems.length} PROBLEM(S):`)
  problems.forEach((p) => console.log('  -', p))
  process.exit(1)
}
console.log('\nLogin screen structure and copy are correct.')
