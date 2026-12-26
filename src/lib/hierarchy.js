/**
 * The organizational hierarchy and the scope model, as data for the
 * Access Hierarchy screen.
 *
 * Two separate things live here, because BRD §3 and §4 are separate concerns
 * that the old three-tier design had conflated:
 *
 *   LEVELS  §3.1 — the six-level containment chain, L1 group company down to
 *           L6 business vertical. This is where *data* sits.
 *   SCOPES  §4.3 — the seven scope types a role can be assigned at, and the
 *           access boundary each one produces. This is what a *user* gets.
 *
 * They are not the same list: §4.3 adds "All (Platform)" above the chain, and
 * treats Segment and Vertical as cross-cuts rather than as rungs.
 *
 * Nodes carry `view` and `permission` so the diagram doubles as a navigator:
 * a node the session can reach is a link, one it can't is shown locked —
 * drawn from the same §4.4 codes the router and sidebar check, so the picture
 * can't drift from real access.
 */

import { SCOPE } from "./access";

/* --------------------------------------------------- §3.1 hierarchy levels */

export const LEVELS = [
  {
    id: "L1",
    title: "Group Company",
    entity: "groupCompanies",
    icon: "building",
    example: "Conglomerate Holdings Ltd.",
    blurb: "Top-most entity; owns multiple companies. Super-admin level.",
    view: "groupCompanies",
    permission: "HIER_VIEW",
  },
  {
    id: "L2",
    title: "Company",
    entity: "companies",
    icon: "company",
    example: "ABC Manufacturing Pvt. Ltd.",
    blurb: "Legal entity under the group company. Risk is owned here.",
    view: "companies",
    permission: "HIER_VIEW",
  },
  {
    id: "L3",
    title: "Location",
    entity: "locations",
    icon: "branch",
    example: "Mumbai Plant / Singapore HQ",
    blurb: "Geographic or physical operating site within a company.",
    view: "locations",
    permission: "HIER_VIEW",
  },
  {
    id: "L4",
    title: "Department",
    entity: "departments",
    icon: "department",
    example: "Finance / IT / Operations",
    blurb:
      "Functional unit within a location. The isolation boundary — §4.4 forbids reading across departments.",
    view: "departments",
    permission: "HIER_VIEW",
  },
  {
    id: "L5",
    title: "Business Segment",
    entity: "businessSegments",
    icon: "layers",
    example: "Retail Banking / Wholesale",
    blurb: "Revenue or operating segment classification.",
    view: "businessSegments",
    permission: "HIER_VIEW",
  },
  {
    id: "L6",
    title: "Business Vertical",
    entity: "businessVerticals",
    icon: "vertical",
    example: "Home Loans / Credit Cards",
    blurb: "A specific product, service or vertical within a segment.",
    view: "businessVerticals",
    permission: "HIER_VIEW",
  },
];

/* ------------------------------------------- §4.3 scope assignment types */

export const SCOPES = [
  {
    scope: SCOPE.ALL,
    title: "All (Platform)",
    configuration: "No restriction — super admin only",
    boundary: "Access to all entities on the platform",
    tone: "accent",
  },
  {
    scope: SCOPE.GROUP,
    title: "Group Company",
    configuration: "Select one or more group companies",
    boundary:
      "All companies, locations and departments under the selected group",
    tone: "accent",
  },
  {
    scope: SCOPE.COMPANY,
    title: "Company",
    configuration: "Select group + company",
    boundary: "All locations and departments under the selected company",
    tone: "info",
  },
  {
    scope: SCOPE.LOCATION,
    title: "Location",
    configuration: "Select group + company + location",
    boundary: "All departments under the selected location only",
    tone: "info",
  },
  {
    scope: SCOPE.DEPARTMENT,
    title: "Department",
    configuration: "Select group + company + location + department",
    boundary: "Only the specified department — strict isolation",
    tone: "secondary",
  },
  {
    scope: SCOPE.SEGMENT,
    title: "Business Segment",
    configuration: "Select company + segment",
    boundary: "All verticals under the segment, across departments",
    tone: "secondary",
  },
  {
    scope: SCOPE.VERTICAL,
    title: "Business Vertical",
    configuration: "Select company + segment + vertical",
    boundary: "Only the specified vertical's data",
    tone: "secondary",
  },
  // RRAM framework scope types (xlsx S9 / S10) beyond the original seven.
  {
    scope: SCOPE.OWN,
    title: "Own / Assigned Records (S9)",
    configuration: "No org selection — row-level ownership",
    boundary:
      "Only records the user created or is assigned to, regardless of org scope",
    tone: "neutral",
  },
  {
    scope: SCOPE.TENANT,
    title: "Platform / Tenant-wide (S10)",
    configuration: "Tier 0 platform roles only",
    boundary:
      "Platform administration across the tenant; not business-risk data",
    tone: "accent",
  },
];

/* ------------------------------------- §5 lifecycle, as a navigable chain */

/**
 * The ERM lifecycle as the BRD orders it, so the hierarchy screen can show
 * the flow a risk travels rather than only the org chart it hangs off.
 */
export const LIFECYCLE = [
  {
    id: "n-riskid",
    title: "Risk Identification",
    icon: "shield",
    view: "risks",
    permission: "RISKID_VIEW",
    module: "§5.1",
  },
  {
    id: "n-assess",
    title: "Risk Assessment",
    icon: "gauge",
    view: "riskAssessments",
    permission: "RISKASSESS_VIEW",
    module: "§5.2",
  },
  {
    id: "n-controls",
    title: "Control Identification",
    icon: "shield",
    view: "controls",
    permission: "CTRLID_VIEW",
    module: "§5.3.1",
  },
  {
    id: "n-ctrlassess",
    title: "Control Assessment",
    icon: "chart",
    view: "controlAssessments",
    permission: "CTRLASSESS_VIEW",
    module: "§5.3.2",
  },
  {
    id: "n-treat",
    title: "Risk Treatment",
    icon: "sliders",
    view: "treatments",
    permission: "TREAT_VIEW",
    module: "§5.4",
  },
  {
    id: "n-review",
    title: "Risk Review",
    icon: "grid",
    view: "riskReviews",
    permission: "REVIEW_VIEW",
    module: "§5.5",
  },
  {
    id: "n-kri",
    title: "KRI Evaluation",
    icon: "chart",
    view: "kris",
    permission: "KRI_VIEW",
    module: "§5.6",
  },
  {
    id: "n-maturity",
    title: "ERM Maturity",
    icon: "layers",
    view: "maturityAssessments",
    permission: "MATURITY_VIEW",
    module: "§5.7",
  },
];

/** Every node in a tier, flattened — used to count reachable modules. */
export function flattenBranches(branches) {
  return branches.flatMap((node) => [
    node,
    ...flattenBranches(node.children ?? []),
  ]);
}
