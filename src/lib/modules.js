/**
 * Module registry — one declarative schema per manageable entity.
 *
 * Every CRUD screen in the app is rendered by the same ModuleView from these
 * schemas, so adding a module means adding an entry here rather than writing
 * another near-identical table + form.
 *
 * Each schema carries:
 *   collection   key into the JSON db
 *   page         the BRD §4.4 application page that gates it
 *   permissions  the codes gating view / create / edit / delete / approve
 *   scopeKeys    which foreign keys on this collection identify each level of
 *                the §3.1 hierarchy, for lib/access.js to narrow rows
 *   columns      table shape
 *   fields       form shape, including relation pickers
 *
 * Field lists are transcribed from the BRD's "Input Fields" tables. Columns
 * are a readable subset — the BRD specifies what a form captures, not what a
 * list view shows, and a 25-column table is unusable.
 *
 * This file imports only plain data (lib/options.js), never React, so the
 * access rules built on it can be exercised without pulling in the icon set.
 * Navigation (which does need the icons) lives in lib/navigation.js.
 */

import * as O from "./options";

/* ------------------------------------------------------------- shorthands */

/**
 * The five permission codes for a BRD §4.4 page.
 *
 * Derived from the page prefix so a schema can't drift from the matrix in
 * lib/rram.js — both build the same `PREFIX_ACTION` ids.
 */
function rights(prefix) {
  return {
    view: `${prefix}_VIEW`,
    create: `${prefix}_CREATE`,
    edit: `${prefix}_EDIT`,
    delete: `${prefix}_DELETE`,
    approve: `${prefix}_APPROVE`,
  };
}

/** A select field from one of the BRD option lists. */
const select = (key, label, list, extra = {}) => ({
  key,
  label,
  type: "select",
  options: list,
  ...extra,
});

/** A user picker — the BRD's "User Search/Select" field type. */
const user = (key, label, extra = {}) => ({
  key,
  label,
  type: "relation",
  relation: { collection: "users" },
  hint: extra.hint,
  ...extra,
});

/** System-managed or auto-generated: shown, never edited. */
const auto = (key, label, hint) => ({
  key,
  label,
  type: "auto",
  hint,
});

/** The status toggle that closes most §3.2 tables. */
const statusField = (list = O.STATUS) =>
  select("status", "Status", list, { required: true, default: list[0] });

/* ----------------------------------------------- scope key presets (§3.1) */

/**
 * Which foreign keys a collection carries, per hierarchy level.
 *
 * A null/absent level means the collection isn't partitioned there, and
 * lib/access.js widens to the next level up — except at Location and
 * Department, where BRD §4.4's isolation rule forbids widening.
 */
const SCOPED = {
  group: { groupKey: "id" },
  company: { groupKey: "groupId", companyKey: "id" },
  location: { groupKey: "groupId", companyKey: "companyId", locationKey: "id" },
  department: {
    groupKey: "groupId",
    companyKey: "companyId",
    locationKey: "locationId",
    departmentKey: "id",
  },
  segment: { groupKey: "groupId", companyKey: "companyId", segmentKey: "id" },
  vertical: {
    groupKey: "groupId",
    companyKey: "companyId",
    segmentKey: "segmentId",
    verticalKey: "id",
  },
  /** Records that hang off the full hierarchy — risks, controls, KRIs. */
  record: {
    groupKey: "groupId",
    companyKey: "companyId",
    locationKey: "locationId",
    departmentKey: "departmentId",
    segmentKey: "segmentId",
    verticalKey: "verticalId",
  },
  /** Company-level records with no location/department partition. */
  companyRecord: { groupKey: "groupId", companyKey: "companyId" },
};

/* ------------------------------------- hierarchy placement fields (§3.1) */

const groupPicker = {
  key: "groupId",
  label: "Parent group company",
  type: "relation",
  relation: { collection: "groupCompanies" },
  required: true,
  hint: "From active group companies.",
};

const companyPicker = {
  key: "companyId",
  label: "Parent company",
  type: "relation",
  relation: {
    collection: "companies",
    filterBy: { field: "groupId", formKey: "groupId" },
  },
  required: true,
};

const locationPicker = (required = true) => ({
  key: "locationId",
  label: "Parent location",
  type: "relation",
  relation: {
    collection: "locations",
    filterBy: { field: "companyId", formKey: "companyId" },
  },
  required,
  ...(required ? {} : { allowEmpty: "— company level —" }),
});

const departmentPicker = (required = true) => ({
  key: "departmentId",
  label: "Department",
  type: "relation",
  relation: {
    collection: "departments",
    filterBy: { field: "companyId", formKey: "companyId" },
  },
  required,
  ...(required ? {} : { allowEmpty: "— none —" }),
});

const segmentPicker = {
  key: "segmentId",
  label: "Business segment",
  type: "relation",
  relation: {
    collection: "businessSegments",
    filterBy: { field: "companyId", formKey: "companyId" },
  },
  allowEmpty: "— none —",
};

const verticalPicker = {
  key: "verticalId",
  label: "Business vertical",
  type: "relation",
  relation: {
    collection: "businessVerticals",
    filterBy: { field: "segmentId", formKey: "segmentId" },
  },
  allowEmpty: "— none —",
};

/** The placement block every ERM record starts with. */
const placement = (opts = {}) => [
  groupPicker,
  companyPicker,
  locationPicker(opts.locationRequired ?? true),
  departmentPicker(opts.departmentRequired ?? true),
  segmentPicker,
  verticalPicker,
];

/* --------------------------------------------------------------- schemas */

