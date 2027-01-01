import LiveOrgTree from '../components/LiveOrgTree'
import { getToken, USE_API } from '../api'
import { useProfile } from '../hooks/useProfile'
import AccessGovernance from '../components/AccessGovernance'
import AccessHierarchy, { LifecycleFlow, ScopedOrgTree } from '../components/AccessHierarchy'
import Badge from '../components/Badge'
import DataTable from '../components/DataTable'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { useErm } from '../context/ErmContext'
import { SCOPE_LABELS } from '../lib/access'
import { SCOPES } from '../lib/hierarchy'
import { PAGES, lettersFor } from '../lib/rram'

/**
 * The model, explained on one screen.
 *
 * Three things the BRD states separately and which users conflate:
 *   §3.1  the six-level containment chain — where data lives
 *   §4.3  the seven scope types — the boundary a role is assigned at
 *   §4.4  the page permission matrix — what you can do inside that boundary
 *
 * Shown together because access is the intersection of all three, and that
 * intersection is the thing people get wrong.
 */
export default function AccessHierarchyView({ onNavigate }) {
  const { session, db } = useErm()
  const profile = useProfile()
  const live = USE_API && Boolean(getToken())

  const held = session.permissions
  const role = session.role

  const SCOPE_COLUMNS = [
    { key: 'title', label: 'Scope type' },
    { key: 'configuration', label: 'Configuration' },
    { key: 'boundary', label: 'Access boundary' },
    { key: 'yours', label: 'Yours' },
  ]

  return (
    <>
      <PageHeading title="Access hierarchy">
        How the six organizational levels nest, the scope your role is assigned at, and what
        that combination lets you reach.
      </PageHeading>

      <ScopeBanner />

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="grid gap-4">
          <Panel
            title="Your organization"
            hint="BRD §3.1 — the entities in your scope, as a tree"
            index={1}
            bodyClassName="px-2 py-3"
          >
            {live ? <LiveOrgTree /> : <ScopedOrgTree />}
          </Panel>

          <Panel
            title="Level model"
            hint="BRD §3.1 — six levels, L1 down to L6"
            index={2}
            bodyClassName="px-2 py-4"
          >
            <AccessHierarchy onNavigate={onNavigate} />
          </Panel>
        </div>

        <div className="grid gap-4">
          <Panel
            title="Your position"
            hint={live ? (profile?.isSuperAdmin ? 'Platform' : 'Current account') : `${role?.name ?? '—'} · ${SCOPE_LABELS[session.scope.type]}`}
            index={3}
          >
            <dl className="m-0 grid gap-2.5">
              {[
                ['Role', live ? (profile?.isSuperAdmin ? 'Super Admin' : profile?.roles?.[0]?.name ?? '—') : role?.name ?? '—'],
                ['Scope type', live ? (profile?.isSuperAdmin ? 'Platform' : 'Account scope') : SCOPE_LABELS[session.scope.type]],
                ['Boundary', live ? 'Enforced by the backend for the signed-in account' : session.scope.boundary],
                ['Resolved to', live ? (profile?.isSuperAdmin ? 'Platform' : 'Current account scope') : session.scope.label],
                [
                  'Rights held',
                  live ? 'See account permissions' : `${held.size} of ${db.permissions.length} across ${PAGES.length} pages`,
                ],
              ].map(([term, value]) => (
                <div
                  key={term}
                  className="flex flex-wrap items-baseline gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
                >
                  <dt className="font-head w-28 shrink-0 text-2xs font-semibold tracking-wide text-muted uppercase">
                    {term}
                  </dt>
                  <dd className="m-0 min-w-0 flex-1 text-sm">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-3.5 text-xs text-muted">
              Access is the intersection of all three: the role says who you are, the scope
              says which rows, and the page matrix says which actions. Holding a permission
              does not widen your boundary.
            </p>
          </Panel>

          <Panel title="Your page rights" hint="BRD §4.4" index={4} bodyClassName="overflow-x-auto">
            {live ? (
              <div className="grid gap-2">
                {profile?.roles?.length ? profile.roles.map((r, i) => <div key={r.roleId ?? i}>
                  <strong>{r.name}</strong>
                  {r.rights.map(right => <p key={right.rightId} className="text-xs text-muted">
                    {right.name} · {['view','create','update','delete','export','print','approve','reject','cancel'].filter(k => right[k]).join(', ') || 'No actions'}
                  </p>)}
                </div>) : <p className="text-sm text-muted">No explicit role rights were included in this session.</p>}
              </div>
            ) : <ul className="m-0 grid list-none gap-1 p-0">
              {PAGES.map((page) => {
                const letters = lettersFor([...held], page.id)

                return (
                  <li
                    key={page.id}
                    className="flex items-center gap-2 rounded-lg px-1.5 py-1 odd:bg-sheen"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs">{page.label}</span>

                    <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                      {['V', 'C', 'E', 'D', 'S', 'A', 'X', 'M'].map((letter) => (
                        <span
                          key={letter}
                          className={`font-head grid size-4.5 place-items-center rounded-xs text-[9px] font-bold ${
                            letters.includes(letter)
                              ? 'bg-accent text-white'
                              : 'bg-ink-faint text-muted'
                          }`}
                        >
                          {letter}
                        </span>
                      ))}
                    </span>

                    <span className="sr-only">
                      {letters ? `You hold ${letters}` : 'No access'}
                    </span>
                  </li>
                )
              })}
            </ul>}

            {!live && <p className="mt-3 text-xs text-muted">
              V view · C create · E edit · D delete · S submit · A approve · X export · M manage.
              Filled squares are rights your role grants at your scope, after any individual grant
              or deny.
            </p>}
          </Panel>
        </div>
      </div>

      <Panel
        title="ERM lifecycle"
        hint="BRD §5 — ISO 31000 order"
        index={5}
        className="mt-4"
      >
        <LifecycleFlow onNavigate={onNavigate} />
        <p className="mt-3.5 text-xs text-muted">
          A risk travels left to right. Locked steps are pages your role has no View right on;
          the chain still shows them so the full lifecycle stays legible.
        </p>
      </Panel>

      <Panel
        title="Scope assignment types"
        hint="BRD §4.3"
        index={6}
        className="mt-4"
        bodyClassName="overflow-x-auto"
      >
        <DataTable
          columns={SCOPE_COLUMNS}
          rows={SCOPES.map((s) => ({ ...s, id: s.scope }))}
          caption="The seven scope types a role can be assigned at"
          cell={(row, column) => {
            if (column.key === 'yours') {
              return row.scope === session.scope.type ? (
                <Badge tone="accent">Your scope</Badge>
              ) : (
                <span className="text-xs text-muted">—</span>
              )
            }

            if (column.key === 'title') {
              return (
                <span className="flex items-center gap-2">
                  <Badge tone={row.tone}>{row.scope}</Badge>
                  <span className="font-head text-base font-semibold">{row.title}</span>
                </span>
              )
            }

            return <span className="text-xs">{row[column.key]}</span>
          }}
        />

        <p className="mt-3.5 text-xs text-muted">
          Department is the strict one. §4.4 states a department-scoped user cannot read any
          other department or location even inside the same company, so the row filter has no
          widening fallback — it returns nothing rather than falling back to the company.
        </p>
      </Panel>

      {!live && <Panel
        title="Access governance"
        hint="RRAM §G17 — access KPIs over live data"
        index={7}
        className="mt-4"
      >
        <AccessGovernance />
        <p className="mt-3.5 text-xs text-muted">
          The RRAM framework's access-KPI pack, computed from the users, roles and assignments
          actually present: how many sit at each privilege tier, who holds more than one role,
          which access reviews are overdue, and any segregation-of-duty exceptions.
        </p>
      </Panel>}
    </>
  )
}
