import { useEffect, useState } from 'react'
import Panel from '../../components/Panel'
import { organizationApi, companyApi, branchApi, departmentApi, businessUnitApi, inBackground } from '../../api'

/**
 * Pick the "latest created" row from a list by its numeric id. Newer records
 * carry a higher id, so the max-id row is the most recently created one. Used
 * to auto-select the newest company / branch in the scope picker, so a just-
 * created entity shows up selected without the user hunting for it.
 */
function newestBy(list, idKey) {
  if (!Array.isArray(list) || list.length === 0) return null
  return list.reduce(
    (best, row) => (Number(row?.[idKey] ?? 0) > Number(best?.[idKey] ?? 0) ? row : best),
    list[0],
  )
}

/**
 * A small scope bar for the live org screens.
 *
 * Entities below the organization (companies) or the company (branch,
 * department, segment, vertical) need to know which parent they belong to
 * before they can be listed. This renders the needed selectors — an
 * organization picker, and optionally a company picker scoped to it — and
 * reports the chosen ids up via `onChange`.
 *
 * `need` is 'org' (organization only), 'company' (org + company), 'branch'
 * (org + company + branch), 'department' (… + department — the list follows
 * the chosen branch) or 'segment' (… + business segment — the list follows the
 * chosen department).
 */