export const MODULES = {
  /* ===================================================== §3 HIERARCHY === */

  /** §3.1 L1 / §3.2.1 — top-most entity, owns multiple companies. */
  groupCompanies: {
    id: "groupCompanies",
    collection: "groupCompanies",
    page: "org-hierarchy",
    level: "L1",
    singular: "Group company",
    plural: "Group companies",
    idPrefix: "grp",
    subtitle:
      "BRD §3.2.1 · L1 — the top-most entity. Owns multiple companies; super-admin level.",
    searchKeys: ["name", "code", "country", "industry"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.group,
    columns: [
      { key: "name", label: "Group company", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      { key: "brandColor", label: "Brand", type: "swatch" },
      { key: "plan", label: "Plan", type: "tag" },
      { key: "licenseExpiry", label: "Licence", type: "license" },
      { key: "country", label: "Country of incorporation" },
      { key: "framework", label: "ERM framework", type: "tag" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      {
        key: "name",
        label: "Group company name",
        required: true,
        maxLength: 200,
        hint: "Required, max 200 characters, unique.",
      },
      {
        key: "code",
        label: "Short code",
        required: true,
        hint: "Used in report headers and record ids.",
      },
      {
        key: "registrationNo",
        label: "Legal registration number",
        hint: "Optional, alphanumeric.",
      },
      {
        key: "address",
        label: "Registered address",
        type: "textarea",
        maxLength: 500,
        full: true,
      },
      select("country", "Country of incorporation", O.COUNTRIES, {
        required: true,
      }),
      select("currency", "Currency", O.CURRENCIES, {
        required: true,
        hint: "ISO 4217.",
      }),
      select("fyStart", "Financial year start", O.MONTHS, { required: true }),
      select("industry", "Industry sector", O.INDUSTRY_SECTORS, {
        required: true,
      }),
      select("framework", "ERM framework", O.ERM_FRAMEWORKS, {
        required: true,
      }),
      {
        key: "riskAppetite",
        label: "Risk appetite statement",
        type: "richtext",
        maxLength: 2000,
        full: true,
        hint: "Max 2000 characters.",
      },
      {
        key: "logo",
        label: "Logo upload",
        type: "file",
        hint: "PNG or JPG, max 2 MB.",
      },
      {
        key: "brandColor",
        label: "Brand colour",
        type: "color",
        hint: "Applied across the app for everyone in this group. Companies without their own colour inherit it.",
      },
      // Licensing — the tenant's plan, seat cap and validity window. When the
      // licence expires, this group's users are blocked at sign-in until it's
      // renewed; the seat limit caps how many users the group may have.
      select("plan", "Licence plan", O.PLANS_LABELS, {
        allowEmpty: "— unlicensed —",
        hint: "Picking a plan sets a default seat limit you can override below.",
      }),
      {
        key: "seatLimit",
        label: "Seat limit",
        type: "number",
        hint: "Maximum users in this group. Creating a user beyond this is refused.",
      },
      {
        key: "licenseStart",
        label: "Licence start",
        type: "date",
      },
      {
        key: "licenseExpiry",
        label: "Licence expiry",
        type: "date",
        hint: "After this date, this group's users cannot sign in until renewed.",
      },
      statusField(),
      auto("createdBy", "Created by", "Audit field — non-editable."),
      auto("createdAt", "Created on", "Audit field — non-editable."),
    ],
  },

  /** §3.1 L2 / §3.2.2 — legal entity under the group company. */
  companies: {
    id: "companies",
    collection: "companies",
    page: "org-hierarchy",
    level: "L2",
    singular: "Company",
    plural: "Companies",
    idPrefix: "co",
    subtitle:
      "BRD §3.2.2 · L2 — legal entities under a group company. Risk is owned at this level.",
    searchKeys: ["name", "code", "registrationNo", "country"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.company,
    columns: [
      { key: "name", label: "Company", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      { key: "brandColor", label: "Brand", type: "swatch" },
      {
        key: "groupId",
        label: "Group company",
        type: "relation",
        relation: "groupCompanies",
      },
      { key: "companyType", label: "Type", type: "tag" },
      { key: "country", label: "Country" },
      { key: "tolerance", label: "Risk tolerance", type: "tag" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      groupPicker,
      {
        key: "name",
        label: "Company name",
        required: true,
        hint: "Unique within the group.",
      },
      { key: "code", label: "Short code", required: true },
      select("companyType", "Company type", O.COMPANY_TYPES, {
        required: true,
      }),
      {
        key: "registrationNo",
        label: "CIN / registration number",
        hint: "Country-specific format.",
      },
      {
        key: "activity",
        label: "Primary business activity",
        maxLength: 300,
        full: true,
      },
      select("country", "Country", O.COUNTRIES, { required: true }),
      {
        key: "state",
        label: "State / province",
        hint: "Dependent on country.",
      },
      select("currency", "Base currency", O.CURRENCIES, { required: true }),
      { key: "taxId", label: "Tax identification number" },
      select("tolerance", "Risk tolerance level", O.RISK_TOLERANCE, {
        required: true,
      }),
      {
        key: "frameworks",
        label: "Compliance frameworks",
        type: "multiselect",
        options: O.COMPLIANCE_FRAMEWORKS,
        full: true,
      },
      {
        key: "brandColor",
        label: "Brand colour",
        type: "color",
        hint: "Applied across the app for everyone in this company. Leave empty to inherit the group's colour.",
      },
      statusField(["Active", "Onboarding", "Inactive"]),
      auto("createdAt", "Created on"),
    ],
  },

  /** §3.1 L3 / §3.2.3 — geographic or physical operating site. */
  locations: {
    id: "locations",
    collection: "locations",
    page: "org-hierarchy",
    level: "L3",
    singular: "Location",
    plural: "Locations",
    idPrefix: "loc",
    subtitle:
      "BRD §3.2.3 · L3 — geographic or physical operating sites within a company.",
    searchKeys: ["name", "code", "city", "state", "locationType"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.location,
    columns: [
      { key: "name", label: "Location", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      {
        key: "companyId",
        label: "Company",
        type: "relation",
        relation: "companies",
      },
      { key: "locationType", label: "Type", type: "tag" },
      { key: "city", label: "City" },
      {
        key: "headId",
        label: "Location head",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      groupPicker,
      companyPicker,
      {
        key: "name",
        label: "Location name",
        required: true,
        hint: "Unique within the company.",
      },
      { key: "code", label: "Short code" },
      select("locationType", "Location type", O.LOCATION_TYPES, {
        required: true,
      }),
      {
        key: "address1",
        label: "Address line 1",
        required: true,
        maxLength: 200,
        full: true,
      },
      { key: "city", label: "City", required: true },
      { key: "state", label: "State / province", required: true },
      select("country", "Country", O.COUNTRIES, { required: true }),
      {
        key: "postalCode",
        label: "Postal code",
        hint: "Format validated by country.",
      },
      user("headId", "Location head", {
        allowEmpty: "— unassigned —",
        hint: "From active users.",
      }),
      statusField(),
    ],
  },

  /** §3.1 L4 / §3.2.4 — functional unit within a location. */
  departments: {
    id: "departments",
    collection: "departments",
    page: "org-hierarchy",
    level: "L4",
    singular: "Department",
    plural: "Departments",
    idPrefix: "dept",
    subtitle:
      "BRD §3.2.4 · L4 — functional units within a location. Departments own risks, and are the isolation boundary.",
    searchKeys: ["name", "code", "deptType"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.department,
    columns: [
      { key: "name", label: "Department", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      {
        key: "locationId",
        label: "Location",
        type: "relation",
        relation: "locations",
      },
      { key: "deptType", label: "Type", type: "tag" },
      {
        key: "headId",
        label: "Department head",
        type: "relation",
        relation: "users",
      },
      {
        key: "riskOwnerId",
        label: "Default risk owner",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      groupPicker,
      companyPicker,
      locationPicker(true),
      {
        key: "name",
        label: "Department name",
        required: true,
        hint: "Unique within the location.",
      },
      {
        key: "code",
        label: "Department code",
        maxLength: 20,
        hint: "Alphanumeric, max 20 characters.",
      },
      select("deptType", "Department type", O.DEPARTMENT_TYPES, {
        required: true,
      }),
      user("headId", "Department head", {
        required: true,
        hint: "Active users only.",
      }),
      user("riskOwnerId", "Risk owner (default)", {
        allowEmpty: "— none —",
        hint: "Default risk owner for this department's risks.",
      }),
      segmentPicker,
      verticalPicker,
      { key: "costCenter", label: "Cost center", maxLength: 30 },
      {
        key: "reportsToId",
        label: "Reporting line",
        type: "relation",
        relation: {
          collection: "departments",
          filterBy: { field: "companyId", formKey: "companyId" },
        },
        allowEmpty: "— top level —",
        hint: "Parent department, if nested.",
      },
      statusField(),
    ],
  },

  /** §3.1 L5 / §3.2.5 — revenue or operating segment classification. */
  businessSegments: {
    id: "businessSegments",
    collection: "businessSegments",
    page: "org-hierarchy",
    level: "L5",
    singular: "Business segment",
    plural: "Business segments",
    idPrefix: "seg",
    subtitle:
      "BRD §3.2.5 · L5 — revenue or operating segment classification within a company.",
    searchKeys: ["name", "code", "regulator"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.segment,
    columns: [
      { key: "name", label: "Segment", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      {
        key: "companyId",
        label: "Company",
        type: "relation",
        relation: "companies",
      },
      {
        key: "headId",
        label: "Segment head",
        type: "relation",
        relation: "users",
      },
      { key: "regulator", label: "Regulatory body", type: "muted" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      groupPicker,
      companyPicker,
      {
        key: "name",
        label: "Segment name",
        required: true,
        hint: "Unique within the company.",
      },
      { key: "code", label: "Code", hint: "Alphanumeric identifier." },
      {
        key: "description",
        label: "Description",
        type: "textarea",
        maxLength: 500,
        full: true,
      },
      user("headId", "Segment head", { allowEmpty: "— unassigned —" }),
      {
        key: "departmentIds",
        label: "Linked departments",
        type: "multiselect",
        relation: {
          collection: "departments",
          filterBy: { field: "companyId", formKey: "companyId" },
        },
        full: true,
      },
      {
        key: "regulator",
        label: "Regulatory body",
        hint: "Optional, for regulated segments.",
      },
      statusField(["Active", "Planned", "Inactive"]),
    ],
  },

  /** §3.1 L6 / §3.2.5 — specific product, service or vertical. */
  businessVerticals: {
    id: "businessVerticals",
    collection: "businessVerticals",
    page: "org-hierarchy",
    level: "L6",
    singular: "Business vertical",
    plural: "Business verticals",
    idPrefix: "vert",
    subtitle:
      "BRD §3.2.5 · L6 — a specific product, service or vertical within a segment.",
    searchKeys: ["name", "code", "regulator"],
    permissions: rights("HIER"),
    scopeKeys: SCOPED.vertical,
    columns: [
      { key: "name", label: "Vertical", type: "primary" },
      { key: "code", label: "Code", type: "code" },
      {
        key: "segmentId",
        label: "Segment",
        type: "relation",
        relation: "businessSegments",
      },
      {
        key: "companyId",
        label: "Company",
        type: "relation",
        relation: "companies",
      },
      {
        key: "headId",
        label: "Vertical head",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      groupPicker,
      companyPicker,
      { ...segmentPicker, required: true, allowEmpty: undefined },
      {
        key: "name",
        label: "Vertical name",
        required: true,
        hint: "Unique within the company.",
      },
      { key: "code", label: "Code", hint: "Alphanumeric identifier." },
      {
        key: "description",
        label: "Description",
        type: "textarea",
        maxLength: 500,
        full: true,
      },
      user("headId", "Vertical head", { allowEmpty: "— unassigned —" }),
      { key: "regulator", label: "Regulatory body" },
      statusField(["Active", "Planned", "Inactive"]),
    ],
  },

  /* ================================================== §4.5 USER PROFILE === */

  users: {
    id: "users",
    collection: "users",
    page: "user-role-mgmt",
    singular: "User",
    plural: "Users",
    idPrefix: "usr",
    subtitle:
      "BRD §4.5 — each user holds one or more roles, scoped to a level of the hierarchy, plus any individual rights granted on top.",
    searchKeys: ["name", "email", "title", "employeeId"],
    permissions: rights("ACCESS"),
    scopeKeys: SCOPED.record,
    columns: [
      { key: "name", label: "User", type: "primary" },
      { key: "email", label: "Email", type: "muted" },
      { key: "roleId", label: "Role", type: "relation", relation: "roles" },
      {
        key: "companyId",
        label: "Company",
        type: "relation",
        relation: "companies",
      },
      {
        key: "departmentId",
        label: "Department",
        type: "relation",
        relation: "departments",
      },
      { key: "rights", label: "Extra rights", type: "rights" },
      { key: "twoFactor", label: "2FA", type: "toggle" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      {
        key: "name",
        label: "Full name",
        required: true,
        hint: "First name + last name.",
      },
      {
        key: "employeeId",
        label: "Employee ID",
        hint: "Unique within the company.",
      },
      {
        key: "email",
        label: "Email address",
        type: "email",
        required: true,
        hint: "Primary login id; unique platform-wide.",
      },
      {
        key: "mobile",
        label: "Mobile number",
        hint: "For SMS alerts (optional).",
      },
      { key: "title", label: "Designation / title" },
      {
        key: "roleId",
        label: "Role",
        type: "relation",
        relation: { collection: "roles", assignableOnly: true },
        required: true,
        permission: "ACCESS_EDIT",
        hint: "You can only assign roles at or below your own level.",
      },
      groupPicker,
      { ...companyPicker, required: false, allowEmpty: "— group level —" },
      locationPicker(false),
      departmentPicker(false),
      segmentPicker,
      verticalPicker,
      user("managerId", "Reporting manager", {
        allowEmpty: "— none —",
        hint: "Used by escalation workflows.",
      }),
      select(
        "dashboardLayout",
        "Dashboard layout (default)",
        O.DASHBOARD_LAYOUTS,
        {
          default: "Default",
        },
      ),
      {
        key: "notifyVia",
        label: "Notification preferences",
        type: "multiselect",
        options: O.NOTIFICATION_CHANNELS,
        full: true,
      },
      select("digest", "Alert frequency", O.DIGEST_MODES, {
        default: "Immediate",
      }),
      select("language", "Language preference", O.LANGUAGES, {
        default: "English",
      }),
      select("dateFormat", "Date format preference", O.DATE_FORMATS, {
        default: "DD/MM/YYYY",
      }),
      statusField(O.ACCOUNT_STATUS),
      {
        key: "twoFactor",
        label: "Two-factor authentication",
        type: "toggle",
        hint: "Required for admins and approvers.",
      },
      auto("lastActive", "Last login", "Audit field — read-only."),
    ],
  },

  /* ============================================= §5 ERM LIFECYCLE ======= */

  /** §5.1 Module 1 — Risk Identification. */
  risks: {
    id: "risks",
    collection: "risks",
    page: "risk-identification",
    singular: "Risk",
    plural: "Risk register",
    idPrefix: "rsk",
    subtitle:
      "BRD §5.1 Module 1 — the entry point for capturing all potential risks, linked to the organizational hierarchy.",
    searchKeys: ["title", "code", "category", "owner", "status", "tags"],
    permissions: rights("RISKID"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-[DEPT]-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "Risk ID", type: "code" },
      { key: "title", label: "Risk", type: "primary" },
      { key: "category", label: "Category", type: "tag" },
      {
        key: "departmentId",
        label: "Department",
        type: "relation",
        relation: "departments",
      },
      { key: "severity", label: "Inherent", type: "severity" },
      { key: "residual", label: "Residual", type: "residual" },
      {
        key: "ownerId",
        label: "Risk owner",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto(
        "code",
        "Risk ID",
        "Auto-generated: [CO]-[DEPT]-[YEAR]-[SEQ], e.g. ABC-FIN-2026-001.",
      ),
      {
        key: "title",
        label: "Risk title",
        required: true,
        maxLength: 150,
        full: true,
      },
      {
        key: "description",
        label: "Risk description",
        type: "richtext",
        required: true,
        minLength: 50,
        full: true,
        hint: "Minimum 50 characters; supports bullet formatting.",
      },
      select("category", "Risk category", O.RISK_CATEGORIES, {
        required: true,
      }),
      {
        key: "subCategory",
        label: "Risk sub-category",
        type: "relation",
        relation: {
          collection: "riskSubCategories",
          valueKey: "name",
          filterBy: { field: "category", formKey: "category" },
        },
        allowEmpty: "— none —",
        hint: "Dependent on risk category.",
      },
      select("source", "Risk source", O.RISK_SOURCES, { required: true }),
      ...placement(),
      user("ownerId", "Risk owner", {
        required: true,
        hint: "Must be an active user within scope.",
      }),
      user("coordinatorId", "Risk coordinator", {
        allowEmpty: "— none —",
        hint: "Optional — supports the risk owner.",
      }),
      auto("identifiedBy", "Identified by", "Logged-in user, read-only."),
      {
        key: "identifiedOn",
        label: "Date of identification",
        type: "date",
        required: true,
        max: "today",
        hint: "Cannot be a future date.",
      },
      {
        key: "rootCause",
        label: "Cause / root cause",
        type: "textarea",
        required: true,
        minLength: 30,
        full: true,
        hint: "Minimum 30 characters. Use a 5-Why or Fishbone breakdown.",
      },
      {
        key: "eventDescription",
        label: "Event description",
        type: "textarea",
        full: true,
        hint: "What could happen if the risk materialises.",
      },
      {
        key: "impactDescription",
        label: "Consequence / impact description",
        type: "textarea",
        required: true,
        full: true,
        hint: "Financial, operational and reputational impacts.",
      },
      {
        key: "stakeholders",
        label: "Affected stakeholders",
        type: "multiselect",
        options: O.STAKEHOLDERS,
        full: true,
      },
      {
        key: "regulatoryRef",
        label: "Regulatory / legal reference",
        hint: "Optional — cite the applicable law, regulation or policy.",
      },
      {
        key: "relatedRiskIds",
        label: "Related risks",
        type: "multiselect",
        relation: { collection: "risks", valueKey: "id", labelKey: "title" },
        full: true,
      },
      {
        key: "documents",
        label: "Supporting documents",
        type: "file",
        multiple: true,
        full: true,
        hint: "PDF / XLSX / DOCX, max 10 MB each.",
      },
      { key: "tags", label: "Tags / keywords", type: "tags", full: true },
      {
        key: "confidential",
        label: "Confidentiality flag",
        type: "toggle",
        hint: "Restricts visibility to Risk Manager and above within scope.",
      },
      select("status", "Status", O.RISK_STATUS, {
        required: true,
        default: "Draft",
        hint: "System-managed through the approval workflow.",
      }),
    ],
  },

  /** §5.2 Module 2 — Risk Assessment. */
  riskAssessments: {
    id: "riskAssessments",
    collection: "riskAssessments",
    page: "risk-assessment",
    singular: "Risk assessment",
    plural: "Risk assessments",
    idPrefix: "ra",
    subtitle:
      "BRD §5.2 Module 2 — structured evaluation of likelihood and impact, producing an inherent and a residual score.",
    searchKeys: ["code", "assessmentType", "methodology", "appetite"],
    permissions: rights("RISKASSESS"),
    scopeKeys: SCOPED.record,
    columns: [
      { key: "riskId", label: "Risk", type: "relation", relation: "risks" },
      { key: "assessmentType", label: "Type", type: "tag" },
      { key: "methodology", label: "Methodology", type: "muted" },
      { key: "severity", label: "Inherent", type: "severity" },
      { key: "residual", label: "Residual", type: "residual" },
      { key: "appetite", label: "Appetite", type: "tag" },
      { key: "assessedOn", label: "Assessed", type: "muted" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      {
        key: "riskId",
        label: "Risk",
        type: "relation",
        relation: { collection: "risks", labelKey: "title" },
        required: true,
        hint: "Linked from the Risk Identification module.",
      },
      {
        key: "period",
        label: "Assessment period",
        type: "daterange",
        required: true,
        full: true,
      },
      select("assessmentType", "Assessment type", O.ASSESSMENT_TYPES, {
        required: true,
      }),
      select("methodology", "Assessment methodology", O.METHODOLOGIES, {
        required: true,
      }),
      select("likelihood", "Inherent likelihood", O.LIKELIHOOD, {
        required: true,
        type: "scale",
      }),
      select("impact", "Inherent impact", O.IMPACT, {
        required: true,
        type: "scale",
      }),
      auto(
        "inherentScore",
        "Inherent risk score",
        "Likelihood × impact (1–25), colour-coded.",
      ),
      auto(
        "inherentRating",
        "Inherent risk rating",
        "Low 1–5 / Medium 6–12 / High 13–19 / Critical 20–25.",
      ),
      select("velocity", "Velocity / speed of onset", O.VELOCITY, {
        required: true,
      }),
      select("vulnerability", "Vulnerability level", O.VULNERABILITY, {
        required: true,
      }),
      {
        key: "lossMin",
        label: "Financial impact estimate (min)",
        type: "currency",
      },
      {
        key: "lossMax",
        label: "Financial impact estimate (max)",
        type: "currency",
      },
      { key: "revenueImpact", label: "Impact on revenue (%)", type: "percent" },
      select(
        "distribution",
        "Quantitative loss distribution",
        O.LOSS_DISTRIBUTIONS,
        {
          allowEmpty: "— not modelled —",
          hint: "Advanced mode only.",
        },
      ),
      select("appetite", "Risk appetite threshold", O.APPETITE_THRESHOLD, {
        required: true,
      }),
      {
        key: "rationale",
        label: "Justification / rationale",
        type: "textarea",
        required: true,
        minLength: 50,
        full: true,
        hint: "Minimum 50 characters — explain the scoring rationale.",
      },
      auto("assessedBy", "Assessment conducted by", "Logged-in user."),
      {
        key: "assessedOn",
        label: "Assessment date",
        type: "date",
        required: true,
      },
      user("reviewedById", "Reviewed by", { allowEmpty: "— pending review —" }),
      select("residualLikelihood", "Residual likelihood", O.LIKELIHOOD, {
        type: "scale",
      }),
      select("residualImpact", "Residual impact", O.IMPACT, { type: "scale" }),
      auto(
        "residualScore",
        "Residual risk (post control)",
        "Populated after control assessment completes.",
      ),
      select("status", "Assessment status", O.ASSESSMENT_STATUS, {
        default: "Draft",
      }),
    ],
  },

  /** §5.3.1 Module 3a — Control Identification. */
  controls: {
    id: "controls",
    collection: "controls",
    page: "control-identification",
    singular: "Control",
    plural: "Controls",
    idPrefix: "ctl",
    subtitle:
      "BRD §5.3.1 Module 3 — the preventive and detective controls in place for each identified risk.",
    searchKeys: ["name", "code", "controlType", "controlCategory"],
    permissions: rights("CTRLID"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-CTL-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "Control ID", type: "code" },
      { key: "name", label: "Control", type: "primary" },
      { key: "controlType", label: "Type", type: "tag" },
      { key: "controlCategory", label: "Category", type: "muted" },
      { key: "frequency", label: "Frequency" },
      { key: "automation", label: "Automation", type: "tag" },
      {
        key: "ownerId",
        label: "Control owner",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto("code", "Control ID", "Auto-generated: [CO]-CTL-[YEAR]-[SEQ]."),
      {
        key: "riskIds",
        label: "Linked risk ID(s)",
        type: "multiselect",
        relation: { collection: "risks", valueKey: "id", labelKey: "title" },
        required: true,
        full: true,
        hint: "A control can address multiple risks.",
      },
      {
        key: "name",
        label: "Control name",
        required: true,
        maxLength: 150,
        full: true,
      },
      {
        key: "description",
        label: "Control description",
        type: "richtext",
        required: true,
        minLength: 50,
        full: true,
      },
      select("controlType", "Control type", O.CONTROL_TYPES, {
        required: true,
      }),
      select("controlCategory", "Control category", O.CONTROL_CATEGORIES, {
        required: true,
      }),
      ...placement({ departmentRequired: false }),
      user("ownerId", "Control owner", {
        required: true,
        hint: "Person accountable for control operation.",
      }),
      user("operatorId", "Control operator", {
        allowEmpty: "— none —",
        hint: "Person executing the control day to day.",
      }),
      select("frequency", "Control frequency", O.CONTROL_FREQUENCY, {
        required: true,
      }),
      select("automation", "Automation level", O.AUTOMATION_LEVELS, {
        required: true,
      }),
      select("status", "Control status", O.CONTROL_STATUS, {
        required: true,
        default: "Active",
      }),
      { key: "implementedOn", label: "Implementation date", type: "date" },
      { key: "reviewDue", label: "Review due date", type: "date" },
      {
        key: "policies",
        label: "Linked policies / procedures",
        type: "file",
        multiple: true,
        full: true,
        hint: "Supporting documentation, or a URL.",
      },
      select(
        "testingApproach",
        "Control testing approach",
        O.TESTING_APPROACHES,
        {
          allowEmpty: "— not set —",
        },
      ),
    ],
  },

  /** §5.3.2 Module 3b — Control Assessment. */
  controlAssessments: {
    id: "controlAssessments",
    collection: "controlAssessments",
    page: "control-assessment",
    singular: "Control assessment",
    plural: "Control assessments",
    idPrefix: "ca",
    subtitle:
      "BRD §5.3.2 — formal effectiveness testing, scoring control design and operation to recalculate residual risk.",
    searchKeys: ["code", "rating"],
    permissions: rights("CTRLASSESS"),
    scopeKeys: SCOPED.record,
    columns: [
      {
        key: "controlId",
        label: "Control",
        type: "relation",
        relation: "controls",
      },
      { key: "designScore", label: "Design", type: "scale5" },
      { key: "operatingScore", label: "Operating", type: "scale5" },
      { key: "effectiveness", label: "Overall", type: "effectiveness" },
      { key: "assessedOn", label: "Assessed", type: "muted" },
      { key: "nextAssessment", label: "Next due", type: "muted" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      {
        key: "controlId",
        label: "Control",
        type: "relation",
        relation: { collection: "controls" },
        required: true,
      },
      select("designScore", "Control design effectiveness", O.EFFECTIVENESS, {
        required: true,
        type: "scale",
      }),
      select(
        "operatingScore",
        "Control operating effectiveness",
        O.EFFECTIVENESS,
        {
          required: true,
          type: "scale",
          hint: "Same 5-point scale as design.",
        },
      ),
      auto(
        "overallScore",
        "Overall control effectiveness score",
        "Average of design and operating.",
      ),
      auto(
        "rating",
        "Control effectiveness rating",
        "Ineffective / Partially Effective / Effective / Highly Effective.",
      ),
      {
        key: "testResults",
        label: "Test results / evidence",
        type: "textarea",
        required: true,
        full: true,
        hint: "Detail the testing outcome; attach supporting evidence.",
      },
      {
        key: "evidence",
        label: "Evidence upload",
        type: "file",
        multiple: true,
        full: true,
      },
      {
        key: "gaps",
        label: "Control gaps identified",
        type: "textarea",
        full: true,
      },
      {
        key: "improvements",
        label: "Recommended improvements",
        type: "textarea",
        full: true,
      },
      {
        key: "period",
        label: "Assessment period",
        type: "daterange",
        required: true,
        full: true,
      },
      auto("assessedBy", "Assessed by", "Logged-in user with assessor rights."),
      { key: "assessedOn", label: "Assessment date", type: "date" },
      {
        key: "nextAssessment",
        label: "Next assessment date",
        type: "date",
        hint: "Calculated from the control frequency; editable.",
      },
      auto(
        "residualScore",
        "Residual risk score (updated)",
        "Recalculated from control effectiveness.",
      ),
      select("status", "Assessment status", O.ASSESSMENT_STATUS, {
        default: "Draft",
      }),
    ],
  },

  /** §5.4 Module 4 — Risk Response & Treatment. */
  treatments: {
    id: "treatments",
    collection: "treatments",
    page: "risk-treatment",
    singular: "Treatment plan",
    plural: "Treatment plans",
    idPrefix: "trt",
    subtitle:
      "BRD §5.4 Module 4 — the response strategy, actions, cost and accountability for risks beyond appetite.",
    searchKeys: ["name", "code", "strategy"],
    permissions: rights("TREAT"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-TRT-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "Plan ID", type: "code" },
      { key: "name", label: "Treatment plan", type: "primary" },
      { key: "riskId", label: "Risk", type: "relation", relation: "risks" },
      { key: "strategy", label: "Strategy", type: "tag" },
      {
        key: "ownerId",
        label: "Action owner",
        type: "relation",
        relation: "users",
      },
      { key: "targetDate", label: "Target date", type: "muted" },
      { key: "progress", label: "Progress", type: "progress" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto(
        "code",
        "Treatment plan ID",
        "Auto-generated: [CO]-TRT-[YEAR]-[SEQ].",
      ),
      {
        key: "riskId",
        label: "Linked risk",
        type: "relation",
        relation: { collection: "risks", labelKey: "title" },
        required: true,
      },
      select("strategy", "Response strategy", O.RESPONSE_STRATEGIES, {
        required: true,
      }),
      {
        key: "name",
        label: "Treatment plan name",
        required: true,
        maxLength: 150,
        full: true,
      },
      {
        key: "description",
        label: "Treatment description",
        type: "richtext",
        required: true,
        minLength: 100,
        full: true,
        hint: "Detailed plan — minimum 100 characters.",
      },
      {
        key: "actions",
        label: "Treatment actions",
        type: "repeating",
        itemLabel: "Action",
        full: true,
        itemFields: [
          {
            key: "description",
            label: "Action description",
            required: true,
            maxLength: 300,
          },
          {
            key: "ownerId",
            label: "Action owner",
            type: "relation",
            relation: { collection: "users" },
            required: true,
          },
          {
            key: "targetDate",
            label: "Target date",
            type: "date",
            required: true,
          },
          {
            key: "priority",
            label: "Priority",
            type: "select",
            options: O.PRIORITIES,
            required: true,
          },
        ],
        hint: "One row per action: description, owner, target date, priority.",
      },
      user("ownerId", "Plan owner", {
        required: true,
        hint: "Active user within scope.",
      }),
      select("priority", "Plan priority", O.PRIORITIES, {
        required: true,
        default: "Medium",
      }),
      {
        key: "targetDate",
        label: "Target completion date",
        type: "date",
        required: true,
        min: "today",
        hint: "Must be a future date.",
      },
      {
        key: "cost",
        label: "Estimated cost of treatment",
        type: "currency",
        hint: "In the company's base currency.",
      },
      {
        key: "budgetCode",
        label: "Budget code / source",
        hint: "Cost center or budget reference.",
      },
      {
        key: "transferDetails",
        label: "Risk transfer details",
        type: "textarea",
        full: true,
        hint: "Insurance policy or contract details.",
      },
      {
        key: "acceptanceRationale",
        label: "Acceptance rationale",
        type: "textarea",
        full: true,
        hint: "Required when the strategy is Accept.",
        requiredWhen: { field: "strategy", equals: "Accept" },
      },
      select(
        "residualLikelihood",
        "Residual likelihood after treatment",
        O.LIKELIHOOD,
        { type: "scale" },
      ),
      select("residualImpact", "Residual impact after treatment", O.IMPACT, {
        type: "scale",
      }),
      auto(
        "targetScore",
        "Target risk score (post-treatment)",
        "Expected residual score.",
      ),
      {
        key: "milestones",
        label: "Milestone dates",
        type: "tags",
        full: true,
        hint: "Interim milestones for tracking.",
      },
      {
        key: "progress",
        label: "Progress (%)",
        type: "slider",
        min: 0,
        max: 100,
        default: 0,
      },
      { key: "completedOn", label: "Actual completion date", type: "date" },
      {
        key: "escalate",
        label: "Escalation required",
        type: "toggle",
        hint: "Triggers the escalation workflow when on.",
      },
      {
        key: "documents",
        label: "Supporting documents",
        type: "file",
        multiple: true,
        full: true,
      },
      select("status", "Treatment status", O.TREATMENT_STATUS, {
        required: true,
        default: "Not Started",
      }),
    ],
  },

  /** §5.5 Module 5 — Risk Review & Evaluation. */
  riskReviews: {
    id: "riskReviews",
    collection: "riskReviews",
    page: "risk-review",
    singular: "Risk review",
    plural: "Risk reviews",
    idPrefix: "rvw",
    subtitle:
      "BRD §5.5 Module 5 — periodic or event-triggered review capturing changes in risk profile, controls and treatment progress.",
    searchKeys: ["code", "reviewType", "recommendation"],
    permissions: rights("REVIEW"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-RVW-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "Review ID", type: "code" },
      { key: "riskId", label: "Risk", type: "relation", relation: "risks" },
      { key: "reviewType", label: "Type", type: "tag" },
      { key: "updatedScore", label: "Updated score", type: "scoreBand" },
      { key: "changeInLevel", label: "Change", type: "trend" },
      { key: "recommendation", label: "Recommendation", type: "tag" },
      { key: "nextReview", label: "Next review", type: "muted" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto("code", "Review ID", "Auto-generated: [CO]-RVW-[YEAR]-[SEQ]."),
      {
        key: "riskId",
        label: "Linked risk",
        type: "relation",
        relation: { collection: "risks", labelKey: "title" },
        required: true,
      },
      select("reviewType", "Review type", O.REVIEW_TYPES, { required: true }),
      {
        key: "period",
        label: "Review period",
        type: "daterange",
        required: true,
        full: true,
      },
      select("frequency", "Review frequency", O.REVIEW_FREQUENCY, {
        required: true,
      }),
      {
        key: "environmentChanges",
        label: "Changes in risk environment",
        type: "textarea",
        required: true,
        full: true,
        hint: "Describe anything that has changed since the last review.",
      },
      select("updatedCategory", "Updated risk category", O.RISK_CATEGORIES, {
        allowEmpty: "— unchanged —",
      }),
      select("updatedLikelihood", "Updated likelihood score", O.LIKELIHOOD, {
        required: true,
        type: "scale",
      }),
      select("updatedImpact", "Updated impact score", O.IMPACT, {
        required: true,
        type: "scale",
      }),
      auto("updatedScore", "Updated risk score", "Likelihood × impact."),
      auto(
        "changeInLevel",
        "Change in risk level",
        "Increased / Decreased / Unchanged.",
      ),
      auto(
        "controlEffectiveness",
        "Control effectiveness (current)",
        "Pulled from the latest control assessment.",
      ),
      {
        key: "treatmentProgress",
        label: "Treatment progress summary",
        type: "textarea",
        required: true,
        full: true,
      },
      auto(
        "outstandingActions",
        "Outstanding actions",
        "Auto-populated from the treatment module.",
      ),
      {
        key: "emergingRiskIds",
        label: "Emerging risks linked",
        type: "multiselect",
        relation: { collection: "risks", valueKey: "id", labelKey: "title" },
        full: true,
      },
      {
        key: "lessonsLearned",
        label: "Lessons learned",
        type: "textarea",
        full: true,
      },
      select("recommendation", "Recommendation", O.RECOMMENDATIONS, {
        required: true,
      }),
      {
        key: "closingRationale",
        label: "Closing rationale",
        type: "textarea",
        full: true,
        hint: "Required when the recommendation is Close Risk.",
        requiredWhen: { field: "recommendation", equals: "Close Risk" },
      },
      auto("reviewer", "Reviewer", "Logged-in user."),
      { key: "reviewedOn", label: "Review date", type: "date" },
      {
        key: "nextReview",
        label: "Next review date",
        type: "date",
        hint: "Calculated from the frequency.",
      },
      select("status", "Review status", O.ASSESSMENT_STATUS, {
        default: "Draft",
      }),
    ],
  },

  /** §5.6.1 Module 6a — KRI definition. */
  kris: {
    id: "kris",
    collection: "kris",
    page: "kri-evaluation",
    singular: "KRI",
    plural: "Key risk indicators",
    idPrefix: "kri",
    subtitle:
      "BRD §5.6.1 Module 6 — forward-looking indicators with Green / Amber / Red thresholds, linked to one or more risks.",
    searchKeys: ["name", "code", "kriCategory", "unit"],
    permissions: rights("KRI"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-KRI-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "KRI ID", type: "code" },
      { key: "name", label: "Indicator", type: "primary" },
      { key: "kriCategory", label: "Category", type: "tag" },
      { key: "unit", label: "Unit", type: "muted" },
      { key: "frequency", label: "Frequency" },
      { key: "thresholds", label: "G / A / R", type: "thresholds" },
      {
        key: "ownerId",
        label: "KRI owner",
        type: "relation",
        relation: "users",
      },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto("code", "KRI ID", "Auto-generated: [CO]-KRI-[YEAR]-[SEQ]."),
      {
        key: "name",
        label: "KRI name",
        required: true,
        maxLength: 150,
        full: true,
      },
      {
        key: "description",
        label: "KRI description",
        type: "textarea",
        required: true,
        minLength: 50,
        full: true,
      },
      {
        key: "riskIds",
        label: "Linked risk ID(s)",
        type: "multiselect",
        relation: { collection: "risks", valueKey: "id", labelKey: "title" },
        required: true,
        full: true,
        hint: "One KRI can monitor multiple risks.",
      },
      select("kriCategory", "KRI category", O.KRI_CATEGORIES, {
        required: true,
      }),
      select("unit", "Measurement unit", O.MEASUREMENT_UNITS, {
        required: true,
      }),
      select("dataSource", "Data source", O.KRI_DATA_SOURCES, {
        required: true,
      }),
      {
        key: "integrationSource",
        label: "Integration source",
        hint: "API endpoint or connected system name, when not manual.",
      },
      select("frequency", "Reporting frequency", O.KRI_FREQUENCY, {
        required: true,
      }),
      ...placement({ departmentRequired: false }),
      user("ownerId", "KRI owner", {
        required: true,
        hint: "Accountable for monitoring and reporting.",
      }),
      {
        key: "greenThreshold",
        label: "Green threshold (safe)",
        type: "number",
        required: true,
        hint: "Upper limit of the acceptable range.",
      },
      {
        key: "amberThreshold",
        label: "Amber threshold (warning)",
        type: "number",
        required: true,
        hint: "Triggers a warning alert.",
      },
      {
        key: "redThreshold",
        label: "Red threshold (breach)",
        type: "number",
        required: true,
        hint: "Triggers an escalation alert.",
      },
      select("direction", "Threshold direction", O.THRESHOLD_DIRECTION, {
        required: true,
      }),
      {
        key: "baseline",
        label: "Baseline / benchmark value",
        type: "number",
        hint: "Industry or historical benchmark.",
      },
      statusField(),
    ],
  },

  /** §5.6.2 Module 6b — KRI data entry and monitoring. */
  kriReadings: {
    id: "kriReadings",
    collection: "kriReadings",
    page: "kri-evaluation",
    singular: "KRI reading",
    plural: "KRI readings",
    idPrefix: "kread",
    subtitle:
      "BRD §5.6.2 — periodic readings, auto-classified Green / Amber / Red against the indicator's thresholds.",
    searchKeys: ["period", "kriStatus"],
    permissions: rights("KRI"),
    scopeKeys: SCOPED.record,
    columns: [
      { key: "kriId", label: "Indicator", type: "relation", relation: "kris" },
      { key: "period", label: "Reporting period", type: "muted" },
      { key: "actual", label: "Actual value", type: "number" },
      { key: "kriStatus", label: "Status", type: "trafficLight" },
      { key: "variance", label: "Variance", type: "variance" },
      { key: "trend", label: "Trend", type: "trend" },
      { key: "enteredBy", label: "Entered by", type: "muted" },
    ],
    fields: [
      {
        key: "kriId",
        label: "KRI",
        type: "relation",
        relation: { collection: "kris" },
        required: true,
      },
      {
        key: "period",
        label: "Reporting period",
        required: true,
        hint: "Based on the indicator's reporting frequency, e.g. 2026-05.",
      },
      { key: "actual", label: "Actual value", type: "number", required: true },
      auto(
        "kriStatus",
        "Status (auto-classified)",
        "Green / Amber / Red, from the thresholds.",
      ),
      auto(
        "variance",
        "Variance from previous period",
        "Absolute and percentage change.",
      ),
      auto("trend", "Trend direction", "Improving / Stable / Deteriorating."),
      {
        key: "commentary",
        label: "Commentary",
        type: "textarea",
        full: true,
        hint: "Mandatory when the status is Amber or Red.",
        requiredWhen: { field: "kriStatus", notEquals: "Green" },
      },
      {
        key: "rootCause",
        label: "Root cause",
        type: "textarea",
        full: true,
        hint: "Required for any non-Green status.",
        requiredWhen: { field: "kriStatus", notEquals: "Green" },
      },
      {
        key: "actionTaken",
        label: "Action taken / planned",
        type: "textarea",
        full: true,
        hint: "Mitigation for Amber or Red readings.",
      },
      {
        key: "evidence",
        label: "Supporting evidence",
        type: "file",
        full: true,
        hint: "Data extract or screenshot.",
      },
      auto("enteredBy", "Entered by", "Logged-in user."),
      { key: "enteredOn", label: "Entry date", type: "date" },
      user("approvedById", "Approved by", { allowEmpty: "— pending —" }),
    ],
  },

  /** §5.7 Module 7 — ERM Maturity Assessment. */
  maturityAssessments: {
    id: "maturityAssessments",
    collection: "maturityAssessments",
    page: "erm-maturity",
    singular: "Maturity assessment",
    plural: "ERM maturity assessments",
    idPrefix: "erm",
    subtitle:
      "BRD §5.7 Module 7 — scores risk management practice across six dimensions against a defined maturity model.",
    searchKeys: ["name", "code", "framework", "assessmentScope"],
    permissions: rights("MATURITY"),
    scopeKeys: SCOPED.record,
    codeFormat: "[CO]-ERM-[YEAR]-[SEQ]",
    columns: [
      { key: "code", label: "Assessment ID", type: "code" },
      { key: "name", label: "Assessment", type: "primary" },
      { key: "assessmentScope", label: "Scope", type: "tag" },
      { key: "framework", label: "Framework", type: "muted" },
      { key: "overallScore", label: "Overall", type: "maturity" },
      { key: "targetLevel", label: "Target", type: "muted" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      auto("code", "Assessment ID", "Auto-generated: [CO]-ERM-[YEAR]-[SEQ]."),
      {
        key: "name",
        label: "Assessment name",
        required: true,
        full: true,
        hint: "e.g. 'Annual ERM Maturity Review 2026'.",
      },
      select("assessmentScope", "Assessment scope", O.MATURITY_SCOPES, {
        required: true,
      }),
      ...placement({ locationRequired: false, departmentRequired: false }),
      select("framework", "Maturity framework", O.MATURITY_FRAMEWORKS, {
        required: true,
      }),
      {
        key: "period",
        label: "Assessment period",
        type: "daterange",
        required: true,
        full: true,
      },
      user("leadAssessorId", "Lead assessor", { required: true }),
      {
        key: "participatingDepartmentIds",
        label: "Participating departments",
        type: "multiselect",
        relation: {
          collection: "departments",
          filterBy: { field: "companyId", formKey: "companyId" },
        },
        full: true,
      },
      ...O.MATURITY_DIMENSIONS.map((dim, i) => ({
        key: dim.key,
        label: `Dimension: ${dim.label}`,
        type: "slider",
        min: 1,
        max: 5,
        default: 3,
        scaleLabels: O.MATURITY_LEVELS,
        hint: i === 0 ? "1 = Ad-hoc through to 5 = Optimized." : undefined,
      })),
      auto(
        "overallScore",
        "Overall maturity score",
        "Weighted average across all six dimensions.",
      ),
      auto(
        "maturityLevel",
        "Maturity level (overall)",
        "Initial / Developing / Defined / Managed / Optimized.",
      ),
      auto(
        "priorScore",
        "Prior period score",
        "Auto-pulled from the last completed assessment.",
      ),
      {
        key: "gapAnalysis",
        label: "Gap analysis summary",
        type: "richtext",
        required: true,
        full: true,
        hint: "Key gaps against the target maturity level.",
      },
      {
        key: "targetLevel",
        label: "Target maturity level",
        type: "slider",
        min: 1,
        max: 5,
        default: 4,
        scaleLabels: O.MATURITY_LEVELS,
        required: true,
        hint: "Desired level within 12 months.",
      },
      {
        key: "roadmap",
        label: "Improvement roadmap",
        type: "repeating",
        itemLabel: "Initiative",
        full: true,
        required: true,
        itemFields: [
          { key: "initiative", label: "Initiative", required: true },
          {
            key: "ownerId",
            label: "Owner",
            type: "relation",
            relation: { collection: "users" },
            required: true,
          },
          {
            key: "targetDate",
            label: "Target date",
            type: "date",
            required: true,
          },
          {
            key: "priority",
            label: "Priority",
            type: "select",
            options: O.PRIORITIES,
            required: true,
          },
        ],
      },
      {
        key: "evidence",
        label: "Uploaded evidence",
        type: "file",
        multiple: true,
        full: true,
      },
      select("status", "Assessment status", O.MATURITY_STATUS, {
        default: "In Progress",
      }),
    ],
  },

  /* ============================================ §6 APPROVAL WORKFLOW ==== */

  workflows: {
    id: "workflows",
    collection: "workflows",
    page: "approval-workflow",
    singular: "Workflow",
    plural: "Approval workflows",
    idPrefix: "wf",
    subtitle:
      "BRD §6.1 — multi-stage approval routing per module, with SLA deadlines, escalation and delegation.",
    searchKeys: ["name", "module", "workflowType"],
    permissions: rights("WORKFLOW"),
    scopeKeys: SCOPED.companyRecord,
    columns: [
      { key: "name", label: "Workflow", type: "primary" },
      { key: "module", label: "Module", type: "tag" },
      { key: "workflowType", label: "Type", type: "muted" },
      { key: "stages", label: "Stages", type: "stages" },
      { key: "slaDays", label: "SLA", type: "sla" },
      { key: "escalateAfter", label: "Escalates", type: "muted" },
      { key: "active", label: "Active", type: "toggle" },
    ],
    fields: [
      {
        key: "name",
        label: "Workflow name",
        required: true,
        full: true,
        hint: "Unique per entity and module combination.",
      },
      {
        key: "module",
        label: "Module",
        type: "select",
        options: [
          "Risk Identification",
          "Risk Assessment",
          "Control Assessment",
          "Risk Treatment",
          "Risk Review",
          "KRI Data Entry",
          "ERM Maturity Assessment",
        ],
        required: true,
      },
      {
        key: "appliesTo",
        label: "Applicable entity",
        type: "multiselect",
        options: ["Group", "Company", "Location", "Department"],
        required: true,
        full: true,
      },
      {
        key: "triggerCondition",
        label: "Trigger condition",
        required: true,
        full: true,
        hint: "Rule expression, e.g. Risk Score >= 15 OR Risk Category = Compliance.",
      },
      select("workflowType", "Workflow type", O.WORKFLOW_TYPES, {
        required: true,
      }),
      {
        key: "stages",
        label: "Approval stages",
        type: "repeating",
        itemLabel: "Stage",
        full: true,
        required: true,
        itemFields: [
          { key: "name", label: "Stage name", required: true },
          {
            key: "approverType",
            label: "Approver type",
            type: "select",
            options: O.APPROVER_TYPES,
            required: true,
          },
          {
            key: "approverId",
            label: "Approver (specific)",
            type: "relation",
            relation: { collection: "users" },
          },
          {
            key: "deadlineDays",
            label: "Deadline (working days)",
            type: "number",
            required: true,
          },
        ],
        hint: "One row per stage. 'Approver (specific)' applies only when the type is Specific User.",
      },
      {
        key: "onRejection",
        label: "On rejection",
        type: "select",
        options: O.ON_REJECTION,
        required: true,
        default: "Return to Submitter",
      },
      {
        key: "escalateAfter",
        label: "Escalation trigger (days)",
        type: "number",
        hint: "Escalate to the next level if not actioned within N days.",
      },
      user("escalationApproverId", "Escalation approver", {
        allowEmpty: "— none —",
      }),
      {
        key: "autoApprove",
        label: "Auto-approval if no action",
        type: "toggle",
        hint: "Auto-approve or auto-reject on deadline breach.",
      },
      {
        key: "notifyOnSubmit",
        label: "Email notification on submit",
        type: "toggle",
        default: true,
      },
      {
        key: "notifyOnDecision",
        label: "Email notification on decision",
        type: "toggle",
        default: true,
      },
      select("reminder", "Reminder frequency", O.REMINDER_FREQUENCY, {
        default: "Daily",
      }),
      { key: "delegationAllowed", label: "Delegation allowed", type: "toggle" },
      user("delegateId", "Delegation target", { allowEmpty: "— none —" }),
      {
        key: "commentsOnReject",
        label: "Comments required on rejection",
        type: "toggle",
        default: true,
      },
      {
        key: "active",
        label: "Workflow active",
        type: "toggle",
        default: true,
      },
    ],
  },

  /* ======================================= §8.3 EMAIL DASHBOARD ========= */

  emailReports: {
    id: "emailReports",
    collection: "emailReports",
    page: "notifications",
    singular: "Email dashboard",
    plural: "Email dashboards",
    idPrefix: "mail",
    subtitle:
      "BRD §8.3 — scheduled, pre-rendered dashboard summaries delivered by email and readable without logging in.",
    searchKeys: ["name", "schedule", "period"],
    permissions: rights("NOTIFY"),
    scopeKeys: SCOPED.companyRecord,
    columns: [
      { key: "name", label: "Report", type: "primary" },
      { key: "schedule", label: "Schedule", type: "tag" },
      { key: "scheduleAt", label: "Day / time", type: "muted" },
      { key: "period", label: "Period", type: "muted" },
      { key: "sections", label: "Sections", type: "count" },
      { key: "attachPdf", label: "PDF", type: "toggle" },
      { key: "status", label: "Status", type: "status" },
    ],
    fields: [
      {
        key: "name",
        label: "Dashboard report name",
        required: true,
        full: true,
      },
      {
        key: "recipientIds",
        label: "Recipients",
        type: "multiselect",
        relation: { collection: "users" },
        required: true,
        full: true,
      },
      {
        key: "externalRecipients",
        label: "External email addresses",
        type: "tags",
        full: true,
        hint: "For recipients without a platform account.",
      },
      groupPicker,
      {
        ...companyPicker,
        required: false,
        allowEmpty: "— all companies in scope —",
      },
      locationPicker(false),
      departmentPicker(false),
      select("schedule", "Schedule", O.EMAIL_SCHEDULES, { required: true }),
      {
        key: "scheduleAt",
        label: "Schedule day / time",
        required: true,
        hint: "Day of week or month plus time, in the recipient's timezone.",
      },
      {
        key: "sections",
        label: "Report sections",
        type: "multiselect",
        options: O.EMAIL_SECTIONS,
        required: true,
        full: true,
      },
      select("period", "Period", O.EMAIL_PERIODS, { required: true }),
      {
        key: "subjectTemplate",
        label: "Email subject template",
        required: true,
        full: true,
        hint: "Merge tags: {{Company}}, {{Period}}, {{Date}}.",
      },
      { key: "intro", label: "Email body intro", type: "richtext", full: true },
      { key: "attachPdf", label: "Include PDF attachment", type: "toggle" },
      auto(
        "branding",
        "Company branding",
        "Logo and colours applied from the company configuration.",
      ),
      statusField(["Active", "Paused"]),
    ],
  },
};

export function getModule(id) {
  return MODULES[id] ?? null;
}

/** Modules in BRD hierarchy order, for the Org Hierarchy Setup screen. */
export const HIERARCHY_MODULES = [
  "groupCompanies",
  "companies",
  "locations",
  "departments",
  "businessSegments",
  "businessVerticals",
].map((id) => MODULES[id]);

/** The seven §5 ERM lifecycle modules, in document order. */
export const LIFECYCLE_MODULES = [
  "risks",
  "riskAssessments",
  "controls",
  "controlAssessments",
  "treatments",
  "riskReviews",
  "kris",
  "kriReadings",
  "maturityAssessments",
].map((id) => MODULES[id]);

/**
 * Scope keys keyed by collection rather than by module.
 *
 * Relation pickers need to narrow their options to the session's scope, and
 * they only know the collection they're pulling from — not which module owns
 * it. Collections absent from this map (roles, permissions, riskCategories)
 * are global catalogues with no scope partition.
 */
export const SCOPE_KEYS_BY_COLLECTION = Object.fromEntries(
  Object.values(MODULES).map((mod) => [mod.collection, mod.scopeKeys]),
);
