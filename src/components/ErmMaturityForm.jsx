import { useMemo, useState } from 'react'
import Button from './Button'
import FormField from './FormField'
import {
  MATURITY_PARAMETERS,
  maturityColor,
  maturityLevelFromPercent,
  levelDescription,
  marksForLevel,
  maxMarksFor,
  scoreMaturity,
} from '../lib/ermMaturity'

/**
 * ERM Maturity Assessment — a custom scoring form (not the dynamic field form).
 *
 * Collects assessment-area name, assessor, department scope, four dates, and a
 * 1–5 level per the nine fixed parameters. Shows the overall maturity level and
 * each parameter's level live. On submit it hands the raw selections up; the
 * view builds the maturityRequest[] payload.
 *
 * @param lookups    { departments } option arrays ({ value, label })
 * @param companies  [{ id, name }] company list for the Company Name select
 * @param defaultCompany  { id, name } preselected company (the active scope)
 * @param busy       disables submit while saving
 */
const LEVEL_NUMBERS = [1, 2, 3, 4, 5]

/** Who carried out the evaluation (fixed list). */
const EVALUATION_BY_OPTIONS = [
  'Cross Functional Team (CFT)',
  'Auditor',
  'CRO & Team',
  'Risk owner & Team',
  'Control owner & Team',
].map((v) => ({ value: v, label: v }))

