import { useCallback, useEffect, useMemo, useState } from 'react'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import PageHeading from '../../components/PageHeading'
import Panel from '../../components/Panel'
import { AlertIcon, CheckIcon, CloseIcon, PencilIcon, PlusIcon, TrashIcon, LockIcon } from '../../components/icons'
import { roleApi, ApiError, invalidateCache } from '../../api'
import { filterByText } from '../../lib/search'
import { stagger } from '../../lib/motion'
import { PATTERNS, validateValues } from '../../lib/validation'

/**
 * Role type codes the backend accepts (a fixed enum — anything else is
 * rejected as "Invalid role type"). Confirmed against the live API and the
 * roles already present on the backend.
 */
const ROLE_TYPE_CODES = [
  { value: 'SUPER_ADMIN', label: 'Super admin' },
  { value: 'COMPANY_ADMIN', label: 'Company admin' },
  { value: 'ADVANCED_USER', label: 'Advanced user' },
  { value: 'BASIC_USER', label: 'Basic user' },
  { value: 'REPORTING_USER', label: 'Reporting user' },
]

/**
 * Roles — live API, mirroring the existing seed-driven RolesView UX:
 *   - a list of roles with create / edit (name, priority, description) / delete
 *   - a per-role "Permissions" editor that toggles rights and saves the
 *     role→rights mapping, exactly like the old PermissionGrid did locally.
 *
 * Create/edit role → POST /org/role/save  { roleId, roleName, priority, description, roleTypeCode }
 * Mapping          → POST /org/role-right-mapping/map { roleId, rightMapings: [...] }
 */
