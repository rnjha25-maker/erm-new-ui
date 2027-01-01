import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import SwipeScroll from '../components/SwipeScroll'
import EmptyState from '../components/EmptyState'
import ErmApiForm from '../components/ErmApiForm'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import SendForApprovalDialog from '../components/SendForApprovalDialog'
import { CloseIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from '../components/icons'
import {
  ApiError,
  ermConfigApi,
  riskApi,
  userApi,
  departmentApi,
  businessUnitApi,
  branchApi,
  companyApi,
  inBackground,
} from '../api'
import ScopePicker from './live/ScopePicker'
import ErmMaturityForm from '../components/ErmMaturityForm'
import { buildMaturityPayload } from '../lib/ermMaturity'
import {
  isRiskBandField,
  isRiskScoreField,
  normalizeRiskBand,
  riskBandBadgeStyle,
  riskBandLabel,
  riskScoreTintStyle,
} from '../lib/riskBand'
import {
  buildColumns,
  buildFormSchema,
  buildLookups,
  cellValue,
  endpointsForCategory,
  categoryRank,
  sortCategories,
  hasReviewMode,
  hasFrequencyToggle,
  API_FIELD_SOURCE,
  API_FIELD_LABEL_SOURCE,
  normKey,
  modeConfigFor,
  isDownstreamCategory,
  findLatestAssessment,
  assessmentToReviewAutofill,
  parseRiskDropdown,
  riskAutoFillFromDetail,
  recordId,
  recordToValues,
  valuesToSavePayload,
} from '../lib/ermApiAdapter'
import { applyAutoCalc, ensureResidualRiskRating } from '../lib/ermAutoCalc'
import { peekDataEntryTarget, takeDataEntryTarget } from '../lib/dataEntryTarget'
import ClaudeDots from '../components/ClaudeDots'

/**
 * Data Entry — live ERM API edition.
 *
 * Replaces the seed-backed CategoryRecordsView when VITE_USE_API=true. Drives
 * the whole screen off the backend and binds EVERY ERM lifecycle category to
 * its own list/save/delete endpoints via the registry in ermApiAdapter
 * (endpointsForCategory):
 *
 *   - categories + fields:  /erm/module/all → /erm/field/get-all-category-fields/{moduleId}
 *   - list / save / delete: resolved per category (risk, assessment, treatment,
 *                           control, review, KRI/KPI, KPA/KPI, escalation, maturity)
 *
 * No seed data is read or written here.
 */

/**
 * The first records list is requested at the same moment as the categories,
 * instead of after them: the category the screen opens on is known up front
 * (the dashboard's deep-link target, else Risk Identification), and its list
 * endpoint does not depend on the categories reply. loadRecords() picks this
 * request up if it is for the same endpoint, so no second request is made.
 * Used once; a miss just means the normal request runs.
 */
let earlyList = null // { name, promise, at }
function startEarlyList() {
  try {
    const target = peekDataEntryTarget()
    const guess = String(target?.categoryName ?? 'risk identification')
    const eps = endpointsForCategory({ categoryName: guess })
    const fn = eps && riskApi[eps.list]
    if (typeof fn !== 'function') return
    const promise = fn(eps.listParams ?? {})
    promise.catch(() => {}) // a failure is retried by loadRecords
    earlyList = { name: eps.list, promise, at: Date.now() }
  } catch {
    earlyList = null
  }
}

/** Unwrap a list payload into an array of records (handles paged + bare). */
function toList(data) {
  if (Array.isArray(data)) return data
  return data?.content ?? data?.risks ?? data?.data ?? []
}

const DEFAULT_PAGE_SIZE = 10
const PAGE_SIZES = [10, 20, 50]

/** Paging facts from a list response: total (or null) and whether another page follows. */
function pageFacts(data, list, page, size) {
  const total = Array.isArray(data) ? null : (data?.totalElements ?? null)
  let hasNext = list.length >= size
  if (typeof data?.hasNext === 'boolean') hasNext = data.hasNext
  else if (typeof data?.last === 'boolean') hasNext = !data.last
  else if (data?.totalPages != null) hasNext = page + 1 < data.totalPages
  else if (total != null) hasNext = (page + 1) * size < total
  return { total, hasNext }
}

/**
 * Position of a category in the lifecycle (or -1). Same order as the rail
 * (CATEGORY_ORDER). After a record is created, the screen auto-advances to the
 * next step's category in this order.
 */
function lifecycleIndex(category) {
  return categoryRank(category?.categoryName)
}

/** The next category after the given one, in lifecycle order (or null). */
function nextLifecycleCategory(current, categories) {
  const idx = lifecycleIndex(current)
  if (idx < 0) return null
  // Rank each category by its lifecycle position, keep those strictly after.
  const ranked = categories
    .map((c) => ({ c, rank: lifecycleIndex(c) }))
    .filter((x) => x.rank > idx)
    .sort((a, b) => a.rank - b.rank)
  return ranked[0]?.c ?? null
}

export default function ErmApiRecordsView({ query = '' }) {
  const [categories, setCategories] = useState([])
  // The category whose records have finished loading. The "record from the
  // dashboard" lookup waits for it, so it never judges a record missing from a
  // list that has not arrived yet.
  const [loadedFor, setLoadedFor] = useState(null)
  // Search text handed over from the dashboard. Applied once the category it
  // belongs to is selected (see the effect that clears the box on a switch).
  const pendingSearch = useRef('')
  // With a record id, the dashboard's search text is only a FALLBACK: used when
  // that record is not in the loaded list (see the focus effect below).
  const fallbackSearch = useRef('')
  const [selectedId, setSelectedId] = useState(null)
  const [records, setRecords] = useState([])
  const [counts, setCounts] = useState({}) // categoryId -> record count
  // Server-side paging. The page is remembered with the category it belongs to,
  // so switching category starts on page 0 without a second request.
  const [pageBy, setPageBy] = useState({ id: null, page: 0 })
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageInfo, setPageInfo] = useState({ total: null, hasNext: false })

  const [loadingCats, setLoadingCats] = useState(true)
  const [loadingRecords, setLoadingRecords] = useState(false)
  const [error, setError] = useState(null)

  const [editing, setEditing] = useState(null) // { record } | { record: null } | null
  const [deleting, setDeleting] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  // After a create, we auto-advance to the next lifecycle category; this shows
  // a brief loader + "moving to …" toast while that happens.
  const [advancing, setAdvancing] = useState(null) // next category name, or null

  // Risk Title picker options for downstream categories (contract §2.4/§2.5).
  const [riskDropdown, setRiskDropdown] = useState([]) // [{ id, title }]
  const riskDetailCache = useRef(new Map()) // riskId -> detail

  // Org/company scope + relation lookups for API-driven dropdowns (§4.1).
  const [scope, setScope] = useState({ organizationId: '', companyId: '' })
  const [lookups, setLookups] = useState({})
  // Company list for the ERM Maturity form's Company Name select.
  const [maturityCompanies, setMaturityCompanies] = useState([])

  // Risk Treatment supporting evidence (one file, uploaded after save).
  const [pendingEvidence, setPendingEvidence] = useState(null)
  // KRA & KPI auto-fill (owner/department from the most-recent risk).
  const [kpaAutofill, setKpaAutofill] = useState(null)
  // Send-for-Approval dialog, opened after an Escalation is created.
  // { sourceRecordId, subject } | null
  const [approvalFor, setApprovalFor] = useState(null)

  // Dashboard drill-down: a record id handed over from the dashboard. While
  // set, the table shows just that record (fetched by id if it isn't in the
  // latest page) with a "Show all records" way out.
  const [focusId, setFocusId] = useState(null)
  const [focusRecord, setFocusRecord] = useState(null) // the row, or false when not found

  const category = useMemo(
    () => categories.find((c) => c.id === selectedId) ?? categories[0] ?? null,
    [categories, selectedId],
  )

  const endpoints = useMemo(() => endpointsForCategory(category), [category])
  // Only endpoints that take page/size can be paged (the KRA & KPI list cannot).
  const paged = !!endpoints && endpoints.listParams != null && 'page' in endpoints.listParams
  const page = pageBy.id === category?.id ? pageBy.page : 0
  const setPage = useCallback((p) => setPageBy({ id: category?.id ?? null, page: p }), [category?.id])
  // Qual/Quant mode config (assessment OR review), or null.
  const modeCfg = useMemo(() => (category ? modeConfigFor(category) : null), [category])
  const catHasMode = !!modeCfg
  const isAssessmentCat = modeCfg?.kind === 'assessment'
  const isReviewCat = useMemo(() => (category ? hasReviewMode(category) : false), [category])
  // Monthly/Quarterly frequency toggle (KRI/KPI).
  const catHasFrequency = useMemo(
    () => (category ? hasFrequencyToggle(category) : false),
    [category],
  )
  // ERM Maturity — a custom scoring form, not the dynamic field form.
  const isMaturity = useMemo(() => {
    const name = String(category?.categoryName ?? '').toLowerCase()
    return name.includes('maturity')
  }, [category])

  // Build a schema for given mode + frequency (passed to the form so it can
  // rebuild when the user flips a toggle). Defaults: Qualitative / Monthly.
  const buildSchemaForMode = useCallback(
    ({ mode = 'Qualitative', frequency = 'Monthly' } = {}) =>
      category ? buildFormSchema(category, lookups, { mode, frequency }) : [],
    [category, lookups],
  )
  const schema = useMemo(
    () =>
      category
        ? buildFormSchema(category, lookups, { mode: 'Qualitative', frequency: 'Monthly' })
        : [],
    [category, lookups],
  )
  const baseColumns = useMemo(
    () => (category ? buildColumns(category, records) : []),
    [category, records],
  )

  // User-chosen column order, remembered per category in this browser.
  const orderKey = category ? `erm:col-order:${category.id}` : null
  const [columnOrder, setColumnOrder] = useState([])
  useEffect(() => {
    if (!orderKey) {
      setColumnOrder([])
      return
    }
    try {
      const saved = JSON.parse(window.localStorage.getItem(orderKey) ?? '[]')
      setColumnOrder(Array.isArray(saved) ? saved : [])
    } catch {
      setColumnOrder([])
    }
  }, [orderKey])

  // Saved order first; columns the backend adds later keep their place at the end.
  const columns = useMemo(() => {
    if (columnOrder.length === 0) return baseColumns
    const byKey = new Map(baseColumns.map((c) => [c.key, c]))
    const ordered = columnOrder.map((k) => byKey.get(k)).filter(Boolean)
    const rest = baseColumns.filter((c) => !columnOrder.includes(c.key))
    return [...ordered, ...rest]
  }, [baseColumns, columnOrder])

  // ERM Maturity only: its list has columns the backend never fills (they read
  // "—" on every row), so they are left out. Other categories keep every column.
  const tableColumns = useMemo(() => {
    if (!isMaturity || records.length === 0) return columns
    const filled = (v) => !(v == null || v === '' || (Array.isArray(v) && v.length === 0))
    return columns.filter((c) => records.some((r) => filled(cellValue(r, c.key))))
  }, [columns, records, isMaturity])

  const moveColumn = useCallback(
    (fromKey, toKey) => {
      const keys = columns.map((c) => c.key)
      const from = keys.indexOf(fromKey)
      const to = keys.indexOf(toKey)
      if (from < 0 || to < 0 || from === to) return
      keys.splice(to, 0, keys.splice(from, 1)[0])
      setColumnOrder(keys)
      try {
        if (orderKey) window.localStorage.setItem(orderKey, JSON.stringify(keys))
      } catch {
        /* storage blocked — the order just won't persist */
      }
    },
    [columns, orderKey],
  )

  function resetColumnOrder() {
    setColumnOrder([])
    try {
      if (orderKey) window.localStorage.removeItem(orderKey)
    } catch {
      /* ignore */
    }
  }

  const bound = !!endpoints
  const canCreate = bound && !!endpoints.save
  const canDelete = bound && !!endpoints.remove
  const downstream = useMemo(
    () => (category ? isDownstreamCategory(category, schema) : false),
    [category, schema],
  )

  // Fire the default list request alongside the categories request (see above).
  useEffect(() => {
    startEarlyList()
  }, [])

  /* ---------------------------------------------------- load categories */

  useEffect(() => {
    let cancelled = false
    setLoadingCats(true)
    setError(null)

    ;(async () => {
      try {
        const modules = await ermConfigApi.getAllModules()
        const list = toList(modules)
        const byModule = await Promise.all(
          list.map(async (m) => {
            const moduleId = m.moduleId ?? m.id
            try {
              const cats = await ermConfigApi.getCategoriesByModuleId(moduleId)
              return toList(cats)
            } catch {
              return []
            }
          }),
        )
        const flat = byModule.flat().map((c, i) => ({
          ...c,
          id: c.categoryId ?? c.id ?? `cat-${i}`,
          categoryName: c.categoryName ?? c.name ?? 'Category',
        }))
        if (!cancelled) {
          // Fixed display order (see CATEGORY_ORDER); unknown categories last.
          const ordered = sortCategories(flat)
          setCategories(ordered)
          // If the user deep-linked from a dashboard table, preselect that
          // category by (loose) name; else the first bound category.
          const target = takeDataEntryTarget()
          const handedId = target?.recordId != null && target.recordId !== ''
          const handedText = target?.search ? String(target.search) : ''
          pendingSearch.current = handedId ? '' : handedText
          fallbackSearch.current = handedId ? handedText : ''
          if (target?.recordId != null && target.recordId !== '') setFocusId(String(target.recordId))
          const wantName = String(target?.categoryName ?? '').trim().toLowerCase()
          const matched = wantName
            ? ordered.find((c) => String(c.categoryName ?? '').trim().toLowerCase().includes(wantName))
            : null
          const risk = matched ?? ordered.find((c) => endpointsForCategory(c)) ?? ordered[0] ?? null
          setSelectedId(risk?.id ?? null)
        }
      } catch (err) {
        if (!cancelled) setError(messageFor(err, 'Could not load categories.'))
      } finally {
        if (!cancelled) setLoadingCats(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  /* -------------------------- counts for the lifecycle completion ticks */

  // The rail shows a tick on every category that already has a record. Those
  // counts are secondary, so they load AFTER the selected category's own
  // records have arrived, and at most three at a time, instead of one request
  // per category all firing with the first paint. A category already counted
  // (including the selected one, counted by loadRecords) is skipped. Failures
  // are ignored per category; it just stays un-ticked.
  const countedRef = useRef(new Set())
  useEffect(() => {
    if (categories.length === 0 || loadingRecords || !category) return undefined
    let cancelled = false
    const queue = categories.filter(
      (c) => c.id !== category.id && !countedRef.current.has(c.id) && endpointsForCategory(c),
    )
    async function worker() {
      while (!cancelled && queue.length) {
        const c = queue.shift()
        const eps = endpointsForCategory(c)
        const listFn = eps && riskApi[eps.list]
        if (typeof listFn !== 'function') continue
        try {
          const data = await inBackground(() => listFn(eps.listParams ?? {}))
          const list = toList(data)
          if (cancelled) return // a newer pass will count it
          countedRef.current.add(c.id)
          setCounts((prev) => ({
            ...prev,
            [c.id]: (Array.isArray(data) ? null : data?.totalElements) ?? list.length,
          }))
        } catch {
          /* leave this category un-ticked; the next pass retries it */
        }
      }
    }
    Promise.all([worker(), worker(), worker()])
    return () => {
      cancelled = true
    }
  }, [categories, category, loadingRecords])

  /* ------------------------------------------------------- load records */

  const loadRecords = useCallback(async () => {
    if (!category || !endpoints) {
      setRecords([])
      return
    }
    const listFn = riskApi[endpoints.list]
    if (typeof listFn !== 'function') {
      setRecords([])
      return
    }
    setLoadingRecords(true)
    setError(null)
    try {
      // Reuse the early request when it is for this endpoint and still fresh.
      const early = earlyList
      earlyList = null
      const params = paged
        ? { ...endpoints.listParams, page, size: pageSize }
        : (endpoints.listParams ?? {})
      // The early request was made for page 0 at the default size.
      const earlyFits = !paged || (page === 0 && pageSize === DEFAULT_PAGE_SIZE)
      let data
      if (earlyFits && early && early.name === endpoints.list && Date.now() - early.at < 30000) {
        data = await early.promise.catch(() => listFn(params))
      } else {
        data = await listFn(params)
      }
      const list = toList(data)
      const facts = pageFacts(data, list, page, pageSize)
      // Deleting the last row of a later page leaves it empty: step back one.
      if (paged && list.length === 0 && page > 0) {
        setPage(page - 1)
        return
      }
      setRecords(list)
      setPageInfo(facts)
      setCounts((c) => ({ ...c, [category.id]: facts.total ?? list.length }))
    } catch (err) {
      setError(messageFor(err, `Could not load ${category.categoryName} records.`))
      setRecords([])
    } finally {
      setLoadingRecords(false)
      setLoadedFor(category.id)
    }
  }, [category, endpoints, paged, page, pageSize, setPage])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  // Find the dashboard's record: in the loaded page first, else by id (Risk
  // Identification has a get-by-id read; other categories only list).
  useEffect(() => {
    if (focusId == null || !category || loadingRecords || loadedFor !== category.id) return undefined
    // The record could not be found. Show the list instead of an empty table,
    // narrowed by the dashboard's search text when it sent one.
    const missed = () => {
      setFocusRecord(false)
      if (fallbackSearch.current) {
        setListSearch(fallbackSearch.current)
        fallbackSearch.current = ''
      }
    }
    const inList = records.find((r) => String(recordId(r, endpoints?.idField)) === focusId)
    if (inList) {
      setFocusRecord(inList)
      return undefined
    }
    const isRisk = String(category.categoryName ?? '').toLowerCase().includes('risk identification')
    if (!isRisk) {
      missed()
      return undefined
    }
    let cancelled = false
    setFocusRecord(null)
    riskApi
      .getRiskById(focusId)
      .then((d) => {
        if (cancelled) return
        if (d && typeof d === 'object') setFocusRecord(d)
        else missed()
      })
      .catch(() => {
        if (!cancelled) missed()
      })
    return () => {
      cancelled = true
    }
  }, [focusId, category, records, loadingRecords, loadedFor])

  // focusRecord: null = still looking, false = not found (show the list).
  const focusedRecords =
    focusId == null || focusRecord === false ? records : focusRecord ? [focusRecord] : []

  // The header's "Search this screen…" box filters the table: a row stays when
  // any of its visible columns contains the text (case-insensitive).
  // The search box in the list; the header box still works too, and the list's
  // own text wins when both are filled.
  const [listSearch, setListSearch] = useState('')
  useEffect(() => {
    setListSearch(pendingSearch.current)
    pendingSearch.current = ''
  }, [category?.id])
  const searchText = listSearch.trim() ? listSearch : query
  const needle = searchText.trim().toLowerCase()
  // "a|b" matches rows containing a OR b (the dashboard hands over several risk
  // titles that way). A single term behaves exactly as before.
  const terms = needle.split('|').map((s) => s.trim()).filter(Boolean)
  const shownRecords = terms.length
    ? focusedRecords.filter((row) =>
        columns.some((column) => {
          const v = cellValue(row, column.key)
          const text = String(Array.isArray(v) ? v.join(' ') : (v ?? '')).toLowerCase()
          return terms.some((term) => text.includes(term))
        }),
      )
    : focusedRecords

  /* ---------------------------------- Risk Title dropdown (downstream) */

  useEffect(() => {
    // Only needed to populate the create/edit form's Risk Title dropdown and
    // KRA & KPI autofill — so don't fetch the risk register just to show a
    // listing. Wait until the form is open.
    if (editing == null) {
      return
    }
    // KRA & KPI has no Risk Title field but still needs the dropdown to find
    // the most-recent risk for owner/department autofill.
    if (!downstream && !endpoints?.isKpaKpi) {
      setRiskDropdown([])
      return
    }
    let cancelled = false
    ;(async () => {
      // The full risk register is the proven source (same payload the table
      // renders, newest-first), so use it first. The lightweight dropdown is
      // a fallback only.
      let list = []
      try {
        list = parseRiskDropdown(
          await inBackground(() => riskApi.getAllRisks({ page: 0, size: 10, sort: 'id,desc' })),
        )
      } catch {
        list = []
      }
      if (list.length === 0) {
        try {
          list = parseRiskDropdown(await inBackground(() => riskApi.getAllRiskDropdown()))
        } catch {
          list = []
        }
      }
      if (!cancelled) setRiskDropdown(list)
    })()
    return () => {
      cancelled = true
    }
  }, [downstream, endpoints, editing])

  /* ------------------------------- relation lookups (§4.1 dropdowns) */

  // Which lookup lists THIS category's form can actually use. A field maps to a
  // list by its system name or its label; fields with no mapping need nothing.
  // Fetching only these (instead of all eleven) makes the form open faster.
  const neededSources = useMemo(() => {
    const need = new Set()
    for (const f of category?.fields ?? []) {
      const src =
        API_FIELD_SOURCE[normKey(f.systemFieldName)] ||
        API_FIELD_LABEL_SOURCE[normKey(f.fieldName ?? f.systemFieldName)]
      if (src) need.add(src)
    }
    if (isMaturity) need.add('departments') // the maturity form's Department Level
    return need
  }, [category, isMaturity])
  const neededKey = [...neededSources].sort().join(',')

  useEffect(() => {
    // These lookups only feed the create/edit FORM's dropdowns. Don't fetch
    // them just because the listing is open (e.g. a deep-link from the
    // dashboard) — that fires a burst of /users/by-role/... calls for nothing.
    // Load them lazily, only once the form is actually open.
    if (editing == null) return
    const { organizationId, companyId } = scope
    let cancelled = false
    ;(async () => {
      // Each source is optional — a failure just leaves that dropdown empty.
      const safe = (p) => p.then((d) => d).catch(() => [])
      // Role-scoped user lists are only available once a company is chosen; a
      // missing company resolves to [] so buildLookups falls back to all users.
      // Only the lists this category's fields use are requested (see
      // neededSources). Every role list falls back to the full user list in
      // buildLookups, so any person-type field needs `users` too.
      const want = (name) => neededSources.has(name)
      const wantsPeople = ['users', 'riskOwners', 'riskChampions', 'approvers', 'primaryResponsibles', 'controlOwners', 'riskReporting'].some(want)
      const none = Promise.resolve([])
      const byRole = (name, fn) => (want(name) && companyId ? safe(fn(companyId)) : none)
      const [
        users,
        departments,
        segments,
        verticals,
        branches,
        riskOwners,
        riskChampions,
        approvers,
        primaryResponsibles,
        controlOwners,
        riskReporting,
      ] = await inBackground(() => Promise.all([
        wantsPeople ? safe(userApi.getAllUsersErm()) : none,
        want('departments') && organizationId
          ? safe(departmentApi.getDepartmentsByOrganization(organizationId))
          : none,
        want('segments') && companyId ? safe(businessUnitApi.getBizSegmentsByCompany(companyId)) : none,
        want('verticals') && companyId ? safe(businessUnitApi.getBizVerticalsByCompany(companyId)) : none,
        want('branches') && companyId ? safe(branchApi.getBranchesByCompany(companyId)) : none,
        byRole('riskOwners', userApi.getRiskOwnerUsers),
        byRole('riskChampions', userApi.getRiskChampionUsers),
        byRole('approvers', userApi.getApproverUsers),
        byRole('primaryResponsibles', userApi.getPrimaryResponsibleUsers),
        byRole('controlOwners', userApi.getControlOwnerUsers),
        byRole('riskReporting', userApi.getRiskReportingUsers),
      ]))
      if (!cancelled) {
        setLookups(
          buildLookups({
            users,
            departments,
            segments,
            verticals,
            branches,
            riskOwners,
            riskChampions,
            approvers,
            primaryResponsibles,
            controlOwners,
            riskReporting,
          }),
        )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [scope, editing])

  /* ------------------- ERM Maturity: company list (GET /org/company/all/{orgId}) */

  useEffect(() => {
    if (editing == null || !isMaturity || !scope.organizationId) return undefined
    let cancelled = false
    inBackground(() => companyApi.getAllCompaniesByOrg(scope.organizationId))
      .then((d) => {
        const list = Array.isArray(d) ? d : (d?.companies ?? [])
        if (!cancelled) {
          setMaturityCompanies(
            list
              .map((c) => ({ id: c.companyId ?? c.id, name: c.companyName ?? c.name }))
              .filter((c) => c.name),
          )
        }
      })
      .catch(() => {
        // The scope's own company still shows as the fallback option.
        if (!cancelled) setMaturityCompanies([])
      })
    return () => {
      cancelled = true
    }
  }, [editing, isMaturity, scope.organizationId])

  /**
   * Resolve a risk by its id and return the §2.5 auto-fill map (sub risks,
   * owner, department, …). Cached so re-selecting a risk is instant.
   */
  const resolveRisk = useCallback(async (riskId) => {
    if (riskId == null || riskId === '') return {}
    const cache = riskDetailCache.current
    if (cache.has(riskId)) return riskAutoFillFromDetail(cache.get(riskId))
    try {
      const detail = await inBackground(() => riskApi.getRiskById(riskId))
      cache.set(riskId, detail)
      return riskAutoFillFromDetail(detail)
    } catch {
      return {}
    }
  }, [])

  /**
   * Review-specific resolver: risk autofill PLUS the risk's latest assessment
   * ratings carried into the Revised fields (contract — review prefill).
   */
  const resolveReviewRisk = useCallback(async (riskId) => {
    const base = await resolveRisk(riskId)
    try {
      const data = await inBackground(() => riskApi.getAllRiskAssessments({ page: 0, size: 10 }))
      const list = toList(data)
      let latest = findLatestAssessment(list, { riskId, title: base.risktitle })
      // Fetch detail for individual likelihood/velocity/impacts when possible.
      const aid = latest ? (latest.assessmentId ?? latest.id) : null
      if (aid) {
        try {
          const detail = await inBackground(() => riskApi.getRiskAssessmentById(aid))
          latest = { ...latest, ...(detail?.data ?? detail ?? {}) }
        } catch {
          /* keep summary */
        }
      }
      if (latest) return { ...base, ...assessmentToReviewAutofill(latest) }
    } catch {
      /* no assessments — just the base autofill */
    }
    return base
  }, [resolveRisk])

  /* -------------------- KRA & KPI: autofill from the most-recent risk */

  useEffect(() => {
    // Only on a KRA & KPI create form, once the risk dropdown has loaded.
    if (!endpoints?.isKpaKpi || editing == null || editing.record) {
      return
    }
    const newest = riskDropdown[0] // dropdown is newest-first
    if (!newest) return
    let cancelled = false
    ;(async () => {
      const autofill = await resolveRisk(newest.id)
      if (!cancelled) {
        // Map onto the KRA & KPI control names.
        setKpaAutofill({
          businessFunctionalOwner: autofill.riskownerid ?? autofill.riskowner ?? '',
          departmentFunction: autofill.function ?? autofill.departmentfunction ?? '',
          riskId: autofill.riskid ?? '',
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [endpoints, editing, riskDropdown, resolveRisk])

  /* ------------------------------------------------------------- writes */

  // ERM Maturity has its own payload (maturityRequest[] per parameter).
  async function handleMaturitySubmit(form) {
    const saveFn = riskApi[endpoints?.save]
    if (typeof saveFn !== 'function') {
      setFormError('No save endpoint is bound for ERM Maturity.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const payload = buildMaturityPayload({
        ...form,
        companyId: form.companyId || scope.companyId || 0,
      })
      await saveFn(payload)
      setEditing(null)
      await loadRecords()
    } catch (err) {
      setFormError(messageFor(err, 'Save failed.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(values) {
    if (!endpoints?.save) return
    const saveFn = riskApi[endpoints.save]
    if (typeof saveFn !== 'function') {
      setFormError('No save endpoint is bound for this category.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const id = editing?.record ? recordId(editing.record, endpoints?.idField) : 0
      // Safety net: re-apply §2 auto-calc on the final values so the payload
      // always carries consistent derived fields, even if the form skipped a
      // recompute.
      // Mode travels on the submitted values (reviewType / riskAnalysisType).
      const submittedMode = values.reviewType ?? values.riskAnalysisType
      let computed = applyAutoCalc(values, schema, category.categoryName, submittedMode)
      // Review: guarantee residualRiskRating (string) + score range on the
      // payload even if the form has no control for it.
      if (isReviewCat) {
        computed = ensureResidualRiskRating(computed)
        if (!computed.reviewType) computed.reviewType = submittedMode || 'Qualitative'
      }
      // Scope ids the backend ties a record to (omitted when not chosen).
      const extra = {}
      if (scope.organizationId) extra.organizationId = Number(scope.organizationId)
      if (scope.companyId) extra.companyId = Number(scope.companyId)
      const payload = valuesToSavePayload(computed, {
        id: id || 0,
        idField: endpoints.idField,
        extra,
        schema,
        isAssessment: isAssessmentCat,
        isTreatment: !!endpoints.isTreatment,
        isKri: !!endpoints.isKri,
        isKpaKpi: !!endpoints.isKpaKpi,
      })
      const saveResult = await saveFn(payload)

      // Treatment: upload any pending supporting-evidence file once the
      // record exists (two-phase create per spec).
      if (endpoints.isTreatment && pendingEvidence) {
        const newId =
          saveResult?.riskResponseTreatmentId ??
          saveResult?.id ??
          saveResult?.treatmentId ??
          (id || null)
        if (newId) {
          try {
            const fd = new FormData()
            fd.append('file', pendingEvidence)
            fd.append('purpose', 'risk-response-treatment')
            await riskApi.uploadRiskTreatmentEvidence(newId, fd)
          } catch {
            setFormError('Record saved, but the evidence upload failed. You can retry on edit.')
          }
        }
        setPendingEvidence(null)
      }
      const wasCreate = !editing?.record
      setEditing(null)
      await loadRecords()

      // Escalation create → route for approval instead of auto-advancing the
      // lifecycle. Pull the (misspelled) escalation id off the save result and
      // open the Send-for-Approval dialog, pre-filling the subject.
      if (endpoints.isEscalation && wasCreate) {
        const escId =
          saveResult?.esclationId ??
          saveResult?.escalationId ??
          saveResult?.id ??
          (id || null)
        if (escId != null) {
          const priority = computed.priority ?? computed.riskpriority ?? ''
          setApprovalFor({
            sourceRecordId: escId,
            subject: `Approval for Escalation #${escId}${priority ? ` (${priority})` : ''}`,
          })
        } else {
          setFormError(
            'Escalation saved, but its id was not returned — could not open the approval step.',
          )
        }
        setSaving(false)
        return
      }

      // Auto-advance (create only): move the rail selection to the next
      // lifecycle category AND open its create form, so the user flows
      // Identification → Assessment → Control → Treatment → Review → … with a
      // brief loader in between and lands straight on the next step's form.
      if (wasCreate) {
        const next = nextLifecycleCategory(category, categories)
        if (next && next.id !== category.id) {
          setAdvancing(next.categoryName)
          await new Promise((r) => setTimeout(r, 650))
          setSelectedId(next.id)
          setAdvancing(null)
          // Open the next step's "New record" form automatically when that
          // category is creatable (has a bound save endpoint). Derived state
          // (schema / endpoints / mode) recomputes from selectedId on this
          // render, so the form opens against the next category.
          const nextEndpoints = endpointsForCategory(next)
          if (nextEndpoints?.save) {
            setFormError(null)
            setPendingEvidence(null)
            setKpaAutofill(null)
            setEditing({ record: null })
          }
        }
      }
    } catch (err) {
      setFormError(messageFor(err, 'Save failed.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    const id = recordId(deleting, endpoints?.idField)
    if (id == null || !endpoints?.remove) {
      setDeleting(null)
      return
    }
    const removeFn = riskApi[endpoints.remove]
    if (typeof removeFn !== 'function') {
      setDeleting(null)
      return
    }
    try {
      await removeFn(id)
      setDeleting(null)
      await loadRecords()
    } catch (err) {
      setError(messageFor(err, 'Delete failed.'))
      setDeleting(null)
    }
  }

  const nameOf = (row) => (row ? (cellValue(row, columns[0]?.key) ?? recordId(row, endpoints?.idField) ?? '') : '')

  /* -------------------------------------------------------------- render */

  return (
    <>
      <PageHeading title="Data entry">
        Capture records against the categories configured for your organization. Connected to the
        live ERM backend.
      </PageHeading>

      {/* Auto-advance banner: shown briefly after a create while the rail
          moves to the next lifecycle step. */}
      {advancing && (
        <div
          role="status"
          className="mt-4 flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent-faint px-4 py-3 text-sm"
        >
          <Spinner />
          <span className="font-semibold">Saved. Moving to {advancing}…</span>
        </div>
      )}

      {/* Scope drives the relation dropdowns (Department / Segment / Vertical /
          Location) — pick the org and company the records belong to. */}
      <ScopePicker
        need="company"
        value={scope}
        onChange={setScope}
        enabled={(!loadingCats && !loadingRecords) || editing !== null}
        background
      />

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
        >
          {error}
        </div>
      )}

      {loadingCats ? (
        <Panel title="Data entry" index={0} className="mt-4">
          <EmptyState>Loading categories from the backend…</EmptyState>
        </Panel>
      ) : categories.length === 0 ? (
        <Panel title="Data entry" index={0} className="mt-4">
          <EmptyState>
            No categories returned by the backend. A Super Admin configures modules and categories
            in Category Management.
          </EmptyState>
        </Panel>
      ) : (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[16rem_1fr]">
          {/* Category rail */}
          <Panel title="Categories" index={0}>
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {categories.map((c) => {
                const active = c.id === category?.id
                const count = counts[c.id]
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusId(null)
                        setFocusRecord(null)
                        setSelectedId(c.id)
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors duration-fast ${
                        active
                          ? 'border-accent/40 bg-accent-faint'
                          : 'border-line hover:border-accent/30 hover:bg-sheen'
                      }`}
                    >
                      <span className="font-head min-w-0 flex-1 text-xs font-semibold">
                        {c.categoryName}
                      </span>
                      {count != null && (
                        <Badge tone={count > 0 ? 'accent' : 'neutral'}>{count}</Badge>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>

          {/* Records for the selected category */}
          <Panel
            title={category?.categoryName ?? 'Records'}
            hint={`${needle ? `${shownRecords.length} of ${records.length}` : (pageInfo.total ?? records.length)} record${(pageInfo.total ?? records.length) === 1 ? '' : 's'} · ${schema.length} fields`}
            index={1}
            titleAddon={
              bound && (
                <span className="group relative block w-full max-w-xs">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted transition-colors duration-fast group-focus-within:text-accent" />
                  <label htmlFor="records-search" className="sr-only">
                    Search {category?.categoryName} records
                  </label>
                  <input
                    id="records-search"
                    type="search"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder={`Search ${category?.categoryName ?? 'records'}…`}
                    className="w-full rounded-xl border-[1.5px] border-line-strong bg-field py-1.5 pr-8 pl-9 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {listSearch && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setListSearch('')}
                      className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-sheen hover:text-ink"
                    >
                      <CloseIcon className="size-3" />
                    </button>
                  )}
                </span>
              )
            }
            action={
              <span className="flex flex-wrap items-center gap-2.5">
                {canCreate && (
                  <Button
                    variant="primary"
                    size="sm"
                    Icon={PlusIcon}
                    onClick={() => {
                      setFormError(null)
                      setEditing({ record: null })
                    }}
                  >
                    New record
                  </Button>
                )}
              </span>
            }
          >
            {!bound ? (
              <EmptyState>
                The {category?.categoryName} category has no bound endpoint.
              </EmptyState>
            ) : loadingRecords || (focusId != null && focusRecord === null) ? (
              <EmptyState>Loading records…</EmptyState>
            ) : (
              <>
              {focusId != null && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent-faint px-3.5 py-2.5 text-sm">
                  <span>
                    {focusRecord
                      ? `Showing record #${focusId} from the dashboard.`
                      : `Record #${focusId} from the dashboard wasn't found in the latest ${records.length} records, so the list is shown${
                          needle ? ` filtered to “${searchText.trim()}”` : ''
                        }.`}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFocusId(null)
                      setFocusRecord(null)
                    }}
                  >
                    Show all records
                  </Button>
                </div>
              )}
              {(needle || columnOrder.length > 0) && (
                <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
                  {needle && (
                    <span className="text-2xs text-muted tabular-nums">
                      {shownRecords.length} of {focusedRecords.length} shown
                    </span>
                  )}
                  {columnOrder.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={resetColumnOrder}>
                      Reset column order
                    </Button>
                  )}
                </div>
              )}
              <SwipeScroll>
              <DataTable
                columns={tableColumns}
                onReorder={moveColumn}
                rows={shownRecords}
                rowKey={(row) => recordId(row, endpoints?.idField) ?? JSON.stringify(row).slice(0, 24)}
                caption={`${category.categoryName} records`}
                empty={
                  needle
                    ? `No records match “${searchText.trim()}”.`
                    : canCreate
                      ? 'No records yet. Create one with “New record”.'
                      : 'No records yet.'
                }
                cell={(row, column) => {
                  const v = cellValue(row, column.key)
                  const has = !(v == null || v === '' || (Array.isArray(v) && v.length === 0))

                  // Rating / priority columns → coloured band badge (expand
                  // bare 1–5 codes to their band label). Unassessed → no badge.
                  if (has && isRiskBandField(column.key, column.label)) {
                    const band = normalizeRiskBand(v)
                    if (band !== 'Unassessed') {
                      return (
                        <span style={riskBandBadgeStyle(band)}>{riskBandLabel(v)}</span>
                      )
                    }
                  }

                  // Score columns → tinted by the band their number falls into.
                  if (has && isRiskScoreField(column.key, column.label)) {
                    const style = riskScoreTintStyle(v)
                    if (style) return <span style={style}>{String(v)}</span>
                  }

                  const text = Array.isArray(v)
                    ? v.join(', ')
                    : v == null || v === ''
                      ? '—'
                      : String(v).replace(/^(\d{4}-\d{2}-\d{2})[ T]00:00:00(\.0+)?$/, '$1')
                  // Short values stay on one line. A long one (a control description, a
                  // list of items) wraps inside a fixed width instead of stretching the
                  // whole table sideways; break-words also splits an unbroken long string.
                  const wrap = text.length > 36
                  const flow = wrap
                    ? 'block w-[22rem] max-w-[22rem] whitespace-normal break-words leading-snug'
                    : 'whitespace-nowrap'
                  return column.primary ? (
                    <span className={`font-head font-semibold ${flow}`}>{text}</span>
                  ) : (
                    <span className={`text-xs text-muted ${flow}`}>{text}</span>
                  )
                }}
                actions={
                  canCreate || canDelete
                    ? (row) => (
                        <>
                          {canCreate && (
                            <Button
                              variant="subtle"
                              size="icon"
                              aria-label="Edit record"
                              onClick={() => {
                                setFormError(null)
                                setEditing({ record: row })
                              }}
                            >
                              <PencilIcon className="size-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="subtle"
                              size="icon"
                              aria-label="Delete record"
                              onClick={() => setDeleting(row)}
                              className="hover:text-warn"
                            >
                              <TrashIcon className="size-3.5" />
                            </Button>
                          )}
                        </>
                      )
                    : undefined
                }
              />
              </SwipeScroll>
              {paged && focusId == null && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-2xs text-muted">
                  <span className="tabular-nums">
                    {records.length === 0
                      ? '0 records'
                      : pageInfo.total != null
                        ? `${page * pageSize + 1}–${page * pageSize + records.length} of ${pageInfo.total} records`
                        : `${page * pageSize + 1}–${page * pageSize + records.length} · page ${page + 1}`}
                  </span>
                  <span className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5">
                      Rows
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value))
                          setPage(0)
                        }}
                        className="rounded-lg border border-line-strong bg-field px-1.5 py-1 text-2xs text-ink"
                      >
                        {PAGE_SIZES.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={page <= 0}
                      onClick={() => setPage(page - 1)}
                      className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={!pageInfo.hasNext}
                      onClick={() => setPage(page + 1)}
                      className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
                    >
                      Next
                    </button>
                  </span>
                </div>
              )}
              </>
            )}
          </Panel>
        </div>
      )}

      {/* Create / edit record */}
      <Modal
        wide
        open={editing !== null}
        title={editing?.record ? `Edit ${category?.categoryName}` : `New ${category?.categoryName}`}
        onClose={() => {
          if (saving) return
          setFormError(null)
          setEditing(null)
          setPendingEvidence(null)
          setKpaAutofill(null)
        }}
      >
        {editing !== null && (
          <div className="relative">
            {/* Save loader overlay — blocks the form while the request runs. */}
            {saving && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-field/70 backdrop-blur-sm">
                <div className="flex items-center gap-3 rounded-xl border border-line bg-field px-4 py-3 shadow-chip">
                  <Spinner />
                  <span className="text-sm font-semibold">Saving…</span>
                </div>
              </div>
            )}
            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
              >
                {formError}
              </div>
            )}
            {isMaturity ? (
              <ErmMaturityForm
                key={`${category?.id ?? 'cat'}:maturity`}
                lookups={lookups}
                companies={maturityCompanies}
                defaultCompany={
                  scope.companyName
                    ? { id: scope.companyId, name: scope.companyName }
                    : null
                }
                busy={saving}
                onSubmit={handleMaturitySubmit}
                onCancel={() => {
                  setFormError(null)
                  setEditing(null)
                }}
              />
            ) : (
              <ErmApiForm
                key={`${category?.id ?? 'cat'}:${editing.record ? recordId(editing.record, endpoints?.idField) : 'new'}`}
                schema={schema}
                record={editing.record ? recordToValues(editing.record, schema) : null}
                categoryName={category?.categoryName}
                riskDropdown={downstream ? riskDropdown : null}
                resolveRisk={downstream ? (isReviewCat ? resolveReviewRisk : resolveRisk) : null}
                hasMode={catHasMode}
                modeKey={modeCfg?.modeKey ?? 'riskAnalysisType'}
                modeLabel={modeCfg?.label ?? 'Assessment Type'}
                hasFrequency={catHasFrequency}
                buildSchema={catHasMode || catHasFrequency ? buildSchemaForMode : null}
                onEvidenceFile={endpoints?.isTreatment ? setPendingEvidence : null}
                initialAutofill={endpoints?.isKpaKpi ? kpaAutofill : null}
                busy={saving}
                onSubmit={handleSubmit}
                onCancel={() => {
                  setFormError(null)
                  setEditing(null)
                }}
              />
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete this ${category?.categoryName?.toLowerCase()} record?`}
        name={nameOf(deleting)}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />

      {/* Send-for-Approval — opened after an Escalation is created. */}
      <SendForApprovalDialog
        open={approvalFor !== null}
        sourceModule="ESCALATION"
        sourceRecordId={approvalFor?.sourceRecordId}
        defaultSubject={approvalFor?.subject ?? ''}
        onClose={() => setApprovalFor(null)}
        onSubmitted={() => setApprovalFor(null)}
      />
    </>
  )
}

/* ------------------------------------------------------------------ helpers */

/** A small loader — the orbiting-planet loader. */
function Spinner() {
  return <ClaudeDots size={28} />
}

function messageFor(err, fallback) {
  if (err instanceof ApiError) {
    if (err.status === 'UNAUTHORIZED') return 'Your session expired. Please sign in again.'
    return err.message || fallback
  }
  return err?.message || fallback
}
