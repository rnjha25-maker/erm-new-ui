import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import PageHeading from '../../components/PageHeading'
import Panel from '../../components/Panel'
import { AlertIcon, PencilIcon, PlusIcon, TrashIcon } from '../../components/icons'
import { ApiError, inBackground } from '../../api'
import { filterByText } from '../../lib/search'
import { validateForm } from '../../lib/validation'

/**
 * Generic, config-driven CRUD screen backed by the live API.
 *
 * Every org entity (company, branch, department, segment, vertical, users)
 * shares the same shape of work — list on mount, create/edit through a modal
 * form, delete with confirmation, reload after each change — so they all run
 * through this one component with a `config` describing their columns, fields
 * and API functions. It owns loading/error/form state because live data is
 * async (there is no synchronous db here).
 *
 * config = {
 *   title, subtitle, singular,
 *   idKey, nameKey,
 *   searchKeys,
 *   columns: [{ key, label, render?(row) }],
 *   fields:  [{ key, label, type?, required?, full?, options?(ctx), optionLabel, optionValue, dependsOn?, disabledWhen?(form) }],
 *   list(ctx): Promise<array|wrapper>,
 *   unwrap?(data): array,      // pull the list out of a wrapper response
 *   create(payload, ctx): Promise,
 *   update(payload, ctx): Promise,
 *   remove(id, ctx): Promise,
 *   toPayload(form, record, ctx): object,
 *   fromRecord(record): formValues,
 *   emptyForm: object,
 *   canCreate?: boolean,
 * }
 *
 * `ctx` carries ambient ids (organizationId, companyId) the entity is scoped to.
 */
