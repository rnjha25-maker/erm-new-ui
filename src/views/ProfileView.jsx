import { useMemo } from 'react'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import { AlertIcon, CheckIcon, CloseIcon, ClockIcon, KeyIcon, LockIcon } from '../components/icons'
import { USE_API } from '../api'
import { useErm } from '../context/ErmContext'
import { useProfile } from '../hooks/useProfile'
import { stagger } from '../lib/motion'
import { RIGHT_FLAGS, isExpired, roleLabelOf, scopeLabelOf } from '../lib/profile'

/** Human label per action flag. `update` reads as "Edit" everywhere else. */
const FLAG_LABEL = {
  view: 'View',
  create: 'Create',
  update: 'Edit',
  delete: 'Delete',
  export: 'Export',
  print: 'Print',
  approve: 'Approve',
  reject: 'Reject',
  cancel: 'Cancel',
}

/**
 * Profile — the signed-in user's own identity, scope and permissions.
 *
 * Reads the `currentUser` object the backend returned at sign-in rather than
 * fetching: there is no `/me` endpoint, so that one payload is the only
 * source. In demo mode (USE_API off) no such payload is ever issued, so this
 * falls back to the seed session and says so, rather than rendering blank.
 *
 * The permission tables are read-only on purpose. Editing rights belongs to
 * Roles, where it applies to everyone holding the role — a user changing
 * their own permissions here would be privilege escalation by UI.
 */
