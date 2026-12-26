import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import ModuleForm from '../components/ModuleForm'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { USE_API } from '../api'
import { useErm } from '../context/ErmContext'
import { categoryToModule } from '../lib/dynamicModule'
import { filterByText } from '../lib/search'
import { persistToSeed } from '../lib/seedPersist'
import ErmApiRecordsView from './ErmApiRecordsView'

/**
 * §9 Dynamic data entry — the records side of Category Management.
 *
 * Every category the Super Admin configured becomes a data-entry screen here:
 * its fields drive a generated form (via the same ModuleForm the hand-written
 * modules use), the records a user creates are stored in a per-category
 * collection, and they're listed back in a table. Those records also feed the
 * dashboard's dynamic-records summary.
 *
 * Which categories appear is scoped: a group-wide session (Super/Group admin)
 * sees every category; a company-scoped session sees only categories mapped to
 * its organization (fieldCategory.mappedOrgs).
 */
export default function CategoryRecordsView({ query = '' }) {
  // When the live API is enabled, the Data Entry screen runs entirely off the
  // ERM backend (categories, risk list, save/edit/delete) with no seed data.
  if (USE_API) return <ErmApiRecordsView query={query} />

  return <SeedCategoryRecordsView query={query} />
}

function SeedCategoryRecordsView({ query = '' }) {
  const { db, session, rows, can, label, create, update, remove, deleteBlocked, deleteImpact } =
    useErm()

  const groupWide = session.scope?.type === 'ALL' || session.scope?.type === 'GROUP'
  const myGroupId = session.scope?.groupId ?? session.user?.groupId ?? null

  const categories = useMemo(() => {
    const all = db.fieldCategories ?? []
    if (groupWide) return all
    // Scoped sessions see only categories mapped to their group company.
    return all.filter((c) => (c.mappedOrgs ?? []).includes(myGroupId))
  }, [db.fieldCategories, groupWide, myGroupId])

  const [selectedId, setSelectedId] = useState(null)
  const [editing, setEditing] = useState(null) // { record } | { record: null } | null
  const [deleting, setDeleting] = useState(null)
  const [formError, setFormError] = useState(null)

  const category = useMemo(
    () => categories.find((c) => c.id === selectedId) ?? categories[0] ?? null,
    [categories, selectedId],
  )

  const module = useMemo(() => (category ? categoryToModule(category) : null), [category])

  const scopedRows = module ? rows(module) : []
  const visible = useMemo(
    () => (module ? filterByText(scopedRows, query, module.searchKeys) : []),
    [scopedRows, query, module],
  )

  const mayCreate = module && can(module.permissions.create)
  const mayEdit = module && can(module.permissions.edit)
  const mayDelete = module && can(module.permissions.delete)

  function handleSubmit(values) {
    if (editing?.record) {
      update(module, editing.record.id, values)
      // Persist the edit to seed.json (dev only).
      persistToSeed(module.collection, { ...editing.record, ...values })
    } else {
      const result = create(module, values)
      if (result && result.error) {
        setFormError(result.error)
        return
      }
      // Persist the newly created record to seed.json (dev only), so it
      // survives a reset and shows for everyone.
      if (result && result.id) persistToSeed(module.collection, result)
    }
    setFormError(null)
    setEditing(null)
  }

  const nameOf = (row) => (row ? (row[module.columns[0]?.key] ?? row.id) : '')

  return (
    <>
      <PageHeading title="Data entry">
        Capture records against the categories configured for your organization.
      </PageHeading>

      <ScopeBanner />

      {categories.length === 0 ? (
        <Panel title="Data entry" index={0} className="mt-4">
          <EmptyState>
            No categories are mapped to your organization yet. A Super Admin maps categories to
            organizations in Category Management.
          </EmptyState>
        </Panel>
      ) : (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[16rem_1fr]">
          {/* Category rail */}
          <Panel title="Categories" index={0}>
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {categories.map((c) => {
                const active = c.id === category?.id
                const count = (db[`catrec-${c.categoryId ?? c.id}`] ?? []).length
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors duration-fast ${
                        active
                          ? 'border-accent/40 bg-accent-faint'
                          : 'border-line hover:border-accent/30 hover:bg-sheen'
                      }`}
                    >
                      <span className="font-head min-w-0 flex-1 text-xs font-semibold">
                        {c.categoryName}
                      </span>
                      <Badge tone={count > 0 ? 'accent' : 'neutral'}>{count}</Badge>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>

          {/* Records for the selected category */}
          <Panel
            title={category?.categoryName ?? 'Records'}
            hint={`${visible.length} record${visible.length === 1 ? '' : 's'} · ${module?.fields.length ?? 0} fields`}
            index={1}
            action={
              mayCreate && (
                <Button
                  variant="primary"
                  size="sm"
                  Icon={PlusIcon}
                  onClick={() => {
                    setFormError(null)
                    setEditing({ record: null })
                  }}
                >
                  New record
                </Button>
              )
            }
            bodyClassName="overflow-x-auto"
          >
            {module && (
              <DataTable
                columns={module.columns}
                rows={visible}
                caption={`${category.categoryName} records`}
                empty={
                  scopedRows.length === 0
                    ? `No ${category.categoryName.toLowerCase()} records yet.`
                    : 'No records match that search.'
                }
                cell={(row, column) => {
                  const v = row[column.key]
                  // Resolve relation fields (user/department/etc. ids) to names.
                  const field = module.fields.find((f) => f.key === column.key)
                  const rel = field?.relation?.collection
                  const toText = (x) => (rel ? label(rel, x) : String(x))
                  const text = Array.isArray(v)
                    ? v.map(toText).join(', ')
                    : v == null || v === ''
                      ? '—'
                      : toText(v)
                  return column.type === 'primary' ? (
                    <span className="font-head whitespace-nowrap font-semibold">{text}</span>
                  ) : (
                    <span className="text-xs whitespace-nowrap text-muted">{text}</span>
                  )
                }}
                actions={
                  mayEdit || mayDelete
                    ? (row) => (
                        <>
                          {mayEdit && (
                            <Button
                              variant="subtle"
                              size="icon"
                              aria-label="Edit record"
                              onClick={() => {
                                setFormError(null)
                                setEditing({ record: row })
                              }}
                            >
                              <PencilIcon className="size-3.5" />
                            </Button>
                          )}
                          {mayDelete && (
                            <Button
                              variant="subtle"
                              size="icon"
                              aria-label="Delete record"
                              onClick={() => setDeleting(row)}
                              className="hover:text-warn"
                            >
                              <TrashIcon className="size-3.5" />
                            </Button>
                          )}
                        </>
                      )
                    : undefined
                }
              />
            )}
          </Panel>
        </div>
      )}

      {/* Create / edit dynamic record */}
      <Modal
        wide
        open={editing !== null}
        title={editing?.record ? `Edit ${category?.categoryName}` : `New ${category?.categoryName}`}
        description={module?.subtitle}
        onClose={() => {
          setFormError(null)
          setEditing(null)
        }}
      >
        {editing !== null && module && (
          <>
            {formError && (
              <div
                role="alert"
                className="border-warn/35 bg-warn-soft text-warn mb-4 rounded-xl border px-3.5 py-2.5 text-sm"
              >
                {formError}
              </div>
            )}
            <ModuleForm
              module={module}
              record={editing.record}
              onSubmit={handleSubmit}
              onCancel={() => {
                setFormError(null)
                setEditing(null)
              }}
            />
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete this ${category?.categoryName.toLowerCase()} record?`}
        name={nameOf(deleting)}
        impact={deleting ? deleteImpact(module, deleting.id) : []}
        blocked={deleting ? deleteBlocked(module, deleting.id) : null}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          remove(module, deleting.id)
          setDeleting(null)
        }}
      />
    </>
  )
}
