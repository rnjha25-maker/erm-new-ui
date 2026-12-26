import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import StatCard from '../components/StatCard'
import { KeyIcon, LockIcon, PeopleIcon, PlusIcon, TrashIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import { groupByModule } from '../lib/access'
import { pageLabel } from '../lib/rram'
import { stagger } from '../lib/motion'
import { filterByText } from '../lib/search'

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'assign_role', 'assign_rights', 'assign_permission', 'config', 'system', 'org', 'erm']

/**
 * The permission catalogue — the vocabulary of actions the system knows about.
 *
 * Permissions are deliberately not nested under roles here: the same code is
 * reused by several roles at different scopes, so the catalogue is flat and
 * the "granted by" column shows which roles pick each one up.
 */
export default function PermissionsView({ query = '' }) {
  const { db, can, create, remove, deleteBlocked } = useErm()

  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(null)

  // The catalogue is derived from the BRD §4.4 matrix in lib/rram.js, so it
  // is read-only by construction — there is no code to add or remove a page
  // permission at runtime, only to grant or revoke it on a role.
  const mayCreate = false
  const mayDelete = false

  const filtered = useMemo(
    () => filterByText(db.permissions, query, ['id', 'label', 'module', 'action']),
    [db.permissions, query],
  )

  const modules = useMemo(() => groupByModule(filtered), [filtered])

  /** Roles that grant a given permission, wildcard roles included. */
  const grantedBy = (code) =>
    db.roles.filter((role) => role.permissions.includes('*') || role.permissions.includes(code))

  const blocked = deleting ? deleteBlocked('permissions', deleting.id) : null

  const stats = [
    { value: String(db.permissions.length), label: 'Permissions defined', tone: 'accent', Icon: KeyIcon },
    { value: String(modules.length || groupByModule(db.permissions).length), label: 'Modules covered', tone: 'info', Icon: LockIcon },
    { value: String(db.roles.length), label: 'Roles consuming them', tone: 'secondary', Icon: PeopleIcon },
  ]

  return (
    <>
      <PageHeading title="Permissions">
        Every action the system can authorise. Roles grant these; scope decides where they apply.
      </PageHeading>

      <ScopeBanner />

      <div className="mb-4.5 grid grid-cols-2 gap-3.5 lg:grid-cols-3">
        {stats.map((stat, i) => (
          <StatCard key={stat.label} index={i} {...stat} />
        ))}
      </div>

      <Panel
        title="Permission catalogue"
        hint={`${filtered.length} of ${db.permissions.length} shown`}
        index={3}
        action={
          mayCreate && (
            <Button variant="primary" Icon={PlusIcon} onClick={() => setAdding(true)}>
              New permission
            </Button>
          )
        }
      >
        {filtered.length === 0 ? (
          <EmptyState>No permissions match that search.</EmptyState>
        ) : (
          <div className="space-y-5">
            {modules.map(({ module, items }, m) => (
              <section key={module} style={stagger(m, { step: 60, base: 300 })} className="animate-rise-sm">
                <h3 className="font-head mb-2.5 flex items-center gap-2 text-2xs font-semibold tracking-wide text-muted">
                  {pageLabel(module).toUpperCase()}
                  <span className="rounded-full bg-ink-faint px-1.5 py-0.5 tabular-nums">
                    {items.length}
                  </span>
                </h3>

                <ul className="m-0 grid list-none gap-2 p-0 lg:grid-cols-2">
                  {items.map((perm) => {
                    const roles = grantedBy(perm.id)

                    return (
                      <li
                        key={perm.id}
                        className="flex items-center gap-3 rounded-2xl border border-line bg-sheen px-3.5 py-2.5"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-semibold">{perm.label}</span>
                          <code className="block truncate text-2xs text-muted">{perm.id}</code>
                        </span>

                        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                          {roles.length === 0 ? (
                            <Badge tone="warn">Unused</Badge>
                          ) : (
                            <Badge tone="accent">
                              {roles.length} role{roles.length === 1 ? '' : 's'}
                            </Badge>
                          )}

                          {mayDelete && (
                            <Button
                              variant="subtle"
                              size="icon"
                              aria-label={`Delete ${perm.label}`}
                              className="hover:text-warn"
                              onClick={() => setDeleting(perm)}
                            >
                              <TrashIcon className="size-3.5" />
                            </Button>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>

      {adding && (
        <NewPermissionModal
          onCancel={() => setAdding(false)}
          onCreate={(values) => {
            create(
              {
                id: 'permissions',
                collection: 'permissions',
                singular: 'Permission',
                idPrefix: 'perm',
                scopeKeys: {},
                permissions: { create: 'ACCESS_CREATE', edit: 'ACCESS_EDIT', delete: 'ACCESS_DELETE' },
              },
              values,
            )
            setAdding(false)
          }}
          existing={db.permissions}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this permission?"
        name={deleting?.label}
        blocked={blocked}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          remove('permissions', deleting.id)
          setDeleting(null)
        }}
      />
    </>
  )
}

/**
 * New permission form.
 *
 * The code is the primary key and gets referenced by roles and users, so it's
 * validated for shape and uniqueness rather than generated.
 */
function NewPermissionModal({ onCancel, onCreate, existing }) {
  const [values, setValues] = useState({ id: '', module: '', action: 'view', label: '' })
  const [errors, setErrors] = useState({})

  const set = (key) => (value) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function submit(event) {
    event.preventDefault()
    const found = {}

    const code = values.id.trim().toUpperCase()
    if (!code) found.id = 'A permission code is required.'
    else if (!/^[A-Z][A-Z0-9_]*$/.test(code))
      found.id = 'Use upper-case letters, digits and underscores, e.g. RISK_EXPORT.'
    else if (existing.some((p) => p.id === code)) found.id = 'That code already exists.'

    if (!values.module.trim()) found.module = 'A module is required.'
    if (!values.label.trim()) found.label = 'A label is required.'

    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    onCreate({ ...values, id: code, module: values.module.trim().toLowerCase() })
  }

  return (
    <Modal
      open
      title="New permission"
      description="Adds a code to the catalogue. Grant it to a role afterwards to make it effective."
      onClose={onCancel}
    >
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="perm-id"
            label="Permission code"
            value={values.id}
            onChange={set('id')}
            required
            error={errors.id}
            placeholder="RISK_EXPORT"
            hint="Upper snake case. This is what roles reference."
          />
          <FormField
            id="perm-module"
            label="Module"
            value={values.module}
            onChange={set('module')}
            required
            error={errors.module}
            placeholder="risk"
          />
          <FormField
            id="perm-action"
            label="Action"
            value={values.action}
            onChange={set('action')}
            options={ACTIONS.map((a) => ({ value: a, label: a }))}
          />
          <FormField
            id="perm-label"
            label="Human-readable label"
            value={values.label}
            onChange={set('label')}
            required
            error={errors.label}
            placeholder="Export risk register"
            full
          />
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit">
            Create permission
          </Button>
        </div>
      </form>
    </Modal>
  )
}
