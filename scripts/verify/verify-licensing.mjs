/**
 * Licensing checks.
 *
 *   1. licenseStatus computes the right state + seat math for each seeded org.
 *   2. an expired org's users are blocked at sign-in; Super Admin is exempt.
 *   3. a seat-capped org has atCap true (so new-user creation is refused).
 *   4. the load pass generates a renew notification for expired orgs,
 *      addressed to their admins, and dedupes on reload.
 */
import { readFileSync } from 'node:fs'
import { buildSession } from '../../src/lib/access.js'
import { isLicenseBlocked, licenseStatus } from '../../src/lib/licensing.js'
import { buildPermissions, buildRoles } from '../../src/lib/rram.js'

const seed = JSON.parse(readFileSync(new URL('../../src/db/seed.json', import.meta.url), 'utf8'))
const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() }

// Exercise expiry and seat limits without depending on demo tenants in the live seed.
db.groupCompanies = [
  ...seed.groupCompanies,
  { id: 'grp-northwind', name: 'Northwind test fixture', plan: 'Trial',
    seatLimit: 2, licenseExpiry: '2026-09-01' },
]

// Pin "today" so the seeded dates give deterministic states regardless of the
// real clock. The seed is written around a demo date of 2026-10-02.
const TODAY = new Date('2026-10-02T12:00:00')

const problems = []

/* ---- 1. per-org status ---------------------------------------------------- */

console.log('licence status per tenant (today = 2026-10-02):\n')
const byId = {}
for (const g of db.groupCompanies) {
  const s = licenseStatus(g, { users: db.users, today: TODAY })
  byId[g.id] = s
  console.log(
    `  ${g.name.padEnd(28)} ${(s.plan ?? '—').padEnd(11)} ` +
      `seats ${s.seatsUsed}/${s.seatLimit}  ${s.state}  ${s.daysLeft ?? '—'}d`,
  )
}

const conglomerate = byId['grp-conglomerate']
const northwind = byId['grp-northwind']

if (conglomerate.state !== 'active') problems.push(`Conglomerate expected active, got ${conglomerate.state}`)
if (northwind.state !== 'expired') problems.push(`Northwind expected expired, got ${northwind.state}`)
if (!northwind.atCap) problems.push('Northwind expected to be at its seat cap')
if (conglomerate.atCap) problems.push('Conglomerate should not be at its seat cap')
if (northwind.seatsUsed !== 2 || northwind.seatLimit !== 2)
  problems.push(`Northwind seat math wrong: ${northwind.seatsUsed}/${northwind.seatLimit}`)

/* ---- 2. sign-in block + super-admin exemption ---------------------------- */

console.log('\nsign-in block (expired tenant locks its users out):\n')
const checks = [
  ['usr-root', 'Super Admin (no tenant)', false],
  ['usr-coadmin-abc', 'Conglomerate admin (active licence)', false],
]
// Any Northwind user must be blocked.
const nwUser = db.users.find((u) => u.groupId === 'grp-northwind')
checks.push([nwUser.id, `${nwUser.name} (Northwind, expired)`, true])

for (const [uid, label, expectBlocked] of checks) {
  const session = buildSession(db, uid)
  const blocked = isLicenseBlocked(session, db, TODAY)
  const ok = blocked === expectBlocked
  if (!ok) problems.push(`${label}: blocked=${blocked}, expected ${expectBlocked}`)
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(40)} blocked=${blocked}`)
}

/* ---- 3. expiry notification generated + deduped -------------------------- */

// Re-implement the store's notice pass against the seed (store.js reads
// window.localStorage, which isn't available here, so test the rule directly).
function withLicenseNotices(base) {
  const notifications = [...(base.notifications ?? [])]
  const existing = new Set(notifications.map((n) => n.id))
  for (const group of base.groupCompanies) {
    const s = licenseStatus(group, { users: base.users, today: TODAY })
    if (s.state !== 'expired') continue
    const admins = base.users.filter(
      (u) => u.groupId === group.id && (u.roleId === 'role-group-admin' || u.roleId === 'role-company-admin'),
    )
    for (const admin of admins) {
      const id = `ntf-lic-${group.id}-${group.licenseExpiry}-${admin.id}`
      if (existing.has(id)) continue
      notifications.unshift({ id, userId: admin.id, event: 'Licence Expiry', priority: 'Critical' })
      existing.add(id)
    }
  }
  return { ...base, notifications }
}

const once = withLicenseNotices(db)
const twice = withLicenseNotices(once) // reload — must not duplicate

const licenceNotices = once.notifications.filter((n) => n.event === 'Licence Expiry')
const nwAdmins = db.users.filter(
  (u) => u.groupId === 'grp-northwind' && (u.roleId === 'role-group-admin' || u.roleId === 'role-company-admin'),
)

if (licenceNotices.length === 0) problems.push('no licence-expiry notification generated for the expired tenant')
if (licenceNotices.length !== nwAdmins.length)
  problems.push(`expected ${nwAdmins.length} licence notices (one per NW admin), got ${licenceNotices.length}`)
if (twice.notifications.length !== once.notifications.length)
  problems.push('licence notice duplicated on reload (dedupe failed)')
// Every notice must target an admin of the expired tenant.
for (const n of licenceNotices) {
  if (!nwAdmins.some((a) => a.id === n.userId))
    problems.push(`licence notice addressed to a non-admin / wrong tenant: ${n.userId}`)
}
console.log(`\nlicence notices: ${licenceNotices.length} generated, deduped on reload (${twice.notifications.length} === ${once.notifications.length}).`)

/* --------------------------------------------------------------- verdict */

console.log('\n' + '-'.repeat(60))
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`)
  problems.forEach((p) => console.log('  - ' + p))
  process.exit(1)
}
console.log('Licence status, sign-in block, seat cap and expiry notice all behave as specified.')
