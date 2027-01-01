import { useEffect, useState } from 'react'
import Button from '../../components/Button'
import { useErm } from '../../context/ErmContext'
import { canReach } from '../../lib/access'
import { findNavItem } from '../../lib/navigation'
import Badge from '../../components/Badge'
import EmptyState from '../../components/EmptyState'
import Panel from '../../components/Panel'
import LiveEntityView, { unwrapKey } from './LiveEntityView'
import ScopePicker from './ScopePicker'
import { branchApi, departmentApi, businessUnitApi, geographyApi } from '../../api'
import { PATTERNS } from '../../lib/validation'

const PINCODE6 = PATTERNS.pincode6

/**
 * Branch, Department, Business Segment and Business Vertical — live CRUD.
 *
 * Payloads follow the official API contract:
 *   Branch      flat body, company-scoped, with a geography cascade.
 *   Department  flat body, BRANCH-scoped (needs company + branch).
 *   Segment     WRAPPER body { organizationId, companyId, departmentId,
 *               bizSegments: [{ bizSegmentId, bizSegmentName, description }] }.
 *   Vertical    WRAPPER body with bizSegmentId + bizVerticals: [...].
 * List responses are wrapper objects, unwrapped by key.
 */

const num = (v) => (v === '' || v == null ? 0 : Number(v))

const BRANCH_TYPES = ['HEAD_OFFICE', 'REGIONAL', 'PLANT', 'WAREHOUSE', 'BRANCH']

/**
 * id → display-name map for a parent entity, so a table can show WHICH
 * department / segment a row belongs to. The segment and vertical list reads
 * carry only the parent ids (no names), so the names are fetched separately.
 *
 *   load  () => Promise<array | wrapper>   the parent list read
 *   pick  (data) => array                  unwrap the wrapper
 *   idKey / nameKey                        fields on each parent row
 *   key   re-fetch when this changes; falsy = nothing to load
 */
