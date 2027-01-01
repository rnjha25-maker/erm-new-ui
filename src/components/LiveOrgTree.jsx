import { useEffect, useState } from 'react'
import { branchApi, businessUnitApi, companyApi, departmentApi, getCurrentUser, inBackground, organizationApi } from '../api'
import { isSuperAdminUser } from '../lib/profile'

const levels = [
  ['organizationId', ['name', 'organizationName'], 'Organization', 'organizations'],
  ['companyId', ['companyName', 'name'], 'Company', 'companies'],
  ['branchId', ['branchName', 'name'], 'Branch', 'branches'],
  ['departmentId', ['departmentName', 'name'], 'Department', 'departments'],
  ['businessSegmentId', ['segmentName', 'bizSegmentName', 'businessSegmentName', 'name'], 'Business segment', 'businessSegments'],
  ['businessVerticalId', ['verticalName', 'bizVerticalName', 'businessVerticalName', 'name'], 'Business vertical', 'businessVerticals'],
]
const unwrap = (data, key) => Array.isArray(data) ? data : Array.isArray(data?.[key]) ? data[key] : []
const idOf = (row, level) => row?.[levels[level][0]] ?? row?.[levels[level][0].replace('business', 'biz')] ?? (level === 0 ? row?.id : null)
const nameOf = (row, level) => levels[level][1].map(key => row?.[key]).find(Boolean) ?? String(idOf(row, level) ?? '—')

// Each expansion loads only its immediate children. No demo records are used.
export default function LiveOrgTree() {
  const user = getCurrentUser()
  const platform = isSuperAdminUser(user)
  const orgId = Number(user?.orgId) > 0 ? user.orgId : null
  const [state, setState] = useState({ loading: true, rows: [] })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    setState({ loading: true, rows: [] })
    const fetch = platform ? () => organizationApi.getAllOrganizations()
      : orgId ? () => organizationApi.getOrganizationById(orgId) : () => Promise.resolve([])
    Promise.resolve().then(() => inBackground(fetch)).then(data => {
      if (!active) return
      const rows = Array.isArray(data) || Array.isArray(data?.organizations)
        ? unwrap(data, 'organizations') : idOf(data, 0) ? [data] : []
      setState({ rows: rows.filter(r => platform || String(idOf(r, 0)) === String(orgId)) })
    }).catch(error => { if (active) setState({ rows: [], error }) })
    return () => { active = false }
  }, [platform, orgId, retry])
  if (state.loading) return <p role="status" className="p-3 text-sm text-muted">Loading organizations…</p>
  if (state.error) return <p role="alert" className="p-3 text-sm">Could not load organizations. <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p>
  if (!state.rows.length) return <p className="p-3 text-sm text-muted">No organizations available in your scope.</p>
  return <div>{state.rows.map(row => <Node key={idOf(row, 0)} row={row} level={0} user={user} platform={platform} />)}</div>
}

function Node({ row, level, user, platform }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({ rows: null })
  const [retry, setRetry] = useState(0)
  const id = idOf(row, level)
  useEffect(() => {
    if (!open || level === 5 || !id) return
    let active = true
    setState({ rows: null, loading: true })
    const fetch = [
      () => companyApi.getAllCompaniesByOrg(id),
      () => branchApi.getBranchesByCompany(id),
      () => departmentApi.getDepartmentsByBranch(id),
      () => businessUnitApi.getBizSegmentsByDepartment(id),
      () => businessUnitApi.getBizVerticalsBySegment(id),
    ][level]
    Promise.resolve().then(() => inBackground(fetch)).then(data => {
      if (!active) return
      const next = level + 1
      const key = levels[next][0]
      const assigned = !platform && Number(user?.[key]) > 0 ? String(user[key]) : null
      const rows = unwrap(data, levels[next][3]).filter(r => !assigned || String(idOf(r, next)) === assigned)
      setState({ rows })
    }).catch(error => { if (active) setState({ rows: [], error }) })
    return () => { active = false }
  }, [open, level, id, user, platform, retry])
  // user is read once per parent render and remains stable for this tree.
  if (level === 5) return <div className="py-1 pl-3 text-sm">{nameOf(row, level)} <small className="text-muted">· {levels[level][2]}</small></div>
  return <div className="py-1">
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold">{nameOf(row, level)} <small className="font-normal text-muted">· {levels[level][2]}</small></summary>
      <div className="ml-3 border-l border-line pl-3">
        {state.loading && <p className="text-sm text-muted">Loading…</p>}
        {state.error && <p role="alert" className="text-sm">Could not load children. <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
        {state.rows?.length === 0 && !state.error && <p className="text-sm text-muted">No entries in scope.</p>}
        {state.rows?.map(child => <Node key={idOf(child, level + 1)} row={child} level={level + 1} user={user} platform={platform} />)}
      </div>
    </details>
  </div>
}
