/**
 * Form render smoke test.
 *
 * The screen-level test leaves every modal closed, so ModuleForm and the new
 * BRD field types (slider, repeating section, multiselect, date range, file,
 * toggle, rich text, currency, tags) never actually render there. This mounts
 * the create form and the edit form for all 18 module schemas, and asserts
 * every field type in the registry got rendered at least once.
 */
import { renderToString } from 'react-dom/server'
import ModuleForm from '../../src/components/ModuleForm.jsx'
import { ErmProvider } from '../../src/context/ErmContext.jsx'
import { buildSession } from '../../src/lib/access.js'
import { MODULES } from '../../src/lib/modules.js'
import { buildPermissions, buildRoles } from '../../src/lib/rram.js'
import seed from '../../src/db/seed.json' with { type: 'json' }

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

const db = { ...seed, permissions: buildPermissions(), roles: buildRoles() }
const problems = []

/** Super Admin, so no field is hidden by scope pinning or a missing right. */
const admin = db.users.find((u) => u.roleId === 'role-super-admin')

/** Every field type the registry uses, so we can prove each one rendered. */
const allTypes = new Set()
for (const mod of Object.values(MODULES)) {
  for (const f of mod.fields) allTypes.add(f.type ?? 'text')
}
const renderedTypes = new Set()

console.log('module'.padEnd(22) + 'fields'.padEnd(8) + 'create'.padEnd(9) + 'edit')
console.log('-'.repeat(60))

for (const mod of Object.values(MODULES)) {
  const record = (db[mod.collection] ?? [])[0] ?? null

  const create = attempt(`${mod.id} create`, () =>
    renderToString(
      <ErmProvider initialUserId={admin.id}>
        <ModuleForm module={mod} record={null} onSubmit={() => {}} onCancel={() => {}} />
      </ErmProvider>,
    ),
  )

  const edit = record
    ? attempt(`${mod.id} edit`, () =>
        renderToString(
          <ErmProvider initialUserId={admin.id}>
            <ModuleForm module={mod} record={record} onSubmit={() => {}} onCancel={() => {}} />
          </ErmProvider>,
        ),
      )
    : 'no rows'

  if (create) for (const f of mod.fields) renderedTypes.add(f.type ?? 'text')

  console.log(
    mod.id.padEnd(22) +
      String(mod.fields.length).padEnd(8) +
      (create ? 'ok' : 'FAILED').padEnd(9) +
      (edit === 'no rows' ? 'no rows' : edit ? 'ok' : 'FAILED'),
  )
}

function attempt(label, fn) {
  try {
    const html = fn()
    if (!html || html.length < 100) {
      problems.push(`${label}: rendered only ${html.length} chars`)
      return null
    }
    return html
  } catch (error) {
    const frame = (error.stack ?? '').split('\n').slice(1, 3).join(' | ')
    problems.push(`${label}: ${error.message.split('\n')[0]}\n      ${frame}`)
    return null
  }
}

/* --------------------------- every BRD field type must have been rendered */

console.log('\nfield types exercised:\n')
const missed = []
for (const type of [...allTypes].sort()) {
  const hit = renderedTypes.has(type)
  if (!hit) missed.push(type)
  console.log(`  ${hit ? 'ok  ' : 'MISS'} ${type}`)
}
if (missed.length) problems.push(`field types never rendered: ${missed.join(', ')}`)

/* ---------------- a department-scoped user must see fields pinned, not free */

const analyst = db.users.find((u) => u.roleId === 'role-risk-analyst' && u.departmentId)
const session = buildSession(db, analyst.id)
const pinnedHtml = attempt('risks create as RISK_ANALYST', () =>
  renderToString(
    <ErmProvider initialUserId={analyst.id}>
      <ModuleForm module={MODULES.risks} record={null} onSubmit={() => {}} onCancel={() => {}} />
    </ErmProvider>,
  ),
)

if (pinnedHtml) {
  // §4.4 — a department-scoped creator must not be offered a department choice.
  if (!pinnedHtml.includes('FIXED BY YOUR SCOPE')) {
    problems.push('RISK_ANALYST risk form does not show the pinned-scope block')
  }
  const deptName = db.departments.find((d) => d.id === session.scope.departmentId)?.name
  if (deptName && !pinnedHtml.includes(deptName)) {
    problems.push(`RISK_ANALYST risk form does not pin the department (${deptName})`)
  }
  console.log(`\nRISK_ANALYST risk form pins: ${session.scope.departmentId} — shown as fixed`)
}

console.log('\n' + '-'.repeat(60))
if (problems.length) {
  console.log(`${problems.length} PROBLEM(S):`)
  problems.forEach((p) => console.log('  -', p))
  process.exit(1)
}
console.log(
  `All ${Object.keys(MODULES).length} module forms render, covering ${allTypes.size} field types.`,
)
