import Badge from '../../components/Badge'
import LiveEntityView from './LiveEntityView'
import { roleApi, ermConfigApi } from '../../api'

/**
 * Permissions (Rights) — live API catalogue of rights, grouped by module.
 *
 * A "right" is a single grantable permission; roles map to a set of these (see
 * LiveRolesView). Standard CRUD, so it runs through the generic LiveEntityView.
 *
 * Create/edit → POST /org/right/save  { rightId, rightName, rightDescription, moduleId }
 */
export default function LiveRightsView({ query = '' }) {
  const config = {
    title: 'Permissions',
    subtitle: 'The catalogue of grantable rights. Roles are built from these — live from the backend.',
    singular: 'Right',
    idKey: 'rightId',
    nameKey: 'rightName',
    searchKeys: ['rightName', 'rightDescription', 'moduleName'],
    columns: [
      {
        key: 'rightName',
        label: 'Right',
        render: (r) => (
          <span className="min-w-0">
            <span className="font-head block text-base font-semibold">{r.rightName}</span>
            {r.rightDescription && <span className="block max-w-72 truncate text-2xs text-muted">{r.rightDescription}</span>}
          </span>
        ),
      },
      {
        key: 'moduleName',
        label: 'Module',
        render: (r) => <Badge tone="info">{r.moduleName ?? r.moduleId ?? '—'}</Badge>,
      },
    ],
    fields: [
      { key: 'rightName', label: 'Right name', required: true, full: true },
      { key: 'rightDescription', label: 'Description', full: true },
      {
        key: 'moduleId',
        label: 'Module',
        options: () => ermConfigApi.getAllModulesFromApi().then((d) => (Array.isArray(d) ? d : d?.modules ?? [])),
        optionValue: 'moduleId',
        optionLabel: 'moduleName',
      },
    ],
    emptyForm: { rightName: '', rightDescription: '', moduleId: '' },
    fromRecord: (r) => ({
      rightName: r.rightName ?? '',
      rightDescription: r.rightDescription ?? '',
      moduleId: r.moduleId ?? '',
    }),
    toPayload: (form, record) => ({
      rightId: record ? record.rightId : 0,
      rightName: form.rightName.trim(),
      rightDescription: form.rightDescription || '',
      moduleId: form.moduleId ? Number(form.moduleId) : 0,
    }),
    list: () => roleApi.getAllRights(),
    unwrap: (data) => (Array.isArray(data) ? data : data?.rights ?? []),
    create: (payload) => roleApi.saveRight(payload),
    update: (payload) => roleApi.saveRight(payload),
    remove: (id) => roleApi.deleteRight(id),
  }

  return <LiveEntityView config={config} ctx={{}} query={query} />
}