function useNameMap(load, pick, idKey, nameKey, key) {
  const [map, setMap] = useState({})
  useEffect(() => {
    if (!key) {
      setMap({})
      return undefined
    }
    let cancelled = false
    Promise.resolve(load())
      .then((data) => {
        if (cancelled) return
        const next = {}
        for (const row of pick(data) ?? []) next[row[idKey]] = row[nameKey]
        setMap(next)
      })
      .catch(() => {
        if (!cancelled) setMap({})
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return map
}

const asList = (key) => (d) => (Array.isArray(d) ? d : d?.[key] ?? [])

/* --------------------------------------------------------------- Branch */

export function BranchView({ query = '', onNavigate }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '' })
  const { companyId } = scope

  const config = {
    title: 'Branches',
    subtitle: 'Operating locations under the selected company.',
    singular: 'Branch',
    idKey: 'branchId',
    nameKey: 'branchName',
    searchKeys: ['branchName', 'address', 'branchDescription'],
    columns: [
      { key: 'branchName', label: 'Branch' },
      { key: 'type', label: 'Type' },
      { key: 'address', label: 'Address' },
      {
        key: 'company',
        label: 'Company',
        render: (r) => <Badge tone="neutral">{r.companyName ?? scope.companyName ?? '—'}</Badge>,
      },
    ],
    fields: [
      { key: 'branchName', label: 'Branch name', required: true },
      { key: 'type', label: 'Type', required: true, options: BRANCH_TYPES.map((t) => ({ value: t, label: t })) },
      {
        key: 'countryId',
        label: 'Country',
        required: true,
        options: () => geographyApi.getAllCountries(),
        optionValue: 'id',
        optionLabel: 'countryName',
      },
      {
        key: 'stateId',
        label: 'State',
        required: true,
        dependsOn: 'countryId',
        disabledWhen: (f) => !f.countryId,
        options: ({ dep }) => (dep ? geographyApi.getStatesByCountryId(dep) : []),
        optionValue: 'id',
        optionLabel: 'stateName',
      },
      {
        key: 'cityId',
        label: 'City',
        required: true,
        dependsOn: 'stateId',
        disabledWhen: (f) => !f.stateId,
        options: ({ dep }) => (dep ? geographyApi.getCitiesByStateId(dep) : []),
        optionValue: 'id',
        optionLabel: 'cityName',
      },
      {
        key: 'pincode',
        label: 'Pin code',
        required: true,
        pattern: PINCODE6,
        patternMessage: 'Pin code must be exactly 6 digits.',
      },
      { key: 'address', label: 'Address', full: true },
      { key: 'description', label: 'Description', full: true },
    ],
    emptyForm: {
      branchName: '', type: BRANCH_TYPES[0], description: '',
      countryId: '', stateId: '', cityId: '', pincode: '', address: '',
    },
    fromRecord: (r) => ({
      branchName: r.branchName ?? '',
      type: r.type ?? BRANCH_TYPES[0],
      // List read may carry either key; form uses `description`.
      description: r.description ?? r.branchDescription ?? '',
      countryId: r.countryId ?? '',
      stateId: r.stateId ?? '',
      cityId: r.cityId ?? '',
      pincode: r.pincode ?? '',
      address: r.address ?? '',
    }),
    // Pincode format is now a declarative field rule (PINCODE6) handled by the
    // engine's validateForm, so no per-config validate is needed here.
    // Batch wrapper payload (live /org/branch/create): scope ids at the top,
    // one branch per save inside branches[]. departmentIds is always [] here —
    // departments are attached in the next wizard step.
    toPayload: (form, record, ctx) => ({
      organizationId: num(ctx.organizationId),
      companyId: num(ctx.companyId),
      branches: [
        {
          branchId: record ? record.branchId : 0,
          branchName: form.branchName.trim(),
          type: form.type || BRANCH_TYPES[0],
          countryId: num(form.countryId),
          stateId: num(form.stateId),
          cityId: num(form.cityId),
          pincode: String(form.pincode ?? '').trim(),
          address: form.address || '',
          description: form.description || '',
          departmentIds: [],
        },
      ],
    }),
    // EDIT uses the dedicated PUT /org-setup/branch/update with a FLAT
    // single-branch body (not the batch wrapper). Fields per the update
    // contract: branchId + branchName + branchDescription + type + geo +
    // companyId + address (no pincode in this PUT body).
    toUpdatePayload: (form, record, ctx) => ({
      branchId: record ? record.branchId : 0,
      branchName: form.branchName.trim(),
      branchDescription: form.description || '',
      type: form.type || BRANCH_TYPES[0],
      countryId: num(form.countryId),
      stateId: num(form.stateId),
      cityId: num(form.cityId),
      companyId: num(ctx.companyId),
      address: form.address || '',
    }),
    // Wizard-style MULTI-ROW create: add several branches and save them in one
    // batch. Each row keeps its own Country→State→City cascade (per-row option
    // maps live in the engine). Scope ids are stamped once at the top.
    multiRow: {
      emptyRow: {
        branchName: '', type: BRANCH_TYPES[0], description: '',
        countryId: '', stateId: '', cityId: '', pincode: '', address: '',
      },
      toBatchPayload: (rows, ctx) => ({
        organizationId: num(ctx.organizationId),
        companyId: num(ctx.companyId),
        branches: rows.map((form) => ({
          branchId: 0,
          branchName: form.branchName.trim(),
          type: form.type || BRANCH_TYPES[0],
          countryId: num(form.countryId),
          stateId: num(form.stateId),
          cityId: num(form.cityId),
          pincode: String(form.pincode ?? '').trim(),
          address: form.address || '',
          description: form.description || '',
          departmentIds: [],
        })),
      }),
    },
    list: (ctx) => branchApi.getBranchesByCompany(ctx.companyId),
    unwrap: unwrapKey('branches'),
    create: (payload) => branchApi.createBranchOrg(payload),
    update: (payload) => branchApi.updateBranch(payload),
    remove: (id) => branchApi.deleteBranch(id),
    // Wizard-style chain → Departments next.
    onCreated: () => onNavigate?.('live-departments'),
  }

  return (
    <Scoped onNavigate={onNavigate} next="live-companies" nextLabel="Create a company" need="company" scope={scope} setScope={setScope} ready={companyId} label="company">
      <LiveEntityView config={config} ctx={scope} query={query} />
    </Scoped>
  )
}

/* ----------------------------------------------------------- Department */

export function DepartmentView({ query = '', onNavigate }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '', branchId: '' })
  const { organizationId, branchId } = scope

  const config = {
    title: 'Departments',
    subtitle: 'Functional units under the selected company / branch.',
    singular: 'Department',
    idKey: 'departmentId',
    nameKey: 'departmentName',
    searchKeys: ['departmentName', 'description', 'desctiption'],
    columns: [
      { key: 'departmentName', label: 'Department' },
      // List read uses "desctiption"; create/update uses "description".
      { key: 'desctiption', label: 'Description', render: (r) => r.desctiption ?? r.description ?? '—' },
      {
        key: 'company',
        label: 'Company',
        render: (r) => <Badge tone="neutral">{r.companyName ?? scope.companyName ?? '—'}</Badge>,
      },
      {
        key: 'branch',
        label: 'Branch',
        render: (r) => <Badge tone="info">{r.branchName ?? scope.branchName ?? '—'}</Badge>,
      },
    ],
    fields: [
      { key: 'departmentName', label: 'Department name', required: true, full: true },
      { key: 'description', label: 'Description', full: true },
    ],
    emptyForm: { departmentName: '', description: '' },
    fromRecord: (r) => ({
      departmentName: r.departmentName ?? '',
      description: r.description ?? r.desctiption ?? '',
    }),
    // Batch wrapper payload (live /org/department/create): scope ids once at
    // the top, one department per save inside departments[].
    toPayload: (form, record, ctx) => ({
      organizationId: num(ctx.organizationId),
      companyId: num(ctx.companyId),
      branchId: num(ctx.branchId),
      departments: [
        {
          departmentId: record ? record.departmentId : 0,
          departmentName: form.departmentName.trim(),
          description: form.description || '',
        },
      ],
    }),
    // EDIT uses the dedicated PUT /org-setup/department/update with a FLAT
    // single-department body: departmentId + name + companyId + branchId +
    // description.
    toUpdatePayload: (form, record, ctx) => ({
      departmentId: record ? record.departmentId : 0,
      departmentName: form.departmentName.trim(),
      companyId: num(ctx.companyId),
      branchId: num(ctx.branchId),
      description: form.description || '',
    }),
    // Multi-row create: several departments under the same org/company/branch,
    // saved in one batch. No per-row cascade (department has no geography).
    multiRow: {
      emptyRow: { departmentName: '', description: '' },
      toBatchPayload: (rows, ctx) => ({
        organizationId: num(ctx.organizationId),
        companyId: num(ctx.companyId),
        branchId: num(ctx.branchId),
        departments: rows.map((form) => ({
          departmentId: 0,
          departmentName: form.departmentName.trim(),
          description: form.description || '',
        })),
      }),
    },
    // List is still by organization (the only read the backend exposes here).
    list: (ctx) => departmentApi.getDepartmentsByOrganization(ctx.organizationId),
    unwrap: unwrapKey('departments'),
    create: (payload) => departmentApi.createDepartmentOrg(payload),
    update: (payload) => departmentApi.updateDepartment(payload),
    remove: (id) => departmentApi.deleteDepartment(id),
    // Wizard-style chain → Segments next.
    onCreated: () => onNavigate?.('live-segments'),
  }

  // Departments need company + branch to create (payload requires branchId),
  // but the list is org-wide — so require org+branch before showing.
  return (
    <Scoped onNavigate={onNavigate} next="live-branches" nextLabel="Create a branch" need="branch" scope={scope} setScope={setScope} ready={organizationId && branchId} label="branch">
      <LiveEntityView config={config} ctx={scope} query={query} />
    </Scoped>
  )
}

