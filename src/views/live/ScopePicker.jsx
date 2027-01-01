import { useEffect, useRef, useState } from 'react'
import Panel from '../../components/Panel'
import { organizationApi, companyApi, branchApi, departmentApi, businessUnitApi, inBackground, getCurrentUser, getToken } from '../../api'
import { isSuperAdminUser } from '../../lib/profile'

const EMPTY = []
function useChoices(key, retry, load, collection) {
  const latest = useRef(load)
  latest.current = load
  const [state, setState] = useState({ key: '', rows: EMPTY })
  useEffect(() => {
    if (!key) return
    let active = true
    setState({ key, rows: EMPTY, loading: true })
    const fetch = latest.current
    Promise.resolve().then(() => inBackground(fetch)).then(data => {
      if (!active) return
      const rows = Array.isArray(data) ? data : Array.isArray(data?.[collection]) ? data[collection]
        : collection === 'organizations' && (data?.organizationId ?? data?.id) ? [data] : EMPTY
      setState({ key, rows })
    }).catch(error => { if (active) setState({ key, rows: EMPTY, error }) })
    return () => { active = false }
  }, [key, retry, collection])
  return state.key === key ? state : { rows: EMPTY, loading: Boolean(key) }
}
const fields = [
  ['organizationId', 'organizationName', 'Organization', r => r.organizationId ?? r.id, r => r.name ?? r.organizationName],
  ['companyId', 'companyName', 'Company', r => r.companyId, r => r.companyName ?? r.name],
  ['branchId', 'branchName', 'Branch', r => r.branchId, r => r.branchName ?? r.name],
  ['departmentId', 'departmentName', 'Department', r => r.departmentId, r => r.departmentName ?? r.name],
  ['businessSegmentId', 'segmentName', 'Business segment', r => r.businessSegmentId ?? r.bizSegmentId, r => r.segmentName ?? r.bizSegmentName ?? r.businessSegmentName ?? r.name],
]
export default function ScopePicker({ need = 'org', value, onChange, enabled = true }) {
  const user = getCurrentUser()
  const platform = Boolean(getToken() && isSuperAdminUser(user))
  const count = { org: 1, company: 2, branch: 3, department: 4, segment: 5 }[need] ?? 1
  const [retry, setRetry] = useState(0)
  const ids = fields.map(([key]) => value[key] ?? '')
  const org = useChoices(enabled ? (platform ? 'all' : Number(user?.orgId) > 0 ? String(user.orgId) : '') : '', retry,
    () => platform ? organizationApi.getAllOrganizations() : organizationApi.getOrganizationById(user.orgId), 'organizations')
  const co = useChoices(enabled && count > 1 && ids[0] ? String(ids[0]) : '', retry, () => companyApi.getAllCompaniesByOrg(ids[0]), 'companies')
  const br = useChoices(enabled && count > 2 && ids[1] ? String(ids[1]) : '', retry, () => branchApi.getBranchesByCompany(ids[1]), 'branches')
  const de = useChoices(enabled && count > 3 && ids[2] ? String(ids[2]) : '', retry, () => departmentApi.getDepartmentsByBranch(ids[2]), 'departments')
  const se = useChoices(enabled && count > 4 && ids[3] ? String(ids[3]) : '', retry, () => businessUnitApi.getBizSegmentsByDepartment(ids[3]), 'businessSegments')
  const lookups = [org, co, br, de, se]
  const rows = lookups.map(x => x.rows)
  rows[1] = rows[1].filter(r => platform || !(Number(user?.companyId) > 0) || String(r.companyId) === String(user.companyId))
  const latest = useRef(null)
  latest.current = { value, onChange, rows, ids }
  function select(index, selected) {
    const { value: v, onChange: change, rows: list } = latest.current
    const next = { ...v }
    for (let i = index; i < fields.length; i++) {
      next[fields[i][0]] = ''
      next[fields[i][1]] = ''
    }
    const row = list[index].find(r => String(fields[index][3](r)) === String(selected))
    next[fields[index][0]] = selected
    next[fields[index][1]] = row ? fields[index][4](row) ?? '' : ''
    change(next)
  }
  // Auto-select only an unambiguous choice. Platform users explicitly choose the tenant.
  useEffect(() => {
    if (!enabled) return
    const { ids: currentIds, rows: currentRows } = latest.current
    for (let i = 0; i < count; i++) {
      if (i === 0 && platform) continue
      if (i > 0 && !currentIds[i - 1]) break
      if (!currentIds[i] && currentRows[i].length === 1) {
        select(i, fields[i][3](currentRows[i][0]))
        break
      }
    }
    // Only react to lookup results and parent selections.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, count, platform, org.rows, co.rows, br.rows, de.rows, se.rows, ...ids])
  return <Panel title="Scope" index={0} className="mb-4">
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.slice(0, count).map(([key, , label, id, name], i) => <label key={key} className="block">
        <span className="mb-1.5 block text-sm font-semibold">{label}</span>
        <select value={ids[i]} disabled={i > 0 && !ids[i - 1]} onChange={e => select(i, e.target.value)}
          className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none disabled:opacity-50">
          <option value="">— select {label.toLowerCase()} —</option>
          {rows[i].map(r => <option key={id(r)} value={id(r)}>{name(r)}</option>)}
        </select>
      </label>)}
    </div>
    {lookups.some(x => x.error) && <p role="alert" className="mt-3 text-sm">Could not load scope choices. <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    {lookups.some(x => x.loading) && <p role="status" className="mt-3 text-sm text-muted">Loading scope choices…</p>}
  </Panel>
}
