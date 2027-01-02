import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import Assistant from './components/Assistant'
import ClaudeDots from './components/ClaudeDots'
import EmptyState from './components/EmptyState'
import LicenseBlocked from './components/LicenseBlocked'
import LoginCard from './components/LoginCard'
import Panel from './components/Panel'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import { useErm } from './context/ErmContext'
import { useBranding } from './hooks/useBranding'
import { useMotionGate } from './hooks/useMotionGate'
import { useTheme } from './hooks/useTheme'
import { canReach } from './lib/access'
import { MODULES } from './lib/modules'
import { defaultViewFor, findNavItem } from './lib/navigation'

/**
 * Screens are code-split with React.lazy so the initial bundle (login + shell)
 * is small and paints fast. Each view's chunk is fetched on first navigation
 * and cached by the browser thereafter, with a loader shown via <Suspense>.
 */
const AccessHierarchyView = lazy(() => import('./views/AccessHierarchyView'))
const ApprovalsView = lazy(() => import('./views/ApprovalsView'))
const AuditView = lazy(() => import('./views/AuditView'))
const CategoryManagementView = lazy(() => import('./views/CategoryManagementView'))
const CategoryRecordsView = lazy(() => import('./views/CategoryRecordsView'))
const DashboardView = lazy(() => import('./views/DashboardView'))
const ErmConfigView = lazy(() => import('./views/ErmConfigView'))
const LicensingView = lazy(() => import('./views/LicensingView'))
const ModuleView = lazy(() => import('./views/ModuleView'))
const NotificationsView = lazy(() => import('./views/NotificationsView'))
const OrganizationView = lazy(() => import('./views/OrganizationView'))
const ProfileView = lazy(() => import('./views/ProfileView'))
const CompanyView = lazy(() => import('./views/live/CompanyView'))
const UsersView = lazy(() => import('./views/live/UsersView'))
const OrgModuleMapView = lazy(() => import('./views/live/OrgModuleMapView'))
const OrgSetupWizard = lazy(() => import('./views/live/OrgSetupWizard'))
const BranchView = lazy(() => import('./views/live/OrgUnitViews').then((m) => ({ default: m.BranchView })))
const DepartmentView = lazy(() => import('./views/live/OrgUnitViews').then((m) => ({ default: m.DepartmentView })))
const SegmentView = lazy(() => import('./views/live/OrgUnitViews').then((m) => ({ default: m.SegmentView })))
const VerticalView = lazy(() => import('./views/live/OrgUnitViews').then((m) => ({ default: m.VerticalView })))
const LiveRolesView = lazy(() => import('./views/live/LiveRolesView'))
const LiveRightsView = lazy(() => import('./views/live/LiveRightsView'))
const PermissionsView = lazy(() => import('./views/PermissionsView'))
const ReportsView = lazy(() => import('./views/ReportsView'))
const RolesView = lazy(() => import('./views/RolesView'))
const UserRightsView = lazy(() => import('./views/UserRightsView'))

/**
 * Views with bespoke layouts. Everything else is a schema-driven ModuleView,
 * resolved from the module registry by the same id.
 *
 * Keys are the BRD §4.4 page ids, except where a page is served by several
 * screens (User & Role Management is four) or where one screen covers a page
 * plus its sub-sections (Notifications covers §8.1 through §8.3).
 */
export const CUSTOM_VIEWS = {
  dashboard: DashboardView,
  organizations: OrganizationView,
  'live-companies': CompanyView,
  'live-branches': BranchView,
  'live-departments': DepartmentView,
  'live-segments': SegmentView,
  'live-verticals': VerticalView,
  'live-users': UsersView,
  'live-roles': LiveRolesView,
  'live-permissions': LiveRightsView,
  roles: RolesView,
  permissions: PermissionsView,
  'user-rights': UserRightsView,
  approvals: ApprovalsView,
  notifications: NotificationsView,
  reports: ReportsView,
  licensing: LicensingView,
  'system-config': ErmConfigView,
  'category-management': CategoryManagementView,
  'org-module-map': OrgModuleMapView,
  'org-setup-wizard': OrgSetupWizard,
  'data-entry': CategoryRecordsView,
  audit: AuditView,
  'access-hierarchy': AccessHierarchyView,
  profile: ProfileView,
}

