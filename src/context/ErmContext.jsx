import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  blockedReason,
  clearDb,
  describeCascade,
  insertRecord,
  loadDb,
  logAudit,
  nextId,
  removeRecord,
  saveDb,
  updateRecord,
} from '../db/store'
import {
  assignableRoles,
  buildSession,
  can as canCheck,
  canAny as canAnyCheck,
  scopeDefaults,
  scopeRows,
} from '../lib/access'
import { isLicenseBlocked, licenseStatus } from '../lib/licensing'
import { MODULES, getModule } from '../lib/modules'
import { USE_API, onUnauthorized, clearToken, clearCurrentUser } from '../api'

const ErmContext = createContext(null)

/**
 * On a page REFRESH/RELOAD, wipe the whole session: clear localStorage and
 * sessionStorage so the app boots logged out at the login screen. This runs
 * once at module load — BEFORE the provider reads loadDb() — so the cleared
 * storage is what the app starts from.
 *
 * A reload is detected via the Navigation Timing API; a fresh tab / normal
 * navigation is left alone, only an actual reload (Ctrl/Cmd+R, the reload
 * button, or location.reload()) triggers the wipe.
 */
function wipeStorageOnReload() {
  if (typeof window === 'undefined') return
  try {
    const nav = performance.getEntriesByType?.('navigation')?.[0]
    const legacy = performance.navigation?.type // 1 === TYPE_RELOAD (deprecated fallback)
    const isReload = nav ? nav.type === 'reload' : legacy === 1
    if (!isReload) return
    window.localStorage.clear()
    window.sessionStorage.clear()
  } catch {
    /* storage blocked or timing API unavailable — nothing to clear */
  }
}
wipeStorageOnReload()

/**
 * Pick the approver for a newly-created category record (its "checker").
 *
 * Prefers the Department Head of the record's department; else a Department
 * Head / Location Head / Company Admin in the same company. Maker-checker is
 * enforced — the maker (current user) is never chosen as their own approver,
 * so the Approve button stays enabled for whoever it lands on. Returns a user
 * id, or null when no suitable approver exists.
 */
function findApprover(db, record, session) {
  const makerId = session?.userId ?? null
  const users = db.users ?? []
  const CHECKER_ROLES = [
    'role-dept-head',
    'role-location-head',
    'role-risk-approver',
    'role-company-admin',
    'role-group-admin',
  ]
  const eligible = (u) =>
    u.id !== makerId && u.status !== 'Suspended' && CHECKER_ROLES.includes(u.roleId)

  // 1. Department Head of the record's own department.
  const byDept = users.find(
    (u) =>
      u.roleId === 'role-dept-head' &&
      u.departmentId &&
      u.departmentId === record.departmentId &&
      u.id !== makerId,
  )
  if (byDept) return byDept.id

  // 2. Any eligible checker in the same company.
  const byCompany = users.find((u) => eligible(u) && u.companyId === record.companyId)
  if (byCompany) return byCompany.id

  // 3. Any eligible checker in the same group.
  const byGroup = users.find((u) => eligible(u) && u.groupId === record.groupId)
  if (byGroup) return byGroup.id

  // 4. Last resort: any eligible checker at all.
  return users.find(eligible)?.id ?? null
}

/** Collections whose rows carry a display name under a non-standard key. */
const LABEL_KEYS = {
  riskCategories: 'name',
  riskSubCategories: 'name',
  permissions: 'label',
  risks: 'title',
  treatments: 'name',
  controls: 'name',
  kris: 'name',
  maturityAssessments: 'name',
  emailReports: 'name',
  workflows: 'name',
}

/**
 * @param initialUserId  signs in as this user on mount instead of showing the
 *                       login screen. Used by the render smoke test to mount
 *                       the console as each of the 13 §4.2 roles without
 *                       driving the UI.
 */
