import { useEffect, useState } from 'react'
import Button from '../../components/Button'
import Panel from '../../components/Panel'
import PageHeading from '../../components/PageHeading'
import ClaudeDots from '../../components/ClaudeDots'
import {
  ApiError,
  branchApi,
  businessUnitApi,
  companyApi,
  departmentApi,
  geographyApi,
  organizationApi,
} from '../../api'
import { PATTERNS } from '../../lib/validation'

/**
 * Org-setup wizard (ERP-style first-time setup) with MULTI-ROW batch add.
 *
 * Walks the hierarchy in order — Company → Branch → Department → Business
 * Segment → Business Vertical — carrying each new id forward to scope the next
 * step. Company is a single record; Branch / Department / Segment / Vertical
 * are repeatable rows (FormArray-style): the shared scope ids sit once at the
 * top and are stamped onto the batch payload at submit, never per row.
 *
 *   orgId → companyId → branchId → departmentId → segmentId
 *
 * Branch rows each carry their own Country → State → City cascade, keyed by
 * row index; removing a middle row re-indexes those per-row option maps so the
 * remaining rows keep their own dropdowns.
 */

const num = (v) => (v === '' || v == null ? 0 : Number(v))
const BRANCH_TYPES = ['HEAD_OFFICE', 'REGIONAL', 'PLANT', 'WAREHOUSE', 'BRANCH']
const STEPS = ['Company', 'Branch', 'Department', 'Segment', 'Vertical']
const BATCH_STEPS = new Set([1, 2, 3, 4]) // every step except Company is multi-row

/** Pull a newly-created id out of whatever field the backend returns it in. */
function extractId(res, keys) {
  const data = res?.data ?? res ?? {}
  for (const k of keys) {
    if (data[k] != null) return Number(data[k])
    if (res?.[k] != null) return Number(res[k])
  }
  for (const wrap of ['branches', 'departments', 'businessSegments', 'businessVerticals']) {
    const row = Array.isArray(data[wrap]) ? data[wrap][0] : null
    if (row) for (const k of keys) if (row[k] != null) return Number(row[k])
  }
  return null
}

/** Empty row per step. */
const emptyRow = (step) => {
  if (step === 1) return { branchName: '', type: BRANCH_TYPES[0], countryId: '', stateId: '', cityId: '', pincode: '', address: '', description: '' }
  if (step === 2) return { departmentName: '', description: '' }
  if (step === 3) return { segmentName: '', segmentCode: '', description: '' }
  if (step === 4) return { verticalName: '', verticalCode: '', description: '' }
  return {}
}

/* ----------------------------------------------------------- field inputs */

function Text({ label, value, onChange, required, full, type = 'text' }) {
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
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
      />
    </label>
  )
}

