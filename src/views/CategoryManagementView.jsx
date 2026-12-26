import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { USE_API, organizationApi, ApiError } from '../api'
import {
  addCategoryField,
  columnOf,
  createCategoryLive,
  deleteCategoryField,
  deleteCategoryLive,
  loadCategories,
  loadFreeTables,
  loadModules,
  loadOrgMappings,
  loadTable,
  orgsWithCategory,
  renameCategoryLive,
  setCategoryOrgsLive,
  updateCategoryField,
} from '../lib/categoryFields'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'

/**
 * §9 Category Management — Super Admin configures the data-entry categories a
 * GRC module exposes, and the ordered fields inside each category.
 *
 * Three levels: pick a module → see its categories → open a category to manage
 * its fields.
 *
 * Demo mode persists through the ErmContext CRUD. Live mode (USE_API) reads and
 * writes the backend through lib/categoryFields — categories, fields and the
 * org mappings that point at field ids are kept consistent there.
 */

const errText = (err, fallback) =>
  err instanceof ApiError || err instanceof Error ? err.message : fallback

const FIELD_TYPES = [
  'Input Field',
  'Text Area',
  'Dropdown',
  'Number',
  'Date Picker',
  'File Upload',
  'None',
]

const TYPE_TONE = {
  Dropdown: 'info',
  'Text Area': 'secondary',
  Number: 'accent',
  'Date Picker': 'accent-2',
  'File Upload': 'warn',
  'Input Field': 'neutral',
  None: 'neutral',
}

