import EmptyState from './EmptyState'
import Panel from './Panel'
import StatCard from './StatCard'
import { ChartBar, ChartDonut, ChartLine } from './RiskCharts'
import {
  BranchIcon,
  BuildingIcon,
  CompanyIcon,
  DepartmentIcon,
  GridIcon,
  KeyIcon,
  LayersIcon,
  LockIcon,
  PeopleIcon,
  ShieldIcon,
  SitemapIcon,
  SlidersIcon,
  UserCheckIcon,
  VerticalIcon,
} from './icons'

/**
 * Super Admin dashboard.
 *
 * The backend's Super Admin sits above the tenant model and gets an org-wide
 * dashboard of its own, served by GET /org/dashboard/get-dashboard-data/{period}
 * (wired through useSuperAdminDashboard). The payload (verified live) nests a
 * `data` object with platform-wide counts:
 *
 *   totalUsers          headline user count
 *   userCounts          users per plan (Basic / Advance / Enterprise / …) + total
 *   organizationStatus  org count per status (ACTIVE, …)
 *   planDistribution    organizations per plan
 *   organizationCount   orgs per region / state
 *   userGrowth          12-month new-user series (Jan … Dec)
 *
 * This screen also doubles as the jump-off point to the platform management
 * surfaces the Super Admin owns — organizations, roles, rights, companies and
 * the business hierarchy (departments / branches / segments / verticals).
 *
 * Every section reads defensively: a missing block is skipped rather than
 * throwing, so an older/trimmed payload still renders what it does carry.
 */

/**
 * The surfaces a Super Admin can reach, matching the access allow-list in
 * lib/access.SUPER_ADMIN_VIEWS. `view` is the App.jsx nav id.
 */
const QUICK_ACCESS = [
  // Organization & access management.
  { view: 'organizations', label: 'Organizations', Icon: BuildingIcon, hint: 'Tenant onboarding & org management' },
  { view: 'live-roles', label: 'Roles', Icon: LockIcon, hint: 'Role management' },
  { view: 'live-permissions', label: 'Rights', Icon: KeyIcon, hint: 'Right / permission management' },
  { view: 'live-companies', label: 'Companies', Icon: CompanyIcon, hint: 'Company management' },
  { view: 'live-users', label: 'Users', Icon: PeopleIcon, hint: 'User management' },
  { view: 'live-departments', label: 'Departments', Icon: DepartmentIcon, hint: 'Business function / department' },
  { view: 'live-branches', label: 'Branches', Icon: BranchIcon, hint: 'Branch management' },
  { view: 'live-segments', label: 'Segments', Icon: LayersIcon, hint: 'Business segment' },
  { view: 'live-verticals', label: 'Verticals', Icon: VerticalIcon, hint: 'Business vertical' },
  // Configuration + own account.
  { view: 'system-config', label: 'System configuration', Icon: SlidersIcon, hint: 'Platform & ERM configuration' },
  { view: 'category-management', label: 'Category management', Icon: GridIcon, hint: 'Data-entry categories' },
  { view: 'access-hierarchy', label: 'Access hierarchy', Icon: SitemapIcon, hint: 'Scope & tier model' },
  { view: 'licensing', label: 'Licensing', Icon: KeyIcon, hint: 'Plans, seats & renewals' },
  { view: 'profile', label: 'My profile', Icon: UserCheckIcon, hint: 'Your account' },
]

const MONTH_ORDER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const DONUT_COLORS = [
  'var(--color-accent)',
  'var(--color-info)',
  'var(--color-accent-2)',
  'var(--color-warn)',
  'var(--color-muted)',
  'var(--color-ink-dim)',
]

/** Sum the numeric values of a plain `{ key: count }` map. */
function sumMap(map) {
  if (!map || typeof map !== 'object') return 0
  return Object.values(map).reduce((s, v) => s + (Number(v) || 0), 0)
}

/** `{ key: count }` → donut/bar data, dropping zeros, newest colour per slice. */
function toSlices(map, { dropKeys = [] } = {}) {
  if (!map || typeof map !== 'object') return []
  return Object.entries(map)
    .filter(([k, v]) => !dropKeys.includes(k) && Number(v) > 0)
    .map(([label, value], i) => ({
      label,
      value: Number(value),
      color: DONUT_COLORS[i % DONUT_COLORS.length],
    }))
}

