import { useEffect, useState } from 'react'
import { getToken, organizationApi, ApiError, inBackground } from '../api'
import { useProfile } from './useProfile'

/**
 * The REAL organization name for the signed-in account.
 *
 * The live `currentUser` payload carries only `orgId` (no name), so the header
 * and sidebar would otherwise show the seed session's org ("Komorebi
 * Industries Group") for a real tenant. This resolves the id to its name via
 * GET /org/organization/{id}/0, cached per id for the tab so it's fetched once.
 *
 * Returns null when there's no live session or the lookup hasn't resolved yet;
 * callers fall back to the seed scope label in that case.
 */
const cache = new Map() // orgId -> name

export function useLiveOrgName() {
  const profile = useProfile()
  const orgId = profile?.orgId
  const hasToken = Boolean(getToken())

  const [name, setName] = useState(() =>
    orgId != null && cache.has(orgId) ? cache.get(orgId) : null,
  )

  useEffect(() => {
    // Only for a live session with a real org id.
    if (!hasToken || orgId == null || orgId === '' || Number(orgId) <= 0) {
      setName(null)
      return
    }
    if (cache.has(orgId)) {
      setName(cache.get(orgId))
      return
    }
    let cancelled = false
    inBackground(() => organizationApi.getOrganizationById(orgId))
      .then((data) => {
        const resolved = data?.name ?? data?.organizationName ?? null
        if (resolved) cache.set(orgId, resolved)
        if (!cancelled) setName(resolved)
      })
      .catch((err) => {
        if (!cancelled && !(err instanceof ApiError)) setName(null)
      })
    return () => {
      cancelled = true
    }
  }, [orgId, hasToken])

  return name
}
