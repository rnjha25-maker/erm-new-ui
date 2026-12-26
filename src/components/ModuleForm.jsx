import { useMemo, useState } from 'react'
import { useErm } from '../context/ErmContext'
import { scopeDefaults } from '../lib/access'
import { fieldTemplates, randomTemplate } from '../lib/dynamicModule'
import { SCOPE_KEYS_BY_COLLECTION } from '../lib/modules'
import Badge from './Badge'
import Button from './Button'
import FormField from './FormField'
import RepeatingSection from './RepeatingSection'
import SegmentedToggle from './SegmentedToggle'

/**
 * Create/edit form generated from a module schema.
 *
 * Four behaviours carry most of the weight:
 *
 *   Scope pinning   fields the session can't choose (a Department Head's
 *                   `departmentId`) are dropped from the form and shown as a
 *                   fixed value, so a new row always lands inside scope.
 *
 *   Relation chains a field can declare `filterBy`, which narrows its options
 *                   to another field's current value — picking a company
 *                   narrows the location list, and changing the company clears
 *                   a location that no longer belongs to it.
 *
 *   Conditionals    BRD §5.4 "Acceptance Rationale — required if strategy =
 *                   Accept" and friends, expressed as `requiredWhen` on the
 *                   field and enforced at submit.
 *
 *   Length rules    the BRD states minimums as often as maximums ("Risk
 *                   Description — min 50 chars"), so both are validated.
 */
