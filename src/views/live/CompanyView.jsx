import { useState } from 'react'
import Badge from '../../components/Badge'
import EmptyState from '../../components/EmptyState'
import Panel from '../../components/Panel'
import LiveEntityView from './LiveEntityView'
import ScopePicker from './ScopePicker'
import { companyApi, geographyApi } from '../../api'
import { PATTERNS } from '../../lib/validation'

/** Coerce a form value to a number for the payload (empty → 0). */
const num = (v) => (v === '' || v == null ? 0 : Number(v))

/**
 * Companies — live CRUD, scoped to a chosen organization.
 *
 * Shape (verified live): a FLAT array of
 * { companyId, companyName, companySite, address, pincode,
 *   countryId, stateId, cityId, organizationId, organizationName }.
 */
export default function CompanyView({ query = '', onNavigate }) {
  const [scope, setScope] = useState({ organizationId: '', companyId: '' })
  const organizationId = scope.organizationId

  const config = {
    title: 'Companies',
    subtitle: 'Legal entities under the selected organization — live from the ERM backend.',
    singular: 'Company',
    idKey: 'companyId',
    nameKey: 'companyName',
    searchKeys: ['companyName', 'address', 'companySite'],
    columns: [
      {
        key: 'companyName',
        label: 'Company',
        render: (r) => (
          <span className="min-w-0">
            <span className="font-head block text-base font-semibold">{r.companyName}</span>
            {r.address && <span className="block max-w-72 truncate text-2xs text-muted">{r.address}</span>}
          </span>
        ),
      },
      { key: 'companySite', label: 'Site' },
      { key: 'pincode', label: 'Pin code' },
      {
        key: 'organizationName',
        label: 'Organization',
        render: (r) => <Badge tone="neutral">{r.organizationName ?? '—'}</Badge>,
      },
    ],
    // Full company-management form (org/company family): name + site + a
    // Country → State → City cascade + pincode + address. Logo isn't captured
    // by the form; the payload sends companyLogoImageUrl: '' like the Angular
    // company-create flow.
    fields: [
      { key: 'companyName', label: 'Company name', required: true, minLength: 2, full: true },
      { key: 'companySite', label: 'Company site', required: true },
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
        pattern: PATTERNS.pincode6,
        patternMessage: 'Pin code must be exactly 6 digits.',
      },
      { key: 'address', label: 'Address', full: true },
    ],
    emptyForm: {
      companyName: '',
      companySite: '',
      countryId: '',
      stateId: '',
      cityId: '',
      pincode: '',
      address: '',
    },
    fromRecord: (r) => ({
      companyName: r.companyName ?? '',
      companySite: r.companySite ?? '',
      countryId: r.countryId ?? '',
      stateId: r.stateId ?? '',
      cityId: r.cityId ?? '',
      pincode: r.pincode ?? '',
      address: r.address ?? '',
    }),
    // CREATE body → POST /org/company/create (companyId 0). Verified live: that
    // endpoint ALWAYS inserts — even with a real id it creates a NEW company
    // ("Company created!"), it does NOT update. So edit must use the dedicated
    // PUT below, not this create path.
    toPayload: (form, record, ctx) => ({
      companyId: record ? record.companyId : 0,
      organizationId: num(ctx.organizationId),
      companyName: form.companyName.trim(),
      companySite: String(form.companySite ?? '').trim(),
      countryId: num(form.countryId),
      stateId: num(form.stateId),
      cityId: num(form.cityId),
      pincode: String(form.pincode ?? '').trim(),
      address: form.address || '',
      companyLogoImageUrl: '',
    }),
    // EDIT body → PUT /org-setup/company/update (verified live: "Company
    // updated!"). Same fields, real companyId.
    toUpdatePayload: (form, record, ctx) => ({
      companyId: record ? record.companyId : 0,
      organizationId: num(ctx.organizationId),
      companyName: form.companyName.trim(),
      companySite: String(form.companySite ?? '').trim(),
      countryId: num(form.countryId),
      stateId: num(form.stateId),
      cityId: num(form.cityId),
      pincode: String(form.pincode ?? '').trim(),
      address: form.address || '',
      companyLogoImageUrl: '',
    }),
    list: (ctx) => companyApi.getAllCompaniesByOrg(ctx.organizationId),
    unwrap: (data) => (Array.isArray(data) ? data : data?.companies ?? []),
    create: (payload) => companyApi.createCompanyOrg(payload),
    update: (payload) => companyApi.updateCompany(payload), // dedicated PUT (real update)
    remove: (id) => companyApi.deleteCompanyOrg(id),
    // Wizard-style chain: after creating a company, move to Branches so the
    // user flows Company → Branch → Department → … like the setup wizard.
    onCreated: () => onNavigate?.('live-branches'),
  }

  return (
    <>
      <ScopePicker need="org" value={scope} onChange={setScope} />
      {organizationId ? (
        <LiveEntityView config={config} ctx={{ organizationId }} query={query} />
      ) : (
        <Panel title="Companies" index={1}>
          <EmptyState>Pick an organization above to see its companies.</EmptyState>
        </Panel>
      )}
    </>
  )
}