/**
 * @param initialView  the screen to open on mount. Still resolved against the
 *                     session's permissions like any other request, so this
 *                     cannot be used to reach a gated page. Used by the render
 *                     smoke test to mount each screen in the real shell.
 */
export default function App({ initialView = null }) {
  const { session, licenseBlocked } = useErm()
  const { theme, setTheme } = useTheme()

  // Overlay the signed-in company's brand accent on top of the chosen theme.
  useBranding(session)

  const [requested, setRequested] = useState(initialView)
  const [menuOpen, setMenuOpen] = useState(false)
  // Desktop sidebar collapse. It auto-collapses when a screen is chosen, and
  // the TopBar menu button reopens it. Mobile uses `menuOpen` (a drawer).
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [query, setQuery] = useState('')

  /**
   * The view actually rendered.
   *
   * Resolved rather than stored, so a view the session can't reach — because
   * they just signed in as a different role, or a permission was revoked
   * while they were on the page — falls back to their first allowed screen
   * instead of rendering a locked door.
   */
  const view = useMemo(() => {
    if (!session) return null

    const item = findNavItem(requested)
    if (item && canReach(session, item)) return requested

    return defaultViewFor(session)
  }, [requested, session])

  // Suspends the frost while each view's entrance plays. See useMotionGate.
  useMotionGate([view, session?.userId])

  // Clear the search box when changing screens — it filters the current list.
  useEffect(() => {
    setQuery('')
  }, [view])

  // Escape closes the mobile drawer.
  useEffect(() => {
    if (!menuOpen) return

    const onKeyDown = (e) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  if (!session) {
    return <LoginCard theme={theme} onThemeChange={setTheme} />
  }

  // A signed-in user whose tenant licence has lapsed sees only the lock-out
  // screen — not the console, the sidebar or the assistant. Super Admin is
  // exempt (licenseBlocked is false for them) so they can renew it.
  if (licenseBlocked) {
    return <LicenseBlocked />
  }

  function handleNavigate(next) {
    setRequested(next)
    setMenuOpen(false) // close the mobile drawer
    setSidebarCollapsed(true) // collapse the desktop sidebar after choosing
  }

  return (
    <div className="canvas h-dvh overflow-hidden">
      <div className="flex h-full gap-4 p-4 max-md:gap-0 max-md:p-0">
        <Sidebar
          view={view}
          onNavigate={handleNavigate}
          open={menuOpen}
          desktopCollapsed={sidebarCollapsed}
          onReopen={() => setSidebarCollapsed(false)}
          onClose={() => setMenuOpen(false)}
        />

        <div className="flex h-full min-w-0 flex-1 flex-col gap-4 overflow-hidden max-md:gap-2.5 max-md:p-2.5">
          <TopBar
            query={query}
            menuOpen={menuOpen}
            sidebarCollapsed={sidebarCollapsed}
            theme={theme}
            onThemeChange={setTheme}
            onQueryChange={setQuery}
            onToggleMenu={() => {
              setMenuOpen((open) => !open) // mobile drawer
              setSidebarCollapsed((c) => !c) // desktop collapse
            }}
            onOpenNotifications={() => handleNavigate('notifications')}
            onOpenProfile={() => handleNavigate('profile')}
          />

          {/* Keying on `view` remounts the subtree, so each page replays its
              entrance stagger instead of swapping in instantly. */}
          <main key={view} className="flex-1 overflow-y-auto px-0.5 pt-0.5 pb-6">
            <Suspense
              fallback={
                <div className="grid h-full place-items-center">
                  <ClaudeDots size={48} label="Loading screen" />
                </div>
              }
            >
              <Screen view={view} query={query} onNavigate={handleNavigate} />
            </Suspense>
          </main>
        </div>
      </div>

      {/* Floating assistant, on every signed-in screen. Its answers are
          scoped by the same context the rest of the app uses, and its
          deep-links reuse the view router. */}
      <Assistant onNavigate={handleNavigate} />
    </div>
  )
}

function Screen({ view, query, onNavigate }) {
  const Custom = CUSTOM_VIEWS[view]
  if (Custom) return <Custom query={query} onNavigate={onNavigate} />

  const module = MODULES[view]
  if (module) return <ModuleView module={module} query={query} />

  return (
    <Panel title="Nothing to show">
      <EmptyState>
        This account has no screens available. Sign in as another demo user to see the console.
      </EmptyState>
    </Panel>
  )
}
