import { getToken, USE_API } from '../api'
import { useErm } from '../context/ErmContext'
import { SCOPE_LABELS, canReach, unreachableReason } from '../lib/access'
import { LEVELS, LIFECYCLE } from '../lib/hierarchy'
import { stagger } from '../lib/motion'
import Badge from './Badge'
import StructureTree from './StructureTree'
import {
  ArrowDownIcon,
  BranchIcon,
  BuildingIcon,
  ChartIcon,
  CompanyIcon,
  DepartmentIcon,
  GaugeIcon,
  GridIcon,
  LayersIcon,
  LockIcon,
  ShieldIcon,
  SlidersIcon,
  VerticalIcon,
} from './icons'

const ICONS = {
  building: BuildingIcon,
  company: CompanyIcon,
  branch: BranchIcon,
  department: DepartmentIcon,
  layers: LayersIcon,
  vertical: VerticalIcon,
  shield: ShieldIcon,
  gauge: GaugeIcon,
  chart: ChartIcon,
  sliders: SlidersIcon,
  grid: GridIcon,
}

/**
 * BRD §3.1 drawn as the containment chain it is.
 *
 * One rung per level, L1 at the top, with the count of rows the session can
 * actually see at that level beside it. The count is the honest part: a
 * Department Head sees 1 department and 0 locations, which makes §4.4's
 * isolation rule visible rather than something you have to trust.
 *
 * Each rung is also a link when the session holds HIER_VIEW, so the diagram
 * doubles as a navigator.
 */
export default function AccessHierarchy({ onNavigate }) {
  const { session, scoped, all } = useErm()
  const live = USE_API && Boolean(getToken())

  return (
    <div className="flex flex-col items-center px-2">
      {LEVELS.map((level, i) => {
        const Icon = ICONS[level.icon] ?? GridIcon
        const allowed = canReach(session, level)

        const total = all(level.entity).length
        const visible = scoped(level.entity, SCOPE_KEYS[level.entity]).length

        return (
          <div key={level.id} className="flex w-full max-w-160 flex-col items-center">
            {i > 0 && (
              <div
                className="flex flex-col items-center py-0.5"
                style={stagger(i * 2, { step: 70, base: 140 })}
              >
                <span className="animate-fade h-4 w-0 border-l-[1.5px] border-line-strong" />
                <span className="animate-pop grid size-6 place-items-center rounded-full border border-line-strong bg-sheen text-muted">
                  <ArrowDownIcon className="size-3" />
                </span>
                <span className="font-head animate-fade py-0.5 text-2xs tracking-wide text-muted">
                  CONTAINS
                </span>
                <span className="animate-fade h-4 w-0 border-l-[1.5px] border-line-strong" />
              </div>
            )}

            <Rung
              level={level}
              Icon={Icon}
              index={i}
              allowed={allowed}
              live={live}
              total={total}
              visible={visible}
              reason={unreachableReason(session, level)}
              onNavigate={allowed ? onNavigate : null}
            />
          </div>
        )
      })}
    </div>
  )
}

/**
 * BRD §3.1 as a real, collapsible org tree of the actual entities in scope.
 *
 * Where the rung ladder above shows the six level *types*, this shows the
 * concrete nodes the session can reach and how they nest: each Group company
 * contains its Companies; each Company contains its Locations (which contain
 * Departments) and, as a parallel branch, its Business segments (which contain
 * Verticals). Every list is pulled through `scoped(...)`, so the §4.4
 * isolation rule is inherited for free — a department-scoped user simply sees
 * a tree pruned to their own department.
 */
export function ScopedOrgTree() {
  const { scoped } = useErm()

  const rows = (entity) => scoped(entity, SCOPE_KEYS[entity])

  const groups = rows('groupCompanies')
  const companies = rows('companies')
  const locations = rows('locations')
  const departments = rows('departments')
  const segments = rows('businessSegments')
  const verticals = rows('businessVerticals')

  const deptNode = (d) => ({
    id: d.id,
    label: d.name,
    meta: d.code || 'Department',
    Icon: DepartmentIcon,
    badge: 'L4',
  })

  const locationNode = (loc) => {
    const kids = departments
      .filter((d) => d.locationId === loc.id)
      .map(deptNode)
    return {
      id: loc.id,
      label: loc.name,
      meta: `L3 · ${kids.length} department${kids.length === 1 ? '' : 's'}`,
      Icon: BranchIcon,
      badge: 'L3',
      children: kids,
    }
  }

  const verticalNode = (v) => ({
    id: v.id,
    label: v.name,
    meta: v.code || 'Vertical',
    Icon: VerticalIcon,
    badge: 'L6',
  })

  const segmentNode = (seg) => {
    const kids = verticals
      .filter((v) => v.segmentId === seg.id)
      .map(verticalNode)
    return {
      id: seg.id,
      label: seg.name,
      meta: `L5 · ${kids.length} vertical${kids.length === 1 ? '' : 's'}`,
      Icon: LayersIcon,
      badge: 'L5',
      children: kids,
    }
  }

  const companyNode = (co) => {
    const locKids = locations
      .filter((l) => l.companyId === co.id)
      .map(locationNode)
    const segKids = segments
      .filter((s) => s.companyId === co.id)
      .map(segmentNode)
    return {
      id: co.id,
      label: co.name,
      meta: `L2 · ${locKids.length} location${locKids.length === 1 ? '' : 's'}`,
      Icon: CompanyIcon,
      badge: 'L2',
      children: [...locKids, ...segKids],
    }
  }

  const nodes = groups.map((g) => ({
    id: g.id,
    label: g.name,
    meta: `L1 · ${companies.filter((c) => c.groupId === g.id).length} compan${
      companies.filter((c) => c.groupId === g.id).length === 1 ? 'y' : 'ies'
    }`,
    Icon: BuildingIcon,
    badge: 'L1',
    children: companies.filter((c) => c.groupId === g.id).map(companyNode),
  }))

  // A department- or location-scoped user has no group/company row in scope,
  // so fall back to showing whatever is the top reachable level as roots.
  let roots = nodes
  if (roots.length === 0 && companies.length > 0) roots = companies.map(companyNode)
  if (roots.length === 0 && locations.length > 0) roots = locations.map(locationNode)
  if (roots.length === 0 && departments.length > 0) roots = departments.map(deptNode)

  return (
    <StructureTree
      nodes={roots}
      defaultOpenDepth={2}
      emptyMessage="No organizational entities are in your scope."
    />
  )
}