export default function LiveEntityView({ config, ctx = {}, query = '' }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [editing, setEditing] = useState(null) // { record } | { record: null } | null
  const [deleting, setDeleting] = useState(null)
  const [deleteError, setDeleteError] = useState(null)
  const [working, setWorking] = useState(false)

  const idOf = (row) => row?.[config.idKey]
  const nameOf = (row) => row?.[config.nameKey] ?? row?.name ?? idOf(row)

  /* --------------------------------------------------------------- load */

  const latest = useRef({ config, ctx })
  latest.current = { config, ctx }
  const request = useRef(0)
  const scopeKey = JSON.stringify(ctx)
  const load = useCallback(async () => {
    const sequence = ++request.current
    const { config: current, ctx: scope } = latest.current
    setLoading(true)
    setLoadError(null)
    try {
      const data = await inBackground(() => current.list(scope))
      if (sequence !== request.current) return
      const list = current.unwrap ? current.unwrap(data) : Array.isArray(data) ? data : []
      setRows(Array.isArray(list) ? list : [])
    } catch (err) {
      if (sequence !== request.current) return
      setRows([])
      setLoadError(err instanceof ApiError ? err.message : 'Could not load ' + current.title.toLowerCase() + '.')
    } finally {
      if (sequence === request.current) setLoading(false)
    }
  }, [scopeKey])
  useEffect(() => {
    load()
    return () => { request.current += 1 }
  }, [load])

  const visible = useMemo(
    () => filterByText(rows, query, config.searchKeys ?? [config.nameKey]),
    [rows, query, config.searchKeys, config.nameKey],
  )

  /* ------------------------------------------------------------- delete */

  async function handleDelete() {
    setWorking(true)
    setDeleteError(null)
    try {
      await config.remove(idOf(deleting), ctx)
      setDeleting(null)
      await load()
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Delete failed.')
    } finally {
      setWorking(false)
    }
  }

  /* --------------------------------------------------------------- cell */

  function cell(row, column) {
    if (column.render) return column.render(row)
    const value = row[column.key]
    if (column.type === 'badge') {
      const active = String(value ?? '').toUpperCase() === 'ACTIVE' || row.active
      return <Badge tone={active ? 'accent' : 'warn'}>{value || (active ? 'Active' : 'Inactive')}</Badge>
    }
    return value ?? <span className="text-muted">—</span>
  }

  const canCreate = config.canCreate !== false

  return (
    <>
      <PageHeading title={config.title}>{config.subtitle}</PageHeading>

      <Panel
        title={`All ${config.title.toLowerCase()}`}
        hint={query ? `Filtered by “${query}”` : loading ? 'Loading…' : `${rows.length} total`}
        bodyClassName="overflow-x-auto"
        index={1}
        action={
          canCreate && (
            <Button variant="primary" Icon={PlusIcon} onClick={() => setEditing({ record: null })}>
              New {config.singular.toLowerCase()}
            </Button>
          )
        }
      >
        {loadError ? (
          <div
            role="alert"
            className="border-warn/35 bg-warn-soft text-warn m-2 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
          >
            <AlertIcon className="mt-0.5 size-4 shrink-0" />
            <span className="flex-1">{loadError}</span>
            <Button variant="subtle" size="sm" onClick={load}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <EmptyState>Loading {config.title.toLowerCase()}…</EmptyState>
        ) : (
          <DataTable
            columns={config.columns}
            rows={visible}
            cell={cell}
            rowKey={idOf}
            caption={config.title}
            empty={
              rows.length === 0
                ? `No ${config.title.toLowerCase()} yet. Create the first one.`
                : `No ${config.title.toLowerCase()} match that search.`
            }
            actions={(row) => (
              <>
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label={`Edit ${nameOf(row)}`}
                  onClick={() => setEditing({ record: row })}
                >
                  <PencilIcon className="size-3.5" />
                </Button>
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label={`Delete ${nameOf(row)}`}
                  onClick={() => {
                    setDeleteError(null)
                    setDeleting(row)
                  }}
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
        <LiveEntityForm
          config={config}
          ctx={ctx}
          record={editing.record}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete this ${config.singular.toLowerCase()}?`}
        name={nameOf(deleting)}
        blocked={deleteError}
        onCancel={() => {
          if (!working) setDeleting(null)
        }}
        onConfirm={handleDelete}
      />
    </>
  )
}

/* ========================================================= create / edit */

/**
 * Dispatcher (no hooks of its own, so each branch mounts a DISTINCT component
 * with its own stable hook order — never an early-return before hooks):
 *   - fresh create + multiRow config → the batch MultiRowCreateForm
 *   - everything else (incl. ALL edits) → the single-record SingleEntityForm
 */
function LiveEntityForm({ config, ctx, record, onClose, onSaved }) {
  const isEdit = Boolean(record)
  if (config.multiRow && !isEdit) {
    return <MultiRowCreateForm config={config} ctx={ctx} onClose={onClose} onSaved={onSaved} />
  }
  return <SingleEntityForm config={config} ctx={ctx} record={record} onClose={onClose} onSaved={onSaved} />
}

function SingleEntityForm({ config, ctx, record, onClose, onSaved }) {
  const isEdit = Boolean(record)

  const [form, setForm] = useState(() =>
    record ? config.fromRecord(record) : { ...config.emptyForm },
  )
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({}) // key -> message
  const [saving, setSaving] = useState(false)
  const [optionSets, setOptionSets] = useState({}) // key -> array of options

  // Set a value and clear that field's error so the note disappears as the
  // user fixes it.
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setFieldErrors((e) => (e[key] ? { ...e, [key]: null } : e))
  }

  // Load option lists for select fields. Fields with a `dependsOn` reload
  // whenever that form value changes (country → state → city cascades).
  useEffect(() => {
    let cancelled = false
    for (const field of config.fields) {
      if (typeof field.options !== 'function') continue
      const dep = field.dependsOn ? form[field.dependsOn] : null
      if (field.dependsOn && !dep) {
        setOptionSets((s) => ({ ...s, [field.key]: [] }))
        continue
      }
      Promise.resolve(field.options({ ...ctx, form, dep }))
        .then((opts) => {
          if (!cancelled) setOptionSets((s) => ({ ...s, [field.key]: opts ?? [] }))
        })
        .catch(() => {
          if (!cancelled) setOptionSets((s) => ({ ...s, [field.key]: [] }))
        })
    }
    return () => {
      cancelled = true
    }
    // Re-run when any dependency value changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(config.fields.map((f) => (f.dependsOn ? form[f.dependsOn] : 0)))])

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)

    // Declarative per-field rules (required / minLength / maxLength / pattern /
    // email / min / max) read straight off each field config. Shows a banner
    // AND a note under every failing field.
    const { errors, firstError } = validateForm(config.fields, form)
    if (firstError) {
      setFieldErrors(errors)
      setError(firstError)
      return
    }
    setFieldErrors({})

    // Config-level validation (e.g. scope ids the payload needs). Returning a
    // string blocks the save and shows that message instead of letting the
    // backend reject it with a cryptic error ("Branch not found.").
    if (typeof config.validate === 'function') {
      const msg = config.validate(form, ctx, record)
      if (msg) {
        setError(msg)
        return
      }
    }

    setSaving(true)
    try {
      let result
      let payload
      if (isEdit) {
        // Edit uses a dedicated-PUT shape when the config supplies one
        // (flat single-record body for Branch/Department), otherwise the same
        // payload as create (upsert-via-create entities).
        payload =
          typeof config.toUpdatePayload === 'function'
            ? config.toUpdatePayload(form, record, ctx)
            : config.toPayload(form, record, ctx)
        result = await config.update(payload, ctx)
      } else {
        payload = config.toPayload(form, record, ctx)
        result = await config.create(payload, ctx)
      }
      await onSaved()
      // After a CREATE, let the parent chain to the next setup step
      // (wizard-style flow) — e.g. company → branch → department → …
      if (!isEdit && typeof config.onCreated === 'function') {
        config.onCreated({ payload, result, form, ctx })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      wide
      open
      title={isEdit ? `Edit ${config.singular.toLowerCase()}` : `New ${config.singular.toLowerCase()}`}
      description={config.subtitle}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : `Create ${config.singular.toLowerCase()}`}
          </Button>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        {config.fields.map((field) => {
          const common = {
            label: field.label,
            value: form[field.key] ?? '',
            required: field.required,
            full: field.full,
            error: fieldErrors[field.key],
          }
          if (typeof field.options === 'function' || Array.isArray(field.options)) {
            const opts = Array.isArray(field.options) ? field.options : optionSets[field.key] ?? []
            const disabled = field.disabledWhen ? field.disabledWhen(form) : false
            const mapped = opts.map((o) => ({
              value: field.optionValue ? o[field.optionValue] : o.value,
              label: field.optionLabel ? o[field.optionLabel] : o.label,
            }))
            // Multi-select (e.g. a user's roleIds[]) keeps an array value.
            if (field.multi) {
              return (
                <MultiSelectField
                  key={field.key}
                  {...common}
                  value={Array.isArray(form[field.key]) ? form[field.key] : []}
                  disabled={disabled}
                  options={mapped}
                  onChange={(vals) => setForm((f) => ({ ...f, [field.key]: vals }))}
                />
              )
            }
            return (
              <SelectField
                key={field.key}
                {...common}
                disabled={disabled}
                options={mapped}
                onChange={(v) => {
                  // Reset dependent fields when a parent select changes.
                  const resets = config.fields
                    .filter((f) => f.dependsOn === field.key)
                    .reduce((acc, f) => ({ ...acc, [f.key]: '' }), {})
                  setForm((f) => ({ ...f, [field.key]: v, ...resets }))
                }}
              />
            )
          }
          return (
            <TextField
              key={field.key}
              {...common}
              type={field.type ?? 'text'}
              onChange={set(field.key)}
            />
          )
        })}
      </form>
    </Modal>
  )
}

/* ============================================= multi-row (batch) create */

/**
 * Wizard-style batch create for a separate screen: a repeatable list of rows,
 * each a copy of the entity's fields, submitted together in one payload.
 *
 * Opt in from a config with:
 *   config.multiRow = {
 *     emptyRow,                     // blank row values keyed by field.key
 *     toBatchPayload(rows, ctx),    // build the batch wrapper from ALL rows
 *     rowSingular?,                 // label for the + Add button (default config.singular)
 *   }
 *
 * The row fields reuse config.fields (same declarative rules → per-row
 * validation). Per-row SELECT options (incl. Country→State→City cascades) are
 * kept in a map keyed "rowIndex:fieldKey"; removing a middle row RE-INDEXES
 * that map so each row keeps its own options (the classic FormArray trap).
 */
function MultiRowCreateForm({ config, ctx, onClose, onSaved }) {
  const mr = config.multiRow
  const rowFields = config.fields
  const blankRow = () => ({ ...(mr.emptyRow ?? config.emptyForm) })

  const [rows, setRows] = useState(() => [blankRow()])
  const [rowErrors, setRowErrors] = useState([{}]) // per-row { fieldKey: msg }
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  // Per-row option sets, keyed "rowIndex:fieldKey".
  const [optionSets, setOptionSets] = useState({})

  const okey = (i, key) => `${i}:${key}`

  /* ------- load select options per row (cascades re-run on dep change) --- */
  useEffect(() => {
    let cancelled = false
    rows.forEach((row, i) => {
      for (const field of rowFields) {
        if (typeof field.options !== 'function') continue
        const dep = field.dependsOn ? row[field.dependsOn] : null
        if (field.dependsOn && !dep) {
          setOptionSets((s) => ({ ...s, [okey(i, field.key)]: [] }))
          continue
        }
        Promise.resolve(field.options({ ...ctx, form: row, dep }))
          .then((opts) => {
            if (!cancelled) setOptionSets((s) => ({ ...s, [okey(i, field.key)]: opts ?? [] }))
          })
          .catch(() => {
            if (!cancelled) setOptionSets((s) => ({ ...s, [okey(i, field.key)]: [] }))
          })
      }
    })
    return () => {
      cancelled = true
    }
    // Re-run when the row count or any dependency value changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    rows.length,
    JSON.stringify(rows.map((r) => rowFields.map((f) => (f.dependsOn ? r[f.dependsOn] : 0)))),
  ])

  /* --------------------------------------------------------- row actions */
  function addRow() {
    setRows((rs) => [...rs, blankRow()])
    setRowErrors((es) => [...es, {}])
  }

  function removeRow(index) {
    if (rows.length <= 1) return // always keep at least one row
    setRows((rs) => rs.filter((_, i) => i !== index))
    setRowErrors((es) => es.filter((_, i) => i !== index))
    // Re-index the per-row option map so rows below the removed one keep their
    // own options (shift keys > index down by one; drop the removed index).
    setOptionSets((prev) => {
      const next = {}
      for (const k of Object.keys(prev)) {
        const [iStr, key] = k.split(':')
        const i = Number(iStr)
        if (i < index) next[okey(i, key)] = prev[k]
        else if (i > index) next[okey(i - 1, key)] = prev[k]
      }
      return next
    })
  }

  function setRowValue(index, key) {
    return (value) => {
      setRows((rs) =>
        rs.map((row, i) => {
          if (i !== index) return row
          // Reset dependent fields when a parent select changes (cascade).
          const resets = rowFields
            .filter((f) => f.dependsOn === key)
            .reduce((acc, f) => ({ ...acc, [f.key]: '' }), {})
          return { ...row, [key]: value, ...resets }
        }),
      )
      setRowErrors((es) =>
        es.map((e, i) => (i === index && e[key] ? { ...e, [key]: null } : e)),
      )
    }
  }

  /* -------------------------------------------------------------- submit */
  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)

    // Validate EVERY row; first failing row/field drives the banner.
    const nextRowErrors = rows.map(() => ({}))
    let firstMsg = null
    rows.forEach((row, i) => {
      const { errors, firstError } = validateForm(rowFields, row)
      nextRowErrors[i] = errors
      if (firstError && !firstMsg) firstMsg = `Row ${i + 1}: ${firstError}`
    })
    if (firstMsg) {
      setRowErrors(nextRowErrors)
      setError(firstMsg)
      return
    }
    setRowErrors(rows.map(() => ({})))

    // Batch-level check across ALL rows (e.g. the backend takes one department
    // at the top of the payload, so every row must agree on it).
    if (typeof mr.validateBatch === 'function') {
      const batchMsg = mr.validateBatch(rows)
      if (batchMsg) {
        setError(batchMsg)
        return
      }
    }

    // Cross-field / scope checks (one per row — e.g. a department id).
    if (typeof config.validate === 'function') {
      for (let i = 0; i < rows.length; i++) {
        const msg = config.validate(rows[i], ctx, null)
        if (msg) {
          setError(`Row ${i + 1}: ${msg}`)
          return
        }
      }
    }

    setSaving(true)
    try {
      const payload = mr.toBatchPayload(rows, ctx)
      const result = await config.create(payload, ctx)
      await onSaved()
      if (typeof config.onCreated === 'function') {
        config.onCreated({ payload, result, rows, ctx })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const rowLabel = mr.rowSingular ?? config.singular.toLowerCase()

  return (
    <Modal
      wide
      open
      title={`New ${config.singular.toLowerCase()}${rows.length > 1 ? 's' : ''}`}
      description={`${config.subtitle} Add one or more and save them together.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={saving}>
            {saving
              ? 'Saving…'
              : `Create ${rows.length} ${rowLabel}${rows.length > 1 ? 's' : ''}`}
          </Button>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {rows.map((row, i) => (
          <div
            key={i}
            className="rounded-2xl border border-line-strong bg-sheen/40 p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-head text-sm font-semibold text-muted">
                {config.singular} {i + 1}
              </span>
              {rows.length > 1 && (
                <Button
                  variant="subtle"
                  size="icon"
                  aria-label={`Remove ${rowLabel} ${i + 1}`}
                  onClick={() => removeRow(i)}
                  className="hover:text-warn"
                >
                  <TrashIcon className="size-3.5" />
                </Button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {rowFields.map((field) => {
                const common = {
                  label: field.label,
                  value: row[field.key] ?? '',
                  required: field.required,
                  full: field.full,
                  error: rowErrors[i]?.[field.key],
                }
                if (typeof field.options === 'function' || Array.isArray(field.options)) {
                  const opts = Array.isArray(field.options)
                    ? field.options
                    : optionSets[okey(i, field.key)] ?? []
                  const disabled = field.disabledWhen ? field.disabledWhen(row) : false
                  const mapped = opts.map((o) => ({
                    value: field.optionValue ? o[field.optionValue] : o.value,
                    label: field.optionLabel ? o[field.optionLabel] : o.label,
                  }))
                  if (field.multi) {
                    return (
                      <MultiSelectField
                        key={field.key}
                        {...common}
                        value={Array.isArray(row[field.key]) ? row[field.key] : []}
                        disabled={disabled}
                        options={mapped}
                        onChange={(vals) => setRowValue(i, field.key)(vals)}
                      />
                    )
                  }
                  return (
                    <SelectField
                      key={field.key}
                      {...common}
                      disabled={disabled}
                      options={mapped}
                      onChange={setRowValue(i, field.key)}
                    />
                  )
                }
                return (
                  <TextField
                    key={field.key}
                    {...common}
                    type={field.type ?? 'text'}
                    onChange={setRowValue(i, field.key)}
                  />
                )
              })}
            </div>
          </div>
        ))}

        <div>
          <Button variant="subtle" onClick={addRow} className="gap-1.5">
            <PlusIcon className="size-3.5" />
            Add {rowLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/* --------------------------------------------------------------- fields */

function FieldNote({ error }) {
  if (!error) return null
  return <span className="mt-1 block text-xs font-semibold text-warn">{error}</span>
}

function TextField({ label, value, onChange, type = 'text', required = false, full = false, error }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-sm font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full rounded-xl border-[1.5px] bg-field px-3.5 py-2.5 text-md text-ink focus:outline-none ${
          error ? 'border-warn focus:border-warn' : 'border-line-strong hover:border-accent/40 focus:border-accent'
        }`}
      />
      <FieldNote error={error} />
    </label>
  )
}

function SelectField({ label, value, onChange, options, required = false, disabled = false, full = false, error }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-sm font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full rounded-xl border-[1.5px] bg-field px-3.5 py-2.5 text-md text-ink focus:outline-none disabled:opacity-50 ${
          error ? 'border-warn focus:border-warn' : 'border-line-strong hover:border-accent/40 focus:border-accent'
        }`}
      >
        <option value="">— select —</option>
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <FieldNote error={error} />
    </label>
  )
}

/**
 * Multi-select field — a checkbox list that keeps an array of selected values
 * (numbers). Used for a user's roleIds[], which the backend wants as an array.
 */
function MultiSelectField({ label, value, onChange, options, required = false, disabled = false, full = true, error }) {
  const selected = new Set((value ?? []).map(String))
  const toggle = (v) => {
    const key = String(v)
    const next = new Set(selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    // Emit numbers where possible, so payloads carry roleIds: number[].
    onChange([...next].map((x) => (Number.isNaN(Number(x)) ? x : Number(x))))
  }
  return (
    <div className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-sm font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      {options.length === 0 ? (
        <p className="text-xs text-muted">No options available.</p>
      ) : (
        <div className={`grid gap-1.5 rounded-xl border-[1.5px] bg-field p-2.5 sm:grid-cols-2 ${error ? 'border-warn' : 'border-line-strong'}`}>
          {options.map((o) => {
            const on = selected.has(String(o.value))
            return (
              <button
                key={String(o.value)}
                type="button"
                disabled={disabled}
                onClick={() => toggle(o.value)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors duration-fast disabled:opacity-50 ${
                  on ? 'border-accent/40 bg-accent-faint' : 'border-line hover:border-accent/30'
                }`}
              >
                <span
                  className={`grid size-4 shrink-0 place-items-center rounded-sm text-2xs text-white ${
                    on ? 'bg-accent' : 'bg-ink-faint'
                  }`}
                  aria-hidden="true"
                >
                  {on ? '✓' : ''}
                </span>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
              </button>
            )
          })}
        </div>
      )}
      <FieldNote error={error} />
    </div>
  )
}

/* --------------------------------------------------------------- helpers */

/** Pull a list out of a wrapper response (data.branches / .departments / …) or a flat array. */
export function unwrapKey(key) {
  return (data) => {
    if (Array.isArray(data)) return data
    if (data && Array.isArray(data[key])) return data[key]
    return []
  }
}
