import { useEffect, useMemo, useState } from 'react'
import { branchApi, companyApi, departmentApi, inBackground } from '../api'
import { STATIC_OPTIONS_MAP } from '../lib/ermApiAdapter'
import { useProfile } from './useProfile'

/**
 * Live options for the dashboard filter rail.
 *
 * The rail's Company / Location / Business Function values are sent straight
 * to GET /erm/dashboard/overview as companyId / branchId / functionId, so they
 * must be REAL backend ids — not the seed db's ("co-…") ids. This hook loads
 * them from the backend and cascades them:
 *
 *   Company   → companies of the signed-in user's organization
 *               (only their own company when the account is company-scoped)
 *   Location  → branches of the chosen company, or of the only company when
 *               there is just one (not loaded for several until one is chosen)
 *   Function  → departments of the chosen branch, else of the chosen
 *               company's branches, else of the whole organization
 *
 * Risk category / Risk level come from the overview response itself
 * (riskByCategory / riskLevelSummary) merged with the backend's category enum,
 * so they always match the keys the API reports.
 *
 * Each list is [{ value, label }] with string values.
 */
const asList = (d, key) => (Array.isArray(d) ? d : d?.[key] ?? [])
const positive = (v) => v != null && v !== '' && Number(v) > 0

export function useDashboardFilterOptions({ enabled, companyId, branchId, overview }) {
  const profile = useProfile()
  const orgId = positive(profile?.orgId) ? profile.orgId : null
  const ownCompanyId = positive(profile?.companyId) ? String(profile.companyId) : null

  const [companies, setCompanies] = useState([])
  const [branchesByCompany, setBranchesByCompany] = useState({}) // companyId -> branches
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(false)

  // Companies (once per org). Branches are loaded separately, per company, below.
  useEffect(() => {
    if (!enabled || !orgId) {
      setCompanies([])
      setBranchesByCompany({})
      return undefined
    }
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        let list = asList(await inBackground(() => companyApi.getAllCompaniesByOrg(orgId)), 'companies')
        if (ownCompanyId) list = list.filter((c) => String(c.companyId) === ownCompanyId)
        if (!cancelled) setCompanies(list)
      } catch {
        if (!cancelled) setCompanies([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, orgId, ownCompanyId])

  // Branches for ONE company at a time: the chosen company, or the only company
  // when there is just one. With several companies and none chosen, nothing is
  // fetched (it used to fetch every company's branches up front).
  const branchTargetId = companyId
    ? String(companyId)
    : companies.length === 1
      ? String(companies[0].companyId)
      : null
  useEffect(() => {
    if (!enabled || !branchTargetId || branchesByCompany[branchTargetId]) return undefined
    let cancelled = false
    ;(async () => {
      let list = []
      try {
        list = asList(await inBackground(() => branchApi.getBranchesByCompany(branchTargetId)), 'branches')
      } catch {
        list = []
      }
      if (!cancelled) setBranchesByCompany((cur) => ({ ...cur, [branchTargetId]: list }))
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, branchTargetId, branchesByCompany])

  // Branches in scope: the chosen company's, or every listed company's.
  const branches = useMemo(() => {
    if (companyId) return branchesByCompany[String(companyId)] ?? []
    return branchTargetId ? (branchesByCompany[branchTargetId] ?? []) : []
  }, [branchesByCompany, companyId, branchTargetId])

  // Departments follow the branch → company → organization.
  const branchKey = branchId ? `b:${branchId}` : companyId ? `c:${companyId}:${branches.length}` : `o:${orgId}`
  useEffect(() => {
    if (!enabled || !orgId) {
      setDepartments([])
      return undefined
    }
    let cancelled = false
    ;(async () => {
      try {
        let list
        if (branchId) {
          list = asList(await inBackground(() => departmentApi.getDepartmentsByBranch(branchId)), 'departments')
        } else if (companyId) {
          const per = await Promise.all(
            branches.map((b) =>
              inBackground(() => departmentApi.getDepartmentsByBranch(b.branchId))
                .then((d) => asList(d, 'departments'))
                .catch(() => []),
            ),
          )
          list = per.flat()
        } else {
          list = asList(await inBackground(() => departmentApi.getDepartmentsByOrganization(orgId)), 'departments')
        }
        // De-dupe by id (a department can be listed once per branch read).
        const seen = new Set()
        list = list.filter((d) => {
          const id = String(d.departmentId)
          if (seen.has(id)) return false
          seen.add(id)
          return true
        })
        if (!cancelled) setDepartments(list)
      } catch {
        if (!cancelled) setDepartments([])
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, orgId, branchKey])

  // Risk categories: the backend enum plus any category the API reports.
  const categories = useMemo(() => {
    const out = new Map(STATIC_OPTIONS_MAP.category.map((c) => [c.value, c.label]))
    for (const c of overview?.riskByCategory ?? []) {
      if (c?.key && !out.has(c.key)) out.set(c.key, c.displayLabel ?? c.key)
    }
    return [...out].map(([value, label]) => ({ value, label }))
  }, [overview])

  // Risk levels: exactly the bands the API reports (incl. Very Low).
  const bands = useMemo(() => {
    const rows = overview?.riskLevelSummary ?? []
    if (rows.length) return rows.map((r) => ({ value: r.key, label: r.displayLabel ?? r.key }))
    return [
      { value: 'CRITICAL', label: 'Critical' },
      { value: 'HIGH', label: 'High' },
      { value: 'MEDIUM', label: 'Medium' },
      { value: 'LOW', label: 'Low' },
      { value: 'VERY_LOW', label: 'Very Low' },
    ]
  }, [overview])

  return {
    loading,
    companies: companies.map((c) => ({ value: String(c.companyId), label: c.companyName })),
    branches: branches.map((b) => ({ value: String(b.branchId), label: b.branchName })),
    departments: departments.map((d) => ({ value: String(d.departmentId), label: d.departmentName })),
    categories,
    bands,
  }
}
