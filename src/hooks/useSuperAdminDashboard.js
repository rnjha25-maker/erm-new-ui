import { useCallback, useEffect, useRef, useState } from 'react'
import { USE_API } from '../api/config'
import { getDashboardData } from '../api/services/dashboard.service'

/**
 * Fetches the Super Admin dashboard (GET /org/dashboard/get-dashboard-data/{period}).
 *
 * The backend's Super Admin sits above the tenant model and has its own
 * org-wide dashboard, served by a different endpoint than the per-tenant ERM
 * overview. This hook powers that surface.
 *
 * It stays inert unless BOTH `USE_API` is on AND `enabled` is true — the
 * caller passes `enabled` only for a Super Admin session, so every other role
 * keeps rendering the existing seed / ERM overview dashboard untouched.
 *
 * @param {'year'|'month'|'week'|string} [period='year'] reporting window segment
 * @param {object}  [options]
 * @param {boolean} [options.enabled=true] gate the fetch on top of USE_API
 * @returns {{ data: any, loading: boolean, error: Error|null, refetch: () => void, active: boolean }}
 */
export function useSuperAdminDashboard(period = 'year', { enabled = true } = {}) {
  const active = USE_API && enabled

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(active)
  const [error, setError] = useState(null)

  // Bump to force a manual refetch without changing the period.
  const [nonce, setNonce] = useState(0)
  const refetch = useCallback(() => setNonce((n) => n + 1), [])

  // Guards a late response from an earlier period overwriting a newer one.
  const reqId = useRef(0)

  useEffect(() => {
    if (!active) {
      setData(null)
      setLoading(false)
      setError(null)
      return
    }

    const id = ++reqId.current
    let cancelled = false
    setLoading(true)
    setError(null)

    getDashboardData(period)
      .then((res) => {
        if (cancelled || id !== reqId.current) return
        setData(res ?? null)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled || id !== reqId.current) return
        setError(err)
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [active, period, nonce])

  return { data, loading, error, refetch, active }
}
