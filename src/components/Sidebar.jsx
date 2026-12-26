import { useMemo, useState } from 'react'
import { useErm } from '../context/ErmContext'
import { useProfile } from '../hooks/useProfile'
import { useLiveOrgName } from '../hooks/useLiveOrgName'
import { stagger } from '../lib/motion'
import { visibleNav } from '../lib/navigation'
import { isSuperAdminSession } from '../lib/access'
import { roleLabelOf, scopeLabelOf } from '../lib/profile'
import Badge from './Badge'
import { BRAND, WORD } from './BrandLogo'
import BrandMark from './BrandMark'
import ConfirmDialog from './ConfirmDialog'
import { ResetIcon, SignOutIcon } from './icons'

/** How many reachable screens a section holds, shown beside its heading. */
function countScreens(items) {
  return items.reduce(
    (n, item) => n + (item.id && !item.unreachable ? 1 : 0) + countScreens(item.children ?? []),
    0,
  )
}

/** Ids of every group that contains the given view, so it can be auto-opened. */
function pathToView(items, view, trail = []) {
  for (const item of items) {
    const key = item.id ?? item.label
    if (item.id === view) return trail
    const found = pathToView(item.children ?? [], view, [...trail, key])
    if (found) return found
  }
  return null
}

/**
 * Primary navigation.
 *
 * Sections are named for their subject, with the owning tier spelled out
 * beneath. Permissions prune the tree before it renders, so a Company Admin's
 * sidebar is a different shape rather than the same shape with items greyed
 * out — and their own section is sorted to the top.
 *
 * A section you see but don't own is a level delegating down to you: a Company
 * Admin holds read-only Branches and Departments, so "Organization" appears
 * for them, labelled with the level that owns it. "You are here" marks your
 * own section.
 */