/** Scope keys per hierarchy collection, mirroring lib/modules.js. */
const SCOPE_KEYS = {
  groupCompanies: { groupKey: 'id' },
  companies: { groupKey: 'groupId', companyKey: 'id' },
  locations: { groupKey: 'groupId', companyKey: 'companyId', locationKey: 'id' },
  departments: {
    groupKey: 'groupId',
    companyKey: 'companyId',
    locationKey: 'locationId',
    departmentKey: 'id',
  },
  businessSegments: { groupKey: 'groupId', companyKey: 'companyId', segmentKey: 'id' },
  businessVerticals: {
    groupKey: 'groupId',
    companyKey: 'companyId',
    segmentKey: 'segmentId',
    verticalKey: 'id',
  },
}

function Rung({ level, Icon, index, allowed, total, visible, reason, onNavigate, live }) {
  const body = (
    <>
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-md transition-transform duration-fast ease-spring ${
          allowed ? 'bg-accent-faint text-accent' : 'bg-ink-faint text-muted'
        } ${onNavigate ? 'group-hover:scale-110' : ''}`}
      >
        {allowed ? <Icon className="size-4" /> : <LockIcon className="size-4" />}
      </span>

      <span className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <Badge tone="neutral">{level.id}</Badge>
          <span className="font-head truncate text-base font-bold">{level.title}</span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">{level.blurb}</span>
        <span className="mt-0.5 block truncate text-2xs text-muted">
          e.g. {level.example}
        </span>
      </span>

      {!live && <span className="shrink-0 text-right">
        <span className="font-head block text-lg font-bold tabular-nums">{visible}</span>
        <span className="block text-2xs text-muted tabular-nums">
          of {total} in scope
        </span>
      </span>}
    </>
  )

  const shape =
    'flex w-full items-center gap-3.5 rounded-3xl border px-4 py-3 transition-[border-color,background-color,translate,box-shadow] duration-fast ease-swift'

  if (!onNavigate) {
    return (
      <div
        title={reason ?? undefined}
        style={stagger(index * 2 + 1, { step: 70, base: 160 })}
        className={`animate-rise-sm ${shape} ${
          allowed
            ? 'border-line-strong bg-sheen'
            : 'border-line border-dashed bg-transparent opacity-55'
        }`}
      >
        {body}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onNavigate(level.view)}
      style={stagger(index * 2 + 1, { step: 70, base: 160 })}
      className={`group animate-rise-sm ${shape} cursor-pointer border-line-strong bg-sheen hover:-translate-y-0.5 hover:border-accent/45 hover:bg-accent-faint hover:shadow-glass active:translate-y-0`}
    >
      {body}
    </button>
  )
}

/**
 * BRD §5 as a left-to-right flow.
 *
 * Separate from the containment chain on purpose: the hierarchy says where
 * data lives, the lifecycle says what happens to it. Drawing them as one
 * diagram was what made the old version hard to read.
 */
export function LifecycleFlow({ onNavigate }) {
  const { session } = useErm()

  return (
    <ol className="m-0 flex list-none flex-wrap items-stretch gap-2 p-0">
      {LIFECYCLE.map((step, i) => {
        const Icon = ICONS[step.icon] ?? GridIcon
        const allowed = canReach(session, step)

        const inner = (
          <>
            <span className="flex items-center gap-2">
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-xs ${
                  allowed ? 'bg-accent-faint text-accent' : 'bg-ink-faint text-muted'
                }`}
              >
                {allowed ? <Icon className="size-3.5" /> : <LockIcon className="size-3.5" />}
              </span>
              <span className="font-head text-2xs font-semibold text-muted tabular-nums">
                {step.module}
              </span>
            </span>
            <span className="mt-1.5 block text-sm font-semibold">{step.title}</span>
          </>
        )

        return (
          <li key={step.id} className="min-w-40 flex-1">
            {allowed && onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate(step.view)}
                style={stagger(i, { step: 50, base: 200 })}
                className="animate-rise-sm h-full w-full rounded-2xl border border-line-strong bg-sheen px-3 py-2.5 text-left transition-[border-color,background-color,translate] duration-fast ease-swift hover:-translate-y-0.5 hover:border-accent/45 hover:bg-accent-faint"
              >
                {inner}
              </button>
            ) : (
              <div
                title={unreachableReason(session, step) ?? undefined}
                style={stagger(i, { step: 50, base: 200 })}
                className="animate-rise-sm h-full rounded-2xl border border-dashed border-line px-3 py-2.5 opacity-55"
              >
                {inner}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export { SCOPE_LABELS }