export default function ProfileView() {
  const profile = useProfile()
  const { session } = useErm()

  // The role actually enforcing permissions right now. For a live sign-in
  // this is still the seed role, because the console's access model hasn't
  // been migrated — worth saying out loud rather than letting someone wonder
  // why they hold companyAdmin and can see every screen.
  const enforcingRole = session?.role?.name ?? null
  const rolesDiverge =
    profile?.source === 'live' &&
    enforcingRole &&
    !profile.roles.some((role) => role.name === enforcingRole)

  if (!profile) {
    return (
      <Panel title="Profile">
        <EmptyState>No signed-in account to show.</EmptyState>
      </Panel>
    )
  }

  const expired = isExpired(profile)

  return (
    <>
      <PageHeading title="Profile">
        Your account, the organization you sit in, and every permission your roles grant.
      </PageHeading>

      <IdentityCard profile={profile} />

      {profile.source === 'demo' && (
        <Note index={2}>
          Showing the local demo session.{' '}
          {USE_API
            ? 'Sign in through the live backend to see the account it returns.'
            : 'This build runs on seed data (VITE_USE_API is off), so no backend profile was issued.'}
        </Note>
      )}

      {expired && (
        <Note index={2} tone="warn">
          This session&rsquo;s token expired{' '}
          {profile.session.expiresAt.toLocaleString()}. Sign in again to refresh it.
        </Note>
      )}

      {rolesDiverge && (
        <Note index={2} tone="warn">
          The roles above ({roleLabelOf(profile)}) are what the backend returned for this
          account. Screens and row filtering in this console are still resolved from the
          demo role <strong>{enforcingRole}</strong>, so what you can reach here does not
          yet follow your live permissions.
        </Note>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <AccountPanel profile={profile} index={3} />
        <SessionPanel profile={profile} index={4} />
      </div>

      <div className="mt-4">
        <RolesPanel profile={profile} index={5} />
      </div>
    </>
  )
}

/* ------------------------------------------------------------- identity */

function IdentityCard({ profile }) {
  return (
    <section
      style={stagger(1, { step: 70, base: 120 })}
      className="glass animate-surface-in flex items-center gap-5 rounded-4xl px-6 py-5 max-md:flex-col max-md:items-start max-md:gap-4 max-md:px-5"
    >
      {profile.profileImageUrl ? (
        <img
          src={profile.profileImageUrl}
          alt=""
          className="size-18 shrink-0 rounded-full object-cover shadow-avatar"
        />
      ) : (
        <span
          aria-hidden="true"
          className="bg-brand font-head grid size-18 shrink-0 place-items-center rounded-full text-xl font-bold text-white shadow-avatar"
        >
          {profile.initials}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <h2 className="font-head truncate text-2xl font-semibold">{profile.fullName}</h2>

        <p className="mt-0.5 truncate text-sm text-muted">{profile.email}</p>
        {profile.phone && (
          <p className="truncate text-sm text-muted tabular-nums">{profile.phone}</p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {profile.roles.map((role) => (
            <Badge key={role.roleId ?? role.name} tone="accent" Icon={LockIcon}>
              {role.name}
            </Badge>
          ))}

          {/* The Super Admin sits above the role model, so the backend hands
              them no role rows. Surface that explicitly rather than leaving
              the badge row blank. */}
          {profile.roles.length === 0 && profile.isSuperAdmin && (
            <Badge tone="accent" Icon={LockIcon}>
              Super Admin
            </Badge>
          )}

          <Badge tone="info">Scope: {scopeLabelOf(profile)}</Badge>
          {profile.status && <Badge tone="neutral">{profile.status}</Badge>}
        </div>
      </div>

      {profile.rights.total > 0 && (
        <div className="shrink-0 text-right max-md:text-left">
          <span className="font-head block text-3xl font-bold tabular-nums">
            {profile.rights.granted}
          </span>
          <span className="text-2xs text-muted">
            of {profile.rights.total} rights granted
          </span>
        </div>
      )}
    </section>
  )
}

/* --------------------------------------------------------------- panels */

function AccountPanel({ profile, index }) {
  const rows = [
    ['User ID', profile.userId],
    ['First name', profile.firstName],
    ['Last name', profile.lastName],
    ['Email', profile.email],
    ['Phone', profile.phone],
    ['Organization ID', profile.orgId],
    ['Company ID', profile.companyId],
    ['Scope', scopeLabelOf(profile)],
    ['Profile image', profile.profileImageUrl ?? 'Not set'],
  ]

  return (
    <Panel title="Account" hint={profile.source === 'live' ? 'From the backend' : 'Local demo session'} index={index}>
      <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-2xs font-semibold tracking-wide text-muted">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums">
              {value === null || value === undefined || value === '' ? (
                <span className="text-muted">—</span>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

function SessionPanel({ profile, index }) {
  const { session } = profile

  if (!session) {
    return (
      <Panel title="Session" index={index}>
        <EmptyState>
          No bearer token to read. Session claims appear once you sign in through the live
          backend.
        </EmptyState>
      </Panel>
    )
  }

  const rows = [
    ['Subject', session.subject],
    ['Organization (token)', session.organizationId],
    ['Company (token)', session.companyId],
    ['Issued', session.issuedAt?.toLocaleString() ?? null],
    ['Expires', session.expiresAt?.toLocaleString() ?? null],
  ]

  return (
    <Panel
      title="Session"
      hint="Decoded from the bearer token"
      index={index}
      action={
        isExpired(profile) ? (
          <Badge tone="warn" Icon={AlertIcon}>
            Expired
          </Badge>
        ) : (
          <Badge tone="accent" Icon={ClockIcon}>
            Active
          </Badge>
        )
      }
    >
      <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-2xs font-semibold tracking-wide text-muted">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums">
              {value ?? <span className="text-muted">—</span>}
            </dd>
          </div>
        ))}
      </dl>

      {/* The token itself is deliberately not rendered — it is a live
          credential, and a profile screen is a screenshot waiting to happen. */}
      <p className="mt-3.5 border-t border-line pt-3 text-2xs text-muted">
        The token is held in sessionStorage for this tab only and is not displayed here.
      </p>
    </Panel>
  )
}

/* -------------------------------------------------------- roles & rights */

function RolesPanel({ profile, index }) {
  // Only show columns the payload actually uses, so a backend that sends
  // three flags doesn't render six empty ones.
  const flags = useMemo(() => {
    const present = RIGHT_FLAGS.filter((flag) =>
      profile.roles.some((role) => role.rights.some((right) => flag in right)),
    )
    // create/update/delete are always meaningful even when all are false.
    return present.length ? present : ['create', 'update', 'delete']
  }, [profile.roles])

  return (
    <Panel
      title="Roles & permissions"
      hint={
        profile.duplicatesRemoved > 0
          ? `${profile.roles.length} roles · ${profile.duplicatesRemoved} duplicate${
              profile.duplicatesRemoved === 1 ? '' : 's'
            } collapsed`
          : `${profile.roles.length} role${profile.roles.length === 1 ? '' : 's'}`
      }
      index={index}
      bodyClassName="space-y-5"
    >
      {profile.duplicatesRemoved > 0 && (
        <div
          role="note"
          className="flex items-start gap-2 rounded-xl border border-info/35 bg-info-soft px-3.5 py-2.5 text-sm text-info"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            The backend returned {profile.duplicatesRemoved + profile.roles.length} role
            entries, {profile.duplicatesRemoved} of which repeated a role already listed.
            Duplicates are collapsed here and their permissions combined, so each role and
            each right is counted once.
          </span>
        </div>
      )}

      {profile.roles.length === 0 ? (
        <EmptyState>This account holds no roles.</EmptyState>
      ) : (
        profile.roles.map((role, i) => (
          <RoleBlock key={role.roleId ?? role.name} role={role} flags={flags} index={i} />
        ))
      )}
    </Panel>
  )
}

function RoleBlock({ role, flags, index }) {
  return (
    <section style={stagger(index, { step: 40 })} className="animate-rise-sm">
      <header className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="font-head text-base font-semibold">{role.name}</h3>

        {role.roleId != null && (
          <Badge tone="neutral">
            <span className="tabular-nums">ID {role.roleId}</span>
          </Badge>
        )}

        <Badge tone="info" Icon={KeyIcon}>
          {role.rights.length} right{role.rights.length === 1 ? '' : 's'}
        </Badge>

        {role.description && (
          <span className="truncate text-2xs text-muted">{role.description}</span>
        )}
      </header>

      {role.rights.length === 0 ? (
        <p className="rounded-xl border border-line bg-sheen px-3.5 py-2.5 text-sm text-muted">
          No rights are mapped to this role.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Rights granted by {role.name}</caption>
            <thead>
              <tr className="border-b border-line bg-sheen">
                <th scope="col" className="px-3 py-2 text-left text-2xs font-semibold text-muted">
                  Right
                </th>
                {flags.map((flag) => (
                  <th
                    key={flag}
                    scope="col"
                    className="px-2 py-2 text-center text-2xs font-semibold text-muted"
                  >
                    {FLAG_LABEL[flag] ?? flag}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {role.rights.map((right) => (
                <tr key={right.rightId} className="border-t border-line">
                  <td className="px-3 py-2">
                    <span className="block text-sm font-semibold">{right.name}</span>
                    {right.description && (
                      <span className="block max-w-72 truncate text-2xs text-muted">
                        {right.description}
                      </span>
                    )}
                  </td>

                  {flags.map((flag) => (
                    <td key={flag} className="px-2 py-2 text-center">
                      <Flag on={Boolean(right[flag])} label={`${FLAG_LABEL[flag] ?? flag} ${right.name}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/**
 * A granted/withheld cell.
 *
 * Not a checkbox: these are read-only here. The icon carries the state
 * visually and the label carries it to a screen reader, so the colour isn't
 * doing the work on its own.
 */
function Flag({ on, label }) {
  return (
    <span
      role="img"
      aria-label={`${label}: ${on ? 'granted' : 'not granted'}`}
      className={`mx-auto grid size-5 place-items-center rounded-sm ${
        on ? 'bg-accent text-white' : 'bg-ink-faint text-muted'
      }`}
    >
      {on ? <CheckIcon className="size-3" /> : <CloseIcon className="size-2.5" />}
    </span>
  )
}

/* ---------------------------------------------------------------- note */

function Note({ children, index = 0, tone = 'info' }) {
  const TONES = {
    info: 'border-info/35 bg-info-soft text-info',
    warn: 'border-warn/35 bg-warn-soft text-warn',
  }

  return (
    <div
      role="note"
      style={stagger(index, { step: 70, base: 120 })}
      className={`animate-rise-sm mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
        TONES[tone] ?? TONES.info
      }`}
    >
      <AlertIcon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}
