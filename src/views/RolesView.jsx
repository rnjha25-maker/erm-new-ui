import { useMemo, useState } from 'react'
import Badge, { Dot } from '../components/Badge'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { CheckIcon, CloseIcon, PencilIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import { SCOPE_LABELS, coverage, groupByModule, rolePermissionIds } from '../lib/access'
import { pageLabel } from '../lib/rram'
import { stagger } from '../lib/motion'
import { filterByText } from '../lib/search'

const COVERAGE_TONE = { full: 'accent', partial: 'pale', none: 'neutral' }
const COVERAGE_LABEL = { full: 'Full', partial: 'Partial', none: 'None' }

const SCOPE_TONE = { ALL: 'accent', ORGANIZATION: 'info', COMPANY: 'secondary' }

const headCell =
  'font-head border-b border-line px-2.5 pb-2.5 text-left text-2xs font-semibold text-muted whitespace-nowrap'
const bodyCell = 'border-t border-line px-2.5 py-3'

/**
 * Role matrix.
 *
 * The scope column is the part that matters: two roles can hold the same
 * permission and still differ entirely, because scope decides which rows it
 * reaches. Coverage dots collapse each module to full/partial/none so the
 * table stays readable, and the editor behind "edit" works at the level of
 * individual permissions.
 */
export default function RolesView({ query = '' }) {
  const { db, visibleRoles, can, toggleRolePermission } = useErm()
  const [editing, setEditing] = useState(null)

  const modules = useMemo(() => groupByModule(db.permissions), [db.permissions])
  const roles = filterByText(visibleRoles, query, ['name', 'code', 'description'])

  const mayAssign = can('ACCESS_EDIT')
  const memberCount = (roleId) => db.users.filter((u) => u.roleId === roleId).length

  // Re-read from the db so the editor reflects toggles as they happen.
  const editingRole = editing ? db.roles.find((r) => r.id === editing) : null

  return (
    <>
      <PageHeading title="Roles">
        A role bundles permissions; its scope decides which records those permissions reach.
      </PageHeading>

      <ScopeBanner />

      <Panel
        title="Role definitions"
        hint={`${roles.length} of ${db.roles.length} roles visible at your level`}
        bodyClassName="overflow-x-auto"
        index={1}
      >
        {roles.length === 0 ? (
          <EmptyState>No roles match that search.</EmptyState>
        ) : (
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">
              Permission coverage per role by module, with the scope each role applies at
            </caption>

            <thead>
              <tr>
                <th scope="col" className={headCell}>
                  Role
                </th>
                <th scope="col" className={headCell}>
                  Scope
                </th>
                <th scope="col" className={headCell}>
                  Users
                </th>
                {modules.map(({ module }) => (
                  <th key={module} scope="col" className={headCell}>
                    {pageLabel(module)}
                  </th>
                ))}
                {mayAssign && (
                  <th scope="col" className={`${headCell} text-right`}>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {roles.map((role, i) => (
                <tr
                  key={role.id}
                  style={stagger(i, { step: 55, base: 280 })}
                  className="animate-rise-sm transition-colors duration-fast hover:bg-sheen"
                >
                  <th scope="row" className={`${bodyCell} text-left`}>
                    <span className="font-head block text-base font-bold">{role.name}</span>
                    <span className="block text-xs text-muted">{role.description}</span>
                  </th>

                  <td className={bodyCell}>
                    <Badge tone={SCOPE_TONE[role.scope] ?? 'neutral'}>
                      {SCOPE_LABELS[role.scope] ?? role.scope}
                    </Badge>
                  </td>

                  <td className={`${bodyCell} tabular-nums text-muted`}>{memberCount(role.id)}</td>

                  {modules.map(({ module, items }) => {
                    const level = coverage(role, items, db.permissions)

                    return (
                      <td key={module} className={`${bodyCell} whitespace-nowrap`}>
                        <Dot tone={COVERAGE_TONE[level]} className="mr-1.5" />
                        <span className={level === 'none' ? 'text-muted' : ''}>
                          {COVERAGE_LABEL[level]}
                        </span>
                      </td>
                    )
                  })}

                  {mayAssign && (
                    <td className={`${bodyCell} text-right`}>
                      <Button
                        variant="subtle"
                        size="icon"
                        aria-label={`Edit permissions for ${role.name}`}
                        onClick={() => setEditing(role.id)}
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="How a role resolves" index={2} className="mt-4">
        <ol className="m-0 list-none space-y-2.5 p-0 text-base">
          <li className="flex gap-2.5">
            <Badge tone="accent">1</Badge>
            <span>
              The role grants its permission list — <strong>what</strong> the user can do.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Badge tone="info">2</Badge>
            <span>
              Individual grants on the user are added on top, for one-off rights that don’t justify
              a new role.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Badge tone="warn">3</Badge>
            <span>
              Individual denies are applied last and always win, so access can be removed from one
              person without touching the role.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Badge tone="secondary">4</Badge>
            <span>
              The role’s scope then limits every one of those permissions to the organization or
              company the user belongs to — <strong>where</strong> they apply.
            </span>
          </li>
        </ol>
      </Panel>

      <Modal
        wide
        open={editingRole !== null}
        title={editingRole ? `Permissions — ${editingRole.name}` : ''}
        description={
          editingRole
            ? `Scope: ${SCOPE_LABELS[editingRole.scope]}. You can only toggle permissions you hold yourself.`
            : undefined
        }
        onClose={() => setEditing(null)}
        footer={
          <Button variant="primary" onClick={() => setEditing(null)}>
            Done
          </Button>
        }
      >
        {editingRole && (
          <PermissionGrid
            role={editingRole}
            catalogue={db.permissions}
            onToggle={(code) => toggleRolePermission(editingRole.id, code)}
            canToggle={can}
          />
        )}
      </Modal>
    </>
  )
}

/** Checkbox grid of the whole catalogue, grouped by module. */
function PermissionGrid({ role, catalogue, onToggle, canToggle }) {
  const held = new Set(rolePermissionIds(role, catalogue))
  const modules = groupByModule(catalogue)

  return (
    <div className="space-y-4">
      {modules.map(({ module, items }, m) => (
        <section key={module} style={stagger(m, { step: 40 })} className="animate-rise-sm">
          <h3 className="font-head mb-2 text-2xs font-semibold tracking-wide text-muted">
            {pageLabel(module).toUpperCase()}
          </h3>

          <div className="grid gap-1.5 sm:grid-cols-2">
            {items.map((perm) => {
              const on = held.has(perm.id)
              // You can't hand out access you don't have yourself.
              const allowed = canToggle(perm.id)

              return (
                <button
                  key={perm.id}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  disabled={!allowed}
                  title={allowed ? undefined : 'You do not hold this permission yourself.'}
                  onClick={() => onToggle(perm.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-45 ${
                    on
                      ? 'border-accent/35 bg-accent-tint'
                      : 'border-line bg-sheen hover:border-accent/30'
                  }`}
                >
                  <span
                    className={`grid size-4.5 shrink-0 place-items-center rounded-sm ${
                      on ? 'bg-accent text-white' : 'bg-ink-faint text-muted'
                    }`}
                  >
                    {on ? <CheckIcon className="size-3" /> : <CloseIcon className="size-2.5" />}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{perm.label}</span>
                    <code className="block truncate text-2xs text-muted">{perm.id}</code>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