export default function ScopePicker({ need = 'org', value, onChange, enabled = true, background = false }) {
  // `background`: its lookups don't raise the full-screen loading overlay (used
  // where the page's own data is what the user is waiting for).
  const run = (fn) => (background ? inBackground(fn) : fn())
  const [orgs, setOrgs] = useState([])
  const [companies, setCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [departments, setDepartments] = useState([])
  const [segments, setSegments] = useState([])

  const organizationId = value.organizationId ?? ''
  const companyId = value.companyId ?? ''
  const branchId = value.branchId ?? ''
  const departmentId = value.departmentId ?? ''
  const segmentId = value.businessSegmentId ?? ''
  const wantsCompany = ['company', 'branch', 'department', 'segment'].includes(need)
  const wantsBranch = ['branch', 'department', 'segment'].includes(need)
  const wantsDepartment = need === 'department' || need === 'segment'
  const wantsSegment = need === 'segment'

  // Organizations, once. `enabled` lets a screen hold this back until its own
  // data has loaded; the company, branch and department lists below follow the
  // organization id, so they wait too.
  useEffect(() => {
    if (!enabled) return
    run(() => organizationApi.getAllOrganizations())
      .then((d) => {
        const list = Array.isArray(d) ? d : []
        setOrgs(list)
        // Auto-select the LATEST created organization (highest id), so a
        // just-created one is picked automatically instead of the first.
        if (!organizationId && list.length) {
          const latest = newestBy(list, 'organizationId') ?? list[0]
          onChange({
            organizationId: latest.organizationId,
            organizationName: latest.name,
            companyId: '',
          })
        }
      })
      .catch(() => setOrgs([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])

  // Companies follow the chosen org (when a company or branch is needed).
  useEffect(() => {
    if (!wantsCompany || !organizationId) {
      setCompanies([])
      return
    }
    run(() => companyApi.getAllCompaniesByOrg(organizationId))
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.companies ?? []
        setCompanies(list)
        if (!companyId && list.length) {
          // Auto-select the LATEST created company (highest companyId), so a
          // just-created one is picked automatically.
          const latest = newestBy(list, 'companyId') ?? list[0]
          onChange({
            ...value,
            organizationId,
            companyId: latest.companyId,
            companyName: latest.companyName,
            branchId: '',
            departmentId: '',
            businessSegmentId: '',
          })
        }
      })
      .catch(() => setCompanies([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, organizationId])

  // Branches follow the chosen company (only when a branch is needed).
  useEffect(() => {
    if (!wantsBranch || !companyId) {
      setBranches([])
      return
    }
    run(() => branchApi.getBranchesByCompany(companyId))
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.branches ?? []
        setBranches(list)
        if (!branchId && list.length) {
          // Auto-select the LATEST created branch (highest branchId).
          const latest = newestBy(list, 'branchId') ?? list[0]
          onChange({
            ...value,
            organizationId,
            companyId,
            branchId: latest.branchId,
            branchName: latest.branchName,
            departmentId: '',
            departmentName: '',
                businessSegmentId: '',
                segmentName: '',
          })
        }
      })
      .catch(() => setBranches([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, companyId])

  // Departments follow the chosen branch (only when a department is needed).
  useEffect(() => {
    if (!wantsDepartment || !branchId) {
      setDepartments([])
      return
    }
    let cancelled = false
    run(() => departmentApi.getDepartmentsByBranch(branchId))
      .then((d) => {
        if (cancelled) return
        const list = Array.isArray(d) ? d : d?.departments ?? []
        setDepartments(list)
        if (!departmentId && list.length) {
          // Auto-select the LATEST created department (highest departmentId).
          const latest = newestBy(list, 'departmentId') ?? list[0]
          onChange({
            ...value,
            organizationId,
            companyId,
            branchId,
            departmentId: latest.departmentId,
            departmentName: latest.departmentName,
            businessSegmentId: '',
            segmentName: '',
          })
        }
      })
      .catch(() => {
        if (!cancelled) setDepartments([])
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, branchId])

  // Business segments follow the chosen department (only when needed).
  useEffect(() => {
    if (!wantsSegment || !departmentId) {
      setSegments([])
      return
    }
    let cancelled = false
    run(() => businessUnitApi.getBizSegmentsByDepartment(departmentId))
      .then((d) => {
        if (cancelled) return
        const list = Array.isArray(d) ? d : d?.businessSegments ?? []
        setSegments(list)
        if (!segmentId && list.length) {
          // Auto-select the LATEST created segment (highest businessSegmentId).
          const latest = newestBy(list, 'businessSegmentId') ?? list[0]
          onChange({
            ...value,
            organizationId,
            companyId,
            branchId,
            departmentId,
            businessSegmentId: latest.businessSegmentId,
            segmentName: latest.segmentName ?? latest.businessSegmentName,
          })
        }
      })
      .catch(() => {
        if (!cancelled) setSegments([])
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [need, departmentId])

  return (
    <Panel title="Scope" index={0} className="mb-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Organization</span>
          <select
            value={organizationId}
            onChange={(e) => {
              const o = orgs.find((x) => String(x.organizationId) === e.target.value)
              onChange({
                organizationId: e.target.value,
                organizationName: o?.name ?? '',
                companyId: '',
                companyName: '',
                branchId: '',
                branchName: '',
                departmentId: '',
                departmentName: '',
                businessSegmentId: '',
                segmentName: '',
              })
            }}
            className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none"
          >
            <option value="">— select organization —</option>
            {orgs.map((o) => (
              <option key={o.organizationId} value={o.organizationId}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        {wantsCompany && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Company</span>
            <select
              value={companyId}
              disabled={!organizationId}
              onChange={(e) => {
                const c = companies.find((x) => String(x.companyId) === e.target.value)
                onChange({
                  ...value,
                  organizationId,
                  companyId: e.target.value,
                  companyName: c?.companyName ?? '',
                  branchId: '',
                  branchName: '',
                  departmentId: '',
                  departmentName: '',
                businessSegmentId: '',
                segmentName: '',
                })
              }}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none disabled:opacity-50"
            >
              <option value="">— select company —</option>
              {companies.map((c) => (
                <option key={c.companyId} value={c.companyId}>
                  {c.companyName}
                </option>
              ))}
            </select>
          </label>
        )}

        {wantsBranch && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Branch</span>
            <select
              value={branchId}
              disabled={!companyId}
              onChange={(e) => {
                const b = branches.find((x) => String(x.branchId) === e.target.value)
                onChange({
                  ...value,
                  organizationId,
                  companyId,
                  branchId: e.target.value,
                  branchName: b?.branchName ?? '',
                  departmentId: '',
                  departmentName: '',
                businessSegmentId: '',
                segmentName: '',
                })
              }}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none disabled:opacity-50"
            >
              <option value="">— select branch —</option>
              {branches.map((b) => (
                <option key={b.branchId} value={b.branchId}>
                  {b.branchName}
                </option>
              ))}
            </select>
          </label>
        )}
        {wantsDepartment && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Department</span>
            <select
              value={departmentId}
              disabled={!branchId}
              onChange={(e) => {
                const d = departments.find((x) => String(x.departmentId) === e.target.value)
                onChange({
                  ...value,
                  organizationId,
                  companyId,
                  branchId,
                  departmentId: e.target.value,
                  departmentName: d?.departmentName ?? '',
                  businessSegmentId: '',
                  segmentName: '',
                })
              }}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none disabled:opacity-50"
            >
              <option value="">— select department —</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.departmentName}
                </option>
              ))}
            </select>
          </label>
        )}
        {wantsSegment && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Business segment</span>
            <select
              value={segmentId}
              disabled={!departmentId}
              onChange={(e) => {
                const g = segments.find((x) => String(x.businessSegmentId) === e.target.value)
                onChange({
                  ...value,
                  organizationId,
                  companyId,
                  branchId,
                  departmentId,
                  businessSegmentId: e.target.value,
                  segmentName: g?.segmentName ?? g?.businessSegmentName ?? '',
                })
              }}
              className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none disabled:opacity-50"
            >
              <option value="">— select business segment —</option>
              {segments.map((g) => (
                <option key={g.businessSegmentId} value={g.businessSegmentId}>
                  {g.segmentName ?? g.businessSegmentName}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </Panel>
  )
}