/* ------------------------------------------------------- Business Segment */

export function SegmentView({ query = '', onNavigate }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '', branchId: '' })
  const { companyId } = scope

  const config = {
    title: 'Business segments',
    subtitle: 'Revenue / operating segments under the selected department.',
    singular: 'Business segment',
    idKey: 'businessSegmentId',
    nameKey: 'segmentName',
    searchKeys: ['segmentName', 'bizSegmentName', 'businessSegmentName', 'segmentCode', 'description'],
    columns: [
      {
        key: 'segmentName',
        label: 'Segment',
        render: (r) => r.segmentName ?? r.bizSegmentName ?? r.businessSegmentName ?? r.name ?? '—',
      },
      { key: 'segmentCode', label: 'Code', render: (r) => r.segmentCode ?? '—' },
      {
        key: 'department',
        label: 'Department',
        render: (r) => <Badge tone="info">{r.departmentName ?? scope.departmentName ?? '—'}</Badge>,
      },
      { key: 'description', label: 'Description' },
      {
        key: 'company',
        label: 'Company',
        render: (r) => <Badge tone="neutral">{r.companyName ?? scope.companyName ?? '—'}</Badge>,
      },
    ],
    // Live contract: the backend requires org + company + branch + department
    // at the top level. All four come from the scope bar (the department
    // picker lists only the chosen branch's departments), so a segment is
    // always saved under the department it is listed under.
    fields: [
      { key: 'segmentName', label: 'Segment name', required: true },
      { key: 'segmentCode', label: 'Segment code', required: true },
      { key: 'description', label: 'Description', full: true },
    ],
    emptyForm: { segmentName: '', segmentCode: '', description: '' },
    fromRecord: (r) => ({
      segmentName: r.segmentName ?? r.bizSegmentName ?? r.businessSegmentName ?? r.name ?? '',
      segmentCode: r.segmentCode ?? '',
      description: r.description ?? '',
    }),
    // The department comes from the scope bar.
    validate: (form, ctx) =>
      num(ctx.departmentId) ? null : 'Select a department in the scope bar first.',
    // Batch wrapper payload (live /org/business-segment/create): scope ids at
    // the top (branchId comes from the scope bar), one segment per save inside
    // businessSegments[]. Update sends the real id in the row.
    toPayload: (form, record, ctx) => ({
      organizationId: num(ctx.organizationId),
      companyId: num(ctx.companyId),
      branchId: num(ctx.branchId) || 0,
      departmentId: num(ctx.departmentId),
      businessSegments: [
        {
          businessSegmentId: record ? record.businessSegmentId ?? record.bizSegmentId : 0,
          segmentName: form.segmentName.trim(),
          segmentCode: String(form.segmentCode ?? '').trim(),
          description: form.description || '',
        },
      ],
    }),
    // Multi-row create: several segments saved together under the department
    // chosen in the scope bar (one departmentId at the top of the payload).
    multiRow: {
      emptyRow: { segmentName: '', segmentCode: '', description: '' },
      toBatchPayload: (rows, ctx) => ({
        organizationId: num(ctx.organizationId),
        companyId: num(ctx.companyId),
        branchId: num(ctx.branchId) || 0,
        departmentId: num(ctx.departmentId),
        businessSegments: rows.map((form) => ({
          businessSegmentId: 0,
          segmentName: form.segmentName.trim(),
          segmentCode: String(form.segmentCode ?? '').trim(),
          description: form.description || '',
        })),
      }),
    },
    list: (ctx) => businessUnitApi.getBizSegmentsByDepartment(ctx.departmentId),
    unwrap: unwrapKey('businessSegments'),
    create: (payload) => businessUnitApi.createBizSegment(payload),
    update: (payload) => businessUnitApi.updateBizSegment(payload),
    remove: (id) => businessUnitApi.deleteBizSegment(id),
    // Wizard-style chain → Verticals next.
    onCreated: () => onNavigate?.('live-verticals'),
  }

  // Segments live under a department, so the scope goes down to the
  // department (organization → company → branch → department).
  return (
    <Scoped
      onNavigate={onNavigate} next="live-departments" nextLabel="Create a department"
      need="department"
      scope={scope}
      setScope={setScope}
      ready={companyId && scope.branchId && scope.departmentId}
      label="department"
    >
      <LiveEntityView config={config} ctx={scope} query={query} />
    </Scoped>
  )
}

