/**
 * Map the 13 BRD roles to the 224 live permissions, per the §4.4 matrix.
 *
 * For each role we declare, per module, which actions it gets. An action set
 * is expressed as a letter string: V C E D S A X M
 *   V view · C create · E edit · D delete · S submit · A approve · X export · M manage
 *
 * The backend stores a per-right boolean row (view/create/update/delete/
 * export/print/approve/reject/cancel), so each granted module becomes one
 * mapping entry carrying the booleans its letters imply. "View" is always on
 * for any granted module.
 *
 * Run:  node scripts/map-role-permissions.mjs
 */

const B = 'http://13.205.110.140:8080'

/* ---- the 28 module prefixes, in catalogue order ---- */
const MODULES = [
  'HIER', 'ACCESS', 'RISKID', 'RISKASSESS', 'CTRLID', 'CTRLASSESS', 'TREAT',
  'REVIEW', 'KRI', 'MATURITY', 'WORKFLOW', 'DASH', 'REPORT', 'NOTIFY', 'AUDIT',
  'SYSCFG', 'RCSA', 'APPETITE', 'CTRLLIB', 'INCIDENT', 'ACTION', 'COMPLY',
  'POLICY', 'FINDING', 'BCM', 'TPR', 'SCENARIO', 'BOARD',
]

/* Lifecycle + register modules an operator works across. */
const LIFECYCLE = ['RISKID', 'RISKASSESS', 'CTRLID', 'CTRLASSESS', 'TREAT', 'REVIEW', 'KRI', 'MATURITY']
const REGISTERS = ['RCSA', 'APPETITE', 'CTRLLIB', 'INCIDENT', 'ACTION', 'COMPLY', 'POLICY', 'FINDING', 'BCM', 'TPR', 'SCENARIO', 'BOARD']

const FULL = 'VCEDSAXM'

/** Build a { MODULE: letters } map from a helper spec. */
function grant(spec) {
  const out = {}
  for (const [mods, letters] of spec) for (const m of mods) out[m] = letters
  return out
}

