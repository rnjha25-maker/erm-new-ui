/**
 * Dashboard drill-down: from a chart segment / card / heatmap cell to the
 * list of risks behind it.
 *
 * Sources (verified against the backend OpenAPI, GET /erm/dashboard/overview):
 *   riskRegister  RegisterRow { riskId, riskTitle, category, owner, likelihood,
 *                 impact, inherentScore, residualScore, rating, status }
 *                 — paged; `size` must be 1–100, so the full list is read
 *                 page by page with the SAME filters as the charts.
 *   riskHeatmap.risks  ErmHeatmapRiskItem { riskId, riskTitle, cellKey,
 *                 categoryKey, ownerDisplayLabel, riskLevelKey,
 *                 residualRiskRatingKey, riskScore, … } — already in the
 *                 response, used for heatmap cells.
 *
 * Only category / rating / status / owner exist per risk, so only charts on
 * those dimensions can list their exact risks. Other charts (source,
 * treatment, location, function, …) open the matching Data entry screen.
 */
import { getErmDashboardOverview } from '../api/services/dashboard.service'

/** "VERY_LOW" / "Very Low" / "very-low" → "verylow" — for loose key/label matches. */
export const norm = (v) =>
  String(v ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** Does `value` equal the clicked item, by its key or its label? */
export function sameItem(value, item) {
  const v = norm(value)
  if (!v || !item) return false
  return v === norm(item.key) || v === norm(item.label ?? item.displayLabel)
}

/**
 * Filters a drill applies. Each is { field, item } where field is one of the
 * register fields and item is the clicked { key, label }.
 */
export function matchesAll(row, filters = []) {
  return filters.every(({ field, item }) => sameItem(row?.[field], item))
}

/* --------------------------------------------------------- full register */

const PAGE_SIZE = 100 // backend limit: size must be 1–100
const MAX_PAGES = 20 // safety cap: 2,000 risks

const cache = new Map() // filter key → Promise<rows[]>

/** The overview params that decide WHICH risks are in range (no paging). */
export function registerQuery(q = {}) {
  return {
    year: q.year,
    yearType: q.yearType,
    periodType: q.periodType,
    companyId: q.companyId,
    branchId: q.branchId,
    functionId: q.functionId,
    indicator: q.indicator,
    frequency: q.frequency,
  }
}

/**
 * Every register row in range, read page by page. Cached per filter set for
 * the session tab so re-opening a drill (or another chart) is instant.
 */
export function fetchAllRegisterRows(query) {
  const base = registerQuery(query)
  const key = JSON.stringify(base)
  if (cache.has(key)) return cache.get(key)
  const run = (async () => {
    const out = []
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const res = await getErmDashboardOverview({ ...base, page, size: PAGE_SIZE })
      const rows = Array.isArray(res?.riskRegister) ? res.riskRegister : []
      out.push(...rows)
      const meta = res?.riskRegisterPage
      const more = meta?.hasNext ?? rows.length === PAGE_SIZE
      if (!more || rows.length === 0) break
    }
    return out
  })()
  cache.set(key, run)
  // A failed read must not stay cached.
  run.catch(() => cache.delete(key))
  return run
}

/* --------------------------------------------------------------- heatmap */

/** Heatmap risk items for one cell, shaped like register rows. */
export function heatmapCellRows(heatmap, cell) {
  const ids = new Set((cell?.riskIds ?? []).map(String))
  const items = Array.isArray(heatmap?.risks) ? heatmap.risks : []
  return items
    .filter((r) =>
      ids.size
        ? ids.has(String(r.riskId))
        : r.likelihoodScore === cell?.likelihood && r.impactScore === cell?.impact,
    )
    .map((r) => ({
      riskId: r.riskId,
      riskTitle: r.riskTitle,
      category: r.categoryKey,
      owner: r.ownerDisplayLabel,
      rating: r.residualRiskRatingLabel ?? r.residualRiskRatingKey ?? r.riskLevelKey,
      inherentScore: r.riskScore,
      residualScore: r.residualRiskScore,
      likelihood: r.likelihoodScore,
      impact: r.impactScore,
    }))
}