/* ------------------------------------------------------ Business Vertical */

export function VerticalView({ query = '', onNavigate }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '', branchId: '' })
  const { companyId } = scope

  const config = {
    title: 'Business verticals',
    subtitle: 'Products / verticals under the selected business segment.',
    singular: 'Business vertical',
    idKey: 'businessVerticalId',
    nameKey: 'verticalName',
    searchKeys: ['verticalName', 'bizVerticalName', 'businessVerticalName', 'verticalCode', 'description'],
    columns: [
      {
        key: 'verticalName',
        label: 'Vertical',
        render: (r) => r.verticalName ?? r.bizVerticalName ?? r.businessVerticalName ?? r.name ?? '—',
      },
      { key: 'verticalCode', label: 'Code', render: (r) => r.verticalCode ?? '—' },
      {
        key: 'department',
        label: 'Department',
        render: (r) => <Badge tone="info">{r.departmentName ?? scope.departmentName ?? '—'}</Badge>,
      },
      {
        key: 'segment',
        label: 'Segment',
        render: (r) => <Badge tone="accent">{r.segmentName ?? scope.segmentName ?? '—'}</Badge>,
      },
      { key: 'description', label: 'Description' },
      {
        key: 'company',
        label: 'Company',
        render: (r) => <Badge tone="neutral">{r.companyName ?? scope.companyName ?? '—'}</Badge>,
      },
    ],
    // Live contract: verticalName + verticalCode (both required), a parent
    // business segment, + description.
    // Live contract: the backend requires org + company + branch + department
    // AND a parent businessSegmentId. All five come from the scope bar (the
    // department list follows the branch, the segment list follows the
    // department), so a vertical is always saved under the segment it is
    // listed under.
    fields: [
      { key: 'verticalName', label: 'Vertical name', required: true },
      { key: 'verticalCode', label: 'Vertical code', required: true },
      { key: 'description', label: 'Description', full: true },
    ],
    emptyForm: { verticalName: '', verticalCode: '', description: '' },
    fromRecord: (r) => ({
      verticalName: r.verticalName ?? r.bizVerticalName ?? r.businessVerticalName ?? r.name ?? '',
      verticalCode: r.verticalCode ?? '',
      description: r.description ?? '',
    }),
    validate: (form, ctx) => {
      if (!num(ctx.departmentId)) return 'Select a department in the scope bar first.'
      if (!num(ctx.businessSegmentId)) return 'Select a business segment in the scope bar first.'
      return null
    },
    // Batch wrapper payload (live /org/business-vertical/create): scope ids +
    // the parent businessSegmentId at the top, one vertical per save inside
    // businessVerticals[]. branchId from the scope bar, departmentId + segment
    // from the form.
    toPayload: (form, record, ctx) => ({
      organizationId: num(ctx.organizationId),
      companyId: num(ctx.companyId),
      branchId: num(ctx.branchId) || 0,
      departmentId: num(ctx.departmentId),
      businessSegmentId: num(ctx.businessSegmentId),
      businessVerticals: [
        {
          businessVerticalId: record ? record.businessVerticalId ?? record.bizVerticalId : 0,
          verticalName: form.verticalName.trim(),
          verticalCode: String(form.verticalCode ?? '').trim(),
          description: form.description || '',
        },
      ],
    }),
    // Multi-row create: several verticals saved together under the department
    // and business segment chosen in the scope bar (both sit once at the top
    // of the payload).
    multiRow: {
      emptyRow: { verticalName: '', verticalCode: '', description: '' },
      toBatchPayload: (rows, ctx) => ({
        organizationId: num(ctx.organizationId),
        companyId: num(ctx.companyId),
        branchId: num(ctx.branchId) || 0,
        departmentId: num(ctx.departmentId),
        businessSegmentId: num(ctx.businessSegmentId),
        businessVerticals: rows.map((form) => ({
          businessVerticalId: 0,
          verticalName: form.verticalName.trim(),
          verticalCode: String(form.verticalCode ?? '').trim(),
          description: form.description || '',
        })),
      }),
    },
    list: (ctx) => businessUnitApi.getBizVerticalsBySegment(ctx.businessSegmentId),
    unwrap: unwrapKey('businessVerticals'),
    create: (payload) => businessUnitApi.createBizVertical(payload),
    update: (payload) => businessUnitApi.updateBizVertical(payload),
    remove: (id) => businessUnitApi.deleteBizVertical(id),
  }

  // Verticals live under a business segment, so the scope goes all the way
  // down: organization → company → branch → department → business segment.
  return (
    <Scoped
      onNavigate={onNavigate} next="live-segments" nextLabel="Create a business segment"
      need="segment"
      scope={scope}
      setScope={setScope}
      ready={companyId && scope.branchId && scope.departmentId && scope.businessSegmentId}
      label="segment"
    >
      <LiveEntityView config={config} ctx={scope} query={query} />
    </Scoped>
  )
}

