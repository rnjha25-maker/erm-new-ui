import { useErm } from '../context/ErmContext'
import { useProfile } from '../hooks/useProfile'
import { useLiveScope } from '../hooks/useLiveScope'
import { SCOPE } from '../lib/access'
import { brandForSession } from '../lib/branding'
import { extraRoleCount, primaryRoleOf, roleLabelOf } from '../lib/profile'
import Badge from './Badge'
import ThemePicker from './ThemePicker'
import {
  AlertIcon,
  BranchIcon,
  BuildingIcon,
  CompanyIcon,
  DepartmentIcon,
  GridIcon,
  LayersIcon,
  MenuIcon,
  SearchIcon,
  VerticalIcon,
} from './icons'

/**
 * Header: scope context, search, theme and the signed-in user.
 *
 * The organization and company read as chips rather than a switcher, because
 * scope isn't a preference — it comes from the user's own assignment, and
 * letting them change it here would contradict the access model.
 */
export default function TopBar({
  query,
  onQueryChange,
  onToggleMenu,
  menuOpen,
  sidebarCollapsed = false,
  theme,
  onThemeChange,
  onOpenNotifications,
  onOpenProfile,
}) {
  const { session, all } = useErm()
  const { scope } = session

  // Name, email and role all come from one resolver, so the header can't
  // disagree with the sidebar card or the profile screen.
  const profile = useProfile()
  const primaryRole = primaryRoleOf(profile)
  const moreRoles = extraRoleCount(profile)
  // Real org name for a live session (the seed scope would otherwise show a
  // demo group name like "Komorebi Industries Group").
  const liveScope = useLiveScope()

  const unread = all('notifications').filter(
    (n) => n.userId === session.userId && !n.read,
  ).length

  // The company (or inherited group) brand in force, for the theme picker's
  // explanatory note. `brandForSession` is the same resolver useBranding uses.
  const brandColor = brandForSession(session)
  const brand = brandColor
    ? { color: brandColor, name: session.scope.company?.name ?? session.scope.group?.name ?? '' }
    : null

  // `relative z-10` is load-bearing. `glass` applies a backdrop-filter, which
  // makes this header its own stacking context, so the theme popover's
  // z-index can't escape it. Stays below the drawer scrim (z-20) and drawer (z-30).
  return (
    <header className="glass animate-surface-in relative z-10 flex shrink-0 items-center gap-3.5 rounded-3xl px-5.5 py-3.5 max-md:gap-2.5 max-md:rounded-2xl max-md:px-4 max-md:py-3">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label={
          sidebarCollapsed || !menuOpen ? 'Open navigation menu' : 'Close navigation menu'
        }
        aria-expanded={menuOpen || !sidebarCollapsed}
        className="grid size-9.5 shrink-0 place-items-center rounded-md border border-glass-border bg-sheen transition-[scale,background-color] duration-fast ease-spring hover:scale-105 active:scale-95"
      >
        <MenuIcon
          className={`size-4.5 transition-transform duration-base ease-exit ${
            menuOpen ? 'rotate-90' : ''
          }`}
        />
      </button>

      <div className="flex min-w-0 items-center gap-2 max-md:hidden">
        {/* The §3.1 chain down to wherever the session actually sits, so the
            boundary is legible at a glance and not only on the scope banner. */}
        {scope.type === SCOPE.ALL ? (
          <span className="font-head flex items-center gap-2 text-md font-semibold">
            <GridIcon className="size-4 shrink-0 text-accent" />
            All entities
          </span>
        ) : (
          crumbs(scope, liveScope).map((crumb, i) => (
            <span key={crumb.label} className="flex min-w-0 items-center gap-2">
              {i > 0 && (
                <span className="text-muted" aria-hidden="true">
                  /
                </span>
              )}
              <span
                className={
                  i === 0
                    ? 'font-head flex min-w-0 items-center gap-2 text-md font-semibold'
                    : 'flex min-w-0 items-center gap-1.5 text-sm text-muted'
                }
              >
                <crumb.Icon
                  className={`shrink-0 ${i === 0 ? 'size-4 text-accent' : 'size-3.5'}`}
                />
                <span className="truncate">{crumb.label}</span>
              </span>
            </span>
          ))
        )}
      </div>

      <div className="group relative max-w-80 flex-1 max-md:hidden">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted transition-colors duration-fast group-focus-within:text-accent" />
        <label htmlFor="search" className="sr-only">
          Search the current screen
        </label>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search this screen…"
          className="w-full rounded-xl border-[1.5px] border-line-soft bg-sheen py-2.5 pr-4 pl-10 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
        />
      </div>

      <div className="ml-auto flex items-center gap-2.5">
        {/* The primary role, in the user's ASSIGNED brand colour (same colour
            as their avatar). Falls back to the accent tone when no brand is
            set. A count shows when there are more roles. */}
        {brandColor ? (
          <span
            className="font-head inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold whitespace-nowrap text-white max-lg:sr-only"
            style={{ background: brandColor }}
            title={roleLabelOf(profile)}
          >
            {primaryRole}
            {moreRoles > 0 && <span className="opacity-80">+{moreRoles}</span>}
          </span>
        ) : (
          <Badge tone="accent" className="max-lg:sr-only" title={roleLabelOf(profile)}>
            {primaryRole}
            {moreRoles > 0 && <span className="opacity-70">+{moreRoles}</span>}
          </Badge>
        )}

        {/* §8.1 — "a bell icon notification centre with unread count badge". */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={
            unread === 0 ? 'Notifications — none unread' : `Notifications — ${unread} unread`
          }
          className="relative grid size-9.5 shrink-0 place-items-center rounded-md border border-glass-border bg-sheen transition-[scale,background-color] duration-fast ease-spring hover:scale-105 hover:bg-accent-faint active:scale-95"
        >
          <AlertIcon className="size-4.5" />

          {unread > 0 && (
            <span
              aria-hidden="true"
              className="font-head absolute -top-1 -right-1 grid min-w-4.5 place-items-center rounded-full bg-warn px-1 text-[9px] font-bold text-white tabular-nums"
            >
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        <ThemePicker theme={theme} onChange={onThemeChange} brand={brand} />

        {/* The signed-in chip opens the profile. It was a static label; the
            account details it summarises now have a screen to live on, and
            this is where someone looks for them. */}
        <button
          type="button"
          onClick={onOpenProfile}
          title={`${profile.fullName} · ${profile.email} · ${roleLabelOf(profile)} — view profile`}
          aria-label={`View profile for ${profile.fullName}`}
          className="group flex shrink-0 items-center gap-2.5 rounded-full text-left transition-opacity duration-fast hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {profile.profileImageUrl ? (
            <img
              src={profile.profileImageUrl}
              alt=""
              className="size-9.5 shrink-0 rounded-full object-cover shadow-avatar transition-transform duration-fast ease-spring group-hover:scale-110"
            />
          ) : (
            <span className="bg-brand font-head grid size-9.5 shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-avatar transition-transform duration-fast ease-spring group-hover:scale-110">
              {profile.initials}
            </span>
          )}
          <span className="flex min-w-0 flex-col leading-tight max-md:hidden">
            <span className="font-head truncate text-sm font-semibold text-ink">
              {profile.fullName}
            </span>
            <span className="truncate text-2xs text-muted">{profile.email}</span>
            <span
              className="font-head truncate text-2xs font-semibold text-accent"
              style={brandColor ? { color: brandColor } : undefined}
            >
              {primaryRole}
              {moreRoles > 0 && (
                <span className="font-normal text-muted"> +{moreRoles} more</span>
              )}
            </span>
          </span>
        </button>
      </div>
    </header>
  )
}

/**
 * The §3.1 containment chain for a session, outermost first.
 *
 * Built from whatever the session actually resolved to rather than from the
 * role's declared scope — a Company Admin with no company assignment sits at
 * group level, and the breadcrumb should say so.
 */
function crumbs(scope, live = { live: false }) {
  // Live session: the REAL org → company chain. The backend assigns users to
  // an org and (for company-scoped accounts) a company only — no branch or
  // department — so no seed location / department is shown for a live user.
  if (live.live) {
    return [
      live.orgName && { label: live.orgName, Icon: BuildingIcon },
      live.companyId && live.companyName && { label: live.companyName, Icon: CompanyIcon },
    ].filter(Boolean)
  }
  return [
    scope.group && { label: scope.group.name, Icon: BuildingIcon },
    scope.company && { label: scope.company.name, Icon: CompanyIcon },
    scope.location && { label: scope.location.name, Icon: BranchIcon },
    scope.department && { label: scope.department.name, Icon: DepartmentIcon },
    scope.segment && { label: scope.segment.name, Icon: LayersIcon },
    scope.vertical && { label: scope.vertical.name, Icon: VerticalIcon },
  ].filter(Boolean)
}
