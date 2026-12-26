import { useCallback, useEffect, useState } from 'react'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import Panel from '../../components/Panel'
import PageHeading from '../../components/PageHeading'
import ClaudeDots from '../../components/ClaudeDots'
import { ApiError, ermConfigApi, organizationApi } from '../../api'

/**
 * Org ↔ Module mapping (ERP-style, field level).
 *
 * Flow (mirrors the Angular module-selection screen):
 *   1. GET /org/organization/all            → pick an organization
 *   2. GET /org/module/all                  → master modules → categories → fields
 *   3. GET /org/organization/get-modules/{orgId} → pre-select what's assigned
 *   4. POST /org/organization/update-module → save the field-level selection
 *
 * Mapping is at the FIELD level: for each org you choose which fields of each
 * category it gets. The save payload groups moduleId → categoryId → fieldIds[].
 */

/* ----------------------------------------------------------- shape helpers */

const asArray = (d, ...keys) => {
  if (Array.isArray(d)) return d
  for (const k of keys) if (Array.isArray(d?.[k])) return d[k]
  return []
}

const moduleIdOf = (m) => m.moduleId ?? m.id
const moduleNameOf = (m) => m.moduleName ?? m.name ?? `Module ${moduleIdOf(m)}`
const categoryIdOf = (c) => c.categoryId ?? c.id
const categoryNameOf = (c) => c.categoryName ?? c.name ?? `Category ${categoryIdOf(c)}`
const fieldIdOf = (f) => f.fieldId ?? f.id
const fieldNameOf = (f) => f.fieldName ?? f.systemFieldName ?? f.label ?? `Field ${fieldIdOf(f)}`

/* ---------------------------------------------------------------- the view */

