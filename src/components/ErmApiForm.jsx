import { useEffect, useRef, useState } from 'react'
import Button from './Button'
import FormField from './FormField'
import SegmentedToggle from './SegmentedToggle'
import { applyAutoCalc, isComputedFieldForCategory, norm } from '../lib/ermAutoCalc'
import { isRiskTitleField, isSubRiskField } from '../lib/ermApiAdapter'
import { riskControlStyle } from '../lib/riskBand'

/**
 * Create/edit form for live ERM API records.
 *
 * Unlike ModuleForm (which is bound to ErmContext + the seed db), this renders
 * a schema produced by ermApiAdapter.buildFormSchema from the backend's own
 * field metadata, and submits plain values back. No seed, no context — the
 * parent (ErmApiRecordsView) owns the API save.
 *
 * Auto-calculation (contract §2): on every change the category's calculator
 * recomputes the derived fields (gross/revised impact, risk rating score,
 * residual rating, ALE, control weightage, …). Those fields are shown
 * read-only, and the computed values are also stamped onto the payload at
 * submit so the save is always internally consistent.
 *
 * Risk Title / Sub Risk (contract §2.4, §2.5): on downstream categories the
 * Risk Title renders as a picker fed by `riskDropdown`. Selecting it calls
 * `resolveRisk(id)` to load that risk and auto-fill Sub Risk, Risk Owner and
 * Department/Function. The Sub Risk field is then read-only (it belongs to the
 * chosen risk).
 *
 * Risk Assessment mode (§2.1): when `hasMode` is set, a Qualitative /
 * Quantitative segmented toggle is shown. Switching rebuilds the schema via
 * `buildSchema(mode)` (impacts flip dropdown↔number, monetary fields show /
 * hide) and re-runs the calculators for that mode.
 *
 * @param schema        field schema: [{ key, label, type, required, options, full, allowEmpty }]
 * @param record        initial values keyed by field.key, or null for a new record
 * @param categoryName  selects which §2 calculator runs (Assessment/Review/Treatment/Control)
 * @param riskDropdown  [{ id, title }] for the Risk Title picker (downstream only), or null
 * @param resolveRisk   async (riskId) => autofill map; called when Risk Title changes
 * @param hasMode       true when this category has the Qual/Quant mode toggle
 * @param buildSchema   (mode) => schema — rebuilds the schema for a mode
 * @param busy          disables the submit button while a save is in flight
 */
