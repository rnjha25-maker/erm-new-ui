import { getToken, USE_API } from '../api'
import { useProfile } from '../hooks/useProfile'
import { useErm } from '../context/ErmContext'
import { useLiveScope } from '../hooks/useLiveScope'
import { SCOPE } from '../lib/access'
import { stagger } from '../lib/motion'
import Badge from './Badge'
import { KeyIcon, LockIcon, ShieldIcon } from './icons'

/** Tone per BRD §4.3 scope type, widest to narrowest. */
const SCOPE_TONE = {
  [SCOPE.ALL]: 'accent',
  [SCOPE.GROUP]: 'accent',
  [SCOPE.COMPANY]: 'info',
  [SCOPE.LOCATION]: 'info',
  [SCOPE.DEPARTMENT]: 'secondary',
  [SCOPE.SEGMENT]: 'secondary',
  [SCOPE.VERTICAL]: 'secondary',
}

/**
 * Makes the Role + Permission + Scope intersection visible on each screen.
 *
 * The row counts are the point: they show the scope filter actually doing
 * something, rather than the user having to take it on trust that a
 * Department Head is only seeing their own department's rows. The boundary
 * copy comes straight from the §4.3 "Access Boundary" column.
 */
export default function ScopeBanner({ module, index = 0 }) {
  const { session, all, rows } = useErm()
  // Live session: show the real company / org name, not the seed one.
  const liveScope = useLiveScope()
  const profile = useProfile()
  const live = USE_API && Boolean(getToken())
  if (!session) return null

  const { role, scope } = session

  const shown = module ? rows(module).length : null
  const total = module ? all(module.collection).length : null
  const narrowed = shown !== null && shown !== total

  return (
    <div
      style={stagger(index, { step: 70, base: 60 })}
      className="glass animate-surface-in mb-4 flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-3xl px-5 py-3.5"
    >
      <span className="flex items-center gap-2">
        <LockIcon className="size-3.5 shrink-0 text-muted" />
        <span className="text-xs text-muted">Role</span>
        <Badge tone="accent">{live ? (profile?.isSuperAdmin ? 'Super Admin' : profile?.roles?.[0]?.name ?? 'Account role') : role?.name ?? 'No role'}</Badge>
      </span>

      <span className="flex items-center gap-2">
        <ShieldIcon className="size-3.5 shrink-0 text-muted" />
        <span className="text-xs text-muted">Scope</span>
        <Badge tone={SCOPE_TONE[scope.type] ?? 'neutral'}>
          {live ? (profile?.isSuperAdmin ? 'Platform' : liveScope.label ?? 'Current account scope') : scope.label}
        </Badge>
        <span className="text-xs text-muted max-lg:sr-only">{live ? 'Access is restricted to your assigned scope' : scope.boundary}</span>
      </span>

      {module && (
        <span className="flex items-center gap-2">
          <KeyIcon className="size-3.5 shrink-0 text-muted" />
          <span className="text-xs text-muted">Permission</span>
          <code className="font-head rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs font-semibold">
            {module.permissions.view}
          </code>
        </span>
      )}

      {shown !== null && (
        <span className="ml-auto text-xs text-muted tabular-nums">
          {narrowed ? (
            <>
              Showing <span className="font-head font-bold text-ink">{shown}</span> of {total} —{' '}
              {total - shown} outside your scope
            </>
          ) : (
            <>
              <span className="font-head font-bold text-ink">{shown}</span>{' '}
              {shown === 1 ? 'record' : 'records'}
            </>
          )}
        </span>
      )}
    </div>
  )
}