export default function Sidebar({ view, onNavigate, open, desktopCollapsed = false, onReopen, onClose }) {
  const { session, signOut, resetDemo } = useErm()
  const profile = useProfile()
  const liveOrgName = useLiveOrgName()
  const [confirmReset, setConfirmReset] = useState(false)

  const sections = useMemo(() => {
    const nav = visibleNav(session)
    // A Super Admin's dashboard is the org-wide platform dashboard, not the
    // per-tenant ERM one — relabel the sidebar entry to match the screen.
    if (!isSuperAdminSession(session)) return nav
    return nav.map((section) => ({
      ...section,
      items: section.items.map((item) =>
        item.id === 'dashboard' ? { ...item, name: 'Super Admin Dashboard' } : item,
      ),
    }))
  }, [session])

  // Groups containing the active view start open; the rest keep their
  // default. Keyed by group id so toggling one doesn't disturb the others.
  const activeTrail = useMemo(() => {
    for (const section of sections) {
      const trail = pathToView(section.items, view)
      if (trail) return new Set(trail)
    }
    return new Set()
  }, [sections, view])

  const [collapsed, setCollapsed] = useState(() => new Set())

  const toggle = (key) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  // Flat index across the whole tree so the mount stagger runs top to bottom.
  const counter = { row: 0 }

  return (
    <>
      {/* Drawer backdrop, mobile only. Stays mounted so it can fade. */}
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        aria-label="Close menu"
        onClick={onClose}
        className={`fixed inset-0 z-20 bg-scrim transition-opacity duration-base ease-swift md:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Desktop sizing shell. Only THIS element's width animates between the
          open (w-76) and collapsed (w-14) states, so the layout gap moves as a
          single smooth slide. The rail and the nav live inside it, stacked, so
          they never fight over flex width mid-transition (that caused the
          "stuck halfway" jostle). On mobile the shell is contents-only and the
          nav positions itself as the fixed drawer. */}
      <div
        className={`relative z-30 h-full shrink-0 max-md:contents ${
          desktopCollapsed ? 'md:w-14' : 'md:w-76'
        }`}
      >
        {/* Collapsed rail — desktop only, absolutely positioned so it never
            adds to the flex width. Fades in once the shell has narrowed. */}
        <div
          style={{
            transition: 'opacity 200ms var(--ease-swift)',
          }}
          className={`glass absolute inset-0 z-10 hidden flex-col items-center gap-3 rounded-4xl px-2 py-5 ${
            desktopCollapsed
              ? 'md:flex md:opacity-100 md:delay-150'
              : 'md:pointer-events-none md:opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={onReopen}
            aria-label="Open navigation menu"
            className="group grid size-10 place-items-center rounded-2xl bg-brand text-white shadow-nav transition-transform duration-fast ease-spring hover:scale-105 active:scale-95"
          >
            <ExpandRailIcon />
          </button>
          <div className="mt-1">
            <BrandMark />
          </div>
        </div>

        <nav
          aria-label="Primary"
          aria-hidden={desktopCollapsed ? true : undefined}
          style={{
            // Only transform + opacity animate — both are GPU-composited and
            // DON'T reflow the (chart-heavy) dashboard, so the slide stays
            // smooth. The shell width snaps instantly (a single reflow) rather
            // than tweening per frame, which was the source of the lag.
            transition: 'transform 320ms var(--ease-exit), opacity 240ms var(--ease-swift)',
            willChange: 'transform, opacity',
          }}
          className={`glass absolute top-0 bottom-0 left-0 z-20 flex w-76 flex-col overflow-y-auto overflow-x-hidden rounded-5xl px-3.5 py-5 max-md:fixed max-md:top-2.5 max-md:left-0 max-md:h-[calc(100%-1.25rem)] max-md:w-80 max-md:rounded-l-none max-md:transition-transform max-md:duration-base max-md:ease-exit ${
            open ? 'max-md:translate-x-0' : 'max-md:-translate-x-full'
          } ${
            desktopCollapsed
              ? 'md:pointer-events-none md:-translate-x-full md:opacity-0'
              : 'md:translate-x-0 md:opacity-100'
          }`}
        >
        <div className="animate-slide-in flex items-center gap-2.5 px-2 pt-1 pb-4">
          <BrandMark />
          <span className="font-head text-xl font-bold tracking-[-0.01em]">
            <span className="sr-only">{BRAND}</span>
            <span aria-hidden="true">{WORD}</span>
            <span aria-hidden="true" className="inline-block align-top text-[0.44em]">
              &reg;
            </span>
          </span>
          <Badge tone="accent">ERM</Badge>
        </div>

        {/* Who you are, and the boundary everything below is filtered to. */}
        <div
          className="animate-slide-in mb-1 rounded-2xl border border-line bg-sheen px-3 py-2.5"
          style={stagger(counter.row++, { step: 40, base: 110 })}
        >
          <p className="truncate text-sm font-semibold">{profile.fullName}</p>
          <p className="truncate text-2xs text-muted" title={roleLabelOf(profile)}>
            {roleLabelOf(profile)}
          </p>
          <p className="mt-1.5 truncate text-2xs text-muted">
            <span className="text-accent">Scope:</span>{' '}
            {liveOrgName ?? scopeLabelOf(profile)}
          </p>
        </div>

        {sections.map((section) => (
          <div key={section.id}>
              {/* Subject on the first line, owning tier on the second. The
                  tier used to be the only label, which read as a claim about
                  who you are rather than who owns the screens. */}
              <div
                style={stagger(counter.row++, { step: 40, base: 110 })}
                className="animate-slide-in mt-3.5 mb-1.5 flex items-start gap-1.5 px-2.5"
              >
                <span className="min-w-0 flex-1">
                  <h2 className="font-head truncate text-xs font-bold tracking-wide text-ink uppercase">
                    {section.label}
                  </h2>
                  {section.level && (
                    <span className="mt-0.5 block truncate text-2xs text-muted">
                      {section.level}
                    </span>
                  )}
                </span>

                <span className="shrink-0 pt-0.5 text-2xs text-muted tabular-nums">
                  {countScreens(section.items)}
                </span>
              </div>

            <NavItems
              items={section.items}
              view={view}
              depth={0}
              onNavigate={onNavigate}
              collapsed={collapsed}
              activeTrail={activeTrail}
              onToggle={toggle}
              counter={counter}
            />
          </div>
        ))}

        <h2
          style={stagger(counter.row++, { step: 40, base: 110 })}
          className="font-head animate-slide-in mt-3.5 mb-1.5 px-2.5 text-xs font-bold tracking-wide text-ink uppercase"
        >
          Session
        </h2>

        <SideButton
          Icon={ResetIcon}
          label="Reset demo data"
          onClick={() => setConfirmReset(true)}
          index={counter.row++}
        />
        <SideButton Icon={SignOutIcon} label="Sign out" onClick={signOut} index={counter.row++} />
        </nav>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset the demo data?"
        name="Every change you've made"
        impact={[]}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemo()
          setConfirmReset(false)
          signOut()
        }}
      />
    </>
  )
}

