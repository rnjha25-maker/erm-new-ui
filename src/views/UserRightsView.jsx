import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { useErm } from '../context/ErmContext'
import {
  SCOPE_LABELS,
  groupByModule,
  permissionSource,
  resolvePermissions,
  rolePermissionIds,
} from '../lib/access'
import { pageLabel } from '../lib/rram'
import { stagger } from '../lib/motion'
import { MODULES } from '../lib/modules'
import { filterByText } from '../lib/search'

/** The three states a permission can be in for one user. */
const STATES = [
  { id: 'role', label: 'Inherit', hint: 'Follow the role' },
  { id: 'direct', label: 'Grant', hint: 'Grant on top of the role' },
  { id: 'denied', label: 'Deny', hint: 'Override the role' },
]

/**
 * Per-user rights.
 *
 * This is the escape hatch that stops the role list from multiplying: instead
 * of inventing "Company Admin without delete", a single permission is denied
 * on one user. Grants and denies are stored separately from the role, so the
 * role stays the baseline and the override is always visible as an override.
 */
export default function UserRightsView({ query = '' }) {
  const { db, rows, can, setUserRight, label } = useErm()

  const users = rows(MODULES.users)
  const filtered = useMemo(
    () => filterByText(users, query, ['name', 'email', 'title']),
    [users, query],
  )

  const [selectedId, setSelectedId] = useState(null)

  // Fall back to the first visible user, and recover if the selection is
  // filtered out or deleted.
  const selected =
    filtered.find((u) => u.id === selectedId) ?? filtered[0] ?? null

  const role = selected ? db.roles.find((r) => r.id === selected.roleId) : null
  const effective = useMemo(
    () => (selected ? resolvePermissions(db, selected, role) : null),
    [db, selected, role],
  )

  const roleGrants = useMemo(
    () => new Set(role ? rolePermissionIds(role, db.permissions) : []),
    [role, db.permissions],
  )

  const modules = useMemo(() => groupByModule(db.permissions), [db.permissions])
  const mayEdit = can('ACCESS_EDIT')

  /**
   * Which of the three buttons is active. 'none' and 'role' both mean "no
   * override on this user", so they share the Inherit position — the
   * difference between them is shown in the trailing status text instead.
   */
  function stateOf(code) {
    if (!effective) return 'role'
    const source = permissionSource(effective, code)
    return source === 'denied' || source === 'direct' ? source : 'role'
  }

  return (
    <>
      <PageHeading title="User rights">
        Grant or revoke individual permissions on top of a user’s role, without creating a new
        role.
      </PageHeading>

      <ScopeBanner />

      <div className="grid items-start gap-4 lg:grid-cols-[0.85fr_1.4fr]">
        <Panel
          title="Users in your scope"
          hint={`${filtered.length} shown`}
          index={1}
          bodyClassName="max-h-[32rem] overflow-y-auto"
        >
          {filtered.length === 0 ? (
            <EmptyState>No users match that search.</EmptyState>
          ) : (
            <ul className="m-0 list-none p-0">
              {filtered.map((user, i) => {
                const active = selected?.id === user.id
                const overrides = (user.grants?.length ?? 0) + (user.denies?.length ?? 0)

                return (
                  <li key={user.id} style={stagger(i, { step: 40, base: 240 })} className="animate-slide-in">
                    <button
                      type="button"
                      aria-current={active ? 'true' : undefined}
                      onClick={() => setSelectedId(user.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-fast ${
                        active ? 'bg-accent-tint' : 'hover:bg-sheen'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold">{user.name}</span>
                        <span className="block truncate text-xs text-muted">
                          {label('roles', user.roleId)}
                        </span>
                      </span>

                      {overrides > 0 && <Badge tone="info">{overrides}</Badge>}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        {selected ? (
          <Panel
            title={selected.name}
            hint={selected.email}
            index={2}
            bodyClassName="max-h-[32rem] overflow-y-auto"
          >
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-sheen px-4 py-3">
              <span className="flex items-center gap-1.5 text-xs text-muted">
                Role
                <Badge tone="accent">{role?.name ?? '—'}</Badge>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                Scope
                <Badge tone="info">{SCOPE_LABELS[role?.scope] ?? '—'}</Badge>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                Effective
                <Badge tone="secondary">{effective.granted.size} permissions</Badge>
              </span>
              {!mayEdit && (
                <Badge tone="warn" className="ml-auto">
                  Read only
                </Badge>
              )}
            </div>

            <div className="space-y-4">
              {modules.map(({ module, items }, m) => (
                <section key={module} style={stagger(m, { step: 35, base: 300 })} className="animate-rise-sm">
                  <h3 className="font-head mb-2 text-2xs font-semibold tracking-wide text-muted">
                    {pageLabel(module).toUpperCase()}
                  </h3>

                  <ul className="m-0 list-none space-y-1.5 p-0">
                    {items.map((perm) => {
                      const state = stateOf(perm.id)
                      const inherits = roleGrants.has(perm.id)

                      return (
                        <li
                          key={perm.id}
                          className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-sheen px-3 py-2"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{perm.label}</span>
                            <code className="block truncate text-2xs text-muted">{perm.id}</code>
                          </span>

                          <span
                            role="group"
                            aria-label={`${perm.label} for ${selected.name}`}
                            className="flex shrink-0 overflow-hidden rounded-lg border border-line-strong"
                          >
                            {STATES.map((option) => {
                              const on = state === option.id
                              const title =
                                option.id === 'role'
                                  ? inherits
                                    ? 'Inherit from role (granted)'
                                    : 'Inherit from role (not granted)'
                                  : option.hint

                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  disabled={!mayEdit}
                                  aria-pressed={on}
                                  title={title}
                                  onClick={() => setUserRight(selected.id, perm.id, option.id)}
                                  className={`font-head px-2.5 py-1.5 text-2xs font-semibold transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50 ${
                                    on
                                      ? option.id === 'denied'
                                        ? 'bg-warn text-white'
                                        : option.id === 'direct'
                                          ? 'bg-accent text-white'
                                          : 'bg-ink-faint text-ink'
                                      : 'text-muted hover:bg-sheen hover:text-ink'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              )
                            })}
                          </span>

                          <span className="w-21 shrink-0 text-right text-2xs">
                            {state === 'denied' ? (
                              <span className="font-semibold text-warn">Blocked</span>
                            ) : state === 'direct' ? (
                              <span className="font-semibold text-accent">Granted direct</span>
                            ) : inherits ? (
                              <span className="text-muted">From role</span>
                            ) : (
                              <span className="text-muted opacity-60">No access</span>
                            )}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </Panel>
        ) : (
          <Panel title="No user selected" index={2}>
            <EmptyState>Pick a user from the list to manage their individual rights.</EmptyState>
          </Panel>
        )}
      </div>
    </>
  )
}
