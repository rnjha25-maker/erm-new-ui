import { useCallback, useEffect, useRef, useState } from 'react'
import { USE_API } from '../api/config'
import { getErmDashboardOverview } from '../api/services/dashboard.service'

/**
 * Fetches the combined ERM dashboard overview (GET /erm/dashboard/overview).
 *
 * The endpoint is additive and read-only: the filter rail (year / yearType /
 * periodType / scope / indicator / frequency) plus the two independent
 * paginations (risk register and indicator performance) drive one request.
 *
 * The hook stays inert until `USE_API` is on, so the existing seed-based
 * dashboard keeps rendering unchanged when the app runs offline. When live, it
 * refetches whenever any query input changes and exposes `{ data, loading,
 * error, refetch }`.
 *
 * `params` is read field-by-field (not by identity) so callers can pass a
 * fresh object literal each render without triggering an infinite loop.
 *
 * @param {object} params
 * @param {number|string} [params.year]
 * @param {'CALENDAR'|'FINANCIAL'} [params.yearType]
 * @param {'YEAR'|'H1'|'H2'|'Q1'|'Q2'|'Q3'|'Q4'} [params.periodType]
 * @param {number|string} [params.companyId]  omit/0 for all
 * @param {number|string} [params.branchId]   omit/0 for all
 * @param {number|string} [params.functionId] omit/0 for all
 * @param {'KRI'|'KPI'} [params.indicator]
 * @param {'MONTHLY'|'QUARTERLY'} [params.frequency]
 * @param {number} [params.page]
 * @param {number} [params.size]
 * @param {number} [params.performancePage]
 * @param {number} [params.performanceSize]
 * @param {number|string} [params.performanceRecordId]
 * @param {object} [options]
 * @param {boolean} [options.enabled=true] gate the fetch on top of USE_API
 */
export function useDashboardOverview(params = {}, { enabled = true } = {}) {
  const {
    year,
    yearType,
    periodType,
    companyId,
    branchId,
    functionId,
    indicator,
    frequency,
    page,
    size,
    performancePage,
    performanceSize,
    performanceRecordId,
  } = params

  const active = USE_API && enabled

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(active)
  const [error, setError] = useState(null)

  // Bump to force a manual refetch without changing any filter.
  const [nonce, setNonce] = useState(0)
  const refetch = useCallback(() => setNonce((n) => n + 1), [])

  // Guards a late response from an earlier filter set overwriting a newer one.
  const reqId = useRef(0)

  // Debounce: a burst of filter changes (and the paging reset that follows one)
  // settles into ONE request, 250 ms after the last change. The first request
  // goes out immediately.
  const paramsKey = JSON.stringify([
    year, yearType, periodType, companyId, branchId, functionId, indicator,
    frequency, page, size, performancePage, performanceSize, performanceRecordId,
  ])
  const latestParams = useRef(null)
  latestParams.current = {
    year, yearType, periodType, companyId, branchId, functionId, indicator,
    frequency, page, size, performancePage, performanceSize, performanceRecordId,
  }
  const [settledKey, setSettledKey] = useState(paramsKey)
  useEffect(() => {
    if (paramsKey === settledKey) return undefined
    const timer = setTimeout(() => setSettledKey(paramsKey), 250)
    return () => clearTimeout(timer)
  }, [paramsKey, settledKey])

  useEffect(() => {
    if (!active) {
      setData(null)
      setLoading(false)
      setError(null)
      return undefined
    }
    const id = ++reqId.current
    // Aborting on cleanup cancels the request still in flight for the previous
    // filters, so a slow old reply can't hold the connection or overwrite a
    // newer one.
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    getErmDashboardOverview(latestParams.current, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || id !== reqId.current) return
        setData(res ?? null)
        setLoading(false)
      })
      .catch((err) => {
        // A cancelled request is expected, not an error to show.
        if (controller.signal.aborted || err?.status === 'CANCELLED' || id !== reqId.current) return
        setError(err)
        setLoading(false)
      })
    return () => controller.abort()
    // settledKey (not the raw params) drives the fetch; nonce forces a refetch.
  }, [active, settledKey, nonce])

  return { data, loading, error, refetch, active }
}