/** Assessment frequency; the value is what the backend stores. */
const FREQUENCY_OPTIONS = [
  { value: '', label: '— select —' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEARLY', label: 'Half Yearly' },
  { value: 'ANNUAL', label: 'Annual' },
]

export default function ErmMaturityForm({
  lookups = {},
  companies = [],
  defaultCompany = null,
  onSubmit,
  onCancel,
  busy = false,
}) {
  // The active scope's company is the fallback when the list is empty or not
  // loaded yet, so the required field is never stuck blank.
  const companyList = useMemo(() => {
    const list = [...companies]
    if (defaultCompany?.name && !list.some((c) => String(c.id) === String(defaultCompany.id))) {
      list.unshift(defaultCompany)
    }
    return list
  }, [companies, defaultCompany])
  const [organisationName, setOrganisationName] = useState(defaultCompany?.name ?? '')
  const [frequency, setFrequency] = useState('')
  const [evaluationBy, setEvaluationBy] = useState('')
  const [groupLevel, setGroupLevel] = useState('') // '' = All Department
  const [dates, setDates] = useState({
    dueDate: '',
    actualDate: '',
    lastAssessmentDate: '',
    nextAssessmentDate: '',
  })
  // Every parameter defaults to level 1.
  const [levels, setLevels] = useState(() =>
    Object.fromEntries(MATURITY_PARAMETERS.map((p) => [p.key, 1])),
  )
  const [error, setError] = useState('')

  const score = useMemo(() => scoreMaturity(levels), [levels])
  const overallColor = maturityColor(score.overallLevel)

  const companyOpts = [
    { value: '', label: '— select —' },
    ...companyList.map((c) => ({ value: c.name, label: c.name })),
  ]
  const deptOpts = [{ value: '', label: 'All Department' }, ...(lookups.departments ?? [])]

  function setLevel(key, value) {
    setLevels((cur) => ({ ...cur, [key]: Number(value) || 1 }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!organisationName.trim() || !String(evaluationBy).trim()) {
      setError('Please fill all required fields')
      return
    }
    setError('')
    const company = companyList.find((c) => c.name === organisationName.trim())
    onSubmit({
      levels,
      organisationName: organisationName.trim(),
      companyId: company?.id ?? defaultCompany?.id ?? 0,
      frequency,
      evaluationBy,
      // "All Department" → [0]; a specific department → [deptId].
      departmentIds: groupLevel ? [Number(groupLevel)] : [0],
      dates,
    })
  }

  return (
    <form id="erm-maturity-form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
        >
          {error}
        </div>
      )}

      {/* Overall score banner */}
      <div
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
        style={{
          backgroundColor: overallColor.bg,
          borderColor: overallColor.border,
          color: overallColor.text,
        }}
      >
        <div>
          <p className="font-head text-sm font-semibold">Overall maturity: {score.overallLevel}</p>
          <p className="text-2xs">
            {score.totalMarks} / {score.totalWeightage} marks ({score.overallPercent}%)
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="maturity-org"
          label="Company Name"
          type="select"
          value={organisationName}
          onChange={setOrganisationName}
          options={companyOpts}
          required
        />
        <FormField
          id="maturity-evalby"
          label="Evaluation By"
          type="select"
          value={evaluationBy}
          onChange={setEvaluationBy}
          options={[{ value: '', label: '— select —' }, ...EVALUATION_BY_OPTIONS]}
          required
        />
        <FormField
          id="maturity-dept"
          label="Department Level"
          type="select"
          value={groupLevel}
          onChange={setGroupLevel}
          options={deptOpts}
        />
        <FormField
          id="maturity-frequency"
          label="ERM Maturity Assessment & Evaluation"
          type="select"
          value={frequency}
          onChange={setFrequency}
          options={FREQUENCY_OPTIONS}
        />
        <FormField
          id="maturity-due"
          label="Due Date"
          type="date"
          value={dates.dueDate}
          onChange={(v) => setDates((d) => ({ ...d, dueDate: v }))}
        />
        <FormField
          id="maturity-actual"
          label="Actual Date"
          type="date"
          value={dates.actualDate}
          onChange={(v) => setDates((d) => ({ ...d, actualDate: v }))}
        />
        <FormField
          id="maturity-last"
          label="Last Assessment Date"
          type="date"
          value={dates.lastAssessmentDate}
          onChange={(v) => setDates((d) => ({ ...d, lastAssessmentDate: v }))}
        />
        <FormField
          id="maturity-next"
          label="Next Assessment Date"
          type="date"
          value={dates.nextAssessmentDate}
          onChange={(v) => setDates((d) => ({ ...d, nextAssessmentDate: v }))}
        />
      </div>
      {/* The nine parameters */}
      <p className="font-head mt-5 mb-2 text-2xs font-semibold tracking-wide text-muted uppercase">
        Assessment parameters
      </p>
      <div className="grid gap-2.5">
        {MATURITY_PARAMETERS.map((p) => {
          const level = levels[p.key]
          const marks = marksForLevel(p, level)
          const max = maxMarksFor(p)
          const paramLevel = maturityLevelFromPercent((marks / max) * 100)
          const c = maturityColor(paramLevel)
          return (
            <div
              key={p.key}
              className="grid items-center gap-2 rounded-xl border border-line bg-sheen px-3 py-2 sm:grid-cols-[minmax(0,1fr)_11.5rem_10.5rem]"
            >
              <div className="min-w-0">
                <span className="block text-sm font-semibold">{p.name}</span>
                {/* What the chosen level means; changes as the level changes. */}
                <span className="mt-0.5 block text-2xs leading-snug text-muted">
                  <span className="font-semibold text-ink">Level {level}:</span>{' '}
                  {levelDescription(p, level)}
                </span>
              </div>
              <select
                aria-label={`${p.name} level`}
                value={level}
                onChange={(e) => setLevel(p.key, e.target.value)}
                className="w-full min-w-0 rounded-lg border-[1.5px] border-line-strong bg-field px-2.5 py-1.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {LEVEL_NUMBERS.map((n) => (
                  <option key={n} value={n}>
                    Level {n} ({marksForLevel(p, n)} marks) — {levelDescription(p, n)}
                  </option>
                ))}
              </select>
              <span
                className="rounded-lg border px-2 py-1 text-center text-2xs font-semibold"
                style={{ backgroundColor: c.bg, borderColor: c.border, color: c.text }}
              >
                {paramLevel} · {marks}/{max}
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save assessment'}
        </Button>
      </div>
    </form>
  )
}