/* ---- per-role module → action-letters (BRD §4.4) ---- */
const MATRIX = {
  'Super Admin': grant([[MODULES, FULL]]),

  'Group Admin': grant([
    [['HIER', 'ACCESS'], 'VCED'],
    [LIFECYCLE, 'VCEDSAX'],
    [REGISTERS, 'VCEDSAX'],
    [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VCEDX'],
    [['NOTIFY'], 'VCED'], [['AUDIT'], 'V'],
  ]),

  'Company Admin': grant([
    [['HIER', 'ACCESS'], 'VCE'],
    [LIFECYCLE, 'VCE'], [REGISTERS, 'VCE'],
    [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VCEX'],
    [['NOTIFY'], 'VCE'], [['AUDIT'], 'V'],
  ]),

  'Executive / CRO': grant([
    [['HIER'], 'V'],
    [LIFECYCLE, 'V'], [REGISTERS, 'V'],
    [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VX'], [['AUDIT'], 'V'],
  ]),

  'Risk Manager': grant([
    [['HIER'], 'V'],
    [LIFECYCLE, 'VCEDSX'], [REGISTERS, 'VCEDSX'],
    [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VCEX'], [['NOTIFY'], 'VCE'],
  ]),

  'Location Head': grant([
    [['HIER'], 'V'],
    [LIFECYCLE, 'V'],
    [['REVIEW'], 'VA'], [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VX'],
  ]),

  'Risk Approver': grant([
    [['HIER'], 'V'],
    [['RISKID'], 'V'],
    [['RISKASSESS', 'CTRLID', 'CTRLASSESS', 'TREAT', 'REVIEW', 'MATURITY'], 'VA'],
    [['KRI'], 'V'],
    [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VX'],
  ]),

  'Risk Reviewer': grant([
    [['HIER'], 'V'],
    [LIFECYCLE, 'V'], [REGISTERS, 'V'],
    [['REVIEW'], 'VA'], [['WORKFLOW'], 'V'], [['DASH'], 'VX'], [['REPORT'], 'VX'],
  ]),

  'Department Head': grant([
    [['HIER'], 'V'],
    [['RISKID', 'RISKASSESS', 'CTRLID', 'TREAT'], 'VCE'],
    [['CTRLASSESS', 'KRI', 'MATURITY'], 'V'],
    [['REVIEW'], 'VA'], [['WORKFLOW'], 'VA'], [['DASH'], 'VX'], [['REPORT'], 'VX'],
    [['RCSA', 'CTRLLIB', 'INCIDENT', 'ACTION', 'COMPLY', 'POLICY'], 'V'],
  ]),

  'Risk Analyst': grant([
    [['HIER'], 'V'],
    [['RISKID', 'RISKASSESS', 'CTRLID', 'CTRLASSESS', 'TREAT', 'REVIEW', 'KRI'], 'VCE'],
    [['MATURITY'], 'V'], [['DASH'], 'V'], [['REPORT'], 'V'],
    [['RCSA', 'CTRLLIB', 'INCIDENT', 'ACTION', 'COMPLY'], 'V'],
  ]),

  'KRI Monitor': grant([
    [['KRI'], 'VCEDX'], [['DASH'], 'VX'], [['REPORT'], 'V'],
  ]),

  'Auditor': grant([
    [['HIER', 'ACCESS'], 'V'],
    [LIFECYCLE, 'VX'], [REGISTERS, 'VX'],
    [['WORKFLOW'], 'V'], [['DASH'], 'VX'], [['REPORT'], 'VCEX'], [['AUDIT'], 'VX'],
  ]),

  'Custom Role': grant([
    [['DASH'], 'V'],
  ]),
}

/* ---- letter → backend boolean flags ---- */
const LETTER_FLAG = { V: 'view', C: 'create', E: 'update', D: 'delete', S: 'submit', A: 'approve', X: 'export', M: 'manage' }
const ALL_FLAGS = ['view', 'create', 'update', 'delete', 'export', 'print', 'approve', 'reject', 'cancel']

function flagsFor(letters) {
  const f = Object.fromEntries(ALL_FLAGS.map((k) => [k, false]))
  f.view = true // any granted module implies view
  for (const ch of letters) {
    const flag = LETTER_FLAG[ch]
    if (flag && ALL_FLAGS.includes(flag)) f[flag] = true
    // S (submit) and M (manage) have no dedicated boolean column here; they
    // are represented by create/approve coverage already, so we skip them.
  }
  return f
}

async function get(p) {
  const r = await fetch(B + p)
  const j = await r.json()
  return j.data
}
async function post(p, body) {
  const r = await fetch(B + p, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  return r.json()
}

async function main() {
  const roles = (await get('/org/role/all')) || []
  const rights = (await get('/org/right/all')) || []

  // code (rightDescription) -> rightId
  const rightIdByCode = {}
  for (const r of rights) rightIdByCode[r.rightDescription] = r.rightId

  let totalMapped = 0
  for (const role of roles) {
    const spec = MATRIX[role.roleName]
    if (!spec) {
      console.log(`- skip "${role.roleName}" (no matrix entry)`)
      continue
    }

    const mapped = []
    for (const [module, letters] of Object.entries(spec)) {
      const flags = flagsFor(letters)
      // One mapping entry per *action right* that's enabled, so counts line up
      // with the 8-action catalogue (VIEW/CREATE/.../MANAGE as separate rights).
      for (const ch of new Set(['V', ...letters])) {
        const actionCode = { V: 'VIEW', C: 'CREATE', E: 'EDIT', D: 'DELETE', S: 'SUBMIT', A: 'APPROVE', X: 'EXPORT', M: 'MANAGE' }[ch]
        if (!actionCode) continue
        const code = `${module}_${actionCode}`
        const rightId = rightIdByCode[code]
        if (!rightId) continue
        mapped.push({ rightId, ...flags })
      }
    }

    const res = await post('/org/role-right-mapping/map', { roleId: role.roleId, rights: mapped })
    const ok = res.status === 'SUCCESS'
    console.log(`${ok ? 'OK ' : 'ERR'} ${role.roleName.padEnd(18)} -> ${mapped.length} rights  ${ok ? '' : res.message}`)
    if (ok) totalMapped += mapped.length
  }
  console.log(`\nDONE. Mapped ${totalMapped} role-right entries across ${roles.length} roles.`)
}

main()
