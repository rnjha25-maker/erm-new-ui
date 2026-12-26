import { useEffect, useMemo, useRef, useState } from 'react'
import Badge from '../components/Badge'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import HorizontalBars from '../components/HorizontalBars'
import KriMonitorTable from '../components/KriMonitorTable'
import MaturityFunctionalOverview from '../components/MaturityFunctionalOverview'
import MaturityScorecard from '../components/MaturityScorecard'
import MaturityStepper from '../components/MaturityStepper'
import ContactSection from '../components/ContactSection'
import RiskRegisterTable from '../components/RiskRegisterTable'
import AllFieldsTable from '../components/AllFieldsTable'
import DashboardOverview from '../components/DashboardOverview'
import GraphComparison from '../components/GraphComparison'
import { useDashboardOverview } from '../hooks/useDashboardOverview'
import { useDashboardFilterOptions } from '../hooks/useDashboardFilterOptions'
import { useLiveScope } from '../hooks/useLiveScope'
import { useSuperAdminDashboard } from '../hooks/useSuperAdminDashboard'
import SuperAdminDashboard from '../components/SuperAdminDashboard'
import { USE_API } from '../api/config'
import { getToken } from '../api/client'
import {
  KpiPeriodicalTable,
  KpiRatingLegend,
  KraKpiTable,
  KriAppetiteTable,
  KriEvaluationTable,
  RatingLegend,
  RiskEscalationMatrix,
  RiskMovementSummary,
  RiskRatingAppetiteTable,
} from '../components/RiskReportTables'
import PageHeading from '../components/PageHeading'
import RiskHeatmap from '../components/RiskHeatmap'
import RiskSummaryCards from '../components/RiskSummaryCards'
import {
  ChartBar,
  ChartBarSeries,
  ChartDonut,
  ChartLine,
  ChartPie,
  ChartScatter,
  ChartStackedBar,
} from '../components/RiskCharts'
import Panel from '../components/Panel'
import RiskMatrix from '../components/RiskMatrix'
import ScopeBanner from '../components/ScopeBanner'
import SegmentedToggle from '../components/SegmentedToggle'
import StatCard from '../components/StatCard'
import { ChartIcon, ClipboardIcon, GaugeIcon, ShieldIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import {
  dynamicControlAssessments,
  dynamicKriReadings,
  dynamicKris,
  dynamicMaturity,
  dynamicRisks,
  dynamicTreatments,
} from '../lib/dynamicModule'
import { MATURITY_DIMENSIONS, MATURITY_LEVELS, RISK_CATEGORIES } from '../lib/options'
import {
  bandCounts,
  controlEffectiveness,
  inherent,
  kriStatus,
  maturityScore,
  readingsFor,
  residual,
  topRisks,
} from '../lib/risk'

/**
 * BRD §7 — the dashboard.
 *
 * Every widget reads from `rows()`, which is already narrowed to the session's
 * scope, so §7.1's "no cross-scope data leakage" is a property of the data
 * layer rather than something each widget has to remember.
 *
 * The §7.2 filter bar narrows further *within* that scope. Filters cascade the
 * way the BRD specifies — choosing a company limits the location list, which
 * limits the department list — and every widget on the page reads the same
 * filtered set.
 *
 * Not implemented, and visible as such rather than faked: §7.1 drag-and-drop
 * widget rearrangement, saved layouts, named dashboard tabs, auto-refresh and
 * PDF/PNG export. Those need a persistence and rendering backend this build
 * does not have.
 */

const VIEWS = [
  { id: 'inherent', label: 'Inherent' },
  { id: 'residual', label: 'Residual' },
]

/** Scope keys for the dynamic Risk Identification collection (full placement). */
const DYN_SCOPE = {
  groupKey: 'groupId',
  companyKey: 'companyId',
  locationKey: 'locationId',
  departmentKey: 'departmentId',
  segmentKey: 'segmentId',
  verticalKey: 'verticalId',
}

/** Rating-band series for the by-location / by-group horizontal bars. */
const RATING_BAND_SERIES = [
  { key: 'Critical', label: 'Critical', color: 'var(--color-warn)' },
  { key: 'High', label: 'High', color: 'var(--color-accent-2)' },
  { key: 'Medium', label: 'Medium', color: 'var(--color-muted)' },
  { key: 'Low', label: 'Low', color: 'var(--color-accent)' },
]

export default function DashboardView({ onNavigate }) {
  const { db, session, rows, all, scoped, label, can } = useErm()
  // Real org / company name for a live session (the seed scope is a demo one).
  const liveScope = useLiveScope()

  const [basis, setBasis] = useState('inherent')
  const [filters, setFilters] = useState({
    companyId: '',
    locationId: '',
    departmentId: '',
    category: '',
    band: '',
    // UI-only filters (no data wiring yet) — presentation controls matching
    // the reference filter rail. They hold selection state but don't narrow
    // the charts, so nothing recomputes and no request is made.
    evaluationFrequency: 'All Charts',
    year: String(new Date().getFullYear()),
    reportingFrequency: 'Year',
  })

  const useResidual = basis === 'residual'

  /* ------------------------------------------- live overview API wiring */

  // Which dashboard to show: 'live' (the API overview) or 'static' (the
  // seed-based widgets). Defaults to live when the API is enabled so you land
  // on real data, with a toggle to flip back and compare.
  const [view, setView] = useState('live')

  // The performance tab (KRI vs KPI) and the two independent paginations are
  // overview-only state — they don't touch the seed-based widgets below.
  const [indicator, setIndicator] = useState('KRI')
  const [registerPage, setRegisterPage] = useState(0)
  const [performancePageIdx, setPerformancePageIdx] = useState(0)
  const [performanceRecordId, setPerformanceRecordId] = useState(null)

  // The filter rail's Evaluation Frequency maps to the API's supported enum.
  // Only MONTHLY / QUARTERLY are evaluation frequencies, and each one NARROWS
  // the KRI/KPI rows to indicators on that cadence. All Charts / Half-Yearly /
  // Yearly are not frequencies, so nothing is sent and every indicator comes
  // back (forcing MONTHLY here hid all the quarterly ones).
  const apiFrequency =
    filters.evaluationFrequency === 'Quarterly'
      ? 'QUARTERLY'
      : filters.evaluationFrequency === 'Monthly'
        ? 'MONTHLY'
        : undefined
  // Reporting Frequency maps straight onto periodType (Year→YEAR, etc.).
  const apiPeriodType = (filters.reportingFrequency || 'Year').toUpperCase()

  // The Super Admin sits above the tenant model and has an org-wide dashboard
  // of its own. It must NOT hit the per-tenant ERM endpoints (the backend
  // 401s those for a platform admin), so the ERM overview fetch is disabled
  // for a Super Admin and only the Super Admin dashboard call runs.
  const isSuperAdmin = session?.role?.code === 'SUPER_ADMIN'

  const overview = useDashboardOverview(
    {
      year: filters.year,
      yearType: 'CALENDAR',
      periodType: apiPeriodType,
      companyId: filters.companyId,
      branchId: filters.locationId,
      functionId: filters.departmentId,
      indicator,
      frequency: apiFrequency,
      page: registerPage,
      size: 10,
      performancePage: performancePageIdx,
      performanceSize: 10,
      performanceRecordId,
    },
    { enabled: !isSuperAdmin },
  )

  /* --------------------------------------------- Super Admin dashboard */

  // Served by GET /org/dashboard/get-dashboard-data/{period}. Fetched and
  // rendered instead of the per-tenant ERM overview for a Super Admin session.
  const superAdmin = useSuperAdminDashboard(
    (filters.reportingFrequency || 'Year').toLowerCase(),
    { enabled: isSuperAdmin },
  )

  // Reset paging / selection when the scope or window changes, so a stale page
  // index can't point past a smaller result set.
  const overviewFilterKey = [
    filters.year,
    apiPeriodType,
    filters.companyId,
    filters.locationId,
    filters.departmentId,
    indicator,
    apiFrequency,
  ].join('|')
  const lastFilterKey = useRef(overviewFilterKey)
  useEffect(() => {
    if (lastFilterKey.current !== overviewFilterKey) {
      lastFilterKey.current = overviewFilterKey
      setRegisterPage(0)
      setPerformancePageIdx(0)
      setPerformanceRecordId(null)
    }
  }, [overviewFilterKey])

  /* --------------------------------------------------- §7.2 filter sources */

  // Live view: the rail's ids go to the overview API, so its options must be
  // real backend ids (companies → branches → departments) and the category /
  // level keys the API reports. The static view keeps the seed lists.
  const liveFilters = overview.active && view === 'live'
  // The overview request is the one the user is waiting on, so it goes first.
  // The filter rail's company / branch / department lookups start only once it
  // has answered (or failed), instead of competing with it for the connection.
  // `data` stays set across later refetches, so the rail doesn't blank out when
  // a filter changes.
  const overviewSettled = Boolean(overview.data) || Boolean(overview.error)
  const liveOptions = useDashboardFilterOptions({
    enabled: liveFilters && overviewSettled,
    companyId: filters.companyId,
    branchId: filters.locationId,
    overview: overview.data,
  })

  // Seed and live ids are different, so a selection can't carry across the
  // live/static switch — clear the scope + risk selections when it flips.
  const lastLive = useRef(liveFilters)
  useEffect(() => {
    if (lastLive.current === liveFilters) return
    lastLive.current = liveFilters
    setFilters((f) => ({ ...f, companyId: '', locationId: '', departmentId: '', category: '', band: '' }))
  }, [liveFilters])

  const companies = scoped('companies', { groupKey: 'groupId', companyKey: 'id' })
  const locations = scoped('locations', {
    groupKey: 'groupId',
    companyKey: 'companyId',
    locationKey: 'id',
  }).filter((l) => !filters.companyId || l.companyId === filters.companyId)
  const departments = scoped('departments', {
    groupKey: 'groupId',
    companyKey: 'companyId',
    locationKey: 'locationId',
    departmentKey: 'id',
  }).filter(
    (d) =>
      (!filters.companyId || d.companyId === filters.companyId) &&
      (!filters.locationId || d.locationId === filters.locationId),
  )

  /** Applies the §7.2 filter bar to any scope-narrowed collection. */
  function applyFilters(list, { includeRiskFilters = false } = {}) {
    return list.filter((row) => {
      if (filters.companyId && row.companyId !== filters.companyId) return false
      if (filters.locationId && row.locationId !== filters.locationId) return false
      if (filters.departmentId && row.departmentId !== filters.departmentId) return false

      if (includeRiskFilters) {
        if (filters.category && row.category !== filters.category) return false
        if (filters.band) {
          const band = (useResidual ? residual(row) : inherent(row)).band
          if (band !== filters.band) return false
        }
      }

      return true
    })
  }

  // Risk charts are driven by the dynamic ERM lifecycle records (Data entry →
  // Risk Identification + Risk Assessment) when any exist, falling back to the
  // seeded risk register otherwise. Dynamic risks are scoped to the session's
  // visible Risk Identification records.
  const risks = useMemo(() => {
    const dyn = dynamicRisks(db)
    if (dyn.length > 0) {
      const visibleIds = new Set(scoped('catrec-3915', DYN_SCOPE).map((r) => r.id))
      const scopedDyn = dyn.filter((r) => visibleIds.has(r.id))
      return applyFilters(scopedDyn, { includeRiskFilters: true })
    }
    return applyFilters(rows('risks'), { includeRiskFilters: true })
  }, [db, scoped, rows, filters, useResidual])
  const treatments = useMemo(() => {
    const dyn = dynamicTreatments(db)
    if (dyn.length > 0) {
      const visibleIds = new Set(scoped('catrec-3784', DYN_SCOPE).map((r) => r.id))
      return applyFilters(dyn.filter((t) => visibleIds.has(t._srcId ?? t.id)))
    }
    return applyFilters(rows('treatments'))
  }, [db, scoped, rows, filters])

  const kris = useMemo(() => {
    const dyn = dynamicKris(db)
    if (dyn.length > 0) {
      const visibleIds = new Set(scoped('catrec-9372', DYN_SCOPE).map((r) => r.id))
      return applyFilters(dyn.filter((k) => visibleIds.has(k.id)))
    }
    return applyFilters(rows('kris'))
  }, [db, scoped, rows, filters])

  // The Risk Identification category + a risk-id → raw-record map, so the
  // Risk register table can render EVERY captured field (not just the derived
  // report columns), resolving relation ids to names via label().
  const riskCategory = useMemo(
    () =>
      (db.fieldCategories ?? []).find(
        (c) => String(c.categoryId ?? c.id) === '3915',
      ) ?? null,
    [db.fieldCategories],
  )
  const riskRawById = useMemo(() => {
    const map = {}
    for (const rec of db['catrec-3915'] ?? []) map[rec.id] = rec
    return map
  }, [db])

  // Build { category, records } for any category id, scoped to the session's
  // visible records, so each dashboard section can show a complete all-fields
  // table beneath its report. Returns null when the category has no records
  // (so the all-fields panel can be hidden rather than show empty).
  const catData = useMemo(() => {
    const byId = (cid) => {
      const category =
        (db.fieldCategories ?? []).find((c) => String(c.categoryId ?? c.id) === cid) ?? null
      if (!category) return null
      const records = scoped(`catrec-${cid}`, DYN_SCOPE)
      return records.length > 0 ? { category, records } : null
    }
    return {
      riskIdentification: byId('3915'),
      riskAssessment: byId('4843'),
      riskReview: byId('20565'),
      treatment: byId('3784'),
      control: byId('3731'),
      kri: byId('9372'),
      kraKpi: byId('55347'),
      escalation: byId('55482'),
      maturity: byId('4638'),
    }
  }, [db, scoped])
  const controlAssessments = useMemo(() => {
    const dyn = dynamicControlAssessments(db)
    if (dyn.length > 0) {
      const visibleIds = new Set(scoped('catrec-3731', DYN_SCOPE).map((r) => r.id))
      return applyFilters(dyn.filter((c) => visibleIds.has(c.id)))
    }
    return applyFilters(rows('controlAssessments'))
  }, [db, scoped, rows, filters])

  const maturity = useMemo(() => {
    const dyn = dynamicMaturity(db)
    if (dyn.length > 0) return dyn
    return applyFilters(rows('maturityAssessments'))
  }, [db, rows, filters])

  // All KRI readings — synthetic for dynamic KRIs, else the seeded ones.
  const kriReadings = useMemo(() => {
    const dyn = dynamicKriReadings(db)
    return dyn.length > 0 ? dyn : all('kriReadings')
  }, [db, all])
  const approvals = scoped('approvals', { groupKey: 'groupId', companyKey: 'companyId' })

  /* ----------------------------------------------------- §7.3 widget data */

  const bands = bandCounts(risks, { useResidual })

  const byCategory = RISK_CATEGORIES.map((category) => ({
    label: category,
    value: risks.filter((r) => r.category === category).length,
  })).filter((slice) => slice.value > 0)

  const byDepartment = departments
    .map((d) => ({
      label: d.name,
      value: risks.filter((r) => r.departmentId === d.id).length,
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  const treatmentMix = ['Not Started', 'In Progress', 'Completed', 'Overdue', 'Cancelled']
    .map((status) => ({
      label: status,
      value: treatments.filter((t) => t.status === status).length,
    }))
    .filter((s) => s.value > 0)

  /* §7.3 Risk register by lifecycle status — a quick bar of where risks sit. */
  const byStatus = ['Draft', 'Submitted', 'Under Review', 'Approved']
    .map((status) => ({
      label: status,
      value: risks.filter((r) => r.status === status).length,
      tone: 'info',
    }))
    .filter((s) => s.value > 0)

  /**
   * §7.3 Risk trend — risks identified cumulatively by month. Bucketed from the
   * `identifiedOn` date so it reflects the real register rather than a fixed
   * series. Shows how the register has grown across the months present.
   */
  const riskTrend = useMemo(() => {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const perMonth = new Map()
    for (const r of risks) {
      const d = r.identifiedOn ? new Date(`${r.identifiedOn}T00:00:00`) : null
      if (!d || Number.isNaN(d.getTime())) continue
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      perMonth.set(key, (perMonth.get(key) ?? 0) + 1)
    }
    const keys = [...perMonth.keys()].sort()
    let running = 0
    return keys.map((key) => {
      running += perMonth.get(key)
      const [, m] = key.split('-')
      return { label: MONTHS[Number(m) - 1], value: running }
    })
  }, [risks])

  const kriRows = kris.map((kri) => {
    const history = readingsFor(kriReadings, kri.id)
    const latest = history[0]
    return { kri, latest, ...kriStatus(kri, latest?.actual) }
  })

  const kriBreaches = kriRows.filter((r) => r.status === 'Red' || r.status === 'Amber')

  const overdue = [
    ...treatments
      .filter((t) => t.status === 'Overdue')
      .map((t) => ({ id: t.id, type: 'Treatment', name: t.name, due: t.targetDate, view: 'treatments' })),
    ...approvals
      .filter((a) => a.status === 'Overdue')
      .map((a) => ({ id: a.id, type: 'Approval', name: `${a.module} — ${a.stage}`, due: a.dueOn, view: 'approvals' })),
  ]

  const maturityLatest = maturity[0]
  const maturityOverall = maturityLatest
    ? maturityScore(maturityLatest, MATURITY_DIMENSIONS)
    : null

  const controlMix = controlAssessments.map((ca) => controlEffectiveness(ca))
  const avgControl =
    controlMix.length > 0
      ? (controlMix.reduce((s, c) => s + c.score, 0) / controlMix.length).toFixed(1)
      : '—'

  const myActions = treatments.filter(
    (t) => t.ownerId === session.userId && t.status !== 'Completed',
  )

  // Function-wise compliance summary — treatment plans per department, framed
  // as the reference's compliance buckets:
  //   Completed → Timely   Overdue → Late   In Progress / Not Started → Not (yet)
  const complianceByFunction = (() => {
    const bucket = (s) =>
      s === 'Completed' ? 'Timely' : s === 'Overdue' ? 'Late' : 'Pending'
    const rows = departments
      .map((d) => {
        const inD = treatments.filter((t) => t.departmentId === d.id)
        const name = d.name.length > 20 ? `${d.name.slice(0, 19)}…` : d.name
        return {
          label: name,
          Timely: inD.filter((t) => bucket(t.status) === 'Timely').length,
          Pending: inD.filter((t) => bucket(t.status) === 'Pending').length,
          Late: inD.filter((t) => bucket(t.status) === 'Late').length,
        }
      })
      .filter((row) => row.Timely + row.Pending + row.Late > 0)
    const total = {
      label: 'Total',
      Timely: treatments.filter((t) => t.status === 'Completed').length,
      Pending: treatments.filter((t) => t.status === 'In Progress' || t.status === 'Not Started').length,
      Late: treatments.filter((t) => t.status === 'Overdue').length,
    }
    return [total, ...rows]
  })()

  const filterCount = Object.values(filters).filter(Boolean).length

  // Scatter heatmap — each risk a dot at (impact, likelihood), coloured by its
  // velocity (how fast the risk would bite), joined from its assessment.
  const scatterHeatmap = useMemo(() => {
    const assessments = applyFilters(rows('riskAssessments'))
    const velByRisk = new Map(assessments.map((a) => [a.riskId, a.velocity]))
    const scaleNum = (v) => {
      const m = String(v ?? '').match(/\d+/)
      return m ? Number(m[0]) : 0
    }
    const velocityColor = (v = '') =>
      /immediate|short/i.test(v)
        ? { color: 'var(--color-warn)', band: 'Very Rapid' }
        : /medium/i.test(v)
          ? { color: 'var(--color-accent-2)', band: 'Rapid' }
          : { color: 'var(--color-accent)', band: 'Slow' }
    return risks
      .map((r) => {
        const vel = velByRisk.get(r.id)
        const { color, band } = velocityColor(vel)
        return {
          x: scaleNum(r.impact),
          y: scaleNum(r.likelihood),
          name: r.title.length > 24 ? `${r.title.slice(0, 23)}…` : r.title,
          velocity: vel ? `${band} — ${vel}` : band,
          color,
        }
      })
      .filter((d) => d.x > 0 && d.y > 0)
  }, [risks, rows, filters])

  /* ---------------------------------------- data for the Recharts widgets */

  // Risk-by-category as a themed donut (replaces the hand-rolled DonutChart).
  const categoryDonut = byCategory.map((c, i) => ({
    label: c.label,
    value: c.value,
    color: [
      'var(--color-accent)',
      'var(--color-info)',
      'var(--color-warn)',
      'var(--color-accent-2)',
      'var(--color-muted)',
    ][i % 5],
  }))

  // Department exposure, stacked by severity band — the reference's stacked bar.
  const deptExposure = departments
    .map((d) => {
      const inDept = risks.filter((r) => r.departmentId === d.id)
      const band = (r) => (useResidual ? residual(r) : inherent(r)).band
      return {
        label: d.name.length > 12 ? `${d.name.slice(0, 11)}…` : d.name,
        Low: inDept.filter((r) => band(r) === 'Low').length,
        Medium: inDept.filter((r) => band(r) === 'Medium').length,
        High: inDept.filter((r) => band(r) === 'High').length,
        Critical: inDept.filter((r) => band(r) === 'Critical').length,
        total: inDept.length,
      }
    })
    .filter((d) => d.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)

  // Reporting-frequency distribution of KRIs — the reference's purple bar.
  const reportingFrequency = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Annually']
    .map((freq) => ({
      label: freq,
      value: kris.filter((k) => (k.frequency ?? '').toLowerCase() === freq.toLowerCase())
        .length,
    }))
    .filter((f) => f.value > 0)

  // Target vs actual KRI performance across the periods on record — the line.
  // Readings carry the actual; the target is the KRI's amber threshold (the
  // level it should stay within), averaged across the KRIs reporting that
  // period so one line reads the whole book of indicators.
  const targetActual = useMemo(() => {
    const amberByKri = new Map(kris.map((k) => [k.id, Number(k.amberThreshold) || 0]))
    const readings = kris.flatMap((k) =>
      readingsFor(kriReadings, k.id).map((r) => ({ ...r, kriId: k.id })),
    )
    const byPeriod = new Map()
    for (const r of readings) {
      if (!r.period) continue
      const slot = byPeriod.get(r.period) ?? { actual: 0, target: 0, n: 0 }
      slot.actual += Number(r.actual) || 0
      slot.target += amberByKri.get(r.kriId) ?? 0
      slot.n += 1
      byPeriod.set(r.period, slot)
    }
    return [...byPeriod.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([period, s]) => ({
        label: period,
        Actual: s.n ? Math.round(s.actual / s.n) : 0,
        Target: s.n ? Math.round(s.target / s.n) : 0,
      }))
  }, [kris, all])

  // Left-rail quick stats.
  const quickStats = [
    { label: 'Active KRIs', value: kris.length },
    { label: 'Departments', value: departments.length },
    {
      label: 'Risk owners',
      value: new Set(risks.map((r) => r.ownerId).filter(Boolean)).size,
    },
  ]

  // Dynamic category records — counts of the records captured through the
  // Super-Admin-configured categories (Category Management → Data entry).
  // Reads each category's per-category collection directly from the db.
  const dynamicRecordBars = useMemo(() => {
    return (db.fieldCategories ?? [])
      .map((c) => ({
        label: c.categoryName,
        value: (db[`catrec-${c.categoryId ?? c.id}`] ?? []).length,
      }))
      .filter((r) => r.value > 0)
      .sort((a, b) => b.value - a.value)
  }, [db])
  const dynamicRecordTotal = dynamicRecordBars.reduce((s, r) => s + r.value, 0)

  // Rating-wise status: per band + Total, stacked by Open / In Progress /
  // Closed. The lifecycle statuses map onto those buckets:
  //   Draft, Submitted  → Open     Under Review → In Progress     Approved → Closed
  const statusOf = (r) =>
    r.status === 'Approved' ? 'Closed' : r.status === 'Under Review' ? 'In Progress' : 'Open'
  const ratingBands = ['Critical', 'High', 'Medium', 'Low']
  const ratingStatus = [
    ...ratingBands.map((band) => {
      const inBand = risks.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band)
      return {
        label: band,
        Open: inBand.filter((r) => statusOf(r) === 'Open').length,
        'In Progress': inBand.filter((r) => statusOf(r) === 'In Progress').length,
        Closed: inBand.filter((r) => statusOf(r) === 'Closed').length,
      }
    }),
    {
      label: 'Total',
      Open: risks.filter((r) => statusOf(r) === 'Open').length,
      'In Progress': risks.filter((r) => statusOf(r) === 'In Progress').length,
      Closed: risks.filter((r) => statusOf(r) === 'Closed').length,
    },
  ].filter((row) => row.Open + row['In Progress'] + row.Closed > 0)

  // Risk by source: Internal vs External (anything not "Internal").
  const bySource = [
    { label: 'Internal', value: risks.filter((r) => r.source === 'Internal').length, color: 'var(--color-info)' },
    { label: 'External', value: risks.filter((r) => r.source && r.source !== 'Internal').length, color: 'var(--color-accent-2)' },
  ].filter((d) => d.value > 0)

  // Risk ratings by LOCATION and by GROUP COMPANY — horizontal stacked bars,
  // one row per entity plus a Total row, stacked by rating band.
  const RATING_SERIES_KEYS = ['Critical', 'High', 'Medium', 'Low']
  const bandCountsBy = (list, keyField) => {
    const rows = list
      .map((e) => {
        const inE = risks.filter((r) => r[keyField] === e.id)
        const row = { label: e.name, id: e.id }
        for (const band of RATING_SERIES_KEYS) {
          row[band] = inE.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band).length
        }
        return row
      })
      .filter((row) => RATING_SERIES_KEYS.some((b) => row[b] > 0))
    const total = { label: 'Total' }
    for (const band of RATING_SERIES_KEYS)
      total[band] = risks.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band).length
    return [total, ...rows]
  }
  const ratingsByLocation = bandCountsBy(locations, 'locationId')
  const groupCompanies = scoped('groupCompanies', { groupKey: 'id' })
  const ratingsByGroup = bandCountsBy(groupCompanies, 'groupId')

  // Risk ratings by CATEGORY — horizontal stacked bars, one row per risk
  // category, stacked by rating band (no Total row; categories are the axis).
  const ratingsByCategory = [...new Set(risks.map((r) => r.category))]
    .filter(Boolean)
    .map((category) => {
      const inCat = risks.filter((r) => r.category === category)
      const row = { label: category }
      for (const band of RATING_SERIES_KEYS)
        row[band] = inCat.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band).length
      return row
    })
    .filter((row) => RATING_SERIES_KEYS.some((b) => row[b] > 0))

  // Category-wise ratings — the inverse cut: x-axis is the rating band (+
  // Total), and each bar is stacked by risk CATEGORY. Series are the actual
  // categories present in scope.
  const categoriesInScope = [...new Set(risks.map((r) => r.category))].filter(Boolean)
  const CATEGORY_SERIES = categoriesInScope.map((c, i) => ({
    key: c,
    label: c,
    color: [
      'var(--color-accent-strong)',
      'var(--color-warn)',
      'var(--color-muted)',
      'var(--color-accent-2)',
      'var(--color-info)',
      'var(--color-accent)',
    ][i % 6],
  }))
  const bandOrder = ['Critical', 'High', 'Medium', 'Low']
  const categoryByBand = [
    ...bandOrder.map((band) => {
      const inBand = risks.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band)
      const row = { label: band }
      for (const c of categoriesInScope) row[c] = inBand.filter((r) => r.category === c).length
      return row
    }),
    (() => {
      const total = { label: 'Total' }
      for (const c of categoriesInScope) total[c] = risks.filter((r) => r.category === c).length
      return total
    })(),
  ]

  // Risk ratings by OWNER — one bar per risk owner (+ Total), stacked by
  // category. Owner names resolved from the users collection.
  const ownersInScope = [...new Set(risks.map((r) => r.ownerId).filter(Boolean))]
  const ratingsByOwner = [
    ...ownersInScope
      .map((ownerId) => {
        const owned = risks.filter((r) => r.ownerId === ownerId)
        const name = label('users', ownerId)
        const row = { label: name.length > 12 ? `${name.slice(0, 11)}…` : name }
        for (const c of categoriesInScope) row[c] = owned.filter((r) => r.category === c).length
        return row
      })
      .filter((row) => categoriesInScope.some((c) => row[c] > 0)),
    (() => {
      const total = { label: 'Total' }
      for (const c of categoriesInScope) total[c] = risks.filter((r) => r.category === c).length
      return total
    })(),
  ]

  // Function-wise (department) rating summary — vertical stacked bars per
  // department plus a Total column, stacked by rating band.
  const ratingsByFunction = (() => {
    const rows = departments
      .map((d) => {
        const inD = risks.filter((r) => r.departmentId === d.id)
        const row = { label: d.name.length > 14 ? `${d.name.slice(0, 13)}…` : d.name }
        for (const band of RATING_SERIES_KEYS)
          row[band] = inD.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band).length
        return row
      })
      .filter((row) => RATING_SERIES_KEYS.some((b) => row[b] > 0))
    const total = { label: 'Total' }
    for (const band of RATING_SERIES_KEYS)
      total[band] = risks.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band).length
    return [...rows, total]
  })()

  // Risk ratings by organization level: per band + Total, split by where the
  // risk sits in the hierarchy (Entity / Functional / Location).
  const levelOfRisk = (r) =>
    r.departmentId ? 'Functional' : r.locationId ? 'Location' : 'Entity'
  const ratingsByLevel = [
    ...ratingBands.map((band) => {
      const inBand = risks.filter((r) => (useResidual ? residual(r) : inherent(r)).band === band)
      return {
        label: band,
        Entity: inBand.filter((r) => levelOfRisk(r) === 'Entity').length,
        Functional: inBand.filter((r) => levelOfRisk(r) === 'Functional').length,
        Location: inBand.filter((r) => levelOfRisk(r) === 'Location').length,
      }
    }),
    {
      label: 'Total',
      Entity: risks.filter((r) => levelOfRisk(r) === 'Entity').length,
      Functional: risks.filter((r) => levelOfRisk(r) === 'Functional').length,
      Location: risks.filter((r) => levelOfRisk(r) === 'Location').length,
    },
  ]

  return (
    <>
      <PageHeading title={isSuperAdmin ? 'Super Admin Dashboard' : 'ERM Dashboard'}>
        {isSuperAdmin
          ? 'All organizations'
          : `${(liveScope.live && liveScope.label) || session.scope.label} — ${session.scope.boundary}`}
      </PageHeading>

      {isSuperAdmin ? (
        <SuperAdminDashboard
          data={superAdmin.data}
          loading={superAdmin.loading}
          error={superAdmin.error}
          onRetry={superAdmin.refetch}
          onNavigate={onNavigate}
        />
      ) : (
      <>
      <ScopeBanner />

      {/* Two columns: a sticky filter rail on the left, the dashboard on the
          right. Below `lg` the rail stacks above the content. */}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[16rem_1fr]">
        {/* ------------------------------------------- §7.2 left filter rail */}
        <aside className="lg:sticky lg:top-4 grid gap-4">
          <Panel
            title="Filters"
            index={0}
            action={
              filterCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      companyId: '',
                      locationId: '',
                      departmentId: '',
                      category: '',
                      band: '',
                      // UI-only selections reset to their defaults.
                      evaluationFrequency: 'All Charts',
                      year: String(new Date().getFullYear()),
                      reportingFrequency: 'Year',
                    }))
                  }
                  className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted transition-colors duration-fast hover:bg-sheen hover:text-ink"
                >
                  Clear
                </button>
              )
            }
          >
            <div className="grid gap-3">
              <Filter
                id="f-company"
                label="Company"
                value={filters.companyId}
                options={
                  liveFilters
                    ? liveOptions.companies
                    : companies.map((c) => ({ value: c.id, label: c.name }))
                }
                onChange={(v) =>
                  setFilters((f) => ({ ...f, companyId: v, locationId: '', departmentId: '' }))
                }
              />
              {/* UI-only: selection state, no data wiring. */}
              <Filter
                id="f-eval-freq"
                label="Evaluation Frequency"
                value={filters.evaluationFrequency}
                placeholder="All Charts"
                options={['All Charts', 'Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'].map((x) => ({ value: x, label: x }))}
                onChange={(v) => setFilters((f) => ({ ...f, evaluationFrequency: v }))}
              />
              <Filter
                id="f-department"
                label="Business Function"
                value={filters.departmentId}
                placeholder="All Departments"
                options={
                  liveFilters
                    ? liveOptions.departments
                    : departments.map((d) => ({ value: d.id, label: d.name }))
                }
                onChange={(v) => setFilters((f) => ({ ...f, departmentId: v }))}
              />
              <Filter
                id="f-location"
                label="Location"
                value={filters.locationId}
                placeholder="All Branches"
                options={
                  liveFilters
                    ? liveOptions.branches
                    : locations.map((l) => ({ value: l.id, label: l.name }))
                }
                onChange={(v) => setFilters((f) => ({ ...f, locationId: v, departmentId: '' }))}
              />
              {/* UI-only: selection state, no data wiring. */}
              <Filter
                id="f-year"
                label="Year"
                value={filters.year}
                placeholder=""
                options={[0, 1, 2, 3].map((n) => {
                  const y = String(new Date().getFullYear() - n)
                  return { value: y, label: y }
                })}
                onChange={(v) => setFilters((f) => ({ ...f, year: v }))}
              />
              {/* UI-only: selection state, no data wiring. */}
              <Filter
                id="f-reporting-freq"
                label="Reporting Frequency"
                value={filters.reportingFrequency}
                placeholder=""
                options={['Year', 'H1', 'H2', 'Q1', 'Q2', 'Q3', 'Q4'].map((x) => ({ value: x, label: x }))}
                onChange={(v) => setFilters((f) => ({ ...f, reportingFrequency: v }))}
              />
              <Filter
                id="f-category"
                label="Risk category"
                value={filters.category}
                options={
                  liveFilters
                    ? liveOptions.categories
                    : RISK_CATEGORIES.map((c) => ({ value: c, label: c }))
                }
                onChange={(v) => setFilters((f) => ({ ...f, category: v }))}
              />
              <Filter
                id="f-band"
                label="Risk level"
                value={filters.band}
                options={
                  liveFilters
                    ? liveOptions.bands
                    : ['Critical', 'High', 'Medium', 'Low'].map((b) => ({ value: b, label: b }))
                }
                onChange={(v) => setFilters((f) => ({ ...f, band: v }))}
              />
            </div>
          </Panel>

          {/* Quick stats box — matches the reference's left rail summary. */}
          <Panel title="Quick stats" index={1}>
            <dl className="m-0 grid gap-2">
              {quickStats.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between border-b border-line pb-2 last:border-0 last:pb-0"
                >
                  <dt className="text-xs text-muted">{s.label}</dt>
                  <dd className="font-head m-0 text-base font-bold tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </aside>

        {/* ----------------------------------------------- dashboard content */}
        <div className="grid gap-4">

      {/* ---- Live-mode diagnostic. Always shown so it's obvious WHY the live
             charts are or aren't rendering: whether the API master switch is
             on, whether a bearer token exists, and whether the fetch succeeded
             or errored. This is the single place to see the live status. */}
      <LiveStatusBanner
        useApi={USE_API}
        hasToken={Boolean(getToken())}
        active={overview.active}
        loading={overview.loading}
        error={overview.error}
        data={overview.data}
        view={view}
        onRetry={overview.refetch}
      />

      {/* ---- Live overview (GET /erm/dashboard/overview) — shown when the
             API is enabled. Renders every section from the data contract and
             sits above the seed-based widgets, which remain as the offline
             fallback. */}
      {/* View switch — flip between the live API overview and the static
          seed dashboard so you can compare what's bound vs. what's local. */}
      {overview.active && (
        <Panel
          title={view === 'live' ? 'ERM overview — live' : 'ERM dashboard — static (seed)'}
          hint={
            view === 'live'
              ? `${indicator} · ${filters.year} · ${apiPeriodType} · ${apiFrequency ? apiFrequency.toLowerCase() : 'all frequencies'}`
              : 'rendered from local seed data'
          }
          index={1}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedToggle
                options={[
                  { id: 'live', label: 'Live' },
                  { id: 'static', label: 'Static' },
                ]}
                value={view}
                onChange={setView}
                label="Data source"
              />
              {view === 'live' && (
                <SegmentedToggle
                  options={[
                    { id: 'KRI', label: 'KRI' },
                    { id: 'KPI', label: 'KPI' },
                  ]}
                  value={indicator}
                  onChange={setIndicator}
                  label="Indicator"
                />
              )}
            </div>
          }
        >
          <p className="text-xs text-muted">
            {view === 'live'
              ? 'Live data from GET /erm/dashboard/overview. Scope is derived from your authenticated context; the filter rail narrows company, function, location, year and reporting window. The coverage scorecard below shows how much is bound vs. missing.'
              : 'Static widgets computed from the local seed data — shown for comparison with the live API view.'}
          </p>
        </Panel>
      )}

      {/* Graph inventory — live vs static, shown in both views so the
          comparison is reachable from either side. */}
      {overview.active && <GraphComparison data={overview.data} index={1} />}

      {overview.active && view === 'live' && (
        <DashboardOverview
          data={overview.data}
          loading={overview.loading}
          error={overview.error}
          onRegisterPage={setRegisterPage}
          onPerformancePage={setPerformancePageIdx}
          onSelectPerformanceRecord={setPerformanceRecordId}
          selectedPerformanceRecordId={performanceRecordId}
          showCoverage={view === 'live'}
          onNavigate={onNavigate}
          query={{
            year: filters.year,
            yearType: 'CALENDAR',
            periodType: apiPeriodType,
            companyId: filters.companyId,
            branchId: filters.locationId,
            functionId: filters.departmentId,
            indicator,
            frequency: apiFrequency,
          }}
        />
      )}

      {/* The seed-based widgets render when the API is off, or when the user
          switches to the Static view for a side-by-side comparison. */}
      {(!overview.active || view === 'static') && (
      <>

      {/* -------------------------------------- §7.3 Risk Level Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {bands.map((band, i) => (
          <StatCard
            key={band.name}
            label={`${band.name} risks`}
            value={band.count}
            tone={band.tone}
            warn={band.name === 'Critical' && band.count > 0}
            Icon={ShieldIcon}
            index={i}
          />
        ))}
      </div>

      {/* ----------------------------- §7.3 Risk summary pie cards (8-up) */}
      <RiskSummaryCards
        risks={risks}
        treatments={treatments}
        assessments={applyFilters(rows('riskAssessments'))}
        scoreOf={(r) => (useResidual ? residual(r) : inherent(r))}
        startIndex={2}
      />

      {/* --------------- Rating-wise status + Risk by source (reference) */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Rating-wise risk status overview" hint="open / in progress / closed by band" index={10}>
          {ratingStatus.length === 0 ? (
            <EmptyState>No risks match the current filters.</EmptyState>
          ) : (
            <ChartBarSeries
              data={ratingStatus}
              series={[
                { key: 'Open', label: 'Open', color: 'var(--color-accent-2)' },
                { key: 'In Progress', label: 'In Progress', color: 'var(--color-info)' },
                { key: 'Closed', label: 'Closed', color: 'var(--color-accent)' },
              ]}
            />
          )}
        </Panel>

        <Panel title="Risk summary by source" hint="internal vs external sources" index={11}>
          {bySource.length === 0 ? (
            <EmptyState>No risks match the current filters.</EmptyState>
          ) : (
            <>
              <ChartPie data={bySource} />
              <ul className="m-0 mt-3 flex list-none justify-center gap-4 p-0">
                {bySource.map((d) => (
                  <li key={d.label} className="flex items-center gap-1.5 text-2xs text-muted">
                    <span className="size-2.5 rounded-sm" style={{ background: d.color }} aria-hidden="true" />
                    {d.label} ({d.value})
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      {/* --------------------------- Risk ratings by organization level */}
      <Panel title="Risk Acceptance Level" hint="by band and hierarchy level" index={12}>
        {ratingsByLevel.length === 0 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries
            data={ratingsByLevel}
            stacked={false}
            series={[
              { key: 'Entity', label: 'Entity Level', color: 'var(--color-accent)' },
              { key: 'Functional', label: 'Functional Level', color: 'var(--color-warn)' },
              { key: 'Location', label: 'Location Level', color: 'var(--color-muted)' },
            ]}
          />
        )}
      </Panel>

      {/* ----------------------- Risk ratings by location & group company */}
      <Panel title="Risk ratings by location" hint="rating bands per location" index={13}>
        {ratingsByLocation.length <= 1 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries
            data={ratingsByLocation}
            horizontal
            height={Math.max(200, ratingsByLocation.length * 34)}
            categoryWidth={140}
            series={RATING_BAND_SERIES}
          />
        )}
      </Panel>

      <Panel title="Risk ratings by group company" hint="rating bands per group company" index={14}>
        {ratingsByGroup.length <= 1 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries
            data={ratingsByGroup}
            horizontal
            height={Math.max(200, ratingsByGroup.length * 34)}
            categoryWidth={160}
            series={RATING_BAND_SERIES}
          />
        )}
      </Panel>

      {/* ------------------- Risk ratings by category + function-wise summary */}
      <Panel title="Risk ratings by category: location" hint="rating bands per risk category" index={15}>
        {ratingsByCategory.length === 0 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries
            data={ratingsByCategory}
            horizontal
            height={Math.max(200, ratingsByCategory.length * 34)}
            categoryWidth={140}
            series={RATING_BAND_SERIES}
          />
        )}
      </Panel>

      <Panel title="Function-wise risk rating summary" hint="rating bands per department" index={16}>
        {ratingsByFunction.length <= 1 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries data={ratingsByFunction} series={RATING_BAND_SERIES} height={280} />
        )}
      </Panel>

      {/* ---------------- Category-wise ratings (by band) + by owner ------- */}
      <Panel title="Category-wise ratings: by band" hint="rating bands stacked by category" index={17}>
        {categoriesInScope.length === 0 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries data={categoryByBand} series={CATEGORY_SERIES} height={280} />
        )}
      </Panel>

      <Panel title="Risk ratings by owners" hint="risks per owner, stacked by category" index={18}>
        {ratingsByOwner.length <= 1 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <ChartBarSeries data={ratingsByOwner} series={CATEGORY_SERIES} height={300} />
        )}
      </Panel>

      {/* ---------------------------- ERM maturity levels stepper (entity) */}
      <Panel title="ERM maturity levels: entity-wise" hint="BRD §5.7 — current level and progress" index={19}>
        {!maturityOverall ? (
          <EmptyState>No maturity assessment in range.</EmptyState>
        ) : (
          <MaturityStepper
            levels={MATURITY_LEVELS}
            current={Math.max(1, MATURITY_LEVELS.indexOf(maturityOverall.level) + 1)}
            score={maturityOverall.score}
            max={MATURITY_LEVELS.length}
          />
        )}
      </Panel>

      {/* ------------------- ERM maturity COSO-framework scorecard ------- */}
      <Panel title="ERM maturity — framework scorecard" hint="BRD §5.7 — radar + component scores" index={20}>
        {!maturityOverall || !maturityLatest ? (
          <EmptyState>No maturity assessment in range.</EmptyState>
        ) : (
          <MaturityScorecard
            assessment={maturityLatest}
            overall={maturityOverall}
            assessorName={label('users', maturityLatest.leadAssessorId)}
          />
        )}
      </Panel>

      {/* --------------------- ERM maturity: functional overview + criteria */}
      <MaturityFunctionalOverview
        departments={departments}
        risks={risks}
        overallScore={maturityOverall?.score}
      />

      {/* ------------------------------------------- Risk register table */}
      <Panel title="Risk register" hint="comprehensive assessment & treatment overview" index={23} bodyClassName="overflow-x-auto">
        <RiskRegisterTable
          risks={risks}
          treatments={treatments}
          category={riskCategory}
          rawById={riskRawById}
          label={label}
        />
        {catData.riskAssessment && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.riskAssessment.category}
              records={catData.riskAssessment.records}
              label={label}
              title="Risk Assessment — all fields"
              accent="var(--color-accent-2)"
            />
          </div>
        )}
        {catData.riskReview && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.riskReview.category}
              records={catData.riskReview.records}
              label={label}
              title="Risk Review & Evaluation — all fields"
              accent="var(--color-info)"
            />
          </div>
        )}
        {catData.treatment && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.treatment.category}
              records={catData.treatment.records}
              label={label}
              title="Risk Response & Treatment — all fields"
              accent="var(--color-ink)"
            />
          </div>
        )}
        {catData.control && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.control.category}
              records={catData.control.records}
              label={label}
              title="Control Identification & Assessment — all fields"
              accent="var(--color-accent)"
            />
          </div>
        )}
        {catData.maturity && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.maturity.category}
              records={catData.maturity.records}
              label={label}
              title="ERM Maturity Assessment — all fields"
              accent="var(--color-accent-2)"
            />
          </div>
        )}
      </Panel>

      {/* ------------------------------- Function-wise compliance summary */}
      <Panel title="Function-wise risk summary" hint="treatment compliance per function" index={24}>
        {complianceByFunction.length <= 1 ? (
          <EmptyState>No treatment plans in range.</EmptyState>
        ) : (
          <ChartBarSeries
            data={complianceByFunction}
            horizontal
            height={Math.max(220, complianceByFunction.length * 32)}
            categoryWidth={160}
            series={[
              { key: 'Timely', label: 'Timely Complied', color: 'var(--color-accent)' },
              { key: 'Pending', label: 'Not Complied', color: 'var(--color-accent-2)' },
              { key: 'Late', label: 'Late Complied', color: 'var(--color-warn)' },
            ]}
          />
        )}
      </Panel>

      {/* ---------------------------------------- Risk escalation matrix */}
      <Panel title="Risk escalation matrix" hint="priority bands, escalation and definitions" index={25}>
        <RiskEscalationMatrix risks={risks} />
        {catData.escalation && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.escalation.category}
              records={catData.escalation.records}
              label={label}
              title="Risk Escalation — all fields"
              accent="var(--color-accent-2)"
            />
          </div>
        )}
      </Panel>

      {/* --------------------------------------- Risk monitoring & reporting */}
      <Panel
        title="Risk monitoring & reporting"
        hint="risk movement summary"
        index={26}
        action={<RatingLegend />}
      >
        <RiskMovementSummary risks={risks} />
      </Panel>

      {/* --------------------------------------------------- KRI evaluation */}
      <Panel title="KRI evaluation" hint="thresholds, current vs previous, status" index={27} bodyClassName="overflow-x-auto">
        <KriEvaluationTable kris={kris} allReadings={kriReadings} />
        {catData.kri && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.kri.category}
              records={catData.kri.records}
              label={label}
              title="Risk & KRI — all fields"
              accent="var(--color-info)"
            />
          </div>
        )}
      </Panel>

      {/* ------------------------------------- KRI & risk appetite evaluation */}
      <Panel title="KRI & risk appetite evaluation" hint="appetite bands and tolerance status" index={28} bodyClassName="overflow-x-auto">
        <KriAppetiteTable kris={kris} allReadings={kriReadings} />
      </Panel>

      {/* -------------------------------------------- KRA & KPI evaluation */}
      <Panel title="KRA & KPI evaluation" hint="KPI ratings vs threshold" index={29} action={<KpiRatingLegend />} bodyClassName="overflow-x-auto">
        <KraKpiTable kris={kris} allReadings={kriReadings} />
        {catData.kraKpi && (
          <div className="mt-4">
            <AllFieldsTable
              category={catData.kraKpi.category}
              records={catData.kraKpi.records}
              label={label}
              title="KRA & KPI Review & Evaluation — all fields"
              accent="var(--color-accent-2)"
            />
          </div>
        )}
      </Panel>

      {/* ----------------------------------- Risk & KPI evaluation (periodical) */}
      <Panel title="Risk & KPI evaluation — periodical" hint="Q1–Q4 KPI readings" index={30} action={<KpiRatingLegend />} bodyClassName="overflow-x-auto">
        <KpiPeriodicalTable kris={kris} allReadings={kriReadings} />
      </Panel>

      {/* --------------------- Risk monitoring — rating & appetite (wide) */}
      <Panel title="Risk monitoring & reporting — rating & appetite" hint="inherent, residual, appetite & acceptance" index={31} action={<RatingLegend />} bodyClassName="overflow-x-auto">
        <RiskRatingAppetiteTable risks={risks} />
      </Panel>

      {/* --------------------------- §7.3 Appetite donut + Target vs Actual */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Risk by category" hint="count and share" index={2}>
          {categoryDonut.length === 0 ? (
            <EmptyState>Nothing to chart.</EmptyState>
          ) : (
            <>
              <ChartDonut data={categoryDonut} centerLabel="risks" centerValue={risks.length} />
              <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0">
                {categoryDonut.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-xs">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-muted">{c.label}</span>
                    <span className="font-head font-bold tabular-nums">{c.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Target vs actual" hint="KRI performance by period" index={3}>
          {targetActual.length < 2 ? (
            <EmptyState>Not enough KRI readings to chart.</EmptyState>
          ) : (
            <ChartLine
              data={targetActual}
              series={[
                { key: 'Target', label: 'Target', color: 'var(--color-info)' },
                { key: 'Actual', label: 'Actual', color: 'var(--color-accent)' },
              ]}
            />
          )}
        </Panel>
      </div>

      {/* ------------------------ §7.3 Department exposure + Reporting freq */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Department-wise risk exposure" hint="by severity band" index={4}>
          {deptExposure.length === 0 ? (
            <EmptyState>No departments in range.</EmptyState>
          ) : (
            <ChartStackedBar data={deptExposure} />
          )}
        </Panel>

        <Panel title="Reporting frequency distribution" hint="KRIs by cadence" index={5}>
          {reportingFrequency.length === 0 ? (
            <EmptyState>No indicators in range.</EmptyState>
          ) : (
            <ChartBar data={reportingFrequency} color="var(--color-accent-2)" unit="KRIs" />
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_1fr]">
        {/* ------------------------------------------- §7.3 Risk Heat Map */}
        <Panel
          title="Risk heat map"
          hint={`${risks.length} risk${risks.length === 1 ? '' : 's'} · likelihood × impact`}
          index={1}
          action={<SegmentedToggle options={VIEWS} value={basis} onChange={setBasis} label="Scoring basis" />}
        >
          {risks.length === 0 ? (
            <EmptyState>No risks match the current filters.</EmptyState>
          ) : (
            <RiskMatrix risks={risks} useResidual={useResidual} />
          )}
        </Panel>

        {/* ------------------------------- §7.3 Risk by department (ranked) */}
        <Panel title="Risk by department" hint="top departments by count" index={6}>
          {byDepartment.length === 0 ? (
            <EmptyState>No departments in range.</EmptyState>
          ) : (
            <HorizontalBars data={byDepartment} unit="risks" />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {/* --------------------------------------------- §7.3 Risk Trend */}
        <Panel
          title="Risk trend"
          hint="risks identified, cumulative by month"
          index={4}
        >
          {riskTrend.length < 2 ? (
            <EmptyState>Not enough dated risks to plot a trend.</EmptyState>
          ) : (
            <ChartLine
              data={riskTrend}
              series={[{ key: 'value', label: 'Risks identified', color: 'var(--color-accent)' }]}
            />
          )}
        </Panel>

        {/* ----------------------------------- §7.3 Risk by lifecycle status */}
        <Panel title="Risk by status" hint="where risks sit in the workflow" index={5}>
          {byStatus.length === 0 ? (
            <EmptyState>No risks match the current filters.</EmptyState>
          ) : (
            <HorizontalBars data={byStatus} unit="risks" tone="info" />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {/* --------------------------------------------- §7.3 Top 10 Risks */}
        <Panel title="Top 10 risks" hint="highest scored first" index={6} bodyClassName="overflow-x-auto">
          {risks.length === 0 ? (
            <EmptyState>No risks match the current filters.</EmptyState>
          ) : (
            <DataTable
              columns={[
                { key: 'code', label: 'Risk ID' },
                { key: 'title', label: 'Risk' },
                { key: 'ownerId', label: 'Owner' },
                { key: 'score', label: 'Score' },
                { key: 'status', label: 'Treatment' },
              ]}
              rows={topRisks(risks, 10)}
              caption="Highest scoring risks in range"
              cell={(row, column) => {
                if (column.key === 'code')
                  return (
                    <code className="font-head rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs font-semibold whitespace-nowrap">
                      {row.code}
                    </code>
                  )
                if (column.key === 'title')
                  return <span className="font-head text-base font-semibold">{row.title}</span>
                if (column.key === 'ownerId')
                  return <span className="whitespace-nowrap text-xs">{label('users', row.ownerId)}</span>
                if (column.key === 'score') {
                  const s = useResidual ? residual(row) : inherent(row)
                  return (
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <span className="font-head text-base font-bold tabular-nums">{s.score}</span>
                      <Badge tone={s.tone}>{s.band}</Badge>
                    </span>
                  )
                }
                const t = treatments.find((x) => x.riskId === row.id)
                return t ? (
                  <Badge tone={t.status === 'Overdue' ? 'warn' : 'info'}>{t.status}</Badge>
                ) : (
                  <span className="text-xs text-muted">none</span>
                )
              }}
            />
          )}
        </Panel>

        {/* ------------------------------------- §7.3 KRI Status Overview */}
        <Panel
          title="KRI status overview"
          hint={`${kriBreaches.length} outside the green band`}
          index={7}
        >
          {kriRows.length === 0 ? (
            <EmptyState>No indicators in range.</EmptyState>
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {kriRows.map(({ kri, latest, status, tone }) => (
                <li key={kri.id}>
                  <button
                    type="button"
                    onClick={() => (can('KRI_VIEW') ? onNavigate?.('kriReadings') : null)}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-left transition-colors duration-fast hover:border-accent/40 hover:bg-sheen"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2.5 shrink-0 rounded-full ${
                        tone === 'warn' ? 'bg-warn' : tone === 'secondary' ? 'bg-accent-2' : tone === 'accent' ? 'bg-accent' : 'bg-ink-dim'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{kri.name}</span>
                      <span className="block truncate text-2xs text-muted">
                        {latest ? `${latest.period} · ` : ''}G {kri.greenThreshold} / A{' '}
                        {kri.amberThreshold} / R {kri.redThreshold}
                      </span>
                    </span>
                    <span className="font-head shrink-0 text-base font-bold tabular-nums">
                      {latest?.actual ?? '—'}
                    </span>
                    <Badge tone={tone}>{status}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        {/* ------------------------------------ §7.3 Treatment Plan Status */}
        <Panel title="Treatment plan status" hint={`${treatments.length} plans`} index={6}>
          {treatmentMix.length === 0 ? (
            <EmptyState>No treatment plans in range.</EmptyState>
          ) : (
            <HorizontalBars data={treatmentMix} unit="plans" tone="accent-2" />
          )}
        </Panel>

        {/* ----------------------------------- §7.3 Approval Queue Summary */}
        <Panel title="Approval queue" hint="pending by module" index={7}>
          {approvals.length === 0 ? (
            <EmptyState>Nothing in the queue.</EmptyState>
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {Object.entries(
                approvals
                  .filter((a) => a.status === 'Pending' || a.status === 'Overdue')
                  .reduce((acc, a) => {
                    acc[a.module] = acc[a.module] ?? { count: 0, overdue: 0 }
                    acc[a.module].count += 1
                    if (a.status === 'Overdue') acc[a.module].overdue += 1
                    return acc
                  }, {}),
              ).map(([module, { count, overdue: late }]) => (
                <li
                  key={module}
                  className="flex items-center gap-2 rounded-xl border border-line px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-sm">{module}</span>
                  {late > 0 && <Badge tone="warn">{late} late</Badge>}
                  <span className="font-head shrink-0 text-base font-bold tabular-nums">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* ------------------------------ §7.3 Control Effectiveness + Maturity */}
        <div className="grid gap-4">
          <Panel title="Control effectiveness" hint="mean of design and operating" index={8}>
            <div className="flex items-baseline gap-2">
              <span className="font-head text-4xl font-bold tabular-nums">{avgControl}</span>
              <span className="text-xs text-muted">of 5 across {controlMix.length} assessments</span>
            </div>
            <HorizontalBars
              data={['Highly Effective', 'Effective', 'Partially Effective', 'Ineffective'].map(
                (rating) => ({
                  label: rating,
                  value: controlMix.filter((c) => c.rating === rating).length,
                }),
              ).filter((r) => r.value > 0)}
              unit="controls"
            />
          </Panel>

          <Panel title="ERM maturity" hint={maturityLatest?.name ?? 'no assessment'} index={9}>
            {!maturityOverall ? (
              <EmptyState>No maturity assessment in range.</EmptyState>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="font-head text-4xl font-bold tabular-nums">
                    {maturityOverall.display}
                  </span>
                  <Badge tone={maturityOverall.tone}>{maturityOverall.level}</Badge>
                  {maturityLatest.priorScore > 0 && (
                    <span className="text-xs text-muted">
                      was {maturityLatest.priorScore}
                    </span>
                  )}
                </div>

                <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                  {MATURITY_DIMENSIONS.map((dim) => {
                    const score = Number(maturityLatest[dim.key]) || 0
                    return (
                      <li key={dim.key} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-xs">{dim.label}</span>
                        <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                          {[1, 2, 3, 4, 5].map((step) => (
                            <span
                              key={step}
                              className={`h-3 w-1.5 rounded-full ${
                                step <= score ? 'bg-accent' : 'bg-ink-dim'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="w-4 shrink-0 text-right text-2xs font-semibold tabular-nums">
                          {score}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-2 text-2xs text-muted">
                  Target {maturityLatest.targetLevel} of 5. §7.3 specifies a radar chart here;
                  rendered as bars in this build.
                </p>
              </>
            )}
          </Panel>
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {/* --------------------------------------------- §7.3 Overdue Items */}
        <Panel title="Overdue items" hint={`${overdue.length} past due`} index={10}>
          {overdue.length === 0 ? (
            <EmptyState>Nothing overdue in range.</EmptyState>
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {overdue.map((item) => (
                <li key={`${item.type}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(item.view)}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-warn-soft bg-warn-soft/40 px-3 py-2 text-left transition-colors duration-fast hover:bg-warn-soft"
                  >
                    <Badge tone="warn">{item.type}</Badge>
                    <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                    <span className="shrink-0 text-2xs text-muted tabular-nums">{item.due}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* ------------------------------------------- §7.3 My Action Items */}
        <Panel title="My action items" hint="treatment plans you own" index={11}>
          {myActions.length === 0 ? (
            <EmptyState>No open actions assigned to you.</EmptyState>
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {myActions.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{t.name}</span>
                    <span className="block truncate text-2xs text-muted">
                      due {t.targetDate} · {t.priority}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-ink-dim"
                  >
                    <span
                      className="block h-full rounded-full bg-accent-2"
                      style={{ width: `${Number(t.progress) || 0}%` }}
                    />
                  </span>
                  <span className="shrink-0 text-2xs font-semibold tabular-nums">
                    {Number(t.progress) || 0}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* ---------------------- §7.3 Risk heatmap — likelihood vs impact */}
      <Panel
        title="Risk heatmap — likelihood vs impact"
        hint={`${risks.length} risk${risks.length === 1 ? '' : 's'} · ${useResidual ? 'residual' : 'inherent'}`}
        index={12}
        className="mt-4"
        action={<SegmentedToggle options={VIEWS} value={basis} onChange={setBasis} label="Scoring basis" />}
      >
        {risks.length === 0 ? (
          <EmptyState>No risks match the current filters.</EmptyState>
        ) : (
          <div className="mx-auto max-w-2xl">
            <RiskHeatmap risks={risks} useResidual={useResidual} />
          </div>
        )}
      </Panel>

      {/* ----------------------- Scatter heatmap — risks by velocity ------ */}
      <Panel title="Heatmap — risks by velocity" hint="likelihood × impact, coloured by velocity" index={12}>
        {scatterHeatmap.length === 0 ? (
          <EmptyState>No scored risks in range.</EmptyState>
        ) : (
          <>
            <ChartScatter data={scatterHeatmap} />
            <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 rounded-xl border border-line px-4 py-3">
              <span className="font-head text-2xs font-semibold tracking-wide text-muted uppercase">
                Risk velocity
              </span>
              {[
                { label: 'Very Rapid', note: 'evident in a month', color: 'var(--color-warn)' },
                { label: 'Rapid', note: 'evident in a quarter', color: 'var(--color-accent-2)' },
                { label: 'Slow', note: 'evident in a year', color: 'var(--color-accent)' },
              ].map((v) => (
                <span key={v.label} className="flex items-center gap-1.5 text-2xs">
                  <span className="size-2.5 rounded-full" style={{ background: v.color }} aria-hidden="true" />
                  <span className="font-semibold">{v.label}</span>
                  <span className="text-muted">— impact {v.note}</span>
                </span>
              ))}
            </div>
          </>
        )}
      </Panel>

      {/* ------------------------------- §7.3 KRI monitoring heat-strip table */}
      <Panel
        title="KRI monitoring"
        hint={`${kriRows.length} indicator${kriRows.length === 1 ? '' : 's'} · target vs actual`}
        index={13}
        className="mt-4"
        bodyClassName="overflow-x-auto"
      >
        <KriMonitorTable
          rows={kriRows}
          label="Status is rated from each indicator's thresholds: within appetite (green), near threshold (amber), breached (red). The tick on each bar marks the target (amber threshold)."
        />
      </Panel>

      <Panel
        title="Not in this build"
        hint="BRD §7.1 features that need a backend"
        index={14}
        className="mt-4"
      >
        <ul className="m-0 grid list-none gap-1.5 p-0 text-xs text-muted sm:grid-cols-2">
          {[
            'Drag-and-drop widget rearrangement with layouts saved per user',
            'Named dashboard tabs with separate widget sets',
            'Widget and full-dashboard export to PDF or PNG',
            'Auto-refresh (30s / 1m / 5m) and full-screen widget mode',
            'Saved filter presets on the user profile',
            'Geographic risk map (§7.3 Risk by Location)',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink-dim" />
              {item}
            </li>
          ))}
        </ul>
      </Panel>

      {/* ---------------------- §9 Dynamic category records summary ------- */}
      <Panel
        title="Dynamic category records"
        hint={`${dynamicRecordTotal} record${dynamicRecordTotal === 1 ? '' : 's'} across configured categories`}
        index={32}
        className="mt-4"
      >
        {dynamicRecordBars.length === 0 ? (
          <EmptyState>
            No records captured through configured categories yet. Create some under ERM lifecycle →
            Data entry.
          </EmptyState>
        ) : (
          <HorizontalBars data={dynamicRecordBars} unit="records" tone="accent-2" />
        )}
      </Panel>

      </>
      )}{/* end static-view gate */}

      {/* ----------------------------------- Contact & support (bottom) */}
      <Panel title="Contact & support" hint="get in touch" index={33} className="mt-4">
        <ContactSection />
      </Panel>

        </div>{/* end dashboard content column */}
      </div>{/* end filter-rail + content grid */}
      </>
      )}{/* end super-admin dashboard gate */}
    </>
  )
}

/** One §7.2 filter control. Empty value means "all" (label via `placeholder`). */
function Filter({ id, label, value, options, onChange, placeholder = 'All' }) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
      >
        {placeholder !== '' && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * Live-mode status banner.
 *
 * Explains, in one glance, why the live API charts are or aren't showing:
 *   - API switch off (USE_API=false)  → only the static seed dashboard renders
 *   - no bearer token                 → the API will reject with 400/401
 *   - request errored                 → shows the backend message + a retry
 *   - loading                         → fetch in flight
 *   - live data present               → counts confirm it's bound
 *
 * Colour: amber for "static only / needs attention", green for "live ok".
 */
function LiveStatusBanner({ useApi, hasToken, active, loading, error, data, view, onRetry }) {
  let tone = 'info'
  let title = ''
  let detail = ''

  if (!useApi) {
    tone = 'warn'
    title = 'Live API is OFF — showing static seed data'
    detail =
      'VITE_USE_API is not "true" in the running build. Set VITE_USE_API=true and RESTART the dev server (Vite only reads .env at startup), then reload.'
  } else if (!hasToken) {
    tone = 'warn'
    title = 'No auth token — the API will reject the request'
    detail =
      'The overview endpoint needs an Authorization: Bearer token. Log in first so the token is stored, then reload. Until then the static view is shown.'
  } else if (loading && !data) {
    tone = 'info'
    title = 'Loading live dashboard…'
    detail = 'Fetching GET /erm/dashboard/overview.'
  } else if (error) {
    tone = 'warn'
    title = 'Live request failed'
    detail = error.message || 'The overview request did not succeed.'
  } else if (active && data) {
    tone = 'accent'
    title = `Live data loaded — ${data.totalRisks ?? '—'} risks`
    detail =
      view === 'live'
        ? 'Charts below are drawn from the live API. Use the Live/Static toggle to compare.'
        : 'Live data is loaded but you are viewing the STATIC tab. Switch the toggle to "Live" to see the API charts.'
  } else {
    tone = 'info'
    title = 'Live mode'
    detail = 'Waiting for data.'
  }

  const toneClass =
    tone === 'warn'
      ? 'border-warn-soft bg-warn-soft/40'
      : tone === 'accent'
        ? 'border-accent-soft bg-accent-soft/40'
        : 'border-line bg-sheen'

  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 ${toneClass}`}>
      <span className="font-head text-sm font-semibold">{title}</span>
      <span className="min-w-0 flex-1 text-xs text-muted">{detail}</span>
      {useApi && hasToken && error && (
        <button
          type="button"
          onClick={onRetry}
          className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold transition-colors duration-fast hover:bg-sheen"
        >
          Retry
        </button>
      )}
    </div>
  )
}