export default function OrgModuleMapView() {
  const [orgs, setOrgs] = useState([])
  const [orgId, setOrgId] = useState('')

  // Master tree: [{ module, categories: [{ category, fields: [...] }] }]
  const [tree, setTree] = useState([])
  const [loadingTree, setLoadingTree] = useState(true)
  const [treeError, setTreeError] = useState(null)

  // Selection: a Set of fieldIds (field-level mapping).
  const [selected, setSelected] = useState(() => new Set())
  const [loadingAssigned, setLoadingAssigned] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  /* ------------------------------------------------- 1. organizations */

  useEffect(() => {
    organizationApi
      .getAllOrganizations()
      .then((d) => {
        const list = asArray(d, 'organizations').map((o) => ({
          id: o.organizationId ?? o.id,
          name: o.name ?? o.organizationName ?? '—',
        }))
        setOrgs(list)
        // Default to the latest org (highest id).
        if (list.length) {
          const latest = list.reduce((b, r) => (Number(r.id) > Number(b.id) ? r : b), list[0])
          setOrgId(String(latest.id))
        }
      })
      .catch(() => setOrgs([]))
  }, [])

  /* -------------------------------- 2. master modules → categories → fields */

  useEffect(() => {
    let cancelled = false
    setLoadingTree(true)
    setTreeError(null)
    ;(async () => {
      try {
        const data = await ermConfigApi.getAllModulesFromApi()
        const modules = asArray(data, 'modules')
        // Each module may already carry categories/fields; if not, fetch
        // categories per module. Fields nest inside each category.
        const built = await Promise.all(
          modules.map(async (m) => {
            let cats = asArray(m, 'categories')
            if (cats.length === 0) {
              try {
                const cd = await ermConfigApi.getCategoriesByModuleId(moduleIdOf(m))
                cats = asArray(cd, 'categories')
              } catch {
                cats = []
              }
            }
            return {
              module: m,
              categories: cats.map((c) => ({
                category: c,
                fields: asArray(c, 'fields', 'categoryFields'),
              })),
            }
          }),
        )
        if (!cancelled) setTree(built)
      } catch (err) {
        if (!cancelled)
          setTreeError(err instanceof ApiError ? err.message : 'Could not load modules.')
      } finally {
        if (!cancelled) setLoadingTree(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  /* ----------------------------- 3. pre-select what's assigned to the org */

  const loadAssigned = useCallback(async () => {
    if (!orgId) {
      setSelected(new Set())
      return
    }
    setLoadingAssigned(true)
    setError(null)
    setDone(false)
    try {
      const data = await ermConfigApi.getOrgModules(orgId)
      // Dig out every assigned fieldId, whatever nesting the backend uses.
      const ids = new Set()
      const mods = asArray(data, 'orgModules', 'modules')
      for (const m of mods) {
        for (const c of asArray(m, 'categories')) {
          for (const fid of asArray(c, 'fieldIds')) ids.add(Number(fid))
          for (const f of asArray(c, 'fields')) {
            const fid = fieldIdOf(f)
            if (fid != null) ids.add(Number(fid))
          }
        }
      }
      setSelected(ids)
    } catch {
      // No assignment yet (or endpoint empty) — start with nothing selected.
      setSelected(new Set())
    } finally {
      setLoadingAssigned(false)
    }
  }, [orgId])

  useEffect(() => {
    loadAssigned()
  }, [loadAssigned])

  /* ------------------------------------------------------- selection ops */

  const toggleField = (fid) =>
    setSelected((s) => {
      const next = new Set(s)
      const n = Number(fid)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  const setMany = (fieldIds, on) =>
    setSelected((s) => {
      const next = new Set(s)
      for (const fid of fieldIds) {
        const n = Number(fid)
        if (on) next.add(n)
        else next.delete(n)
      }
      return next
    })

  const selectedCount = selected.size

  /* ------------------------------------------------------------- 4. save */

  const buildPayload = () => {
    const oid = Number(orgId)
    const orgModules = []
    for (const node of tree) {
      const categories = []
      for (const c of node.categories) {
        const fieldIds = c.fields.map(fieldIdOf).filter((fid) => selected.has(Number(fid)))
        if (fieldIds.length === 0) continue
        categories.push({ categoryId: Number(categoryIdOf(c.category)), orgId: oid, fieldIds: fieldIds.map(Number) })
      }
      if (categories.length === 0) continue
      orgModules.push({ moduleId: Number(moduleIdOf(node.module)), categories })
    }
    return { orgId: oid, orgModules }
  }

  async function handleSave() {
    setError(null)
    setDone(false)
    if (!orgId) {
      setError('Select an organization first.')
      return
    }
    if (selectedCount === 0) {
      setError('Please select at least one field to save.')
      return
    }
    setSaving(true)
    try {
      await ermConfigApi.updateOrgModules(buildPayload())
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  /* -------------------------------------------------------------- render */

  return (
    <>
      <PageHeading title="Assign modules to organization">
        Pick an organization, then choose which module → category → fields it gets. Mapping is at
        the field level and saved to the live backend.
      </PageHeading>

      {/* Org picker + save bar */}
      <Panel
        title="Organization"
        index={0}
        className="mt-4"
        action={
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">
              {selectedCount} field{selectedCount === 1 ? '' : 's'} selected
            </span>
            <Button variant="primary" onClick={handleSave} disabled={saving || !orgId}>
              {saving ? 'Saving…' : 'Save mapping'}
            </Button>
          </div>
        }
      >
        <label className="block max-w-md">
          <span className="mb-1.5 block text-sm font-semibold">Organization</span>
          <select
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink focus:border-accent focus:outline-none"
          >
            <option value="">— select organization —</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <div role="alert" className="mt-3 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
            {error}
          </div>
        )}
        {done && (
          <div role="status" className="mt-3 rounded-xl border border-accent/35 bg-accent-faint px-3.5 py-2.5 text-sm">
            Mapping saved for this organization.
          </div>
        )}
        {loadingAssigned && (
          <div className="mt-3 flex items-center gap-2 text-sm text-muted">
            <ClaudeDots size={22} /> Loading current assignment…
          </div>
        )}
      </Panel>

      {/* Module → category → field tree */}
      {loadingTree ? (
        <Panel title="Modules" index={1} className="mt-4">
          <div className="flex items-center justify-center gap-3 py-8">
            <ClaudeDots size={40} />
            <span className="font-head text-sm font-semibold text-muted">Loading modules…</span>
          </div>
        </Panel>
      ) : treeError ? (
        <Panel title="Modules" index={1} className="mt-4">
          <EmptyState>{treeError}</EmptyState>
        </Panel>
      ) : tree.length === 0 ? (
        <Panel title="Modules" index={1} className="mt-4">
          <EmptyState>No modules returned by the backend.</EmptyState>
        </Panel>
      ) : (
        <div className="mt-4 grid gap-4">
          {tree.map((node, i) => {
            const modFieldIds = node.categories.flatMap((c) => c.fields.map(fieldIdOf))
            const modAllOn = modFieldIds.length > 0 && modFieldIds.every((fid) => selected.has(Number(fid)))
            const modSelCount = modFieldIds.filter((fid) => selected.has(Number(fid))).length
            return (
              <Panel
                key={moduleIdOf(node.module)}
                index={i + 1}
                title={moduleNameOf(node.module)}
                hint={`${modSelCount} / ${modFieldIds.length} fields`}
                action={
                  modFieldIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMany(modFieldIds, !modAllOn)}
                      className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted hover:bg-sheen hover:text-ink"
                    >
                      {modAllOn ? 'Clear module' : 'Select module'}
                    </button>
                  )
                }
              >
                {node.categories.length === 0 ? (
                  <EmptyState>No categories in this module.</EmptyState>
                ) : (
                  <div className="grid gap-4">
                    {node.categories.map((c) => {
                      const fids = c.fields.map(fieldIdOf)
                      const catAllOn = fids.length > 0 && fids.every((fid) => selected.has(Number(fid)))
                      return (
                        <div key={categoryIdOf(c.category)} className="rounded-2xl border border-line p-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-head text-sm font-semibold">
                              {categoryNameOf(c.category)}
                              <Badge tone="neutral" className="ml-2">{fids.length} fields</Badge>
                            </span>
                            {fids.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setMany(fids, !catAllOn)}
                                className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted hover:bg-sheen hover:text-ink"
                              >
                                {catAllOn ? 'Clear' : 'Select all'}
                              </button>
                            )}
                          </div>
                          {c.fields.length === 0 ? (
                            <p className="text-xs text-muted">No fields in this category.</p>
                          ) : (
                            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                              {c.fields.map((f) => {
                                const fid = Number(fieldIdOf(f))
                                const on = selected.has(fid)
                                return (
                                  <button
                                    key={fid}
                                    type="button"
                                    onClick={() => toggleField(fid)}
                                    aria-pressed={on}
                                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors duration-fast ${
                                      on ? 'border-accent/40 bg-accent-faint' : 'border-line hover:border-accent/30 hover:bg-sheen'
                                    }`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`grid size-4 shrink-0 place-items-center rounded-sm text-2xs text-white ${
                                        on ? 'bg-accent' : 'bg-ink-faint'
                                      }`}
                                    >
                                      {on ? '✓' : ''}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate">{fieldNameOf(f)}</span>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </Panel>
            )
          })}
        </div>
      )}
    </>
  )
}