/* --------------------------------------------------------------- shared */

function Scoped({ need, scope, setScope, ready, label, children, onNavigate, next, nextLabel }) {
  const { session } = useErm()
  const parent = !scope.organizationId ? ['organizations', 'Open organizations']
    : !scope.companyId ? ['live-companies', 'Open companies']
    : !scope.branchId ? ['live-branches', 'Open branches']
    : !scope.departmentId ? ['live-departments', 'Open departments']
    : ['live-segments', 'Open business segments']
  const target = findNavItem(parent[0])
  const canNavigate = target && canReach(session, target)
  const hint =
    label === 'segment'
      ? 'an organization, company, branch, department and business segment'
      : label === 'department'
      ? 'an organization, company, branch and department'
      : label === 'branch'
        ? 'an organization, company and branch'
      : label === 'company'
        ? 'an organization and company'
        : 'an organization'
  return (
    <>
      <ScopePicker need={need} value={scope} onChange={setScope} />
      {ready ? (
        children
      ) : (
        <Panel title="Select a scope" index={1} action={
          <Button variant="primary" disabled>New {need === 'company' ? 'branch' : need === 'branch' ? 'department' : need === 'department' ? 'business segment' : 'business vertical'}</Button>
        }>
          <EmptyState>Pick {hint} above to continue. If a parent has not been created yet, complete the previous setup step first.</EmptyState>
          {canNavigate && onNavigate && <div className="mt-3 flex justify-center">
            <Button variant="ghost" onClick={() => onNavigate(parent[0])}>{parent[1]}</Button>
          </div>}
        </Panel>
      )}
    </>
  )
}