export default function ErmApiForm({
  schema: schemaProp,
  record,
  categoryName,
  riskDropdown = null,
  resolveRisk = null,
  hasMode = false,
  modeKey = 'riskAnalysisType',
  modeLabel = 'Assessment Type',
  hasFrequency = false,
  buildSchema = null,
  onEvidenceFile = null,
  initialAutofill = null,
  onSubmit,
  onCancel,
  busy = false,
}) {
  const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024 // 10 MiB
  const [evidenceName, setEvidenceName] = useState('')
  const [evidenceError, setEvidenceError] = useState('')

  function pickEvidence(fileList) {
    const file = fileList?.[0]
    if (!file) {
      setEvidenceName('')
      setEvidenceError('')
      onEvidenceFile?.(null)
      return
    }
    if (file.size > MAX_EVIDENCE_BYTES) {
      setEvidenceError('File exceeds the 10 MiB limit.')
      onEvidenceFile?.(null)
      return
    }
    setEvidenceError('')
    setEvidenceName(`${file.name} (${Math.ceil(file.size / 1024)} KB)`)
    onEvidenceFile?.(file)
  }
  const hasRiskPicker = Array.isArray(riskDropdown) && typeof resolveRisk === 'function'

  // Qual/Quant mode — default Qualitative (restored from the record on edit).
  // modeKey is riskAnalysisType (assessment) or reviewType (review).
  const [mode, setMode] = useState(() => {
    const saved = record ? (record[modeKey] ?? record.riskAnalysisType ?? record.reviewType) : ''
    return String(saved ?? '').toLowerCase() === 'quantitative' ? 'Quantitative' : 'Qualitative'
  })

  // Monthly/Quarterly frequency view (KRI/KPI) — default Monthly.
  const [frequency, setFrequency] = useState(() => {
    const saved = record ? (record.frequencyType ?? record.reportingFrequency) : ''
    return String(saved ?? '').toLowerCase().includes('quarter') ? 'Quarterly' : 'Monthly'
  })

  // The active schema follows the mode + frequency when a builder is supplied.
  const schema =
    typeof buildSchema === 'function' && (hasMode || hasFrequency)
      ? buildSchema({ mode, frequency })
      : schemaProp

  const [values, setValues] = useState(() => {
    const initial = {}
    for (const field of schemaProp) {
      const fallback =
        field.type === 'tags' || field.type === 'file' ? [] : (field.default ?? '')
      initial[field.key] = record ? (record[field.key] ?? fallback) : fallback
    }
    if (hasMode) initial[modeKey] = mode
    if (hasFrequency) initial.frequencyType = frequency
    // Compute derived fields from the initial values (so edit shows them).
    return applyAutoCalc(initial, schemaProp, categoryName, mode)
  })
  const [errors, setErrors] = useState({})
  // Sub-risk options of the risk picked on a downstream form (value=subRiskId).
  const [subRiskOptions, setSubRiskOptions] = useState([])
  // Guard so the latest-risk auto-select only runs once per form open.
  const autoPickedRef = useRef(false)

  // KRA & KPI: owner/department auto-filled from the most-recent risk. Applied
  // once it resolves, onto whatever form keys match (by normalised name).
  useEffect(() => {
    if (!initialAutofill) return
    setValues((current) => {
      const next = { ...current }
      for (const f of schemaProp) {
        const nk = norm(f.key)
        const nl = norm(f.label)
        for (const [ak, av] of Object.entries(initialAutofill)) {
          if ((norm(ak) === nk || norm(ak) === nl) && av !== '' && av != null) {
            next[f.key] = av
          }
        }
      }
      // Also carry riskId through for the payload.
      if (initialAutofill.riskId) next.riskId = initialAutofill.riskId
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAutofill])

  /** Switch Qualitative ↔ Quantitative: restamp mode, recompute, clear ALE. */
  function changeMode(nextMode) {
    setMode(nextMode)
    setValues((current) => {
      const next = { ...current, [modeKey]: nextMode }
      const sch = buildSchema ? buildSchema({ mode: nextMode, frequency }) : schemaProp
      return applyAutoCalc(next, sch, categoryName, nextMode)
    })
  }

  /** Switch Monthly ↔ Quarterly on a KRI/KPI form. */
  function changeFrequency(nextFreq) {
    setFrequency(nextFreq)
    setValues((current) => ({ ...current, frequencyType: nextFreq }))
  }

  function handleChange(field, value) {
    setValues((current) => {
      const next = { ...current, [field.key]: value }
      return applyAutoCalc(next, schema, categoryName, mode)
    })
    setErrors((current) => ({ ...current, [field.key]: undefined }))

    // Risk Title changed on a downstream form → load the risk and auto-fill
    // Sub Risk, Risk Owner and Department from it (contract §2.5).
    if (hasRiskPicker && isRiskTitleField(field)) {
      const picked = (riskDropdown ?? []).find((r) => r.title === value || String(r.id) === value)
      if (picked) {
        resolveRisk(picked.id).then((autofill) => {
          if (!autofill) return
          // Sub-risk options of the chosen risk (value = subRiskId).
          const subOpts = autofill.__subRiskOptions ?? []
          setSubRiskOptions(subOpts)
          const seed = autofill.__seed ?? null
          // The risk's actual sub-risk ids — a valid fallback for riskSubIds
          // if the user doesn't explicitly pick one.
          const cachedSubIds = subOpts
            .map((o) => parseInt(o.value, 10))
            .filter((n) => Number.isFinite(n) && n > 0)
          setValues((current) => {
            const next = { ...current }
            // Keep the Risk Title picker showing the chosen risk (its id is the
            // option value), and carry the id for the payload.
            next[field.key] = String(picked.id)
            next.__cachedSubRiskIds = cachedSubIds
            for (const f of schema) {
              if (f.key === field.key) continue // don't overwrite the picker itself
              const nk = norm(f.key)
              const nl = norm(f.label)
              // Sub Risk on a downstream form is chosen by id — populate the
              // dropdown OPTIONS from the picked risk but leave it unselected
              // so the user chooses (no pre-selected value).
              if (isSubRiskField(f)) {
                next[f.key] = ''
                continue
              }
              const v = autofill[nk] ?? autofill[nl]
              if (v === undefined || v === '') continue
              // Carry-forward only fills a field the user left EMPTY —
              // it never overwrites what they typed.
              const cur = next[f.key]
              const isEmpty = Array.isArray(cur) ? cur.length === 0 : !String(cur ?? '').trim()
              if (!isEmpty) continue
              next[f.key] = f.type === 'tags' ? toArray(v) : Array.isArray(v) ? v.join(', ') : v
            }
            // Always carry the resolved riskId (and title) for the payload.
            next.riskId = picked.id
            if (autofill.risktitle) next.risktitle = autofill.risktitle

            // Recompute the review's own scores from the filled Revised fields.
            let computed = applyAutoCalc(next, schema, categoryName, mode)

            // Fallback seed: if a computed field still has no value, seed it
            // from the assessment's gross/rating (review prefill fallback).
            if (seed) {
              for (const f of schema) {
                const nk = norm(f.key)
                if (seed[nk] != null && seed[nk] !== '') {
                  const cv = computed[f.key]
                  const empty = cv === '' || cv == null
                  if (empty) computed = { ...computed, [f.key]: seed[nk] }
                }
              }
            }
            return computed
          })
        })
      }
    }
  }

  // Auto-select the LATEST risk on a fresh downstream form. The dropdown is
  // newest-first, so riskDropdown[0] is the latest; selecting it fires the
  // same autofill as a manual pick (sub-risks, owner, department / review
  // carry-forward). Runs once, only when creating (no record).
  useEffect(() => {
    if (!hasRiskPicker || record || autoPickedRef.current) return
    const list = riskDropdown ?? []
    if (list.length === 0) return
    const titleField = schema.find((f) => isRiskTitleField(f))
    if (!titleField) return
    autoPickedRef.current = true
    handleChange(titleField, String(list[0].id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasRiskPicker, riskDropdown, record])

  function optionsFor(field) {
    if (field.type !== 'select') return null
    const opts = (field.options ?? []).map((o) =>
      typeof o === 'string' ? { value: o, label: o } : o,
    )
    // A saved value may not be in the preset list (free-text backends like the
    // KRA & KPI indicators). Inject it so the select can actually DISPLAY the
    // current value instead of falling back to the empty placeholder.
    const cur = values[field.key]
    if (cur != null && cur !== '' && !Array.isArray(cur)) {
      const curStr = String(cur)
      if (!opts.some((o) => String(o.value) === curStr)) {
        opts.push({ value: curStr, label: curStr })
      }
    }
    if (field.allowEmpty) opts.unshift({ value: '', label: field.allowEmpty })
    return opts
  }

  /** A field is computed (read-only) when the rules own its value for THIS
   *  category (control weightage/status are editable on Control). */
  function isComputed(field) {
    return (
      isComputedFieldForCategory(field.key, categoryName) ||
      isComputedFieldForCategory(field.label, categoryName)
    )
  }

  /** On a downstream form the Risk Title is a picker fed by the dropdown. */
  function isRiskPickerField(field) {
    return hasRiskPicker && isRiskTitleField(field)
  }

  /** Sub Risk is derived from the chosen risk → read-only on downstream forms. */
  function isDerivedSubRisk(field) {
    return hasRiskPicker && isSubRiskField(field)
  }

  function handleSubmit(event) {
    event.preventDefault()
    const found = {}

    for (const field of schema) {
      if (isComputed(field)) continue // never block on a derived field
      if (field.evidence) continue // evidence uploads after save, not required here
      const value = values[field.key]
      const empty =
        field.type === 'tags' || field.type === 'file'
          ? (value ?? []).length === 0
          : !String(value ?? '').trim()

      if (field.required && empty) found[field.key] = `${field.label} is required.`
    }

    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    // Final recompute so the payload carries consistent derived values, and
    // stamp the mode so the backend receives riskAnalysisType.
    const finalValues = applyAutoCalc(values, schema, categoryName, mode)
    if (hasMode) finalValues[modeKey] = mode
    if (hasFrequency) finalValues.frequencyType = frequency
    onSubmit(finalValues)
  }

  return (
    <form id="erm-api-form" onSubmit={handleSubmit} noValidate>
      {hasMode && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-sheen px-4 py-3">
          <div className="min-w-0">
            <p className="font-head text-sm font-semibold">{modeLabel}</p>
            <p className="text-2xs text-muted">
              {mode === 'Qualitative'
                ? 'Qualitative — ratings only.'
                : 'Quantitative — adds monetary / loss-expectancy fields.'}
            </p>
          </div>
          <SegmentedToggle
            label={modeLabel}
            value={mode}
            onChange={changeMode}
            options={[
              { id: 'Qualitative', label: 'Qualitative' },
              { id: 'Quantitative', label: 'Quantitative' },
            ]}
          />
        </div>
      )}

      {hasFrequency && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-sheen px-4 py-3">
          <div className="min-w-0">
            <p className="font-head text-sm font-semibold">Frequency</p>
            <p className="text-2xs text-muted">
              {frequency === 'Monthly'
                ? 'Monthly — shows January–December period fields.'
                : 'Quarterly — shows Q1–Q4 period fields.'}
            </p>
          </div>
          <SegmentedToggle
            label="Frequency"
            value={frequency}
            onChange={changeFrequency}
            options={[
              { id: 'Monthly', label: 'Monthly' },
              { id: 'Quarterly', label: 'Quarterly' },
            ]}
          />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {schema.map((field) => {
          const computed = isComputed(field)
          const riskPicker = isRiskPickerField(field)
          const derivedSub = isDerivedSubRisk(field)
          const readOnly = computed || derivedSub

          // Supporting Evidence → a real file input (uploaded after save).
          if (field.evidence) {
            return (
              <div key={field.key} className="sm:col-span-2">
                <label className="mb-1.5 flex items-center gap-1 text-sm font-semibold">
                  {field.label}
                  {field.required && <span className="text-warn">*</span>}
                </label>
                <div className="rounded-xl border-[1.5px] border-dashed border-line-strong bg-field px-3.5 py-2.5">
                  <input
                    type="file"
                    onChange={(e) => pickEvidence(e.target.files)}
                    className="w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent-tint file:px-2.5 file:py-1.5 file:text-2xs file:font-semibold file:text-accent"
                  />
                  {evidenceName && (
                    <p className="mt-1.5 text-2xs text-muted">Selected: {evidenceName}</p>
                  )}
                  <p className="mt-1 text-2xs text-muted">
                    One document, up to 10 MiB. Uploaded after the record is saved.
                  </p>
                </div>
                {evidenceError && (
                  <p className="mt-1 text-xs font-semibold text-warn">{evidenceError}</p>
                )}
              </div>
            )
          }

          // Risk Title on a downstream form → a select of live risks. The
          // option VALUE is the risk id (exact, immune to duplicate/whitespace
          // titles); the label is the risk title.
          if (riskPicker) {
            const opts = [
              { value: '', label: '— select risk —' },
              ...(riskDropdown ?? []).map((r) => ({ value: String(r.id), label: r.title })),
            ]
            return (
              <FormField
                key={field.key}
                id={`erm-api-${field.key}`}
                label={field.label}
                type="select"
                field={field}
                value={String(values[field.key] ?? '')}
                onChange={(next) => handleChange(field, next)}
                options={opts}
                required={field.required}
                hint="Pick a risk — its sub-risks and owner fill in automatically"
                error={errors[field.key]}
              />
            )
          }

          // Sub Risk on a downstream form → a select of the chosen risk's
          // sub-risks (value is the subRiskId the backend expects).
          if (derivedSub) {
            const opts = [
              { value: '', label: subRiskOptions.length ? '— select sub risk —' : '— pick a risk first —' },
              ...subRiskOptions.map((o) => ({ value: o.value, label: o.label })),
            ]
            return (
              <FormField
                key={field.key}
                id={`erm-api-${field.key}`}
                label={field.label}
                type="select"
                field={field}
                value={values[field.key]}
                onChange={(next) => handleChange(field, next)}
                options={opts}
                required={field.required}
                hint="From the selected risk"
                error={errors[field.key]}
              />
            )
          }

          // A read-only derived field renders as text; coerce an array value
          // (e.g. the derived Sub Risk names) into a readable comma string.
          const displayValue =
            readOnly && Array.isArray(values[field.key])
              ? values[field.key].join(', ')
              : values[field.key]

          const isFull = field.full || field.type === 'textarea' || field.type === 'file'

          // Colour logic: rating/priority/score fields colour the CONTROL
          // itself (select/input) with the band fill, driven by the linked
          // source so a rating and its score never disagree. Same palette as
          // the records table + dashboard (lib/riskBand). null = no colour.
          const controlStyle = riskControlStyle(field, values)

          const fieldProps = {
            id: `erm-api-${field.key}`,
            label: field.label,
            type: readOnly ? 'text' : field.type === 'select' ? 'select' : (field.type ?? 'text'),
            field,
            value: displayValue,
            onChange: (next) => handleChange(field, next),
            options: readOnly ? null : optionsFor(field),
            required: !readOnly && field.required,
            disabled: readOnly,
            hint: computed
              ? 'Calculated automatically'
              : derivedSub
                ? 'From the selected risk'
                : field.hint,
            error: errors[field.key],
            full: isFull,
            controlStyle,
          }

          return <FormField key={field.key} {...fieldProps} />
        })}
      </div>

      <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : record ? 'Save changes' : 'Create record'}
        </Button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ helpers */

function toArray(value) {
  if (Array.isArray(value)) return value
  if (value === '' || value === null || value === undefined) return []
  return [value]
}
