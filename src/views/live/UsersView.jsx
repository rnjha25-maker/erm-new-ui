import { useState } from 'react'
import Badge from '../../components/Badge'
import EmptyState from '../../components/EmptyState'
import Panel from '../../components/Panel'
import LiveEntityView from './LiveEntityView'
import ScopePicker from './ScopePicker'
import { userApi, roleApi, geographyApi, departmentApi } from '../../api'
import { PATTERNS } from '../../lib/validation'

/**
 * Users — live CRUD, scoped to organization → company → branch.
 *
 * Payload follows the official CreateUserRequest, including its quirks:
 *   - `componyId` is the backend's (misspelled) company key — kept as-is.
 *   - `roleIds` is an array of role ids, not a single roleId.
 *   - branch, department, address and the geography ids are all required.
 */

const num = (v) => (v === '' || v == null ? 0 : Number(v))

export default function UsersView({ query = '' }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '', branchId: '' })
  const { companyId } = scope

  const fullName = (r) =>
    [r.firstName, r.middleName, r.lastName].filter(Boolean).join(' ') ||
    r.name || r.userName || r.email || '—'

  const config = {
    title: 'Users',
    subtitle: 'People in the selected organization — live from the ERM backend.',
    singular: 'User',
    idKey: 'userId',
    nameKey: 'firstName',
    searchKeys: ['firstName', 'lastName', 'email', 'userName', 'name'],
    columns: [
      {
        key: 'name',
        label: 'User',
        render: (r) => (
          <span className="min-w-0">
            <span className="font-head block text-base font-semibold">{fullName(r)}</span>
            {r.email && <span className="block truncate text-2xs text-muted">{r.email}</span>}
          </span>
        ),
      },
      { key: 'phone', label: 'Phone' },
      {
        key: 'roleName',
        label: 'Role',
        render: (r) => {
          const names = r.roleName ?? (Array.isArray(r.roles) ? r.roles.map((x) => x.roleName).join(', ') : null)
          return names ? <Badge tone="info">{names}</Badge> : <span className="text-xs text-muted">—</span>
        },
      },
      {
        key: 'status',
        label: 'Status',
        render: (r) => {
          const active = String(r.status ?? '').toUpperCase() === 'ACTIVE' || r.active
          return <Badge tone={active ? 'accent' : 'warn'}>{active ? 'Active' : r.status || 'Inactive'}</Badge>
        },
      },
    ],
    fields: [
      { key: 'firstName', label: 'First name', required: true, minLength: 2 },
      { key: 'middleName', label: 'Middle name', minLength: 2 },
      { key: 'lastName', label: 'Last name', required: true, minLength: 2 },
      { key: 'email', label: 'Email', type: 'email', required: true, email: true },
      {
        key: 'phone',
        label: 'Phone',
        required: true,
        pattern: PATTERNS.phoneE164,
        patternMessage: 'Phone must be a valid number (E.164, e.g. +919876543210).',
      },
      {
        key: 'roleIds',
        label: 'Roles',
        required: true,
        multi: true, // backend wants roleIds: number[] (multi-role)
        options: () => roleApi.getAllRoles().then((d) => (Array.isArray(d) ? d : d?.roles ?? [])),
        optionValue: 'roleId',
        optionLabel: 'roleName',
      },
      {
        key: 'departmentId',
        label: 'Department',
        required: true,
        // Departments are scoped to the chosen organization (contract §1.13).
        // The list read returns a { departments: [...] } wrapper.
        options: ({ organizationId }) =>
          organizationId
            ? departmentApi
                .getDepartmentsByOrganization(organizationId)
                .then((d) => (Array.isArray(d) ? d : (d?.departments ?? [])))
            : [],
        optionValue: 'departmentId',
        optionLabel: 'departmentName',
      },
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
        key: 'status',
        label: 'Status',
        options: [
          { value: 'ACTIVE', label: 'Active' },
          { value: 'INACTIVE', label: 'Inactive' },
        ],
      },
      { key: 'address', label: 'Address', full: true, required: true },
    ],
    emptyForm: {
      firstName: '', middleName: '', lastName: '', email: '', phone: '', roleIds: [],
      departmentId: '', countryId: '', stateId: '', cityId: '', status: 'ACTIVE', address: '',
    },
    fromRecord: (r) => ({
      firstName: r.firstName ?? '',
      middleName: r.middleName ?? '',
      lastName: r.lastName ?? '',
      email: r.email ?? '',
      phone: r.phone ?? '',
      // Support either roleIds[] or a single roleId / roles[] from the read.
      roleIds: Array.isArray(r.roleIds)
        ? r.roleIds
        : Array.isArray(r.roles)
          ? r.roles.map((x) => x.roleId ?? x.id).filter((v) => v != null)
          : r.roleId != null
            ? [r.roleId]
            : [],
      departmentId: r.departmentId ?? '',
      countryId: r.countryId ?? '',
      stateId: r.stateId ?? '',
      cityId: r.cityId ?? '',
      status: r.status ?? 'ACTIVE',
      address: r.address ?? '',
    }),
    toPayload: (form, record, ctx) => ({
      userId: record ? record.userId : 0,
      firstName: form.firstName.trim(),
      middleName: (form.middleName || '').trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone || '',
      address: form.address || '',
      countryId: num(form.countryId),
      stateId: num(form.stateId),
      cityId: num(form.cityId),
      organizationId: num(ctx.organizationId),
      // Backend's misspelled company key — this is the live contract.
      componyId: num(ctx.companyId),
      branchId: num(ctx.branchId),
      departmentId: num(form.departmentId),
      // Multi-role array, coerced to numbers.
      roleIds: (Array.isArray(form.roleIds) ? form.roleIds : [])
        .map(Number)
        .filter((v) => !Number.isNaN(v)),
      status: form.status || 'ACTIVE',
      profileImageUrl: null,
    }),
    // Field rules (contract): names ≥ 2 chars, a valid email, phone in E.164,
    // at least one role, plus the company + branch the user is created under
    // (from the scope bar — a missing one makes the backend reject with
    // "Branch not found.").
    // Field-level rules (names ≥2, valid email, E.164 phone, ≥1 role) are now
    // declarative on each field and run by the engine's validateForm. This
    // hook keeps only the CROSS-FIELD / scope checks the backend needs.
    validate: (form, ctx) => {
      if (!num(ctx.companyId)) return 'Select a company in the scope bar before creating a user.'
      if (!num(ctx.branchId)) return 'Select a branch in the scope bar before creating a user.'
      return null
    },
    // The users list is COMPANY-scoped: GET /user-setup/users/all/{companyId}.
    list: (ctx) => userApi.getUsersByCompany(ctx.companyId),
    unwrap: (data) => (Array.isArray(data) ? data : data?.users ?? data?.userList ?? []),
    create: (payload) => userApi.createUser(payload),
    update: (payload) => userApi.updateUser(payload),
    remove: (id) => userApi.deleteUser(id),
  }

  return (
    <>
      <ScopePicker need="branch" value={scope} onChange={setScope} />
      {companyId ? (
        <LiveEntityView config={config} ctx={scope} query={query} />
      ) : (
        <Panel title="Users" index={1}>
          <EmptyState>Pick an organization and company above to see its users.</EmptyState>
        </Panel>
      )}
    </>
  )
}