function Select({ label, value, onChange, options, required, full, disabled }) {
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
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none disabled:opacity-50"
      >
        <option value="">— select —</option>
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/* --------------------------------------------------------------- the view */

export default function OrgSetupWizard() {
  const [step, setStep] = useState(0)
  const [scope, setScope] = useState({
    organizationId: '', organizationName: '',
    companyId: '', companyName: '',
    branchId: '', branchName: '',
    departmentId: '', departmentName: '',
    businessSegmentId: '', segmentName: '',
  })

  const [orgs, setOrgs] = useState([])
  const [countries, setCountries] = useState([])
  // Business segments of the current department, for the Vertical step.
  const [segmentOptions, setSegmentOptions] = useState([])

  // Company is a single form; every other step is a list of rows.
  const [company, setCompany] = useState({ companyName: '', companySite: '', countryId: '', stateId: '', cityId: '', pincode: '', address: '' })
  const [companyGeo, setCompanyGeo] = useState({ states: [], cities: [] })
  const [rows, setRows] = useState([emptyRow(1)])

  // Per-ROW geography for Branch rows (keyed by row index).
  const [stateOptionsMap, setStateOptionsMap] = useState({})
  const [cityOptionsMap, setCityOptionsMap] = useState({})

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  /* -------------------------------------------------- organizations once */

  useEffect(() => {
    organizationApi
      .getAllOrganizations()
      .then((d) => {
        const list = (Array.isArray(d) ? d : d?.organizations ?? []).map((o) => ({
          value: o.organizationId ?? o.id,
          label: o.name ?? o.organizationName ?? '—',
        }))
        setOrgs(list)
        if (list.length) {
          const latest = list.reduce((b, r) => (Number(r.value) > Number(b.value) ? r : b), list[0])
          setScope((s) => ({ ...s, organizationId: String(latest.value), organizationName: latest.label }))
        }
      })
      .catch(() => setOrgs([]))
    geographyApi.getAllCountries().then((d) => setCountries(Array.isArray(d) ? d : [])).catch(() => setCountries([]))
  }, [])

  // Vertical step: let the user choose WHICH business segment the verticals
  // belong to. Lists the segments of the department carried from step 3 and
  // defaults to the one just created (or the newest), instead of silently
  // using only the first segment of the batch.
  useEffect(() => {
    if (step !== 4 || !num(scope.departmentId)) {
      setSegmentOptions([])
      return undefined
    }
    let cancelled = false
    businessUnitApi
      .getBizSegmentsByDepartment(scope.departmentId)
      .then((d) => {
        if (cancelled) return
        const list = (Array.isArray(d) ? d : d?.businessSegments ?? []).map((g) => ({
          value: g.businessSegmentId,
          label: g.segmentName ?? g.businessSegmentName ?? '—',
        }))
        setSegmentOptions(list)
        setScope((s) => {
          if (!list.length || list.some((o) => String(o.value) === String(s.businessSegmentId))) return s
          const latest = list.reduce((b, r) => (Number(r.value) > Number(b.value) ? r : b), list[0])
          return { ...s, businessSegmentId: String(latest.value), segmentName: latest.label }
        })
      })
      .catch(() => {
        if (!cancelled) setSegmentOptions([])
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, scope.departmentId])

  // Reset per-step state on step change.
  useEffect(() => {
    setError(null)
    if (step === 0) {
      setCompany({ companyName: '', companySite: '', countryId: '', stateId: '', cityId: '', pincode: '', address: '' })
      setCompanyGeo({ states: [], cities: [] })
    } else {
      setRows([emptyRow(step)])
      setStateOptionsMap({})
      setCityOptionsMap({})
    }
  }, [step])

  const geoOpts = (list, labelKey) => (list ?? []).map((x) => ({ value: x.id, label: x[labelKey] }))

  /* ---------------------------------------------- company geography cascade */

  const onCompanyCountry = (v) => {
    setCompany((c) => ({ ...c, countryId: v, stateId: '', cityId: '' }))
    setCompanyGeo({ states: [], cities: [] })
    if (v) geographyApi.getStatesByCountryId(v).then((d) => setCompanyGeo((g) => ({ ...g, states: Array.isArray(d) ? d : [] }))).catch(() => {})
  }
  const onCompanyState = (v) => {
    setCompany((c) => ({ ...c, stateId: v, cityId: '' }))
    setCompanyGeo((g) => ({ ...g, cities: [] }))
    if (v) geographyApi.getCitiesByStateId(v).then((d) => setCompanyGeo((g) => ({ ...g, cities: Array.isArray(d) ? d : [] }))).catch(() => {})
  }

  /* -------------------------------------- rows: add / remove / patch / cascade */

  const patchRow = (i, patch) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  const addRow = () => setRows((rs) => [...rs, emptyRow(step)])

  const removeRow = (index) => {
    setRows((rs) => (rs.length > 1 ? rs.filter((_, i) => i !== index) : rs))
    // Branch: re-index the per-row option maps so rows below the removed one
    // keep the right state/city lists (the classic FormArray-remove bug).
    if (step === 1) {
      setStateOptionsMap((m) => reindexAfterRemove(m, index))
      setCityOptionsMap((m) => reindexAfterRemove(m, index))
    }
  }

  // Branch per-row cascade: only touch THIS row's children + option maps.
  const onRowCountry = (i, v) => {
    patchRow(i, { countryId: v, stateId: '', cityId: '' })
    setStateOptionsMap((m) => ({ ...m, [i]: [] }))
    setCityOptionsMap((m) => ({ ...m, [i]: [] }))
    if (v) {
      geographyApi
        .getStatesByCountryId(v)
        .then((d) => setStateOptionsMap((m) => ({ ...m, [i]: Array.isArray(d) ? d : [] })))
        .catch(() => {})
    }
  }
  const onRowState = (i, v) => {
    patchRow(i, { stateId: v, cityId: '' })
    setCityOptionsMap((m) => ({ ...m, [i]: [] }))
    if (v) {
      geographyApi
        .getCitiesByStateId(v)
        .then((d) => setCityOptionsMap((m) => ({ ...m, [i]: Array.isArray(d) ? d : [] })))
        .catch(() => {})
    }
  }

  /* ----------------------------------------------- validation + save */

  const pin = (v) => PATTERNS.pincode6.test(String(v ?? '').trim())

  function validateRows() {
    if (step === 1) {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i]
        if (!String(r.branchName).trim()) return `Branch ${i + 1}: name is required.`
        if (!r.type) return `Branch ${i + 1}: type is required.`
        if (!r.countryId || !r.stateId || !r.cityId) return `Branch ${i + 1}: country, state and city are required.`
        if (!pin(r.pincode)) return `Branch ${i + 1}: pin code must be 6 digits.`
      }
    }
    if (step === 2) {
      for (let i = 0; i < rows.length; i++) if (!String(rows[i].departmentName).trim()) return `Department ${i + 1}: name is required.`
    }
    if (step === 3) {
      for (let i = 0; i < rows.length; i++) {
        if (!String(rows[i].segmentName).trim()) return `Segment ${i + 1}: name is required.`
        if (!String(rows[i].segmentCode).trim()) return `Segment ${i + 1}: code is required.`
      }
    }
    if (step === 4) {
      if (!num(scope.businessSegmentId)) return 'Select a business segment for these verticals.'
      for (let i = 0; i < rows.length; i++) {
        if (!String(rows[i].verticalName).trim()) return `Vertical ${i + 1}: name is required.`
        if (!String(rows[i].verticalCode).trim()) return `Vertical ${i + 1}: code is required.`
      }
    }
    return null
  }

  async function saveCompany() {
    if (String(company.companyName).trim().length < 2) return 'Company name must be at least 2 characters.'
    if (!String(company.companySite).trim()) return 'Company site is required.'
    if (!company.countryId || !company.stateId || !company.cityId) return 'Country, state and city are required.'
    if (!pin(company.pincode)) return 'Pin code must be exactly 6 digits.'
    const res = await companyApi.createCompanyOrg({
      companyId: 0,
      organizationId: num(scope.organizationId),
      companyName: company.companyName.trim(),
      companySite: String(company.companySite).trim(),
      countryId: num(company.countryId),
      stateId: num(company.stateId),
      cityId: num(company.cityId),
      pincode: String(company.pincode).trim(),
      address: company.address || '',
      companyLogoImageUrl: '',
    })
    const id = extractId(res, ['companyId', 'id'])
    if (!id) return 'Company saved, but no id was returned — cannot continue the wizard.'
    setScope((s) => ({ ...s, companyId: String(id), companyName: company.companyName.trim() }))
    return null
  }

  async function saveBranches() {
    const res = await branchApi.createBranchOrg({
      organizationId: num(scope.organizationId),
      companyId: num(scope.companyId),
      branches: rows.map((r) => ({
        branchId: 0,
        branchName: r.branchName.trim(),
        type: r.type,
        countryId: num(r.countryId),
        stateId: num(r.stateId),
        cityId: num(r.cityId),
        pincode: String(r.pincode).trim(),
        address: (r.address || '').trim(),
        description: (r.description || '').trim(),
        departmentIds: [],
      })),
    })
    const id = extractId(res, ['branchId', 'id'])
    if (id) setScope((s) => ({ ...s, branchId: String(id), branchName: rows[0].branchName.trim() }))
    return null
  }

  async function saveDepartments() {
    const res = await departmentApi.createDepartmentOrg({
      organizationId: num(scope.organizationId),
      companyId: num(scope.companyId),
      branchId: num(scope.branchId),
      departments: rows.map((r) => ({
        departmentId: 0,
        departmentName: r.departmentName.trim(),
        description: (r.description || '').trim(),
      })),
    })
    const id = extractId(res, ['departmentId', 'id'])
    if (id) setScope((s) => ({ ...s, departmentId: String(id), departmentName: rows[0].departmentName.trim() }))
    return null
  }

  async function saveSegments() {
    const res = await businessUnitApi.createBizSegment({
      organizationId: num(scope.organizationId),
      companyId: num(scope.companyId),
      branchId: num(scope.branchId),
      departmentId: num(scope.departmentId),
      businessSegments: rows.map((r) => ({
        businessSegmentId: 0,
        segmentName: r.segmentName.trim(),
        segmentCode: String(r.segmentCode).trim(),
        description: (r.description || '').trim(),
      })),
    })
    const id = extractId(res, ['businessSegmentId', 'id'])
    if (id) setScope((s) => ({ ...s, businessSegmentId: String(id), segmentName: rows[0].segmentName.trim() }))
    return null
  }

  async function saveVerticals() {
    await businessUnitApi.createBizVertical({
      organizationId: num(scope.organizationId),
      companyId: num(scope.companyId),
      branchId: num(scope.branchId),
      departmentId: num(scope.departmentId),
      businessSegmentId: num(scope.businessSegmentId),
      businessVerticals: rows.map((r) => ({
        businessVerticalId: 0,
        verticalName: r.verticalName.trim(),
        verticalCode: String(r.verticalCode).trim(),
        description: (r.description || '').trim(),
      })),
    })
    return null
  }

  const SAVERS = [saveCompany, saveBranches, saveDepartments, saveSegments, saveVerticals]

  async function handleNext() {
    setError(null)
    if (step === 0 && !num(scope.organizationId)) {
      setError('Select an organization first.')
      return
    }
    if (BATCH_STEPS.has(step)) {
      const msg = validateRows()
      if (msg) {
        setError(msg)
        return
      }
    }
    setSaving(true)
    try {
      const msg = await SAVERS[step]()
      if (msg) {
        setError(msg)
        return
      }
      if (step < STEPS.length - 1) setStep((s) => s + 1)
      else setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function restart() {
    setStep(0)
    setDone(false)
    setError(null)
    setScope((s) => ({
      ...s,
      companyId: '', companyName: '', branchId: '', branchName: '',
      departmentId: '', departmentName: '', businessSegmentId: '', segmentName: '',
    }))
  }

  /* -------------------------------------------------------------- render */

  if (done) {
    return (
      <>
        <PageHeading title="Organization setup">First-time setup wizard.</PageHeading>
        <Panel title="Setup complete" index={1} className="mt-4">
          <p className="text-sm">
            Hierarchy created under <strong>{scope.organizationName}</strong> — company{' '}
            <strong>{scope.companyName}</strong>, with branches, departments, segments and
            verticals.
          </p>
          <div className="mt-4">
            <Button variant="primary" onClick={restart}>Set up another company</Button>
          </div>
        </Panel>
      </>
    )
  }

  const rowLabel = STEPS[step]

  return (
    <>
      <PageHeading title="Organization setup">
        Create the hierarchy in order — Company → Branch → Department → Segment → Vertical. Add as
        many rows as you need at each step; one save sends them all.
      </PageHeading>

      {/* Stepper */}
      <Panel title="Progress" index={0} className="mt-4">
        <ol className="m-0 flex flex-wrap items-center gap-2 p-0">
          {STEPS.map((label, i) => {
            const state = i < step ? 'done' : i === step ? 'current' : 'todo'
            return (
              <li key={label} className="flex items-center gap-2">
                <span
                  className={`font-head grid size-7 shrink-0 place-items-center rounded-full text-2xs font-bold ${
                    state === 'done' ? 'bg-accent text-white' : state === 'current' ? 'border-2 border-accent text-accent' : 'border border-line-strong text-muted'
                  }`}
                >
                  {state === 'done' ? '✓' : i + 1}
                </span>
                <span className={`text-sm ${state === 'current' ? 'font-head font-semibold' : 'text-muted'}`}>{label}</span>
                {i < STEPS.length - 1 && <span className="text-muted" aria-hidden="true">→</span>}
              </li>
            )
          })}
        </ol>
      </Panel>

      {/* Shared scope */}
      <Panel title="Scope" index={1} className="mt-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Organization"
            value={scope.organizationId}
            disabled={step > 0}
            required
            options={orgs}
            onChange={(v) => {
              const o = orgs.find((x) => String(x.value) === v)
              setScope((s) => ({ ...s, organizationId: v, organizationName: o?.label ?? '' }))
            }}
          />
          {scope.companyName && <ScopeChip label="Company" value={scope.companyName} />}
          {scope.branchName && <ScopeChip label="Branch" value={scope.branchName} />}
          {scope.departmentName && <ScopeChip label="Department" value={scope.departmentName} />}
          {step === 4 ? (
            <Select
              label="Business segment"
              required
              value={scope.businessSegmentId}
              options={segmentOptions}
              onChange={(v) => {
                const g = segmentOptions.find((x) => String(x.value) === v)
                setScope((s) => ({ ...s, businessSegmentId: v, segmentName: g?.label ?? '' }))
              }}
            />
          ) : (
            scope.segmentName && <ScopeChip label="Segment" value={scope.segmentName} />
          )}
        </div>
      </Panel>

      {/* Step body */}
      <Panel
        title={`Step ${step + 1} · ${rowLabel}`}
        index={2}
        className="mt-4"
        hint={BATCH_STEPS.has(step) ? `${rows.length} ${rowLabel.toLowerCase()}${rows.length === 1 ? '' : 's'}` : undefined}
      >
        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
            {error}
          </div>
        )}

        {/* Company — single form */}
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Text label="Company name" required value={company.companyName} onChange={(v) => setCompany((c) => ({ ...c, companyName: v }))} />
            <Text label="Company site" required value={company.companySite} onChange={(v) => setCompany((c) => ({ ...c, companySite: v }))} />
            <Select label="Country" required value={company.countryId} options={geoOpts(countries, 'countryName')} onChange={onCompanyCountry} />
            <Select label="State" required disabled={!company.countryId} value={company.stateId} options={geoOpts(companyGeo.states, 'stateName')} onChange={onCompanyState} />
            <Select label="City" required disabled={!company.stateId} value={company.cityId} options={geoOpts(companyGeo.cities, 'cityName')} onChange={(v) => setCompany((c) => ({ ...c, cityId: v }))} />
            <Text label="Pin code" required value={company.pincode} onChange={(v) => setCompany((c) => ({ ...c, pincode: v }))} />
            <Text label="Address" full value={company.address} onChange={(v) => setCompany((c) => ({ ...c, address: v }))} />
          </div>
        )}

        {/* Batch steps — repeatable rows */}
        {BATCH_STEPS.has(step) && (
          <div className="grid gap-4">
            {rows.map((row, i) => (
              <div key={i} className="rounded-2xl border border-line p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-head text-sm font-semibold">{rowLabel} {i + 1}</span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted hover:bg-warn-soft hover:text-warn"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {step === 1 && (
                    <>
                      <Text label="Branch name" required value={row.branchName} onChange={(v) => patchRow(i, { branchName: v })} />
                      <Select label="Type" required value={row.type} options={BRANCH_TYPES.map((t) => ({ value: t, label: t }))} onChange={(v) => patchRow(i, { type: v })} />
                      <Select label="Country" required value={row.countryId} options={geoOpts(countries, 'countryName')} onChange={(v) => onRowCountry(i, v)} />
                      <Select label="State" required disabled={!row.countryId} value={row.stateId} options={geoOpts(stateOptionsMap[i], 'stateName')} onChange={(v) => onRowState(i, v)} />
                      <Select label="City" required disabled={!row.stateId} value={row.cityId} options={geoOpts(cityOptionsMap[i], 'cityName')} onChange={(v) => patchRow(i, { cityId: v })} />
                      <Text label="Pin code" required value={row.pincode} onChange={(v) => patchRow(i, { pincode: v })} />
                      <Text label="Address" full value={row.address} onChange={(v) => patchRow(i, { address: v })} />
                      <Text label="Description" full value={row.description} onChange={(v) => patchRow(i, { description: v })} />
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <Text label="Department name" required full value={row.departmentName} onChange={(v) => patchRow(i, { departmentName: v })} />
                      <Text label="Description" full value={row.description} onChange={(v) => patchRow(i, { description: v })} />
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <Text label="Segment name" required value={row.segmentName} onChange={(v) => patchRow(i, { segmentName: v })} />
                      <Text label="Segment code" required value={row.segmentCode} onChange={(v) => patchRow(i, { segmentCode: v })} />
                      <Text label="Description" full value={row.description} onChange={(v) => patchRow(i, { description: v })} />
                    </>
                  )}
                  {step === 4 && (
                    <>
                      <Text label="Vertical name" required value={row.verticalName} onChange={(v) => patchRow(i, { verticalName: v })} />
                      <Text label="Vertical code" required value={row.verticalCode} onChange={(v) => patchRow(i, { verticalCode: v })} />
                      <Text label="Description" full value={row.description} onChange={(v) => patchRow(i, { description: v })} />
                    </>
                  )}
                </div>
              </div>
            ))}
            <div>
              <Button variant="ghost" onClick={addRow}>+ Add {rowLabel.toLowerCase()}</Button>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || saving}>Back</Button>
          <div className="flex items-center gap-2">
            {saving && <ClaudeDots size={22} />}
            <Button variant="primary" onClick={handleNext} disabled={saving}>
              {saving ? 'Saving…' : step < STEPS.length - 1 ? `Save & next: ${STEPS[step + 1]}` : 'Finish setup'}
            </Button>
          </div>
        </div>
      </Panel>
    </>
  )
}

/* --------------------------------------------------------------- helpers */

/** Re-index a row-index-keyed map after removing `index` (shift the rest down). */
function reindexAfterRemove(map, index) {
  const next = {}
  for (const k of Object.keys(map)) {
    const i = Number(k)
    if (i < index) next[i] = map[i]
    else if (i > index) next[i - 1] = map[i]
    // i === index is dropped
  }
  return next
}

function ScopeChip({ label, value }) {
  return (
    <div className="rounded-xl border border-line bg-sheen px-3 py-2.5">
      <span className="block text-2xs text-muted">{label}</span>
      <span className="font-head block truncate text-sm font-semibold">{value}</span>
    </div>
  )
}
