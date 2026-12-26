/**
 * Sidebar structure — one declarative tree, edited here and nowhere else.
 *
 * Sections follow the BRD §4.4 application pages, because that table is both
 * the permission vocabulary and the product's own list of screens. Keeping
 * the sidebar on the same spine means a page can't exist in the matrix
 * without somewhere to live, or vice versa.
 *
 *   DASHBOARD                  §7
 *   ORG HIERARCHY SETUP        §3   L1 group company down to L6 vertical
 *   USER & ROLE MANAGEMENT     §4   users, roles, permissions, user rights
 *   ERM LIFECYCLE              §5   the seven modules, in document order
 *   GOVERNANCE                 §6   workflow config, approval inbox, audit
 *   ANALYTICS & REPORTING      §7   reports and export
 *   NOTIFICATIONS              §8   trigger matrix, email dashboards
 *   SYSTEM                     §4.4 system configuration
 *   PLATFORM                         the access-hierarchy explainer
 *
 * Gating, all applied by lib/access.js:
 *   permission     the §4.4 code a screen sits behind
 *   requiresScope  pins a screen to one tier, for cases a permission can't
 *                  express. Unused now that every page has its own code, but
 *                  kept because the resolver still honours it.
 *
 * An entry with `children` and no `id` is a grouping label, not a screen.
 * Groups left with a single child are collapsed into it, so pruning can't
 * leave a wrapper around one item.
 */

import { canReach } from "./access";
import { MODULES } from "./modules";
import {
  BranchIcon,
  BuildingIcon,
  ChartIcon,
  ClipboardIcon,
  CompanyIcon,
  DepartmentIcon,
  GaugeIcon,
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
} from "../components/icons";

/**
 * A nav entry for a schema-driven screen.
 *
 * Label and view permission are read off the module rather than repeated, so
 * renaming a module or changing its page updates the sidebar with it, and the
 * sidebar label always matches the heading ModuleView renders.
 */
function fromModule(id, Icon, extra = {}) {
  const mod = MODULES[id];
  if (!mod) throw new Error(`navigation: unknown module "${id}"`);

  return {
    id,
    name: mod.plural,
    Icon,
    permission: mod.permissions.view,
    ...extra,
  };
}

export const NAV = [
  {
    id: "sec-dashboard",
    label: "Dashboard",
    level: "BRD §7",
    items: [
      {
        id: "dashboard",
        name: "ERM Dashboard",
        Icon: GaugeIcon,
        permission: "DASH_VIEW",
      },
    ],
  },

  {
    id: "sec-hierarchy",
    label: "Org hierarchy setup",
    level: "BRD §3 · six levels",
    items: [
      {
        id: "org-setup-wizard",
        name: "Setup wizard",
        Icon: SitemapIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "organizations",
        name: "Organizations",
        Icon: BuildingIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "live-companies",
        name: "Companies",
        Icon: CompanyIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "live-branches",
        name: "Branches",
        Icon: BranchIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "live-departments",
        name: "Departments",
        Icon: DepartmentIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "live-segments",
        name: "Segments",
        Icon: LayersIcon,
        permission: "HIER_VIEW",
      },
      {
        id: "live-verticals",
        name: "Verticals",
        Icon: VerticalIcon,
        permission: "HIER_VIEW",
      },
      // Static (seed-backed) hierarchy screens are hidden from the sidebar.
      // The routes still exist in App.jsx — only their nav entries are
      // removed, so nothing is deleted, just not shown.
      // fromModule("groupCompanies", BuildingIcon),
      // fromModule("companies", CompanyIcon),
      // fromModule("locations", BranchIcon),
      // fromModule("departments", DepartmentIcon),
      // fromModule("businessSegments", LayersIcon),
      // fromModule("businessVerticals", VerticalIcon),
    ],
  },

  {
    id: "sec-access",
    label: "User & role management",
    level: "BRD §4 · RRAM",
    items: [
      {
        id: "live-users",
        name: "Users",
        Icon: PeopleIcon,
        permission: "ACCESS_VIEW",
      },
      {
        id: "live-roles",
        name: "Roles",
        Icon: LockIcon,
        permission: "ACCESS_VIEW",
      },
      {
        id: "live-permissions",
        name: "Permissions",
        Icon: KeyIcon,
        permission: "ACCESS_VIEW",
      },
      // Static (seed-backed) access screens are hidden from the sidebar.
      // The routes still exist in App.jsx — only their nav entries are
      // removed, so nothing is deleted, just not shown.
      // fromModule("users", PeopleIcon),
      // { id: "roles", name: "Roles", Icon: LockIcon, permission: "ACCESS_VIEW" },
      // {
      //   id: "permissions",
      //   name: "Permissions",
      //   Icon: KeyIcon,
      //   permission: "ACCESS_VIEW",
      // },
      // {
      //   id: "user-rights",
      //   name: "User rights",
      //   Icon: UserCheckIcon,
      //   permission: "ACCESS_EDIT",
      // },
    ],
  },

  {
    id: "sec-lifecycle",
    label: "ERM lifecycle",
    level: "BRD §5 · ISO 31000",
    items: [
      // The ERM lifecycle is now captured through dynamic, category-driven
      // data entry (Category Management → Data entry) rather than the fixed
      // per-module screens, so Data entry is the single screen here.
      {
        id: "data-entry",
        name: "Data entry",
        Icon: ClipboardIcon,
        permission: "RISKID_VIEW",
      },
    ],
  },

  {
    id: "sec-governance",
    label: "Governance",
    level: "BRD §6",
    items: [
      {
        id: "approvals",
        name: "Approval inbox",
        Icon: UserCheckIcon,
        permission: "WORKFLOW_VIEW",
      },
      fromModule("workflows", SitemapIcon),
      {
        id: "audit",
        name: "Audit log",
        Icon: ClipboardIcon,
        permission: "AUDIT_VIEW",
      },
    ],
  },

  {
    id: "sec-analytics",
    label: "Analytics & reporting",
    level: "BRD §7",
    items: [
      {
        id: "reports",
        name: "Reports & export",
        Icon: ChartIcon,
        permission: "REPORT_VIEW",
      },
    ],
  },

  {
    id: "sec-notify",
    label: "Notifications",
    level: "BRD §8",
    items: [
      {
        id: "notifications",
        name: "Alerts & notifications",
        Icon: ClipboardIcon,
        permission: "NOTIFY_VIEW",
      },
      fromModule("emailReports", GridIcon),
    ],
  },

  {
    id: "sec-system",
    label: "System",
    level: "BRD §4.4 / §9",
    items: [
      {
        id: "licensing",
        name: "Licensing",
        Icon: KeyIcon,
        permission: "SYSCFG_VIEW",
      },
      {
        id: "system-config",
        name: "System configuration",
        Icon: SlidersIcon,
        permission: "SYSCFG_VIEW",
      },
      {
        id: "category-management",
        name: "Category management",
        Icon: GridIcon,
        permission: "SYSCFG_VIEW",
      },
      {
        id: "org-module-map",
        name: "Assign modules to org",
        Icon: GridIcon,
        permission: "SYSCFG_VIEW",
      },
    ],
  },

  {
    id: "sec-platform",
    label: "Platform",
    items: [
      // Ungated: every level should be able to see where it sits.
      { id: "access-hierarchy", name: "Access hierarchy", Icon: SitemapIcon },
      // Ungated: your own account is never someone else's to permit.
      { id: "profile", name: "My profile", Icon: UserCheckIcon },
    ],
  },
];