export default function LiveRolesView({ query = '' }) {
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [editing, setEditing] = useState(null) // role being edited (details)
  const [mapping, setMapping] = useState(null) // role whose rights are being mapped
  const [deleting, setDeleting] = useState(null)
  const [deleteError, setDeleteError] = useState(null)
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await roleApi.getAllRoles()
      setRoles(Array.isArray(data) ? data : data?.roles ?? [])
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load roles.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(
    () => filterByText(roles, query, ['roleName', 'description', 'roleTypeCode']),
    [roles, query],
  )

  async function handleDelete() {
    setWorking(true)
    setDeleteError(null)
    try {
      await roleApi.deleteRole(deleting.roleId)
      invalidateCache('/org/role/') // keep the cached role list in sync
      setDeleting(null)
      await load()
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Delete failed.')
    } finally {
      setWorking(false)
    }
  }

  const columns = [
    {
      key: 'roleName',
      label: 'Role',
      render: (r) => (
        <span className="min-w-0">
          <span className="font-head block text-base font-semibold">{r.roleName}</span>
          {r.description && <span className="block max-w-72 truncate text-2xs text-muted">{r.description}</span>}
        </span>
      ),
    },
    { key: 'priority', label: 'Priority', render: (r) => <Badge tone="neutral">{r.priority ?? '—'}</Badge> },
    { key: 'roleTypeCode', label: 'Type', render: (r) => (r.roleTypeCode ? <Badge tone="info">{r.roleTypeCode}</Badge> : '—') },
  ]

  return (
    <>
      <PageHeading title="Roles">
        A role bundles permissions. Create roles, then map the rights each one grants — live from the backend.
      </PageHeading>

      <Panel
        title="Role definitions"
        hint={query ? `Filtered by “${query}”` : loading ? 'Loading…' : `${roles.length} roles`}
        bodyClassName="overflow-x-auto"
        index={1}
        action={
          <Button variant="primary" Icon={PlusIcon} onClick={() => setEditing({})}>
            New role
          </Button>
        }
      >
        {loadError ? (
          <div role="alert" className="border-warn/35 bg-warn-soft text-warn m-2 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm">
            <AlertIcon className="mt-0.5 size-4 shrink-0" />
            <span className="flex-1">{loadError}</span>
            <Button variant="subtle" size="sm" onClick={load}>Retry</Button>
          </div>
        ) : loading ? (
          <EmptyState>Loading roles…</EmptyState>
        ) : (
          <DataTable
            columns={columns}
            rows={visible}
            cell={(row, col) => (col.render ? col.render(row) : row[col.key] ?? '—')}
            rowKey={(r) => r.roleId}
            caption="Roles"
            empty={roles.length === 0 ? 'No roles yet. Create the first one.' : 'No roles match that search.'}
            actions={(row) => (
              <>
                <Button variant="subtle" size="sm" onClick={() => setMapping(row)}>
                  <LockIcon className="mr-1 size-3.5" /> Permissions
                </Button>
                <Button variant="subtle" size="icon" aria-label={`Edit ${row.roleName}`} onClick={() => setEditing(row)}>
                  <PencilIcon className="size-3.5" />
                </Button>
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label={`Delete ${row.roleName}`}
                  onClick={() => { setDeleteError(null); setDeleting(row) }}
                  className="hover:text-warn"
                >
                  <TrashIcon className="size-3.5" />
                </Button>
              </>
            )}
          />
        )}
      </Panel>

      {editing !== null && (
        <RoleFormModal
          role={editing.roleId ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load() }}
        />
      )}

      {mapping !== null && (
        <RoleMappingModal role={mapping} onClose={() => setMapping(null)} />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this role?"
        name={deleting?.roleName}
        blocked={deleteError}
        onCancel={() => { if (!working) setDeleting(null) }}
        onConfirm={handleDelete}
      />
    </>
  )
}

/* ---------------------------------------------------------- role details */

function RoleFormModal({ role, onClose, onSaved }) {
  const isEdit = Boolean(role)
  const [form, setForm] = useState(() => ({
    roleName: role?.roleName ?? '',
    priority: role?.priority ?? '',
    description: role?.description ?? '',
    roleTypeCode: role?.roleTypeCode ?? '',
  }))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.roleTypeCode.trim()) { setError('Role type code is required.'); return }
    // Create enforces the full role ruleset; edit is lighter (name length
    // only), matching the backend's create-vs-edit validators.
    const rules = isEdit
      ? { roleName: { required: true, minLength: 2 } }
      : {
          roleName: {
            required: true, minLength: 2, maxLength: 50,
            pattern: PATTERNS.roleName,
            patternMessage: 'Role name may use only letters, numbers, spaces, hyphens and underscores.',
          },
          description: { maxLength: 200 },
          priority: { required: true, min: 1 },
        }
    const { firstError } = validateValues(rules, form, {
      roleName: 'Role name', description: 'Description', priority: 'Priority',
    })
    if (firstError) { setError(firstError); return }
    setSaving(true)
    try {
      await roleApi.saveRole({
        roleId: role ? role.roleId : 0,
        roleName: form.roleName.trim(),
        priority: form.priority === '' ? null : Number(form.priority),
        description: form.description || '',
        roleTypeCode: form.roleTypeCode.trim(),
      })
      invalidateCache('/org/role/') // bust the cached role list so reads are fresh
      await onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'Edit role' : 'New role'}
      description="Name, priority and description. Map the rights it grants from the Permissions action."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create role'}
          </Button>
        </>
      }
    >
      {error && (
        <div role="alert" className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="grid gap-4">
        <Field label="Role name" value={form.roleName} onChange={set('roleName')} required />
        <Field label="Priority" type="number" value={form.priority} onChange={set('priority')} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            Role type code<span className="text-warn"> *</span>
          </span>
          <select
            value={form.roleTypeCode}
            onChange={(e) => set('roleTypeCode')(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
          >
            <option value="">— select type —</option>
            {ROLE_TYPE_CODES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <Field label="Description" value={form.description} onChange={set('description')} />
      </div>
    </Modal>
  )
}

/* ------------------------------------------------- role → rights mapping */

/**
 * The per-right actions the backend tracks. Each right carries a boolean per
 * action (view / create / update / delete / export / print / approve / reject
 * / cancel); this is exactly the "Full / Partial / None" matrix made editable.
 * We surface the six that matter to the matrix; the rest default to false.
 */
const ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'update', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'approve', label: 'Approve' },
  { key: 'export', label: 'Export' },
]
const ALL_FLAGS = ['view', 'create', 'update', 'delete', 'export', 'print', 'approve', 'reject', 'cancel']

/**
 * The Super Admin is deliberately limited to the basic CRUD verbs — View,
 * Create, Edit, Delete — and holds none of the workflow / assurance rights
 * (submit, approve, reject, cancel, export, print, manage). So when a Super
 * Admin role's permissions are edited, only these action columns are shown and
 * only these flags are ever saved. Mirrors SUPER_ADMIN_ACTIONS in lib/rram.js.
 */
const SUPER_ADMIN_ACTION_KEYS = ['view', 'create', 'update', 'delete']
const SUPER_ADMIN_ACTIONS = ACTIONS.filter((a) => SUPER_ADMIN_ACTION_KEYS.includes(a.key))

/** True when a role is the platform Super Admin (limited action set applies). */
function isSuperAdminRole(role) {
  return /^super[_\s-]?admin$/i.test(String(role?.roleTypeCode ?? role?.roleName ?? ''))
}

/**
 * Does a catalogue right represent one of the "extra" (non-CRUD) permissions?
 *
 * The backend catalogue carries dedicated rights for submit / approve / reject
 * / cancel / export / print / manage alongside the basic ones. A Super Admin
 * should not be offered these, so they're filtered out of that role's editor
 * by matching the right's name / description against those verbs.
 */
// The catalogue names rights as "<Verb> — <Module>" (e.g. "Approve / Reject /
// Close — Org Hierarchy Setup"), so match the VERB at the start of the name,
// up to the em dash. Anchoring to the start avoids false positives where the
// MODULE name contains a verb word — e.g. "View — User & Role Management"
// must stay (it's a View right), not be dropped for containing "Management".
const EXTRA_VERB = /^\s*(submit|approv|reject|cancel|export|print|manage|configure)/i
function isExtraRight(right) {
  const name = String(right?.rightName ?? right?.name ?? '')
  const verb = name.split(/[—-]/)[0] // text before the first dash = the action verb
  return EXTRA_VERB.test(verb)
}

function blankPerms(extra = {}) {
  const p = {}
  for (const f of ALL_FLAGS) p[f] = false
  return { ...p, ...extra }
}

function RoleMappingModal({ role, onClose }) {
  const [rights, setRights] = useState([])
  // map of rightId -> { view, create, update, delete, export, ... }
  const [perms, setPerms] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  // A Super Admin is limited to View/Create/Edit/Delete — the extra rights and
  // the Approve/Export columns are hidden for that role.
  const superAdmin = isSuperAdminRole(role)
  const actionCols = superAdmin ? SUPER_ADMIN_ACTIONS : ACTIONS
  const allowedFlags = superAdmin ? SUPER_ADMIN_ACTION_KEYS : ALL_FLAGS

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [all, mapped] = await Promise.all([
          roleApi.getAllRights().then((d) => (Array.isArray(d) ? d : d?.rights ?? [])),
          roleApi
            .getRoleRightMappings(role.roleId)
            .then((d) => (Array.isArray(d) ? d : d?.rightMapings ?? d?.rights ?? []))
            .catch(() => role.rights ?? []),
        ])
        if (cancelled) return
        setRights(all)
        // Seed the per-action state from the role's existing mappings.
        const state = {}
        for (const m of mapped ?? []) {
          const id = Number(m.rightId ?? m.id)
          if (!Number.isNaN(id)) {
            state[id] = blankPerms(
              Object.fromEntries(ALL_FLAGS.map((f) => [f, Boolean(m[f])])),
            )
          }
        }
        setPerms(state)
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load rights.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [role.roleId, role.rights])

  // Group rights by module for a readable table (mirrors the matrix layout).
  // For a Super Admin, drop the extra (submit/approve/export/print/manage)
  // rights so only the basic CRUD rights are offered.
  const groups = useMemo(() => {
    const source = superAdmin ? rights.filter((r) => !isExtraRight(r)) : rights
    const byModule = new Map()
    for (const r of source) {
      const key = r.moduleName ?? r.moduleId ?? 'Other'
      if (!byModule.has(key)) byModule.set(key, [])
      byModule.get(key).push(r)
    }
    return [...byModule.entries()].map(([module, items]) => ({ module, items }))
  }, [rights, superAdmin])

  function toggleAction(rightId, action) {
    // Ignore actions outside the role's allowed set (Super Admin = CRUD only).
    if (!allowedFlags.includes(action)) return
    setPerms((prev) => {
      const current = prev[rightId] ?? blankPerms()
      const next = { ...current, [action]: !current[action] }
      // Any action implies View (you can't create what you can't see).
      if (action !== 'view' && next[action]) next.view = true
      return { ...prev, [rightId]: next }
    })
  }

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      // Only send rights that have at least one action enabled. For a Super
      // Admin, strip any flag outside the limited CRUD set so the extra
      // permissions can never be persisted for that role.
      const rights = Object.entries(perms)
        .map(([rightId, p]) => {
          const limited = superAdmin
            ? Object.fromEntries(ALL_FLAGS.map((f) => [f, allowedFlags.includes(f) && Boolean(p[f])]))
            : p
          return [rightId, limited]
        })
        .filter(([, p]) => ALL_FLAGS.some((f) => p[f]))
        .map(([rightId, p]) => ({ rightId: Number(rightId), ...blankPerms(p) }))
      // The persisting contract uses the `rights` key (not `rightMapings`) —
      // verified live: `rightMapings` returns success but saves nothing.
      await roleApi.updateRoleWithMappings({
        roleId: role.roleId,
        rights,
      })
      onClose()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      wide
      open
      title={`Permissions — ${role.roleName}`}
      description={
        superAdmin
          ? 'Grant per-action rights (View / Create / Edit / Delete) for each module, then save.'
          : 'Grant per-action rights (View / Create / Edit / Delete / Approve / Export) for each module, then save.'
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save permissions'}
          </Button>
        </>
      }
    >
      {error && (
        <div role="alert" className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <EmptyState>Loading rights…</EmptyState>
      ) : rights.length === 0 ? (
        <EmptyState>No rights defined. Create rights in Permissions first.</EmptyState>
      ) : (
        <div className="space-y-5">
          {groups.map(({ module, items }, m) => (
            <section key={module} style={stagger(m, { step: 40 })} className="animate-rise-sm">
              <h3 className="font-head mb-2 text-2xs font-semibold tracking-wide text-muted">
                {String(module).toUpperCase()}
              </h3>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line bg-sheen">
                      <th className="px-3 py-2 text-left text-2xs font-semibold text-muted">Right</th>
                      {actionCols.map((a) => (
                        <th key={a.key} className="px-2 py-2 text-center text-2xs font-semibold text-muted">
                          {a.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((perm) => {
                      const id = Number(perm.rightId ?? perm.id)
                      const p = perms[id] ?? blankPerms()
                      return (
                        <tr key={id} className="border-t border-line">
                          <td className="px-3 py-2">
                            <span className="block text-sm font-semibold">{perm.rightName ?? perm.name}</span>
                            {perm.rightDescription && (
                              <span className="block max-w-56 truncate text-2xs text-muted">{perm.rightDescription}</span>
                            )}
                          </td>
                          {actionCols.map((a) => {
                            const on = Boolean(p[a.key])
                            return (
                              <td key={a.key} className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={on}
                                  aria-label={`${a.label} ${perm.rightName}`}
                                  onClick={() => toggleAction(id, a.key)}
                                  className={`mx-auto grid size-5 place-items-center rounded-sm transition-colors duration-fast ${
                                    on ? 'bg-accent text-white' : 'bg-ink-faint text-muted hover:bg-accent-tint'
                                  }`}
                                >
                                  {on ? <CheckIcon className="size-3" /> : <CloseIcon className="size-2.5" />}
                                </button>
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </Modal>
  )
}

/* --------------------------------------------------------------- field */

function Field({ label, value, onChange, type = 'text', required = false }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
      />
    </label>
  )
}