export default function ModuleForm({ module, record, onSubmit, onCancel }) {
  const { session, db, all, scoped, visibleRoles, can, label } = useErm()

  const pinned = useMemo(
    () => scopeDefaults(session, module.scopeKeys),
    [session, module.scopeKeys],
  )

  const [values, setValues] = useState(() => {
    const initial = {}

    for (const field of module.fields) {
      const fallback = ARRAY_TYPES.has(field.type)
        ? []
        : field.type === 'toggle'
          ? (field.default ?? false)
          : (field.default ?? '')

      initial[field.key] = record ? (record[field.key] ?? fallback) : fallback
    }

    // Pinned scope values win over both, including when editing.
    return { ...initial, ...pinned }
  })

  const [errors, setErrors] = useState({})

  // Qualitative / Quantitative mode, only for categories that declare a
  // `modeToggle`. Restores the saved mode when editing; defaults Qualitative.
  const [mode, setMode] = useState(() => {
    if (!module.modeToggle) return 'Qualitative'
    return record?.[module.modeToggle.modeKey] || 'Qualitative'
  })
  const isQualitative = mode === 'Qualitative'

  // Ready-made dummy templates for this category (dynamic categories only).
  // Picking one fills the whole form, so a demo need not re-type the same data.
  const templates = useMemo(() => fieldTemplates(module, db), [module, db])

  /** Fill every field from a chosen template, syncing the Qual/Quant mode. */
  function applyTemplate(templateId) {
    // 🎲 Random — a fresh schema-valid value set each time.
    const tpl =
      templateId === '__random'
        ? { values: randomTemplate(module, db) }
        : templates.find((t) => t.id === templateId)
    if (!tpl) return
    setErrors({})
    // Start from empty defaults, overlay the template, keep pinned scope.
    const next = {}
    for (const field of module.fields) {
      next[field.key] = ARRAY_TYPES.has(field.type)
        ? []
        : field.type === 'toggle'
          ? (field.default ?? false)
          : (field.default ?? '')
    }
    for (const [k, v] of Object.entries(tpl.values)) next[k] = v
    setValues({ ...next, ...pinned })
    if (module.modeToggle) {
      setMode(tpl.values[module.modeToggle.modeKey] || 'Qualitative')
    }
  }

  /** Options for a select, multiselect or relation field. */
  function optionsFor(field) {
    // Options derived from another collection at render time — used by the
    // downstream ERM categories so Risk Title lists the real risks and Sub
    // Risk lists the chosen risk's own sub-risks.
    if (field.deriveOptionsFrom) {
      const d = field.deriveOptionsFrom
      const list = SCOPE_KEYS_BY_COLLECTION[d.collection]
        ? scoped(d.collection, SCOPE_KEYS_BY_COLLECTION[d.collection])
        : all(d.collection)

      // Sub Risk: read the array off the record whose match field equals the
      // currently selected value of the match form key (the Risk Title).
      if (d.arrayField) {
        const against = values[d.matchFormKey]
        const rec = against
          ? list.find((row) => row[d.matchField] === against)
          : null
        const arr = Array.isArray(rec?.[d.arrayField]) ? rec[d.arrayField] : []
        // De-dupe, drop blanks.
        const seen = new Set()
        const opts = []
        for (const v of arr) {
          const val = String(v ?? '').trim()
          if (!val || seen.has(val)) continue
          seen.add(val)
          opts.push({ value: val, label: val })
        }
        return opts
      }

      // Risk Title: distinct values of valueField across the collection.
      const seen = new Set()
      const opts = []
      for (const row of list) {
        const val = String(row[d.valueField] ?? '').trim()
        if (!val || seen.has(val)) continue
        seen.add(val)
        opts.push({ value: val, label: val })
      }
      if (field.allowEmpty) opts.unshift({ value: '', label: field.allowEmpty })
      else if (!record && !values[field.key]) {
        opts.unshift({
          value: '',
          label: opts.length === 0 ? '— no risks yet —' : '— select risk —',
        })
      }
      return opts
    }

    if (field.type === 'select' || field.type === 'scale') {
      if (!field.options) return null
      return field.options.map((option) => ({ value: option, label: option }))
    }

    // A multiselect is either a fixed option list or a relation.
    if (field.type === 'multiselect' && field.options) {
      return field.options.map((option) => ({ value: option, label: option }))
    }

    if (field.type !== 'relation' && field.type !== 'multiselect') return null

    const rel = field.relation
    if (!rel) return null

    const valueKey = rel.valueKey ?? 'id'
    const labelKey = rel.labelKey

    // Roles are capped at the session's own level so the form can't be used
    // to assign something more privileged than the assigner holds.
    let list =
      rel.collection === 'roles' && rel.assignableOnly
        ? visibleRoles
        : SCOPE_KEYS_BY_COLLECTION[rel.collection]
          ? scoped(rel.collection, SCOPE_KEYS_BY_COLLECTION[rel.collection])
          : all(rel.collection)

    if (rel.filterBy) {
      const against = values[rel.filterBy.formKey]
      list = against ? list.filter((row) => row[rel.filterBy.field] === against) : []
    }

    // A relation to its own collection must not offer the record itself —
    // a risk can't be related to itself, a department can't report to itself.
    if (rel.collection === module.collection && record) {
      list = list.filter((row) => row.id !== record.id)
    }

    const options = list.map((row) => ({
      value: row[valueKey],
      label: labelKey
        ? (row[labelKey] ?? row.name ?? row[valueKey])
        : (row.name ?? row.label ?? row.title ?? row[valueKey]),
    }))

    // Chip groups have no concept of an empty choice — you just select none.
    if (field.type === 'multiselect') return options

    if (field.allowEmpty) options.unshift({ value: '', label: field.allowEmpty })
    else if (!record && !values[field.key]) {
      options.unshift({
        value: '',
        label:
          list.length === 0
            ? '— nothing available —'
            : `— select ${field.label.toLowerCase()} —`,
      })
    }

    return options
  }

  function handleChange(field, value) {
    setValues((current) => {
      const next = { ...current, [field.key]: value }

      // Anything filtered by this field may now hold an invalid value.
      for (const other of module.fields) {
        if (other.relation?.filterBy?.formKey !== field.key) continue
        next[other.key] = ARRAY_TYPES.has(other.type) ? [] : ''
      }

      // A derived field (e.g. Sub Risk) whose source match key is this field
      // must be cleared — its old values belonged to the previous risk.
      for (const other of module.fields) {
        if (other.deriveOptionsFrom?.matchFormKey !== field.key) continue
        next[other.key] = ARRAY_TYPES.has(other.type) ? [] : ''
      }

      return next
    })

    setErrors((current) => ({ ...current, [field.key]: undefined }))
  }

  /** BRD `requiredWhen` — a field that only becomes mandatory conditionally. */
  function isRequired(field) {
    if (field.required) return true

    const rule = field.requiredWhen
    if (!rule) return false

    const against = values[rule.field]
    if ('equals' in rule) return against === rule.equals
    if ('notEquals' in rule) return Boolean(against) && against !== rule.notEquals

    return false
  }

  function handleSubmit(event) {
    event.preventDefault()

    const found = {}

    for (const field of visibleFields) {
      const value = values[field.key]

      if (field.type === 'auto') continue

      const empty = ARRAY_TYPES.has(field.type)
        ? (value ?? []).length === 0
        : field.type === 'toggle'
          ? false
          : !String(value ?? '').trim()

      if (isRequired(field) && empty) {
        found[field.key] = `${field.label} is required.`
        continue
      }

      if (empty) continue

      const text = String(value ?? '')

      if (field.minLength && text.trim().length < field.minLength) {
        found[field.key] =
          `${field.label} needs at least ${field.minLength} characters (currently ${text.trim().length}).`
      } else if (field.maxLength && text.length > field.maxLength) {
        found[field.key] = `${field.label} must be ${field.maxLength} characters or fewer.`
      } else if (field.type === 'daterange') {
        const [from, to] = text.split('|')
        if (!from || !to) found[field.key] = `${field.label} needs both a start and an end date.`
        else if (from > to) found[field.key] = 'The start date must come before the end date.'
      } else if (field.type === 'percent') {
        const n = Number(text)
        if (Number.isNaN(n) || n < 0 || n > 100) found[field.key] = 'Enter a value between 0 and 100.'
      }
    }

    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    // Carry the Qualitative/Quantitative mode, and in Qualitative mode blank
    // the hidden monetary fields so a mode-switch doesn't persist stale values.
    const payload = { ...values }
    if (module.modeToggle) {
      payload[module.modeToggle.modeKey] = mode
      if (isQualitative) {
        for (const field of module.fields) {
          if (field.quantitativeOnly) {
            payload[field.key] = ARRAY_TYPES.has(field.type) ? [] : ''
          }
        }
      }
    }

    onSubmit(payload)
  }

  // Pinned scope fields are hidden, and a field can require its own
  // permission (assigning a role is a separate right from editing a user).
  // In Qualitative mode the monetary (quantitativeOnly) fields are hidden.
  const visibleFields = module.fields.filter(
    (field) =>
      !(field.key in pinned) &&
      (!field.permission || can(field.permission)) &&
      !(field.quantitativeOnly && isQualitative),
  )

  const pinnedFields = module.fields.filter((field) => field.key in pinned)

  return (
    <form id={`${module.id}-form`} onSubmit={handleSubmit} noValidate>
      {!record && templates.length > 0 && (
        <div className="mb-4.5 flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent-faint px-4 py-3">
          <div className="min-w-0">
            <p className="font-head text-sm font-semibold">Quick fill from a template</p>
            <p className="text-2xs text-muted">
              Pick a sample to auto-fill every field, then tweak as needed.
            </p>
          </div>
          <select
            aria-label="Fill from template"
            defaultValue=""
            onChange={(e) => {
              applyTemplate(e.target.value)
              e.target.value = ''
            }}
            className="shrink-0 rounded-lg border-[1.5px] border-line-strong bg-field px-3 py-1.5 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
          >
            <option value="" disabled>
              Choose a template…
            </option>
            <option value="__random">🎲 Random sample</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {module.modeToggle && (
        <div className="mb-4.5 flex items-center justify-between gap-3 rounded-2xl border border-line bg-sheen px-4 py-3">
          <div className="min-w-0">
            <p className="font-head text-sm font-semibold">{module.modeToggle.label}</p>
            <p className="text-2xs text-muted">
              {isQualitative
                ? 'Qualitative — ratings only'
                : 'Quantitative — adds monetary / loss-expectancy fields'}
            </p>
          </div>
          <SegmentedToggle
            label={module.modeToggle.label}
            value={mode}
            onChange={setMode}
            options={[
              { id: 'Qualitative', label: 'Qualitative' },
              { id: 'Quantitative', label: 'Quantitative' },
            ]}
          />
        </div>
      )}

      {pinnedFields.length > 0 && (
        <div className="mb-4.5 rounded-2xl border border-line bg-sheen px-4 py-3">
          <p className="font-head mb-2 text-2xs font-semibold tracking-wide text-muted">
            FIXED BY YOUR SCOPE
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {pinnedFields.map((field) => (
              <span key={field.key} className="flex items-center gap-1.5 text-xs text-muted">
                {field.label}:
                <Badge tone="info">
                  {field.relation
                    ? label(field.relation.collection, pinned[field.key])
                    : String(pinned[field.key])}
                </Badge>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {visibleFields.map((field) =>
          field.type === 'repeating' ? (
            <RepeatingSection
              key={field.key}
              id={`${module.id}-${field.key}`}
              field={field}
              rows={values[field.key] ?? []}
              error={errors[field.key]}
              onChange={(next) => handleChange(field, next)}
            />
          ) : (
            <FormField
              key={field.key}
              id={`${module.id}-${field.key}`}
              label={field.label}
              type={controlType(field)}
              field={field}
              value={values[field.key]}
              onChange={(next) => handleChange(field, next)}
              options={optionsFor(field)}
              required={isRequired(field)}
              hint={field.hint}
              error={errors[field.key]}
              full={field.full || WIDE_TYPES.has(field.type)}
            />
          ),
        )}
      </div>

      {/* Submitting via the footer button outside the form element. */}
      <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" type="submit">
          {record ? 'Save changes' : `Create ${module.singular.toLowerCase()}`}
        </Button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ helpers */

/** Field types whose value is an array rather than a scalar. */
const ARRAY_TYPES = new Set(['multiselect', 'tags', 'file', 'repeating'])

/** Field types that always want the full form width. */
const WIDE_TYPES = new Set(['textarea', 'richtext', 'multiselect', 'tags', 'file', 'daterange'])

/**
 * Schema type to FormField control type.
 *
 * `scale` and `relation` both render as a <select> — they differ only in
 * where their options come from, which `optionsFor` has already resolved.
 */
function controlType(field) {
  if (SELECT_TYPES.has(field.type)) return 'select'
  return field.type ?? 'text'
}

const SELECT_TYPES = new Set(['relation', 'select', 'scale'])