export default function CategoryManagementView() {
  const {
    db,
    can,
    createCategory,
    updateCategory,
    deleteCategory,
    addField,
    updateField,
    removeField,
    setCategoryOrgs,
  } = useErm()

  const live = USE_API

  // ---- live data (backend) ----
  const [liveModules, setLiveModules] = useState([])
  const [liveCats, setLiveCats] = useState({}) // moduleId -> categories
  const [orgMappings, setOrgMappings] = useState([])
  const [liveLoading, setLiveLoading] = useState(live)
  const [liveError, setLiveError] = useState(null)

  const modules = live ? liveModules : db.fieldModules ?? []
  const [moduleId, setModuleId] = useState(live ? null : modules[0]?.id ?? null)

  const reloadModule = useCallback(async (mid) => {
    const cats = await loadCategories(mid)
    setLiveCats((m) => ({ ...m, [mid]: cats }))
    return cats
  }, [])

  const reloadMappings = useCallback(async () => {
    setOrgMappings(await loadOrgMappings())
  }, [])

  useEffect(() => {
    if (!live) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const mods = await loadModules()
        if (cancelled) return
        setLiveModules(mods)
        setModuleId((cur) => cur ?? mods[0]?.id ?? null)
        const all = await Promise.all(mods.map((m) => loadCategories(m.id).catch(() => [])))
        if (cancelled) return
        setLiveCats(Object.fromEntries(mods.map((m, i) => [m.id, all[i]])))
        const maps = await loadOrgMappings()
        if (!cancelled) setOrgMappings(maps)
      } catch (err) {
        if (!cancelled) setLiveError(errText(err, 'Could not load categories.'))
      } finally {
        if (!cancelled) setLiveLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [live])

  /** Run a live mutation, then refresh the module + org mappings. */
  const runLive = useCallback(
    async (fn, mid = moduleId) => {
      setLiveError(null)
      try {
        const result = await fn()
        await Promise.all([reloadModule(mid), reloadMappings()])
        return result
      } catch (err) {
        setLiveError(errText(err, 'Save failed.'))
        throw err
      }
    },
    [moduleId, reloadModule, reloadMappings],
  )

  // Live categories carry their org mapping, derived from the orgs' own data.
  const allCategories = useMemo(() => {
    if (!live) return db.fieldCategories ?? []
    return Object.values(liveCats)
      .flat()
      .map((c) => ({ ...c, mappedOrgs: orgsWithCategory(orgMappings, c.categoryId) }))
  }, [live, db.fieldCategories, liveCats, orgMappings])
  const [openCategoryId, setOpenCategoryId] = useState(null) // field manager
  const [catForm, setCatForm] = useState(null) // {mode, id?, categoryName, mappedWithTable}
  const [confirm, setConfirm] = useState(null) // category pending delete
  const [orgMapId, setOrgMapId] = useState(null) // category whose org mapping is open

  // Organizations offered in the "Map to organizations" dialog. In live mode
  // these come from the backend (GET /org/organization/all), mapped to the
  // { id, name, code } shape the dialog expects; otherwise the seed list.
  const [liveOrgs, setLiveOrgs] = useState(null)
  useEffect(() => {
    if (!USE_API) return
    let cancelled = false
    organizationApi
      .getAllOrganizations()
      .then((d) => {
        const list = Array.isArray(d) ? d : (d?.organizations ?? [])
        const mapped = list.map((o) => ({
          id: o.organizationId ?? o.id,
          name: o.name ?? o.organizationName ?? '—',
          code: o.code ?? o.organizationCode ?? '',
        }))
        if (!cancelled) setLiveOrgs(mapped)
      })
      .catch(() => {
        if (!cancelled) setLiveOrgs([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const groupCompanies = USE_API ? (liveOrgs ?? []) : (db.groupCompanies ?? [])
  const orgMapCategory = useMemo(
    () => allCategories.find((c) => c.id === orgMapId) ?? null,
    [allCategories, orgMapId],
  )

  const canEdit = can('SYSCFG_EDIT')

  const categories = useMemo(
    () => allCategories.filter((c) => c.moduleId === moduleId),
    [allCategories, moduleId],
  )

  const openCategory = useMemo(
    () => allCategories.find((c) => c.id === openCategoryId) ?? null,
    [allCategories, openCategoryId],
  )

  // Live: tables a new category can map to (only the ones not taken yet).
  const [freeTables, setFreeTables] = useState([])
  const [catBusy, setCatBusy] = useState(false)
  const [catError, setCatError] = useState(null)

  function openCreateCategory() {
    setCatError(null)
    setCatForm({ mode: 'create', categoryName: '', mappedWithTable: '' })
    if (live && moduleId != null) {
      loadFreeTables(moduleId)
        .then((t) => setFreeTables(t))
        .catch(() => setFreeTables([]))
    }
  }

  async function saveCategory() {
    if (!catForm?.categoryName?.trim()) return
    if (live) {
      setCatBusy(true)
      setCatError(null)
      try {
        if (catForm.mode === 'create') {
          if (!catForm.mappedWithTable) throw new Error('Choose the table this category maps to.')
          await runLive(() =>
            createCategoryLive({
              moduleId,
              categoryName: catForm.categoryName,
              tableName: catForm.mappedWithTable,
            }),
          )
        } else {
          const category = allCategories.find((c) => c.id === catForm.id)
          await runLive(() => renameCategoryLive({
              category,
              categoryName: catForm.categoryName,
              tableName: category.mappedWithTable ? undefined : catForm.mappedWithTable,
            }))
        }
        setCatForm(null)
      } catch (err) {
        setCatError(errText(err, 'Save failed.'))
      } finally {
        setCatBusy(false)
      }
      return
    }
    if (catForm.mode === 'create') {
      createCategory({
        moduleId,
        categoryName: catForm.categoryName.trim(),
        mappedWithTable: catForm.mappedWithTable.trim(),
      })
    } else {
      updateCategory(catForm.id, {
        categoryName: catForm.categoryName.trim(),
        mappedWithTable: catForm.mappedWithTable.trim(),
      })
    }
    setCatForm(null)
  }

  return (
    <>
      <PageHeading title="Category management">
        Configure the data-entry categories each module exposes, and the fields inside them.
      </PageHeading>

      <ScopeBanner />

      {live && liveError && (
        <div role="alert" className="mt-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {liveError}
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[17rem_1fr]">
        {/* Module rail */}
        <Panel title="Modules" index={0}>
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {modules.map((m) => {
              const count = allCategories.filter((c) => c.moduleId === m.id).length
              const active = m.id === moduleId
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setModuleId(m.id)}
                    className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors duration-fast ${
                      active
                        ? 'border-accent/40 bg-accent-faint'
                        : 'border-line hover:border-accent/30 hover:bg-sheen'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="font-head block text-xs font-semibold">{m.code}</span>
                      <span className="block text-2xs leading-snug text-muted">{m.name}</span>
                    </span>
                    <Badge tone={count > 0 ? 'accent' : 'neutral'}>{count}</Badge>
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>

        {/* Categories for the selected module */}
        <Panel
          title={`Categories · ${modules.find((m) => m.id === moduleId)?.code ?? ''}`}
          hint={`${categories.length} categor${categories.length === 1 ? 'y' : 'ies'}`}
          index={1}
          action={
            canEdit && (
              <Button
                variant="primary"
                size="sm"
                Icon={PlusIcon}
                onClick={openCreateCategory}
              >
                New category
              </Button>
            )
          }
          bodyClassName="overflow-x-auto"
        >
          {live && liveLoading ? (
            <EmptyState>Loading categories…</EmptyState>
          ) : categories.length === 0 ? (
            <EmptyState>No categories in this module yet.</EmptyState>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line-strong text-left">
                  {['Category', 'Mapped table', 'Fields', 'Organizations', 'Status', ''].map((h) => (
                    <th key={h} className="font-head px-3 py-2 text-2xs font-semibold tracking-wide text-muted uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0 hover:bg-sheen">
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenCategoryId(c.id)}
                        className="font-head text-left font-semibold text-accent hover:underline"
                      >
                        {c.categoryName}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <code className="text-2xs text-muted">{c.mappedWithTable || '—'}</code>
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone="info">{c.fieldCount ?? c.fields?.length ?? 0}</Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      {(c.mappedOrgs?.length ?? 0) > 0 ? (
                        <Badge tone="accent">
                          {c.mappedOrgs.length} org{c.mappedOrgs.length === 1 ? '' : 's'}
                        </Badge>
                      ) : (
                        <span className="text-2xs text-muted">none</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone={c.status === 'Active' ? 'accent' : 'neutral'}>{c.status ?? 'Active'}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => setOpenCategoryId(c.id)}>
                        Manage fields
                      </Button>
                      {canEdit && (
                        <Button size="sm" variant="ghost" className="ml-1" onClick={() => setOrgMapId(c.id)}>
                          Map to org
                        </Button>
                      )}
                      {canEdit && (
                        <>
                          <Button
                            size="icon"
                            variant="subtle"
                            aria-label="Edit category"
                            onClick={() => {
                              setCatError(null)
                              setCatForm({
                                mode: 'edit',
                                id: c.id,
                                categoryName: c.categoryName,
                                mappedWithTable: c.mappedWithTable ?? '',
                                originalTable: c.mappedWithTable ?? '',
                              })
                              if (live && !c.mappedWithTable) {
                                loadFreeTables(moduleId)
                                  .then((t) => setFreeTables(t))
                                  .catch(() => setFreeTables([]))
                              }
                            }}
                          >
                            <PencilIcon className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="subtle"
                            aria-label="Delete category"
                            onClick={() => setConfirm(c)}
                          >
                            <TrashIcon className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>

      {/* Category create / edit */}
      <Modal
        open={!!catForm}
        title={catForm?.mode === 'create' ? 'New category' : 'Edit category'}
        description="A category groups the fields of one data-entry form."
        onClose={() => setCatForm(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCatForm(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={saveCategory}
              disabled={catBusy || !catForm?.categoryName?.trim()}
            >
              {catBusy ? 'Saving…' : catForm?.mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </>
        }
      >
        {catForm && (
          <div className="grid gap-4">
            {catError && (
              <div role="alert" className="rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
                {catError}
              </div>
            )}
            <FormField
              id="cat-name"
              label="Category name"
              required
              value={catForm.categoryName}
              onChange={(v) => setCatForm((f) => ({ ...f, categoryName: v }))}
            />
            {live && catForm.mode === 'create' ? (
              <FormField
                id="cat-table"
                label="Mapped with table"
                required
                type="select"
                hint={
                  freeTables.length
                    ? 'Only tables not used by another category in this module are listed.'
                    : 'No free tables left in this module.'
                }
                value={catForm.mappedWithTable}
                options={[
                  { value: '', label: '— select table —' },
                  ...freeTables.map((t) => ({ value: t.tableName, label: t.tableName })),
                ]}
                onChange={(v) => setCatForm((f) => ({ ...f, mappedWithTable: v }))}
              />
            ) : live && !catForm.originalTable ? (
              <FormField
                id="cat-table"
                label="Mapped with table"
                required
                type="select"
                hint="This category has no table on the backend. Pick its table before editing fields."
                value={catForm.mappedWithTable}
                options={[
                  { value: '', label: '— select table —' },
                  ...freeTables.map((t) => ({ value: t.tableName, label: t.tableName })),
                ]}
                onChange={(v) => setCatForm((f) => ({ ...f, mappedWithTable: v }))}
              />
            ) : live ? (
              <FormField
                id="cat-table"
                label="Mapped with table"
                type="auto"
                hint="Fixed once a category exists — its fields are mapped to this table's columns."
                value={catForm.mappedWithTable || '—'}
                onChange={() => {}}
              />
            ) : (
              <FormField
                id="cat-table"
                label="Mapped with table"
                hint="The data table this category's records are stored in."
                value={catForm.mappedWithTable}
                onChange={(v) => setCatForm((f) => ({ ...f, mappedWithTable: v }))}
              />
            )}
          </div>
        )}
      </Modal>

      {/* Field manager */}
      <FieldManager
        category={openCategory}
        canEdit={canEdit}
        live={live}
        onClose={() => setOpenCategoryId(null)}
        onAdd={(categoryId, field) =>
          live
            ? runLive(() => addCategoryField({ category: openCategory, field }))
            : addField(categoryId, field)
        }
        onUpdate={(categoryId, fieldId, changes) =>
          live
            ? runLive(() => updateCategoryField({ category: openCategory, fieldId, changes }))
            : updateField(categoryId, fieldId, changes)
        }
        onRemove={(categoryId, fieldId) =>
          live
            ? runLive(() => deleteCategoryField({ categoryId, fieldId }))
            : removeField(categoryId, fieldId)
        }
      />

      {/* Map category → organizations */}
      <OrgMapDialog
        category={orgMapCategory}
        groupCompanies={groupCompanies}
        useApi={live}
        onClose={() => setOrgMapId(null)}
        onSave={async (ids) => {
          if (live) {
            await runLive(() => setCategoryOrgsLive({ category: orgMapCategory, orgIds: ids }))
          } else {
            setCategoryOrgs(orgMapCategory.id, ids)
          }
          setOrgMapId(null)
        }}
      />

      <ConfirmDialog
        open={!!confirm}
        title="Delete this category?"
        name={confirm?.categoryName}
        impact={
          confirm?.fieldCount
            ? [{ collection: 'fields', count: confirm.fieldCount, label: 'fields in this category' }]
            : []
        }
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          const target = confirm
          setConfirm(null)
          if (live) {
            await runLive(() => deleteCategoryLive(target.categoryId)).catch(() => {})
          } else {
            deleteCategory(target.id)
          }
        }}
      />
    </>
  )
}

/* --------------------------------------------------------- field manager */

function FieldManager({ category, canEdit, live = false, onClose, onAdd, onUpdate, onRemove }) {
  const [draft, setDraft] = useState(null) // {mode, id?, fieldName, fieldType, required, fieldOrder, columnId}
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const formRef = useRef(null)
  // Keep the open form in view without jumping the list: 'nearest' only
  // scrolls when the form would otherwise be off-screen.
  useEffect(() => {
    if (draft) formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [draft?.mode, draft?.id])
  // Live: the columns of the category's table, so a field can be mapped.
  const [columns, setColumns] = useState([])

  const tableName = category?.mappedWithTable
  useEffect(() => {
    setDraft(null)
    setError(null)
    if (!live || !tableName) {
      setColumns([])
      return undefined
    }
    let cancelled = false
    loadTable(tableName)
      .then((t) => {
        if (!cancelled) setColumns(t.systemFields ?? [])
      })
      .catch(() => {
        if (!cancelled) setColumns([])
      })
    return () => {
      cancelled = true
    }
  }, [live, tableName, category?.id])

  if (!category) return null
  const fields = category.fields ?? []
  // Live writes need the table (saving without it nulls it on the backend).
  const writable = canEdit && (!live || Boolean(category.mappedWithTable))
  const columnName = (id) => columns.find((c) => String(c.id) === String(id))?.systemField

  // Columns a field may use: free ones, plus its own when editing.
  const usedColumns = new Set(
    fields.filter((f) => !draft || f.id !== draft.id).map((f) => String(columnOf(f))),
  )
  const columnOptions = columns.filter((c) => !usedColumns.has(String(c.id)))

  async function run(fn) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      return true
    } catch (err) {
      setError(errText(err, 'Save failed.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!draft?.fieldName?.trim()) return
    if (live && !draft.columnId) {
      setError('Choose the table column this field is stored in.')
      return
    }
    const ok = await run(async () => {
      if (draft.mode === 'create') {
        await onAdd(category.id, {
          fieldName: draft.fieldName.trim(),
          fieldType: draft.fieldType,
          required: draft.required,
          fieldOrder: draft.fieldOrder === '' ? undefined : Number(draft.fieldOrder),
          columnId: draft.columnId,
        })
      } else {
        await onUpdate(category.id, draft.id, {
          fieldName: draft.fieldName.trim(),
          fieldType: draft.fieldType,
          required: draft.required,
          fieldOrder: Number(draft.fieldOrder),
          ...(live ? { columnId: draft.columnId } : {}),
        })
      }
    })
    if (ok) setDraft(null)
  }

  async function confirmDelete() {
    const f = pendingDelete
    setPendingDelete(null)
    await run(() => onRemove(category.id, f.id))
  }

  // The add/edit form. Edit renders it right under the row being edited and
  // Add renders it above the list, so the screen never jumps to the bottom.
  const draftForm = () => (
  <div ref={formRef} className="rounded-2xl border border-accent/40 bg-sheen px-4 py-3.5">
    <p className="font-head mb-3 text-sm font-semibold">
      {draft.mode === 'create' ? 'Add field' : 'Edit field'}
    </p>
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField
        id="f-name"
        label="Field name"
        required
        value={draft.fieldName}
        onChange={(v) => setDraft((d) => ({ ...d, fieldName: v }))}
      />
      <FormField
        id="f-type"
        label="Field type"
        type="select"
        value={draft.fieldType}
        options={FIELD_TYPES.map((t) => ({ value: t, label: t }))}
        onChange={(v) => setDraft((d) => ({ ...d, fieldType: v }))}
      />
      {live && (
        <FormField
          id="f-column"
          label="Table column"
          required
          type="select"
          hint={`Column of ${category.mappedWithTable} this field is stored in. Each column can be used once.`}
          value={draft.columnId == null ? '' : String(draft.columnId)}
          options={[
            { value: '', label: '— select column —' },
            ...columnOptions.map((c) => ({ value: String(c.id), label: c.systemField })),
          ]}
          onChange={(v) => setDraft((d) => ({ ...d, columnId: v }))}
        />
      )}
      <FormField
        id="f-order"
        label="Order"
        type="number"
        value={draft.fieldOrder}
        hint="Leave blank to append at the end."
        onChange={(v) => setDraft((d) => ({ ...d, fieldOrder: v }))}
      />
      <FormField
        id="f-required"
        label="Required"
        type="toggle"
        value={draft.required}
        onChange={(v) => setDraft((d) => ({ ...d, required: v }))}
      />
    </div>
    <div className="mt-3 flex justify-end gap-2">
      <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={busy}>
        Cancel
      </Button>
      <Button variant="primary" size="sm" onClick={save} disabled={busy || !draft.fieldName?.trim()}>
        {busy ? 'Saving…' : draft.mode === 'create' ? 'Add' : 'Save'}
      </Button>
    </div>
  </div>
  )

  return (
    <Modal
      open={!!category}
      wide
      title={`Fields · ${category.categoryName}`}
      description={`${fields.length} field${fields.length === 1 ? '' : 's'} · mapped to ${category.mappedWithTable || '—'}`}
      onClose={busy ? () => {} : onClose}
      footer={
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Done
        </Button>
      }
    >
      {error && (
        <div role="alert" className="mb-3 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {error}
        </div>
      )}

      {live && !category.mappedWithTable && (
        <div role="alert" className="mb-3 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          This category has no mapped table on the backend, so its fields can't be saved safely.
          Edit the category and set its table first.
        </div>
      )}

      {live && (
        <p className="mb-3 text-2xs text-muted">
          Changes save to the backend immediately. Organizations using this category are updated
          to the new field ids automatically.
        </p>
      )}

      {writable && (
        <div className="mb-3 flex justify-end">
          <Button
            variant="primary"
            size="sm"
            Icon={PlusIcon}
            disabled={busy || (live && columnOptions.length === 0 && !draft)}
            onClick={() => {
              setError(null)
              setDraft({
                mode: 'create',
                fieldName: '',
                fieldType: 'Input Field',
                required: false,
                fieldOrder: '',
                columnId: '',
              })
            }}
          >
            Add field
          </Button>
        </div>
      )}

      {draft?.mode === 'create' && <div className="mb-4">{draftForm()}</div>}

      {fields.length === 0 ? (
        <EmptyState>No fields yet. Add the first one.</EmptyState>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong text-left">
              {['#', 'Field name', 'Type', ...(live ? ['Column'] : []), 'Required', ''].map((h) => (
                <th key={h} className="font-head px-2.5 py-2 text-2xs font-semibold tracking-wide text-muted uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <Fragment key={f.id}>
              <tr
                className={`border-b border-line last:border-0 ${
                  draft?.mode === 'edit' && draft.id === f.id ? 'bg-accent-faint' : 'hover:bg-sheen'
                }`}
              >
                <td className="px-2.5 py-2 text-2xs text-muted tabular-nums">{f.fieldOrder}</td>
                <td className="px-2.5 py-2 font-head font-semibold">{f.fieldName}</td>
                <td className="px-2.5 py-2">
                  <Badge tone={TYPE_TONE[f.fieldType] ?? 'neutral'}>{f.fieldType}</Badge>
                </td>
                {live && (
                  <td className="px-2.5 py-2">
                    <code className="text-2xs text-muted">{columnName(columnOf(f)) ?? `#${columnOf(f)}`}</code>
                  </td>
                )}
                <td className="px-2.5 py-2">
                  {f.required ? <Badge tone="warn">Required</Badge> : <span className="text-2xs text-muted">Optional</span>}
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap">
                  {writable && (
                    <>
                      <Button
                        size="icon"
                        variant="subtle"
                        aria-label="Edit field"
                        disabled={busy}
                        onClick={() => {
                          setError(null)
                          setDraft({
                            mode: 'edit',
                            id: f.id,
                            fieldName: f.fieldName,
                            fieldType: f.fieldType,
                            required: !!f.required,
                            fieldOrder: f.fieldOrder,
                            columnId: columnOf(f) ?? '',
                          })
                        }}
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="subtle"
                        aria-label="Remove field"
                        disabled={busy}
                        onClick={() => (live ? setPendingDelete(f) : onRemove(category.id, f.id))}
                      >
                        <TrashIcon className="size-3.5" />
                      </Button>
                    </>
                  )}
                </td>
              </tr>
              {draft?.mode === 'edit' && draft.id === f.id && (
                <tr>
                  <td colSpan={live ? 6 : 5} className="px-0 pt-1 pb-3">
                    {draftForm()}
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this field?"
        name={pendingDelete?.fieldName}
        impact={[]}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </Modal>
  )
}

/* ------------------------------------------------ org mapping dialog */

/**
 * Map a category to one or more organizations (group companies). The
 * category's fields come with it, so an org only sees the data-entry
 * categories it has been mapped to.
 */
function OrgMapDialog({ category, groupCompanies, useApi = false, onClose, onSave }) {
  const [selected, setSelected] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // Seed the selection from the category each time it opens.
  const openedFor = category?.id
  const seeded = useMemo(() => category?.mappedOrgs ?? [], [category])
  // Reset local selection whenever a different category is opened.
  const [lastId, setLastId] = useState(null)
  if (openedFor && openedFor !== lastId) {
    setLastId(openedFor)
    setSelected(seeded)
    setError(null)
  }

  if (!category) return null

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const allIds = groupCompanies.map((g) => g.id)
  const allOn = allIds.length > 0 && allIds.every((id) => selected.includes(id))

  // The category's own field ids (live categories carry backend fields).
  const fieldIds = (category.fields ?? [])
    .map((f) => f.fieldId ?? f.id)
    .filter((v) => v != null)
    .map(Number)

  // Live save goes through onSave → setCategoryOrgsLive, which MERGES this
  // category into each org's existing mapping (update-module replaces an
  // org's whole mapping) and removes it from orgs that were unselected.
  async function handleSave() {
    if (!useApi) {
      onSave(selected)
      return
    }
    setError(null)
    if (fieldIds.length === 0) {
      setError('This category has no fields to map. Add fields first.')
      return
    }
    setSaving(true)
    try {
      await onSave(selected)
    } catch (err) {
      setError(errText(err, 'Mapping failed. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={!!category}
      title={`Map to organizations · ${category.categoryName}`}
      description={
        useApi
          ? 'Assign this category and all its fields to the chosen organizations.'
          : 'Choose which group companies use this category and its fields.'
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save mapping'}
          </Button>
        </>
      }
    >
      {error && (
        <div role="alert" className="mb-3 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          {error}
        </div>
      )}
      {useApi && (
        <p className="mb-2 text-2xs text-muted">
          {fieldIds.length} field{fieldIds.length === 1 ? '' : 's'} from this category will be assigned.
        </p>
      )}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-muted">
          {selected.length} of {groupCompanies.length} selected
        </span>
        <button
          type="button"
          onClick={() => setSelected(allOn ? [] : allIds)}
          className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted hover:bg-sheen hover:text-ink"
        >
          {allOn ? 'Clear all' : 'Select all'}
        </button>
      </div>

      <ul className="m-0 grid list-none gap-1.5 p-0">
        {groupCompanies.map((g) => {
          const on = selected.includes(g.id)
          return (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => toggle(g.id)}
                aria-pressed={on}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors duration-fast ${
                  on ? 'border-accent/40 bg-accent-faint' : 'border-line hover:border-accent/30 hover:bg-sheen'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-4.5 shrink-0 place-items-center rounded-md border-[1.5px] ${
                    on ? 'border-accent bg-accent text-white' : 'border-line-strong'
                  }`}
                >
                  {on && <span className="text-[10px] font-bold">✓</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-head block truncate text-sm font-semibold">{g.name}</span>
                  <span className="block truncate text-2xs text-muted">{g.code}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
