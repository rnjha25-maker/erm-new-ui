import { useCallback, useEffect, useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import { AlertIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { filterByText } from '../lib/search'
import { organizationApi, geographyApi, ApiError } from '../api'
import { useErm } from '../context/ErmContext'
import { useProfile } from '../hooks/useProfile'
import { isSuperAdminSession } from '../lib/access'
import { PATTERNS, validateValues } from '../lib/validation'

/**
 * Organizations — live, API-backed CRUD (Group Admin surface).
 *
 * Unlike the generic seed-driven ModuleView, this screen talks to the real
 * backend: it lists on mount (GET /org/organization/all), and creates / edits /
 * deletes through the org endpoints, reloading the list after each change.
 *
 * It owns its own loading, error and form state because the live data is
 * async — there is no synchronous `db` to read from here.
 */

const COLUMNS = [
  { key: 'name', label: 'Organization' },
  { key: 'location', label: 'Location' },
  { key: 'plan', label: 'Plan' },
  { key: 'admin', label: 'Primary admin' },
  { key: 'companies', label: 'Companies' },
  { key: 'status', label: 'Status' },
]

function defaultEndDate() {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

const EMPTY_FORM = {
  name: '',
  description: '',
  businessLocation: '',
  pinCode: '',
  countryId: '',
  stateId: '',
  cityId: '',
  planId: '',
  status: 'ACTIVE',
  gstNo: '',
  panNo: '',
  adminFirstName: '',
  adminMiddleName: '',
  adminLastName: '',
  email: '',
  phone: '',
  alternatePhone: '',
  noOfBasicUsers: 0,
  noOfAdvancedUsers: 0,
  adminCount: 2,
  companyCount: 2,
  licenseEndDate: defaultEndDate(),
  gracePeriodDays: 15,
  autoRenew: true,
}

export default function OrganizationView({ query = '' }) {
  // §4.4 org-hierarchy rights gate the write actions. A view-only role (e.g. an
  // Org Admin without HIER_EDIT) sees the list but not New / Edit / Delete;
  // Company Admin gets create + edit but not delete; Group / Super Admin get all.
  const { can, session } = useErm()
  const profile = useProfile()
  const canCreate = can('HIER_CREATE')
  const canEdit = can('HIER_EDIT')
  const canDelete = can('HIER_DELETE')

  // Who sees EVERY tenant's organization:
  //   • the platform Super Admin (always — it's their whole job), or
  //   • a session with no real org of its own (orgId null / 0 / -1).
  // Everyone else (an Org / Company Admin with a real orgId) is scoped to
  // their OWN organization, so this screen is their org, not the directory.
  const rawOrgId = profile?.orgId
  const myOrgId =
    rawOrgId != null && rawOrgId !== '' && Number(rawOrgId) > 0 ? rawOrgId : null
  const seesAllOrgs =
    isSuperAdminSession(session) || profile?.isSuperAdmin || myOrgId == null

  const [orgs, setOrgs] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const [editing, setEditing] = useState(null) // { record } | { record: null } | null
  const [deleting, setDeleting] = useState(null)

  /* --------------------------------------------------------------- load */

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await organizationApi.getAllOrganizations()
      setOrgs(Array.isArray(data) ? data : [])
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load organizations.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = useMemo(() => {
    // Narrow to the user's own org unless they're a platform-wide role.
    const scoped =
      seesAllOrgs || myOrgId == null
        ? orgs
        : orgs.filter((o) => String(o.organizationId ?? o.id) === String(myOrgId))
    return filterByText(scoped, query, [
      'name', 'cityName', 'stateName', 'countryName', 'planName', 'email',
    ])
  }, [orgs, query, seesAllOrgs, myOrgId])

  /* -------------------------------------------------------------- cells */

  function cell(row, column) {
    switch (column.key) {
      case 'name':
        return (
          <span className="min-w-0">
            <span className="font-head block text-base font-semibold">{row.name}</span>
            {row.description && (
              <span className="block max-w-72 truncate text-2xs text-muted">{row.description}</span>
            )}
          </span>
        )
      case 'location': {
        const parts = [row.cityName, row.stateName, row.countryName].filter(Boolean)
        return <span className="text-xs text-muted">{parts.join(', ') || '—'}</span>
      }
      case 'plan':
        return row.planName ? <Badge tone="info">{row.planName}</Badge> : <span className="text-xs text-muted">—</span>
      case 'admin': {
        const name = [row.adminFirstName, row.adminLastName].filter(Boolean).join(' ')
        return (
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{name || '—'}</span>
            {row.email && <span className="block truncate text-2xs text-muted">{row.email}</span>}
          </span>
        )
      }
      case 'companies':
        return <Badge tone="neutral">{row.totalCompanies ?? row.companyCount ?? 0}</Badge>
      case 'status': {
        const active = String(row.status ?? '').toUpperCase() === 'ACTIVE' || row.active
        return <Badge tone={active ? 'accent' : 'warn'}>{active ? 'Active' : (row.status || 'Inactive')}</Badge>
      }
      default:
        return row[column.key] ?? '—'
    }
  }

  /* --------------------------------------------------------- open/close */

  const rowId = (row) => row.organizationId ?? row.id

  /* ----------------------------------------------------------- delete */

  const [deleteError, setDeleteError] = useState(null)
  const [working, setWorking] = useState(false)

  async function handleDelete() {
    setWorking(true)
    setDeleteError(null)
    try {
      await organizationApi.deleteOrganization(rowId(deleting))
      setDeleting(null)
      await load()
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Delete failed.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      <PageHeading title="Organizations">
        Tenants on the platform. Create, edit and remove organizations — live from the ERM backend.
      </PageHeading>

      <Panel
        title="All organizations"
        hint={query ? `Filtered by “${query}”` : loading ? 'Loading…' : `${visible.length} total`}
        bodyClassName="overflow-x-auto"
        index={1}
        action={
          canCreate && (
            <Button variant="primary" Icon={PlusIcon} onClick={() => setEditing({ record: null })}>
              New organization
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
          <EmptyState>Loading organizations…</EmptyState>
        ) : (
          <DataTable
            columns={COLUMNS}
            rows={visible}
            cell={cell}
            rowKey={rowId}
            caption="Organizations"
            empty={orgs.length === 0 ? 'No organizations yet. Create the first one.' : 'No organizations match that search.'}
            actions={
              canEdit || canDelete
                ? (row) => (
                    <>
                      {canEdit && (
                        <Button
                          variant="subtle"
                          size="icon"
                          aria-label={`Edit ${row.name}`}
                          onClick={() => setEditing({ record: row })}
                        >
                          <PencilIcon className="size-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="subtle"
                          size="icon"
                          aria-label={`Delete ${row.name}`}
                          onClick={() => {
                            setDeleteError(null)
                            setDeleting(row)
                          }}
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

      {editing !== null && (
        <OrganizationFormModal
          record={editing.record}
          existingOrgs={orgs}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this organization?"
        name={deleting?.name}
        blocked={deleteError}
        impact={
          deleting && !deleteError
            ? [
                {
                  collection: 'companies',
                  count: deleting.totalCompanies ?? deleting.companyCount ?? 0,
                  label: 'companies under this organization',
                },
              ]
            : []
        }
        onCancel={() => {
          if (!working) setDeleting(null)
        }}
        onConfirm={handleDelete}
      />
    </>
  )
}

/* ========================================================= create / edit */

function OrganizationFormModal({ record, existingOrgs = [], onClose, onSaved }) {
  const isEdit = Boolean(record)

  // A Super Admin must not hit the licence endpoint (the backend 401s it for a
  // platform admin), so org creation skips licence provisioning for them.
  const { session } = useErm()
  const superAdmin = isSuperAdminSession(session)

  const [form, setForm] = useState(() => (record ? fromRecord(record) : { ...EMPTY_FORM }))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  // Geography cascade + plans.
  const [countries, setCountries] = useState([])
  const [states, setStates] = useState([])
  const [cities, setCities] = useState([])
  const [plans, setPlans] = useState([])

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  // Load countries + plans once; states/cities follow the selection.
  useEffect(() => {
    geographyApi.getAllCountries().then((d) => setCountries(d ?? [])).catch(() => setCountries([]))
    organizationApi.getAllPlans().then((d) => setPlans(d ?? [])).catch(() => setPlans([]))
  }, [])

  useEffect(() => {
    if (!form.countryId) {
      setStates([])
      return
    }
    geographyApi.getStatesByCountryId(form.countryId).then((d) => setStates(d ?? [])).catch(() => setStates([]))
  }, [form.countryId])

  useEffect(() => {
    if (!form.stateId) {
      setCities([])
      return
    }
    geographyApi.getCitiesByStateId(form.stateId).then((d) => setCities(d ?? [])).catch(() => setCities([]))
  }, [form.stateId])

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)

    if (!form.name.trim()) {
      setError('Organization name is required.')
      return
    }

    // Full field ruleset — enforced on CREATE only, matching the backend
    // (the edit form is intentionally weaker). Covers name/location lengths,
    // pincode (5-6 digits), GST / PAN patterns, 10-digit phone, email, and the
    // admin/company count bounds.
    if (!isEdit) {
      const { firstError } = validateValues(
        {
          name: { required: true, minLength: 2, maxLength: 100 },
          businessLocation: { required: true, minLength: 3, maxLength: 200 },
          pinCode: { required: true, pattern: PATTERNS.pincode56, patternMessage: 'Pin code must be 5 or 6 digits.' },
          gstNo: { required: true, minLength: 15, maxLength: 15, pattern: PATTERNS.gst, patternMessage: 'GST number is not in the expected format.' },
          panNo: { required: true, minLength: 10, maxLength: 10, pattern: PATTERNS.pan, patternMessage: 'PAN is not in the expected format.' },
          phone: { required: true, pattern: PATTERNS.phone10, patternMessage: 'Phone must be exactly 10 digits.' },
          email: { required: true, email: true, maxLength: 100 },
          adminFirstName: { required: true, minLength: 2, maxLength: 50 },
          adminMiddleName: { minLength: 2, maxLength: 50 },
          adminLastName: { required: true, minLength: 2, maxLength: 50 },
          adminCount: { required: true, min: 1, max: 1000 },
          companyCount: { required: true, min: 1, max: 1000 },
          noOfBasicUsers: { min: 0, max: 10000 },
          noOfAdvancedUsers: { min: 0, max: 10000 },
        },
        form,
        {
          name: 'Organization name', businessLocation: 'Business location', pinCode: 'Pin code',
          gstNo: 'GST number', panNo: 'PAN', phone: 'Phone', email: 'Email',
          adminFirstName: 'Admin first name', adminMiddleName: 'Admin middle name', adminLastName: 'Admin last name',
          adminCount: 'Admin count', companyCount: 'Company count',
          noOfBasicUsers: 'Basic users', noOfAdvancedUsers: 'Advanced users',
        },
      )
      if (firstError) {
        setError(firstError)
        return
      }

      // Duplicate guard (client-side): block a new org that collides with an
      // existing one on name / GST / PAN / email (case-insensitive). The
      // backend also rejects duplicates, but this gives an instant, readable
      // message instead of a cryptic 409. On EDIT the record itself is skipped.
      const dupMsg = findDuplicateOrg(form, existingOrgs, record)
      if (dupMsg) {
        setError(dupMsg)
        return
      }
    }

    // Licence is mandatory for a new organization — validate its inputs BEFORE
    // creating anything, so we never create an org we can't licence. A Super
    // Admin provisions no licence (the endpoint 401s for them), so the licence
    // inputs are not required in that case.
    if (!isEdit && !superAdmin) {
      if (!form.planId) {
        setError('Select a licence plan — an organization cannot be created without a licence.')
        return
      }
      if (!form.licenseEndDate) {
        setError('Set a licence end date — required to create the organization.')
        return
      }
    }

    setSaving(true)
    try {
      const payload = toPayload(form, record)
      if (isEdit) {
        await organizationApi.updateOrganization(payload)
        await onSaved()
        return
      }

      // 1) Create the organization.
      const created = await organizationApi.createOrganization(payload)
      const orgId = created?.organizationId ?? created?.id ?? payload.organizationId
      if (!orgId) {
        setError('Organization was not created (no id returned). Please try again.')
        setSaving(false)
        return
      }

      // 2) Provision its licence. If this fails, ROLL BACK the organization so
      //    the net result is "nothing created" — org + licence are all or nothing.
      //    Skipped entirely for a Super Admin, who must not call the licence
      //    endpoint (it 401s for a platform admin); the org is created as-is.
      if (!superAdmin) {
        const planName =
          plans.find((p) => String(p.planId) === String(form.planId))?.planName ||
          form.planType ||
          'Basic'
        try {
          await organizationApi.createLicense({
            organizationId: Number(orgId),
            planType: planName,
            startDate: new Date().toISOString().slice(0, 10),
            endDate: form.licenseEndDate,
            gracePeriodDays: Number(form.gracePeriodDays) || 15,
            autoRenew: Boolean(form.autoRenew),
          })
        } catch (licErr) {
          // Roll back the just-created org so it isn't left without a licence.
          try {
            await organizationApi.deleteOrganization(orgId)
          } catch {
            /* best-effort rollback; report the licence error regardless */
          }
          setError(
            `Licence could not be created, so the organization was not saved: ${
              licErr instanceof ApiError ? licErr.message : 'unknown error'
            }`,
          )
          setSaving(false)
          return
        }
      }

      await onSaved()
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
      title={isEdit ? 'Edit organization' : 'New organization'}
      description="Lives on the ERM backend — saved changes are immediate."
      onClose={onClose}
      footer={
        <>
          {!isEdit && (
            <Button
              variant="subtle"
              onClick={() => {
                setForm(randomTemplate({ countries, plans }))
                setError(null)
              }}
              className="mr-auto"
            >
              Fill random template
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create organization'}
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
        <Text label="Organization name" value={form.name} onChange={set('name')} required full />
        <Text label="Description" value={form.description} onChange={set('description')} full />
        <Text label="Business location / address" value={form.businessLocation} onChange={set('businessLocation')} required full />

        <Select label="Country" value={form.countryId} onChange={(v) => setForm((f) => ({ ...f, countryId: v, stateId: '', cityId: '' }))}
          options={countries.map((c) => ({ value: c.id, label: c.countryName }))} />
        <Select label="State" value={form.stateId} onChange={(v) => setForm((f) => ({ ...f, stateId: v, cityId: '' }))}
          options={states.map((s) => ({ value: s.id, label: s.stateName ?? s.name }))} disabled={!form.countryId} />
        <Select label="City" value={form.cityId} onChange={set('cityId')}
          options={cities.map((c) => ({ value: c.id, label: c.cityName ?? c.name }))} disabled={!form.stateId} />
        <Text label="Pin code" value={form.pinCode} onChange={set('pinCode')} required />

        <Select label="Plan" value={form.planId} onChange={set('planId')}
          options={plans.map((p) => ({ value: p.planId, label: p.planName }))} />
        <Select label="Status" value={form.status} onChange={set('status')}
          options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />

        <Text label="GST number" value={form.gstNo} onChange={set('gstNo')} required />
        <Text label="PAN number" value={form.panNo} onChange={set('panNo')} required />

        <Text label="Admin first name" value={form.adminFirstName} onChange={set('adminFirstName')} required />
        <Text label="Admin middle name" value={form.adminMiddleName} onChange={set('adminMiddleName')} />
        <Text label="Admin last name" value={form.adminLastName} onChange={set('adminLastName')} required />
        <Text label="Admin email" type="email" value={form.email} onChange={set('email')} required />
        <Text label="Admin phone" value={form.phone} onChange={set('phone')} required />
        <Text label="Alternate phone" value={form.alternatePhone} onChange={set('alternatePhone')} />

        <Text label="Basic users" type="number" value={form.noOfBasicUsers} onChange={set('noOfBasicUsers')} />
        <Text label="Advanced users" type="number" value={form.noOfAdvancedUsers} onChange={set('noOfAdvancedUsers')} />
        <Text label="Admin count" type="number" value={form.adminCount} onChange={set('adminCount')} required />
        <Text label="Company count" type="number" value={form.companyCount} onChange={set('companyCount')} required />

        <Text label="Licence end date" type="date" value={form.licenseEndDate} onChange={set('licenseEndDate')} required />
        <Text label="Grace period (days)" type="number" value={form.gracePeriodDays} onChange={set('gracePeriodDays')} />
      </form>
    </Modal>
  )
}

/* ----------------------------------------------------------- form <-> api */

function fromRecord(r) {
  return {
    name: r.name ?? '',
    description: r.description ?? '',
    businessLocation: r.businessLocation ?? '',
    pinCode: r.pinCode ?? '',
    countryId: r.countryId ?? '',
    stateId: r.stateId ?? '',
    cityId: r.cityId ?? '',
    planId: r.planId ?? '',
    status: r.status ?? 'ACTIVE',
    gstNo: r.gstNo ?? '',
    panNo: r.panNo ?? '',
    adminFirstName: r.adminFirstName ?? '',
    adminMiddleName: r.adminMiddleName ?? '',
    adminLastName: r.adminLastName ?? '',
    email: r.email ?? '',
    phone: r.phone ?? '',
    alternatePhone: r.alternatePhone ?? '',
    noOfBasicUsers: r.noOfBasicUsers ?? 0,
    noOfAdvancedUsers: r.noOfAdvancedUsers ?? 0,
    adminCount: r.adminCount ?? 2,
    companyCount: r.companyCount ?? r.totalCompanies ?? 2,
    licenseEndDate: r.licenseEndDate ?? defaultEndDate(),
    gracePeriodDays: r.gracePeriodDays ?? 15,
    autoRenew: r.autoRenew ?? true,
  }
}

/* ----------------------------------------------------- random template */

const SAMPLE_NAMES = ['Helios', 'Aurora', 'Vertex', 'Meridian', 'Quantum', 'Zenith', 'Nimbus', 'Catalyst', 'Summit', 'Pioneer']
const SAMPLE_SUFFIX = ['Industries', 'Technologies', 'Enterprises', 'Holdings', 'Solutions', 'Group']
const SAMPLE_FIRST = ['Aarav', 'Diya', 'Vihaan', 'Ananya', 'Reyansh', 'Ishita', 'Kabir', 'Meera']
const SAMPLE_LAST = ['Sharma', 'Patel', 'Nair', 'Rao', 'Khan', 'Gupta', 'Iyer', 'Shah']
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const digits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
const letters = (n) => Array.from({ length: n }, () => pick([...LETTERS])).join('')

/** A valid GST number matching the backend pattern. */
function randomGst() {
  // 2 digits + 5 letters + 4 digits + 1 letter + 1 alnum (1-9/A-Z) + 'Z' + 1 alnum
  const alnum = pick([...'123456789', ...LETTERS])
  const last = pick([...'0123456789', ...LETTERS])
  return `${digits(2)}${letters(5)}${digits(4)}${letters(1)}${alnum}Z${last}`
}
/** A valid PAN number: 5 letters + 4 digits + 1 letter. */
function randomPan() {
  return `${letters(5)}${digits(4)}${letters(1)}`
}

/**
 * Build a ready-to-save sample organization. Geography + plan ids are picked
 * from the live dropdowns passed in, so the IDs are real and the form is
 * immediately valid. The admin email/phone/GST/PAN all satisfy the backend's
 * validators.
 */
function randomTemplate({ countries = [], plans = [] } = {}) {
  const name = `${pick(SAMPLE_NAMES)} ${pick(SAMPLE_SUFFIX)}`
  const first = pick(SAMPLE_FIRST)
  const last = pick(SAMPLE_LAST)
  const country = countries[0] // the cascade will offer its states/cities
  const plan = pick(plans.length ? plans : [{ planId: '' }])
  return {
    name,
    description: `${name} — sample organization generated from a template.`,
    businessLocation: `${Math.floor(Math.random() * 900 + 100)} Business Park, Sector ${Math.floor(Math.random() * 90 + 1)}`,
    pinCode: digits(6),
    countryId: country?.id ?? '',
    stateId: '',
    cityId: '',
    planId: plan?.planId ?? '',
    status: 'ACTIVE',
    gstNo: randomGst(),
    panNo: randomPan(),
    adminFirstName: first,
    adminMiddleName: '',
    adminLastName: last,
    email: `${first}.${last}`.toLowerCase() + `@${pick(SAMPLE_NAMES).toLowerCase()}.com`,
    phone: `9${digits(9)}`,
    alternatePhone: '',
    noOfBasicUsers: 50,
    noOfAdvancedUsers: 10,
    adminCount: 2,
    companyCount: 2,
    licenseEndDate: defaultEndDate(),
    gracePeriodDays: 15,
    autoRenew: true,
  }
}

/**
 * Build the official createOrganization payload. `organizationId` is 0 to
 * create, the real id to update. Numbers are coerced; empty optionals stay ''.
 */
function toPayload(form, record) {
  const num = (v) => (v === '' || v === null || v === undefined ? '' : Number(v))
  return {
    organizationId: record ? record.organizationId ?? record.id : 0,
    name: form.name.trim(),
    pinCode: form.pinCode,
    businessLocation: form.businessLocation,
    countryId: num(form.countryId),
    stateId: num(form.stateId),
    cityId: num(form.cityId),
    description: form.description || '',
    adminFirstName: form.adminFirstName,
    adminMiddleName: form.adminMiddleName || '',
    adminLastName: form.adminLastName,
    email: form.email,
    phone: form.phone,
    alternatePhone: form.alternatePhone || '',
    adminPoc: true,
    planId: num(form.planId),
    status: form.status,
    gstNo: form.gstNo,
    panNo: form.panNo,
    noOfBasicUsers: Number(form.noOfBasicUsers) || 0,
    noOfAdvancedUsers: Number(form.noOfAdvancedUsers) || 0,
    adminCount: Number(form.adminCount) || 1,
    companyCount: Number(form.companyCount) || 1,
    orgImgUrl: record?.orgImgUrl ?? '',
    logo: record?.logo ?? '',
    docId: record?.docId ?? '',
    profileImageUrl: record?.profileImageUrl ?? '',
    licenseEndDate: form.licenseEndDate,
    gracePeriodDays: Number(form.gracePeriodDays) || 15,
    autoRenew: Boolean(form.autoRenew),
  }
}

/**
 * Client-side duplicate guard. Returns a readable message if the form collides
 * with an existing organization on name / GST / PAN / email (case-insensitive,
 * trimmed), or null when it's unique. `self` (the record being edited) is
 * skipped so editing an org never clashes with itself.
 */
function findDuplicateOrg(form, existingOrgs = [], self = null) {
  const norm = (v) => String(v ?? '').trim().toLowerCase()
  const selfId = self ? (self.organizationId ?? self.id) : null

  const name = norm(form.name)
  const gst = norm(form.gstNo)
  const pan = norm(form.panNo)
  const email = norm(form.email)

  for (const org of existingOrgs ?? []) {
    if (selfId != null && (org.organizationId ?? org.id) === selfId) continue
    if (name && norm(org.name) === name)
      return `An organization named “${form.name.trim()}” already exists. Choose a different name.`
    if (gst && norm(org.gstNo) === gst)
      return `That GST number is already registered to “${org.name ?? 'another organization'}”.`
    if (pan && norm(org.panNo) === pan)
      return `That PAN is already registered to “${org.name ?? 'another organization'}”.`
    if (email && norm(org.email) === email)
      return `That admin email is already used by “${org.name ?? 'another organization'}”.`
  }
  return null
}

/* --------------------------------------------------------------- fields */

function Text({ label, value, onChange, type = 'text', required = false, full = false }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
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

function Select({ label, value, onChange, options, disabled = false }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none disabled:opacity-50"
      >
        <option value="">— select —</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