/* ------------------------------------------------------------- traversal */

/** Every navigable entry, depth-first. Grouping labels are skipped. */
function collect(items) {
  return items.flatMap((item) => [
    ...(item.id ? [item] : []),
    ...collect(item.children ?? []),
  ]);
}

export const NAV_ITEMS = NAV.flatMap((section) => collect(section.items));

export function findNavItem(id) {
  return NAV_ITEMS.find((item) => item.id === id) ?? null;
}

/**
 * Drops everything the session can't reach.
 *
 * A group survives only if it still has a reachable descendant — otherwise an
 * empty "Controls" heading would sit in the sidebar with nothing under it. A
 * group down to one child is replaced by that child, so a Risk Analyst
 * doesn't get a "Key risk indicators" wrapper around a lone screen.
 *
 * A gated leaf that keeps reachable children stays as a label, so a child
 * can't be orphaned from its parent.
 */
export function pruneNav(items, session) {
  return items
    .map((item) => {
      const children = pruneNav(item.children ?? [], session);
      const allowed = canReach(session, item);

      // Grouping label: kept only for its children, and only while there's
      // more than one left to group.
      if (!item.id) {
        if (children.length === 0) return null;
        return children.length === 1 ? children[0] : { ...item, children };
      }

      if (allowed) return { ...item, children };

      return children.length > 0
        ? { ...item, children, unreachable: true }
        : null;
    })
    .filter(Boolean);
}

/**
 * The visible sections for a session, pruned and ordered.
 *
 * Unlike the old three-tier sidebar there is no "your own tier" to float to
 * the top — §4.4 gives every role a slice of the same 16 pages rather than a
 * tier of its own. So the order is the BRD's, which puts the dashboard first
 * for every role.
 */
export function visibleNav(session) {
  return NAV.map((section) => ({
    ...section,
    items: pruneNav(section.items, session),
  })).filter((section) => section.items.length > 0);
}

/**
 * The first view the session is allowed to see.
 *
 * The dashboard wins when it's reachable, which per §4.4 is every role except
 * a Custom Role stripped of even that. Otherwise the first reachable entry.
 */
export function defaultViewFor(session) {
  const reachable = NAV_ITEMS.filter((item) => canReach(session, item));

  const dashboard = reachable.find((item) => item.id === "dashboard");
  return (dashboard ?? reachable[0])?.id ?? null;
}
