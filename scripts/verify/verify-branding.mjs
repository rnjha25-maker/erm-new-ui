/**
 * Branding checks.
 *
 *   - every seeded brand hex derives a full, parseable accent family
 *   - the derived accent clears 3:1 (large-text / UI AA) against both the
 *     light and the dark ground, so a company colour is never invisible
 *   - brandForSession inherits the group colour when a company sets none
 */
import { readFileSync } from 'node:fs'
import { BRAND_VARS, accentContrast, brandAccents, brandForSession } from '../../src/lib/branding.js'
import { buildSession } from '../../src/lib/access.js'
import { buildPermissions, buildRoles } from '../../src/lib/rram.js'

const seed = JSON.parse(readFileSync(new URL('../../src/db/seed.json', import.meta.url), 'utf8'))
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() }

const problems = []
const HEX = /^#[0-9a-f]{6}$/i

// Collect every brand colour actually seeded.
const seeded = [
  ...db.groupCompanies.map((g) => ({ name: g.name, hex: g.brandColor })),
  ...db.companies.map((c) => ({ name: c.name, hex: c.brandColor })),
].filter((row) => row.hex)

console.log('seeded brand colours:\n')
console.log('entity'.padEnd(30) + 'brand'.padEnd(10) + 'accent'.padEnd(10) + 'on light'.padEnd(11) + 'on dark')
console.log('-'.repeat(74))

for (const { name, hex } of seeded) {
  const accents = brandAccents(hex)
  if (!accents) {
    problems.push(`${name}: brand "${hex}" did not derive an accent family`)
    continue
  }

  for (const v of BRAND_VARS) {
    if (!HEX.test(accents[v] ?? '')) {
      problems.push(`${name}: ${v} = "${accents[v]}" is not a valid hex`)
    }
  }

  const c = accentContrast(hex)
  if (c.onLight < 3) problems.push(`${name}: accent only ${c.onLight.toFixed(2)}:1 on the light ground (< 3:1)`)
  if (c.onDark < 3) problems.push(`${name}: accent only ${c.onDark.toFixed(2)}:1 on the dark ground (< 3:1)`)

  console.log(
    name.slice(0, 29).padEnd(30) +
      hex.padEnd(10) +
      accents['--color-accent'].padEnd(10) +
      `${c.onLight.toFixed(2)}:1`.padEnd(11) +
      `${c.onDark.toFixed(2)}:1`,
  )
}

// A bad hex must fail safe (null), not throw or emit junk.
for (const bad of ['', 'blue', '#12', '#1234567', null, undefined]) {
  if (brandAccents(bad) !== null) problems.push(`brandAccents(${JSON.stringify(bad)}) should be null`)
}

/* ------------------------------------- inheritance: company falls back to group */

console.log('\nbrand resolved per session (company colour, else inherited group):\n')
const checks = [
  ['usr-coadmin-abc', 'ABC Mfg admin — inherits group blue', '#1f6feb'],
  ['usr-coadmin-retail', 'ABC Retail admin — own magenta', '#c026d3'],
  ['usr-custom', 'Northwind — own sky', '#0ea5e9'],
  ['usr-root', 'Super Admin — no company, no brand', null],
]

for (const [userId, label, expected] of checks) {
  const session = buildSession(db, userId)
  const got = brandForSession(session)
  const ok = (got || null) === expected
  if (!ok) problems.push(`${label}: expected ${expected}, got ${got}`)
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(42)} -> ${got ?? '(theme default)'}`)
}

console.log('\n' + '-'.repeat(74))
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`)
  problems.forEach((p) => console.log('  - ' + p))
  process.exit(1)
}
console.log('Every seeded brand derives a legible accent, and inheritance resolves correctly.')
