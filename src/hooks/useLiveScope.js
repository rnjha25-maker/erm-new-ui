import { useEffect, useState } from 'react'
import { companyApi, getToken, inBackground } from '../api'
import { useLiveOrgName } from './useLiveOrgName'
import { useProfile } from './useProfile'

/**
 * The REAL scope names for a live session, for the header / scope banner.
 *
 * The console session is still mounted on a seed user, so `session.scope`
 * carries demo names ("Komorebi Manufacturing Ltd.", "Pune Plant"). The live
 * sign-in payload only has ids — orgId and companyId (verified: currentUser,
 * the JWT claims and the user record carry no branch / department) — so:
 *
 *   orgName      ← GET /org/organization/{orgId}/0   (useLiveOrgName)
 *   companyName  ← GET /org/company/{companyId}      (company-scoped accounts)
 *   location     ← none: the backend does not assign users to a branch, so a
 *                  live session shows no location rather than a demo one.
 *
 * Returns { live: false } when there is no live token, so callers keep the
 * seed scope in demo mode.
 */
const companyCache = new Map() // companyId -> name

const positive = (v) => v != null && v !== '' && Number(v) > 0

export function useLiveScope() {
  const profile = useProfile()
  const orgName = useLiveOrgName()
  const hasToken = Boolean(getToken())
  const live = hasToken && positive(profile?.orgId)
  const companyId = live && positive(profile?.companyId) ? String(profile.companyId) : null

  const [companyName, setCompanyName] = useState(() =>
    companyId && companyCache.has(companyId) ? companyCache.get(companyId) : null,
  )

  useEffect(() => {
    if (!companyId) {
      setCompanyName(null)
      return undefined
    }
    if (companyCache.has(companyId)) {
      setCompanyName(companyCache.get(companyId))
      return undefined
    }
    let cancelled = false
    inBackground(() => companyApi.getCompanyByIdOrg(companyId))
      .then((c) => {
        const name = c?.companyName ?? c?.name ?? null
        if (name) companyCache.set(companyId, name)
        if (!cancelled) setCompanyName(name)
      })
      .catch(() => {
        if (!cancelled) setCompanyName(null)
      })
    return () => {
      cancelled = true
    }
  }, [companyId])

  if (!live) return { live: false }
  return {
    live: true,
    orgName,
    companyId,
    companyName,
    // The narrowest REAL level this account sits at.
    label: companyId ? companyName : orgName,
  }
}