export default function SuperAdminDashboard({
  data: payload,
  loading = false,
  error = null,
  onRetry,
  onNavigate,
}) {
  // The counts live under `data`; tolerate a flattened payload too.
  const d = payload?.data ?? payload ?? null

  const totalUsers = d?.totalUsers ?? d?.userCounts?.total ?? null
  const activeOrgs = d?.organizationStatus?.ACTIVE ?? null
  const totalOrgs = sumMap(d?.organizationStatus) || sumMap(d?.organizationCount) || null
  const regionCount = d?.organizationCount ? Object.keys(d.organizationCount).length : null

  // Users per plan: drop the `total` bucket, it's a sum not a slice.
  const planUserSlices = toSlices(d?.userCounts, { dropKeys: ['total'] })
  const planOrgSlices = toSlices(d?.planDistribution)

  // Orgs per region, largest first, so the bar reads top-down.
  const regionBars = toSlices(d?.organizationCount).sort((a, b) => b.value - a.value)

  // 12-month growth in calendar order; only the months the payload sent.
  const growth = d?.userGrowth
    ? MONTH_ORDER.filter((m) => m in d.userGrowth).map((m) => ({
        label: m,
        users: Number(d.userGrowth[m]) || 0,
      }))
    : []

  const hasAnySection =
    totalUsers != null ||
    planUserSlices.length > 0 ||
    planOrgSlices.length > 0 ||
    regionBars.length > 0 ||
    growth.length > 0

  return (
    <div className="mt-4 grid gap-4">
      {/* ------------------------------------------------- status / state */}
      {loading && !d && (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-sheen px-4 py-3">
          <span className="font-head text-sm font-semibold">Loading Super Admin dashboard…</span>
          <span className="min-w-0 flex-1 text-xs text-muted">
            Fetching GET /org/dashboard/get-dashboard-data.
          </span>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-warn-soft bg-warn-soft/40 px-4 py-3">
          <span className="font-head text-sm font-semibold">Could not load the dashboard</span>
          <span className="min-w-0 flex-1 text-xs text-muted">
            {error.message || 'The dashboard request did not succeed.'}
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="font-head rounded-lg border border-line-strong px-2.5 py-1 text-2xs font-semibold transition-colors duration-fast hover:bg-sheen"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* ------------------------------------------------- headline KPIs */}
      {d && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {totalUsers != null && (
            <StatCard value={totalUsers} label="Total users" tone="accent" Icon={PeopleIcon} index={0} />
          )}
          {activeOrgs != null && (
            <StatCard value={activeOrgs} label="Active organizations" tone="info" Icon={BuildingIcon} index={1} />
          )}
          {totalOrgs != null && (
            <StatCard value={totalOrgs} label="Total organizations" tone="secondary" Icon={ShieldIcon} index={2} />
          )}
          {regionCount != null && (
            <StatCard value={regionCount} label="Regions" tone="warn" Icon={GridIcon} index={3} />
          )}
        </div>
      )}

      {/* ----------------------------------- plan distribution (two donuts) */}
      {(planUserSlices.length > 0 || planOrgSlices.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {planUserSlices.length > 0 && (
            <Panel title="Users by plan" hint="user count per licence plan" index={0}>
              <ChartDonut data={planUserSlices} centerValue={totalUsers ?? undefined} centerLabel="users" />
              <Legend slices={planUserSlices} />
            </Panel>
          )}
          {planOrgSlices.length > 0 && (
            <Panel title="Organizations by plan" hint="plan distribution" index={1}>
              <ChartDonut data={planOrgSlices} centerValue={sumMap(d?.planDistribution)} centerLabel="orgs" />
              <Legend slices={planOrgSlices} />
            </Panel>
          )}
        </div>
      )}

      {/* ------------------------------------------------- user growth line */}
      {growth.length > 0 && (
        <Panel title="User growth" hint="new users per month" index={2}>
          <ChartLine
            data={growth}
            series={[{ key: 'users', label: 'New users', color: 'var(--color-accent)' }]}
          />
        </Panel>
      )}

      {/* --------------------------------------- organizations by region */}
      {regionBars.length > 0 && (
        <Panel title="Organizations by region" hint="org count per region / state" index={3}>
          <ChartBar
            data={regionBars}
            unit="organizations"
            height={Math.max(260, regionBars.length * 12)}
          />
        </Panel>
      )}

      {/* --------------------------------------------- management surfaces */}
      <Panel title="Platform management" hint="organization, access & hierarchy" index={4}>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACCESS.map(({ view, label, Icon, hint }) => (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate?.(view)}
              className="group flex items-center gap-3 rounded-2xl border border-line-strong bg-sheen px-3.5 py-3 text-left transition-[background-color,border-color] duration-fast ease-swift hover:border-accent/40 hover:bg-accent-faint"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-tint text-accent transition-transform duration-fast ease-spring group-hover:scale-110">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="font-head block truncate text-sm font-semibold">{label}</span>
                <span className="block truncate text-2xs text-muted">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      </Panel>

      {/* ------------------------------------------------------- empty state */}
      {!loading && !error && !hasAnySection && (
        <Panel title="Dashboard data" hint="GET /org/dashboard/get-dashboard-data" index={5}>
          <EmptyState>The dashboard endpoint returned no recognizable data.</EmptyState>
        </Panel>
      )}
    </div>
  )
}

/** Dot + label + value legend under a donut. */
function Legend({ slices }) {
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-x-4 gap-y-1.5 p-0">
      {slices.map((s) => (
        <li key={s.label} className="flex items-center gap-1.5 text-2xs text-muted">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
          {s.label} ({s.value})
        </li>
      ))}
    </ul>
  )
}
