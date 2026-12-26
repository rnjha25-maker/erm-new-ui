/**
 * Render smoke test.
 *
 * The other verifiers prove the data and access rules are right. This one
 * proves the UI actually mounts: it server-renders the whole console as every
 * seeded user, then again on every screen that user can reach, and fails on
 * any thrown error. A build that compiles can still crash on first paint, so
 * parsing is not evidence of rendering.
 */
import { renderToString } from 'react-dom/server'
import App from '../../src/App.jsx'
import { ErmProvider } from '../../src/context/ErmContext.jsx'
import { buildSession } from '../../src/lib/access.js'
import { MODULES } from '../../src/lib/modules.js'
import { NAV_ITEMS, visibleNav } from '../../src/lib/navigation.js'
import { buildPermissions, buildRoles } from '../../src/lib/rram.js'
import seed from '../../src/db/seed.json' with { type: 'json' }

/* ------------------------------------------- minimal browser stubs for SSR */

const store = new Map()
const dataset = {}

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
globalThis.document = { documentElement: { dataset }, activeElement: null, body: {} }
globalThis.localStorage = globalThis.window.localStorage
globalThis.matchMedia = globalThis.window.matchMedia

const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() }
const problems = []

/* ------------------------------------------------------------------ render */

function render(label, element) {
  try {
    const html = renderToString(element)
    if (!html || html.length < 200) {
      problems.push(`${label}: rendered only ${html.length} chars`)
      return null
    }
    return html
  } catch (error) {
    const frame = (error.stack ?? '').split('\n').slice(1, 4).join(' | ')
    problems.push(`${label}: ${error.message.split('\n')[0]}\n      ${frame}`)
    return null
  }
}

// 1. The login screen, with no session at all.
const login = render('login screen', <ErmProvider><App /></ErmProvider>)
if (login && !login.includes('KOMOREBI')) problems.push('login screen is missing the wordmark')

// 2. The console, mounted as every seeded user on their default view.
console.log('role'.padEnd(15) + 'user'.padEnd(20) + 'screens'.padEnd(9) + 'default render')
console.log('-'.repeat(72))

for (const user of db.users) {
  const session = buildSession(db, user.id)
  const screens = visibleNav(session).reduce((n, s) => n + countIds(s.items), 0)

  const html = render(
    `${session.role.code} / default`,
    <ErmProvider initialUserId={user.id}><App /></ErmProvider>,
  )

  console.log(
    session.role.code.padEnd(15) +
      user.name.slice(0, 19).padEnd(20) +
      String(screens).padEnd(9) +
      (html ? `ok (${(html.length / 1024).toFixed(0)} KB)` : 'FAILED'),
  )
}

function countIds(items) {
  return items.reduce(
    (n, i) => n + (i.id && !i.unreachable ? 1 : 0) + countIds(i.children ?? []),
    0,
  )
}

/* -------------------------------- 3. every screen, as a user who can reach it */

console.log('\nevery reachable screen, rendered once:\n')

const CUSTOM = ['dashboard', 'roles', 'permissions', 'user-rights', 'approvals',
  'notifications', 'reports', 'licensing', 'system-config', 'category-management', 'data-entry', 'audit', 'access-hierarchy']
const allScreens = [...new Set([...NAV_ITEMS.map((i) => i.id)])]

let renders = 0
const unreachable = []

for (const screen of allScreens) {
  const item = NAV_ITEMS.find((i) => i.id === screen)

  // Every distinct role whose session can reach this screen, not just the
  // first — a screen can render fine for an admin and crash for a role whose
  // scope narrows a collection to nothing.
  const seen = new Set()
  const reachers = db.users.filter((u) => {
    const s = buildSession(db, u.id)
    if (item.permission && !s.permissions.has(item.permission)) return false
    if (seen.has(s.role.code)) return false
    seen.add(s.role.code)
    return true
  })

  if (reachers.length === 0) {
    unreachable.push(screen)
    problems.push(`no seeded user can reach '${screen}'`)
    continue
  }

  const failures = []
  for (const user of reachers) {
    const role = buildSession(db, user.id).role.code
    const html = render(
      `${screen} as ${role}`,
      <ErmProvider initialUserId={user.id}><Screen screen={screen} /></ErmProvider>,
    )
    if (html) renders += 1
    else failures.push(role)
  }

  const kind = MODULES[screen] ? 'module' : CUSTOM.includes(screen) ? 'custom' : '?'
  console.log(
    `  ${screen.padEnd(22)} ${kind.padEnd(7)} ${String(reachers.length).padStart(2)} role(s)  ` +
      (failures.length === 0 ? 'ok' : `FAILED for ${failures.join(', ')}`),
  )
}

/** Mounts one screen inside the real shell by pre-selecting it. */
function Screen({ screen }) {
  return <App initialView={screen} />
}

console.log('\n' + '-'.repeat(72))
console.log(`${allScreens.length} screens x reachable roles = ${renders} successful renders`)

if (problems.length) {
  console.log(`\n${problems.length} PROBLEM(S):`)
  problems.forEach((p) => console.log('  -', p))
  process.exit(1)
}
console.log('Every screen renders for every role with no thrown errors.')