/**
 * Recursive branch renderer.
 *
 * Two row shapes, deliberately unalike: a screen is a pill with an icon chip,
 * a group is a bare caps row with a chevron. They used to share the same pill
 * and icon chip and differ only in text colour, so a label you couldn't open
 * looked like a link that didn't work.
 *
 * Nested levels get a left hairline and indent so the grouping is visible
 * without relying on indentation alone.
 */
function NavItems({ items, view, depth, onNavigate, collapsed, activeTrail, onToggle, counter }) {
  return (
    <ul
      className={`m-0 list-none p-0 ${depth > 0 ? 'ml-2.5 border-l border-line pl-1.5' : ''}`}
    >
      {items.map((item) => {
        const key = item.id ?? item.label
        const children = item.children ?? []
        const hasChildren = children.length > 0

        // Groups default to open; anything on the path to the active view is
        // forced open so the current screen is always visible in context.
        const isOpen = activeTrail.has(key) || !collapsed.has(key)
        const active = item.id === view

        return (
          <li key={key}>
            <div className="flex items-stretch gap-0.5">
              {item.id && !item.unreachable ? (
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  style={stagger(counter.row++, { step: 40, base: 110 })}
                  className={`group animate-slide-in flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left font-semibold transition-[color,background-color,box-shadow,translate] duration-fast ease-swift focus-visible:-outline-offset-2 active:scale-[0.98] ${
                    depth > 0 ? 'text-sm' : 'text-base'
                  } ${
                    active
                      ? 'bg-brand text-white shadow-nav'
                      : 'hover:translate-x-0.5 hover:bg-sheen'
                  }`}
                >
                  <span
                    className={`grid shrink-0 place-items-center rounded-xs transition-[background-color,scale] duration-fast ease-spring group-hover:scale-110 ${
                      depth > 0 ? 'size-5.5' : 'size-6.5'
                    } ${active ? 'bg-white/20' : 'bg-ink-faint'}`}
                  >
                    <item.Icon className={depth > 0 ? 'size-3' : 'size-3.5'} />
                  </span>
                  <span className="min-w-0 truncate">{item.name}</span>
                </button>
              ) : (
                /* Grouping label, or a gated parent kept for its children.
                   One target for the whole row — the chevron lives inside the
                   button rather than beside it, so there's no second hit area
                   that looks the same but does something else. */
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => onToggle(key)}
                  style={stagger(counter.row++, { step: 40, base: 110 })}
                  className="animate-slide-in font-head flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-2.5 pt-2.5 pb-1 text-left text-2xs font-bold tracking-wide text-muted uppercase transition-colors duration-fast ease-swift hover:text-ink"
                >
                  <Chevron open={isOpen} />
                  <span className="min-w-0 truncate">{item.name ?? item.label}</span>
                </button>
              )}

              {/* Separate disclosure control, for a parent that is both a
                  screen and a group. Nothing in NAV is shaped that way today,
                  but the recursion supports it. */}
              {hasChildren && item.id && !item.unreachable && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${item.name}`}
                  onClick={() => onToggle(key)}
                  className="grid w-6 shrink-0 place-items-center rounded-lg text-muted transition-[background-color,color] duration-fast hover:bg-sheen hover:text-ink"
                >
                  <Chevron open={isOpen} />
                </button>
              )}
            </div>

            {hasChildren && isOpen && (
              <NavItems
                items={children}
                view={view}
                depth={depth + 1}
                onNavigate={onNavigate}
                collapsed={collapsed}
                activeTrail={activeTrail}
                onToggle={onToggle}
                counter={counter}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Icon for the collapsed-rail reopen button: a menu with a right chevron. */
function ExpandRailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-5 transition-transform duration-fast ease-swift group-hover:translate-x-0.5"
    >
      <path d="M4 6h10M4 12h7M4 18h10" />
      <path d="M15 9l3 3-3 3" />
    </svg>
  )
}

function Chevron({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`size-3 transition-transform duration-fast ease-swift ${
        open ? 'rotate-90' : ''
      }`}
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

function SideButton({ Icon, label, onClick, index }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={stagger(index, { step: 40, base: 110 })}
      className="group animate-slide-in flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left text-base font-semibold transition-[color,background-color,translate] duration-fast ease-swift hover:translate-x-0.5 hover:bg-sheen focus-visible:-outline-offset-2 active:scale-[0.98]"
    >
      <span className="grid size-6.5 shrink-0 place-items-center rounded-xs bg-ink-faint transition-transform duration-fast ease-spring group-hover:scale-110">
        <Icon className="size-3.5" />
      </span>
      <span>{label}</span>
    </button>
  )
}