export function ErmProvider({ children, initialUserId = null }) {
  const [db, setDb] = useState(loadDb)
  const [currentUserId, setCurrentUserId] = useState(initialUserId)

  // Persist on every change. The db is small enough that stringifying it on
  // each mutation is cheaper than tracking dirty collections.
  useEffect(() => {
    saveDb(db)
  }, [db])

  const session = useMemo(
    () => (currentUserId ? buildSession(db, currentUserId) : null),
    [db, currentUserId],
  )

  // Whether this session is locked out because its tenant's licence lapsed.
  // Super Admin is exempt (they have no tenant), so a lapsed licence can
  // always be renewed by someone.
  const licenseBlocked = useMemo(() => isLicenseBlocked(session, db), [session, db])

  /* ------------------------------------------------------------- auth */

  const signIn = useCallback((userId) => setCurrentUserId(userId), [])

  // Sign out = drop EVERY trace of the session from this device:
  //   1. the live API credentials (bearer token + cached `currentUser` in
  //      sessionStorage), so no stale token lingers for the next visitor;
  //   2. the local demo database in localStorage (`erm:db:v1`), so edits made
  //      during the session don't leak into the next sign-in;
  //   3. the in-memory console user, which routes the app back to login.
  // The in-memory db is reseeded from the (now cleared) store so the UI has a
  // clean baseline instead of holding the previous user's data.
  const signOut = useCallback(() => {
    clearToken()
    clearCurrentUser()
    clearDb()
    setDb(loadDb())
    setCurrentUserId(null)
  }, [])

  // Live API: when any request comes back 401/403, the client has already
  // cleared the stored token/user — drop the console session too so the app
  // falls back to the login screen instead of sitting on a dead token.
  useEffect(() => {
    if (!USE_API) return
    return onUnauthorized(() => setCurrentUserId(null))
  }, [])

  const resetDemo = useCallback(() => {
    clearDb()
    // loadDb() rather than freshDb() so the licence-expiry notices are
    // regenerated after a reset, same as a cold start.
    setDb(loadDb())
  }, [])

  /* -------------------------------------------------------- permissions */

  const can = useCallback((...codes) => canCheck(session, ...codes), [session])
  const canAny = useCallback((...codes) => canAnyCheck(session, ...codes), [session])

  /* ------------------------------------------------------------ reading */

  /** Every row in a collection, ignoring scope. For relation label lookups. */
  const all = useCallback((collection) => db[collection] ?? [], [db])

  /** Rows of a module's collection, narrowed to the session's scope. */
  const rows = useCallback(
    (moduleOrId) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      if (!mod) return []
      return scopeRows(session, db[mod.collection] ?? [], mod.scopeKeys)
    },
    [db, session],
  )

  /** Rows of any collection narrowed by explicit scope keys. */
  const scoped = useCallback(
    (collection, scopeKeys) => scopeRows(session, db[collection] ?? [], scopeKeys),
    [db, session],
  )

  const lookup = useCallback(
    (collection, id) => (db[collection] ?? []).find((row) => row.id === id) ?? null,
    [db],
  )

  /** Display label for a related row, or an em dash when unset/missing. */
  const label = useCallback(
    (collection, id) => {
      if (!id) return '—'
      const key = LABEL_KEYS[collection] ?? 'name'
      const row = (db[collection] ?? []).find((r) => r.id === id)
      return row?.[key] ?? row?.name ?? '—'
    },
    [db],
  )

  /**
   * Roles the session is allowed to see and hand out. Capped at the session's
   * own level so the roles screen can't be used to escalate.
   */
  const visibleRoles = useMemo(() => (session ? assignableRoles(session, db) : []), [session, db])

  /* ----------------------------------------------------------- writing */

  const record = useCallback(
    (action, entity, detail) => {
      setDb((current) =>
        logAudit(current, {
          actor: session?.user?.name ?? 'System',
          action,
          entity,
          detail,
        }),
      )
    },
    [session],
  )

  const create = useCallback(
    (moduleOrId, values) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      if (!mod) return null

      // Seat cap: a new user must fit inside its group's licensed seat limit.
      // The target group is the pinned scope value (admins create within their
      // own group) or the form's choice (Super Admin picking one).
      if (mod.collection === 'users') {
        const pinned = scopeDefaults(session, mod.scopeKeys)
        const groupId = pinned.groupId ?? values.groupId
        const group = (db.groupCompanies ?? []).find((g) => g.id === groupId)
        if (group) {
          const status = licenseStatus(group, { users: db.users ?? [] })
          if (status.atCap) {
            return {
              error: `${group.name} has used all ${status.seatLimit} seats on its ${status.plan ?? ''} licence. Raise the seat limit or upgrade the plan before adding users.`,
            }
          }
        }
      }

      let created = null

      setDb((current) => {
        const id = nextId(current, mod.collection, mod.idPrefix)

        // Scope defaults are re-applied here, not just in the form, so a row
        // can never be created outside the creator's boundary.
        created = {
          id,
          ...values,
          ...scopeDefaults(session, mod.scopeKeys),
        }

        // Users carry their own rights arrays; the form doesn't collect them.
        if (mod.collection === 'users') {
          created.grants = values.grants ?? []
          created.denies = values.denies ?? []
          created.lastActive = new Date().toISOString().slice(0, 10)
        }

        let next = insertRecord(current, mod.collection, created)

        // Auto-route dynamic ERM category records (catrec-*) for approval, so
        // creating a risk/assessment/etc. automatically lands in the right
        // Department Head's inbox — the "submit for approval" step the BRD
        // workflow expects, rather than records that save silently.
        if (mod.collection.startsWith('catrec-')) {
          const approverId = findApprover(current, created, session)
          if (approverId) {
            const apprId = nextId(current, 'approvals', 'apr')
            const title =
              created.f_risk_title ?? created.name ?? created.title ?? id
            const dueOn = new Date(Date.now() + 7 * 86400000)
              .toISOString()
              .slice(0, 10)
            const approval = {
              id: apprId,
              collection: mod.collection,
              recordId: id,
              module: mod.singular,
              stage: 'Department Head approval',
              stageIndex: 1,
              approverId,
              submittedBy: session?.userId ?? null,
              submittedOn: new Date().toISOString().slice(0, 10),
              dueOn,
              status: 'Pending',
              comment: '',
              groupId: created.groupId ?? '',
              companyId: created.companyId ?? '',
            }
            next = insertRecord(next, 'approvals', approval)
          }
        }

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: mod.permissions.create,
          entity: `${mod.singular}: ${created.name ?? created.title ?? created.code ?? id}`,
          detail: 'Created',
        })
      })

      return created
    },
    [session],
  )

  const update = useCallback(
    (moduleOrId, id, values) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      if (!mod) return

      setDb((current) => {
        const before = (current[mod.collection] ?? []).find((r) => r.id === id)
        const next = updateRecord(current, mod.collection, id, {
          ...values,
          ...scopeDefaults(session, mod.scopeKeys),
        })

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: mod.permissions.edit,
          entity: `${mod.singular}: ${values.name ?? values.title ?? values.code ?? before?.name ?? id}`,
          detail: 'Updated',
        })
      })
    },
    [session],
  )

  const remove = useCallback(
    (moduleOrId, id) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      if (!mod) return

      setDb((current) => {
        const before = (current[mod.collection] ?? []).find((r) => r.id === id)
        const next = removeRecord(current, mod.collection, id)

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: mod.permissions.delete,
          entity: `${mod.singular}: ${before?.name ?? before?.title ?? before?.code ?? id}`,
          detail: 'Deleted',
        })
      })
    },
    [session],
  )

  /** Why a delete is refused, or null when it's allowed. */
  const deleteBlocked = useCallback(
    (moduleOrId, id) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      return mod ? blockedReason(db, mod.collection, id) : null
    },
    [db],
  )

  /** What else a delete would remove. */
  const deleteImpact = useCallback(
    (moduleOrId, id) => {
      const mod = typeof moduleOrId === 'string' ? getModule(moduleOrId) : moduleOrId
      return mod ? describeCascade(db, mod.collection, id) : []
    },
    [db],
  )

  /* ------------------------------------------------- roles & permissions */

  /** Adds or removes a single permission on a role. */
  const toggleRolePermission = useCallback(
    (roleId, code) => {
      setDb((current) => {
        const role = current.roles.find((r) => r.id === roleId)
        if (!role) return current

        // A wildcard role is expanded to the explicit catalogue first,
        // otherwise removing one code from "*" would be a no-op.
        const base = role.permissions.includes('*')
          ? current.permissions.map((p) => p.id)
          : role.permissions

        const has = base.includes(code)
        const permissions = has ? base.filter((p) => p !== code) : [...base, code]

        const next = updateRecord(current, 'roles', roleId, { permissions })
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'ACCESS_EDIT',
          entity: `Role: ${role.name}`,
          detail: `${has ? 'Removed' : 'Added'} ${code}`,
        })
      })
    },
    [session],
  )

  /**
   * Sets a user's individual rights.
   *
   * `state` is 'role' (inherit), 'direct' (grant on top) or 'denied'
   * (override the role). Stored as two arrays so the role stays the baseline.
   */
  const setUserRight = useCallback(
    (userId, code, state) => {
      setDb((current) => {
        const user = current.users.find((u) => u.id === userId)
        if (!user) return current

        const grants = new Set(user.grants ?? [])
        const denies = new Set(user.denies ?? [])

        grants.delete(code)
        denies.delete(code)
        if (state === 'direct') grants.add(code)
        if (state === 'denied') denies.add(code)

        const next = updateRecord(current, 'users', userId, {
          grants: [...grants],
          denies: [...denies],
        })

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'ACCESS_EDIT',
          entity: `User: ${user.name}`,
          detail:
            state === 'direct'
              ? `Granted ${code} directly`
              : state === 'denied'
                ? `Denied ${code}`
                : `Reset ${code} to role default`,
        })
      })
    },
    [session],
  )

  /** Assigns a role to a user. */
  const assignRole = useCallback(
    (userId, roleId) => {
      setDb((current) => {
        const user = current.users.find((u) => u.id === userId)
        const role = current.roles.find((r) => r.id === roleId)
        if (!user || !role) return current

        const next = updateRecord(current, 'users', userId, { roleId })
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'USER_ASSIGN_ROLE',
          entity: `User: ${user.name}`,
          detail: `Role set to ${role.name}`,
        })
      })
    },
    [session],
  )

  /* ------------------------------------------------------------ licensing */

  /** Status of one group company's licence (state, seats, days left). */
  const licenseOf = useCallback(
    (group) => licenseStatus(group, { users: db.users ?? [] }),
    [db.users],
  )

  /**
   * Renew (or set) a group company's licence: extend the expiry and optionally
   * change plan / seat limit. Gated by the caller (Super Admin on the
   * licensing screen); the audit records who renewed what.
   */
  const renewLicense = useCallback(
    (groupId, { plan, seatLimit, licenseStart, licenseExpiry }) => {
      setDb((current) => {
        const group = (current.groupCompanies ?? []).find((g) => g.id === groupId)
        if (!group) return current

        const patch = {}
        if (plan !== undefined) patch.plan = plan
        if (seatLimit !== undefined) patch.seatLimit = seatLimit
        if (licenseStart !== undefined) patch.licenseStart = licenseStart
        if (licenseExpiry !== undefined) patch.licenseExpiry = licenseExpiry

        const next = updateRecord(current, 'groupCompanies', groupId, patch)
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'HIER_EDIT',
          entity: `Licence: ${group.name}`,
          detail: `Renewed to ${licenseExpiry ?? group.licenseExpiry}${plan ? ` on ${plan}` : ''}`,
        })
      })
    },
    [session],
  )

  /* --------------------------------------------- §9 category management */

  /**
   * Dynamic form categories (fieldCategories) and their fields. A category
   * belongs to a field module and owns an ordered list of fields; Super Admin
   * configures a module's data-entry forms through these without code.
   *
   * `fieldCount` is kept in sync with the fields array on every write, and
   * every change is audited under the system-config permission the screen is
   * gated by.
   */
  const createCategory = useCallback(
    ({ moduleId, categoryName, mappedWithTable }) => {
      let created = null
      setDb((current) => {
        const id = nextId(current, 'fieldCategories', 'cat')
        created = {
          id,
          categoryId: Number(String(id).replace(/\D/g, '')) || Date.now(),
          moduleId,
          categoryName,
          mappedWithTable: mappedWithTable || '',
          fieldCount: 0,
          status: 'Active',
          fields: [],
        }
        const next = insertRecord(current, 'fieldCategories', created)
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_CREATE',
          entity: `Category: ${categoryName}`,
          detail: `Created under ${moduleId}`,
        })
      })
      return created
    },
    [session],
  )

  const updateCategory = useCallback(
    (categoryId, patch) => {
      setDb((current) => {
        const cat = (current.fieldCategories ?? []).find((c) => c.id === categoryId)
        if (!cat) return current
        const next = updateRecord(current, 'fieldCategories', categoryId, patch)
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_EDIT',
          entity: `Category: ${patch.categoryName ?? cat.categoryName}`,
          detail: 'Updated category',
        })
      })
    },
    [session],
  )

  const deleteCategory = useCallback(
    (categoryId) => {
      setDb((current) => {
        const cat = (current.fieldCategories ?? []).find((c) => c.id === categoryId)
        if (!cat) return current
        const next = removeRecord(current, 'fieldCategories', categoryId)
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_DELETE',
          entity: `Category: ${cat.categoryName}`,
          detail: 'Deleted category',
        })
      })
    },
    [session],
  )

  /** Rewrites a category's fields array and resyncs fieldCount. */
  const writeFields = useCallback(
    (categoryId, mutate, auditDetail) => {
      setDb((current) => {
        const cat = (current.fieldCategories ?? []).find((c) => c.id === categoryId)
        if (!cat) return current
        const fields = mutate([...(cat.fields ?? [])])
          .slice()
          .sort((a, b) => a.fieldOrder - b.fieldOrder)
        const next = updateRecord(current, 'fieldCategories', categoryId, {
          fields,
          fieldCount: fields.length,
        })
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_EDIT',
          entity: `Category: ${cat.categoryName}`,
          detail: auditDetail,
        })
      })
    },
    [session],
  )

  const addField = useCallback(
    (categoryId, { fieldName, fieldType, required = false, fieldOrder }) => {
      writeFields(
        categoryId,
        (fields) => {
          const order =
            fieldOrder != null
              ? Number(fieldOrder)
              : fields.reduce((m, f) => Math.max(m, f.fieldOrder), 0) + 1
          return [
            ...fields,
            {
              id: `fld-${Date.now()}`,
              fieldName,
              fieldType,
              required: !!required,
              fieldOrder: order,
              systemFieldId: 0,
            },
          ]
        },
        `Added field "${fieldName}"`,
      )
    },
    [writeFields],
  )

  const updateField = useCallback(
    (categoryId, fieldId, patch) => {
      writeFields(
        categoryId,
        (fields) => fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
        `Edited field "${patch.fieldName ?? fieldId}"`,
      )
    },
    [writeFields],
  )

  const removeField = useCallback(
    (categoryId, fieldId) => {
      writeFields(categoryId, (fields) => fields.filter((f) => f.id !== fieldId), 'Removed a field')
    },
    [writeFields],
  )

  /**
   * Map a category (and so its fields) to a set of organizations. The chosen
   * group-company ids are stored on the category's `mappedOrgs`, so each org
   * knows which data-entry categories apply to it.
   */
  const setCategoryOrgs = useCallback(
    (categoryId, orgIds) => {
      setDb((current) => {
        const cat = (current.fieldCategories ?? []).find((c) => c.id === categoryId)
        if (!cat) return current
        const next = updateRecord(current, 'fieldCategories', categoryId, {
          mappedOrgs: [...orgIds],
        })
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_EDIT',
          entity: `Category: ${cat.categoryName}`,
          detail: `Mapped to ${orgIds.length} organization${orgIds.length === 1 ? '' : 's'}`,
        })
      })
    },
    [session],
  )

  /* ------------------------------------------------- §6 approval workflow */

  /**
   * Records an approval decision.
   *
   * The decision also moves the underlying record's own status, because §6
   * exists to gate submissions — an approval that leaves the record in
   * "Submitted" would be a workflow that does nothing. Which status it moves
   * to depends on the collection, since §5 gives the modules different status
   * vocabularies.
   */
  const decideApproval = useCallback(
    (approvalId, decision, comment = '') => {
      setDb((current) => {
        const approval = (current.approvals ?? []).find((a) => a.id === approvalId)
        if (!approval) return current

        let next = updateRecord(current, 'approvals', approvalId, {
          status: decision,
          comment,
          decidedBy: session?.userId ?? null,
          decidedOn: new Date().toISOString().slice(0, 10),
        })

        const RECORD_STATUS = {
          risks: { Approved: 'Approved', Rejected: 'Draft' },
          riskAssessments: { Approved: 'Approved', Rejected: 'Draft' },
          controlAssessments: { Approved: 'Approved', Rejected: 'Draft' },
          riskReviews: { Approved: 'Approved', Rejected: 'Draft' },
          maturityAssessments: { Approved: 'Approved', Rejected: 'In Progress' },
        }

        const mapped = RECORD_STATUS[approval.collection]?.[decision]
        if (mapped) {
          next = updateRecord(next, approval.collection, approval.recordId, { status: mapped })
        }

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: decision === 'Approved' ? 'WORKFLOW_APPROVE' : 'WORKFLOW_EDIT',
          entity: `${approval.module}: ${approval.recordId}`,
          detail: `${decision} at "${approval.stage}"${comment ? ` — ${comment}` : ''}`,
        })
      })
    },
    [session],
  )

  /* ----------------------------------------------------- §8 notifications */

  /** §8.1 — system-level switch for one alert type. */
  const toggleAlertTrigger = useCallback(
    (triggerId) => {
      setDb((current) => {
        const trigger = (current.alertTriggers ?? []).find((t) => t.id === triggerId)
        if (!trigger) return current

        const next = updateRecord(current, 'alertTriggers', triggerId, {
          enabled: !trigger.enabled,
        })

        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'NOTIFY_EDIT',
          entity: `Alert: ${trigger.event}`,
          detail: trigger.enabled ? 'Disabled' : 'Enabled',
        })
      })
    },
    [session],
  )

  const markNotificationRead = useCallback((notificationId) => {
    setDb((current) => updateRecord(current, 'notifications', notificationId, { read: true }))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setDb((current) => ({
      ...current,
      notifications: (current.notifications ?? []).map((n) =>
        n.userId === session?.userId ? { ...n, read: true } : n,
      ),
    }))
  }, [session])

  /** Patches the ERM configuration block. */
  const updateErmConfig = useCallback(
    (patch) => {
      setDb((current) => {
        const next = { ...current, ermConfig: { ...current.ermConfig, ...patch } }
        return logAudit(next, {
          actor: session?.user?.name ?? 'System',
          action: 'SYSCFG_EDIT',
          entity: 'ERM configuration',
          detail: Object.keys(patch).join(', ') + ' updated',
        })
      })
    },
    [session],
  )

  const value = useMemo(
    () => ({
      db,
      session,
      modules: MODULES,
      signIn,
      signOut,
      resetDemo,
      can,
      canAny,
      all,
      rows,
      scoped,
      lookup,
      label,
      visibleRoles,
      create,
      update,
      remove,
      deleteBlocked,
      deleteImpact,
      toggleRolePermission,
      setUserRight,
      assignRole,
      updateErmConfig,
      decideApproval,
      toggleAlertTrigger,
      markNotificationRead,
      markAllNotificationsRead,
      licenseBlocked,
      licenseOf,
      renewLicense,
      createCategory,
      updateCategory,
      deleteCategory,
      addField,
      updateField,
      removeField,
      setCategoryOrgs,
      record,
    }),
    [
      db,
      session,
      licenseBlocked,
      licenseOf,
      renewLicense,
      createCategory,
      updateCategory,
      deleteCategory,
      addField,
      updateField,
      removeField,
      setCategoryOrgs,
      signIn,
      signOut,
      resetDemo,
      can,
      canAny,
      all,
      rows,
      scoped,
      lookup,
      label,
      visibleRoles,
      create,
      update,
      remove,
      deleteBlocked,
      deleteImpact,
      toggleRolePermission,
      setUserRight,
      assignRole,
      updateErmConfig,
      decideApproval,
      toggleAlertTrigger,
      markNotificationRead,
      markAllNotificationsRead,
      record,
    ],
  )

  return <ErmContext.Provider value={value}>{children}</ErmContext.Provider>
}

export function useErm() {
  const ctx = useContext(ErmContext)
  if (!ctx) throw new Error('useErm must be used inside <ErmProvider>')
  return ctx
}
