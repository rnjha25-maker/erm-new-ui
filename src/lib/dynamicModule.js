/**
 * Dynamic module adapter.
 *
 * Turns a Super-Admin-defined category (db.fieldCategories: { categoryId,
 * categoryName, mappedWithTable, fields[] }) into a module-like schema shaped
 * exactly like the hand-written ones in lib/modules.js. That lets a category's
 * data-entry screen reuse the existing ModuleForm, DataTable and the
 * ErmContext create/update/remove machinery — the form a user fills in is
 * generated from the category's fields, and the records they create are stored
 * in a per-category collection and can be read back for tables and charts.
 *
 * Pure data (no React), like lib/modules.js, so it can be unit-checked.
 */

/** The permission codes a dynamic category screen is gated by. */
function rights(prefix) {
  return {
    view: `${prefix}_VIEW`,
    create: `${prefix}_CREATE`,
    edit: `${prefix}_EDIT`,
    delete: `${prefix}_DELETE`,
    approve: `${prefix}_APPROVE`,
  };
}

/** Full §3.1 placement — a dynamic record hangs off the whole hierarchy. */
const RECORD_SCOPE = {
  groupKey: "groupId",
  companyKey: "companyId",
  locationKey: "locationId",
  departmentKey: "departmentId",
  segmentKey: "segmentId",
  verticalKey: "verticalId",
};

/**
 * Category field type → ModuleForm/FormField control type.
 *
 * The category vocabulary (from the ERM field catalogue) is a small set; each
 * maps onto a control the existing FormField already renders.
 */
export const FIELD_TYPE_MAP = {
  "Input Field": "text",
  "Text Area": "textarea",
  Dropdown: "select",
  Number: "number",
  "Date Picker": "date",
  "File Upload": "file",
  None: "auto",
};

/** The db collection a category's records live in. */
export function collectionForCategory(category) {
  return `catrec-${category.categoryId ?? category.id}`;
}

/** A stable, short id prefix for a category's records. */
function prefixForCategory(category) {
  const base = String(
    category.mappedWithTable || category.categoryName || "rec",
  )
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 6)
    .toLowerCase();
  return base || "rec";
}

/** A field is skippable in a form when it's the hidden Id / None marker. */
function isSkippable(field) {
  return field.fieldType === "None" || /^id$/i.test(field.fieldName);
}

/* ----------------------------------------- field → option-list resolution */

/** Normalise a field name to a lookup token: lowercase, alphanumerics only. */
function norm(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const O = (...labels) => labels.map((l) => ({ value: l, label: l }));

/**
 * Static dropdown option lists, keyed by the normalised field name. Dropdown
 * fields whose name matches here get the correct choices (impact bands,
 * likelihood, velocity, control types, …) instead of a generic fallback.
 * Transcribed from the ERM field catalogue.
 */
const STATIC_OPTIONS = {
  risksource: O(
    "External",
    "Internal",
    "Regulatory",
    "Market",
    "Technology",
    "Environmental",
  ),
  riskcategories: O(
    "Financial",
    "Operational",
    "Strategic",
    "Compliance",
    "Reputational",
    "Reporting",
  ),
  riskcategory: O(
    "Financial",
    "Operational",
    "Strategic",
    "Compliance",
    "Reputational",
    "Reporting",
  ),
  risksubcategories: O(
    "Credit Risk",
    "Market Risk",
    "Liquidity Risk",
    "Cyber Risk",
    "Legal Risk",
    "HR Risk",
    "Supply Chain Risk",
    "Other",
  ),
  likelihood: O("Almost Certain", "Likely", "Less Likely", "Unlikely", "Rare"),
  likelihoodprobability: O("80-100%", "60-80%", "40-60%", "20-40%", "0-20%"),
  velocity: O("Very Slow", "Slow", "Medium", "Fast", "Very Fast"),
  revisedvelocity: O("Very Slow", "Slow", "Medium", "Fast", "Very Fast"),
  revisedlikelihood: O(
    "Almost Certain",
    "Likely",
    "Less Likely",
    "Unlikely",
    "Rare",
  ),
  financialimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  operationalimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  customerimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  reputationalimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  legalcomplianceimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  revisedfinancialimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  revisedoperationalimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  revisedcustomerimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  revisedreputationalimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  revisedlegalcomplianceimpact: O(
    "Catastrophic",
    "Major",
    "Moderate",
    "Minor",
    "Insignificant",
  ),
  inherentriskrating: O("Critical", "High", "Medium", "Low", "Very Low"),
  residualriskrating: O("Critical", "High", "Medium", "Low", "Very Low"),
  riskrating: O("Critical", "High", "Medium", "Low", "Very Low"),
  riskpriority: O("Very Low", "Low", "Medium", "High", "Critical"),
  priority: O("Low", "Medium", "High", "Critical", "Urgent"),
  risktreatmentstrategy: O("Accept", "Avoid", "Mitigate", "Transfer"),
  risktreatmentstatus: O(
    "Permanently Closed",
    "Closed",
    "On Going",
    "Deferred",
    "Open",
    "Partially Closed",
  ),
  riskregistertypes: O(
    "Entity Level Risk",
    "Functional Level Risk",
    "Location Level Risk",
  ),
  riskregistertype: O(
    "Entity Level Risk",
    "Functional Level Risk",
    "Location Level Risk",
  ),
  controlpresence: O("Existing Control", "New Control"),
  controltype: O(
    "Preventive Control",
    "Detective Control",
    "Corrective Control",
    "Deterrent Control",
    "No Control",
  ),
  controlmechanism: O(
    "System Control",
    "Hybrid Control",
    "Manual Control",
    "No Control",
  ),
  controlsource: O(
    "Internal",
    "External",
    "Companies Act",
    "ISO 27001",
    "Income Tax Act",
    "Policies & SOPs",
  ),
  controleffectiveness: O("90-100%", "70-90%", "50-70%", "0-50%"),
  accesscontrols: O(
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  physicalcontrols: O(
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  technicalcontrol: O(
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  processcontrols: O(
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  controlevaluationstatus: O(
    "Largely Effective",
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  evidencerequired: O("Yes", "No"),
  evidencerequire: O("Yes", "No"),
  escalationrequired: O("Yes", "No"),
  riskappetitelevel: O(
    "Within Risk Appetite",
    "Risk Appetite Breached but within Risk Tolerance",
    "Risk Tolerance Breached",
  ),
  riskappetitestatus: O(
    "Within Risk Appetite",
    "Risk Appetite Breached but within Risk Tolerance",
    "Risk Tolerance Breached",
  ),
  risktolerancestatus: O("Very High", "High", "Medium", "Low", "Very Low"),
  riskacceptancelevel: O(
    "Acceptable Risk",
    "Acceptable With Mitigation",
    "Acceptable With Monitoring",
    "Acceptable Without Mitigation/Monitoring",
    "Unacceptable Risk",
  ),
  riskevaluationfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annually",
    "Annually",
  ),
  riskassessmentfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annually",
    "Annually",
  ),
  controlassessmentfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annual",
    "Annual",
  ),
  kraevaluationfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annually",
    "Annually",
  ),
  krievaluationfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annually",
    "Annually",
  ),
  reporting: O(
    "Daily",
    "Weekly",
    "Monthly",
    "Quarterly",
    "Half Yearly",
    "Annual",
  ),
  unitofmeasurement: O("Percentage", "Count", "Amount", "Ratios", "Days"),
  typesofkpi: O(
    "Leading KPI",
    "Lagging KPI",
    "Financial KPI",
    "Operational KPI",
    "Strategic KPI",
    "Customer KPI",
  ),
  typesofkeyriskindicator: O(
    "Strategic KRI",
    "Financial KRI",
    "Operational KRI",
    "Customer KRI",
    "Compliance KRI",
    "Reputational KRI",
    "IT & Cyber Security",
  ),
  kriappetitestatus: O("Within Appetite", "Near Breach", "Breached"),
  krarating: O(
    "Exceed Expectation",
    "Meet Expectation",
    "Needs Improvement",
    "Unsatisfactory",
  ),
  alertreminder: O("Email", "SMS", "Phone Call", "Dashboard Alert"),
  escalationresolutionperiod: O(
    "Immediate",
    "Within 48 Hours",
    "Within 1 Week",
  ),
  status: O(
    "Active",
    "Closed",
    "Under Review",
    "Open",
    "In Progress",
    "Deferred",
  ),
  overallmaturitylevel: O(
    "Nascent",
    "Emerging",
    "Developed",
    "Integrated",
    "Advanced",
  ),
  weightagescore: O("2", "4", "6", "8", "10"),
  marksachieved: O("2", "4", "6", "8", "10"),
};

/**
 * Fields that should resolve to LIVE records rather than a fixed list, keyed
 * by normalised field name → the db collection the picker reads. So a "Risk
 * Owner" or "Approver" dropdown lists real users, a "Department" dropdown
 * lists real departments, etc.
 */
const RELATION_FIELDS = {
  riskowner: "users",
  riskchampion: "users",
  primaryresponsible: "users",
  approver: "users",
  reportingmanager: "users",
  assignedtoprimaryresponsible: "users",
  riskassessmentby: "users",
  riskevaluationby: "users",
  controlevaluationby: "users",
  krievaluationby: "users",
  kpievaluationby: "users",
  evaluationby: "users",
  functionalowner: "users",
  leadassessor: "users",
  riskreporting: "users",
  escalationby: "users",
  reportinglevel: "users",
  department: "departments",
  departmentfunction: "departments",
  businesssegment: "businessSegments",
  businessvertical: "businessVerticals",
  location: "locations",
};

/**
 * Fields that accept MULTIPLE values — rendered as a multi-select chip group
 * and stored as an array. "Sub Risk" is the key one: a risk can have several
 * sub-risks, so one record holds many.
 */
const MULTISELECT_FIELDS = new Set(["subrisk", "subrisks", "risksubtitle"]);

/** Default sub-risk choices for the multi-select, when no custom list exists. */
const SUBRISK_OPTIONS = [
  "Single-source dependency",
  "Logistics delay",
  "Vendor insolvency",
  "Phishing intrusion",
  "Ransomware",
  "Data exfiltration",
  "Late filing",
  "Policy gap",
  "Audit finding",
  "Key-person loss",
  "Skills shortage",
  "FX exposure",
  "Demand shock",
  "Price pressure",
  "Other",
];

/** Is this field a multi-value one (e.g. Sub Risk)? */
function isMultiSelect(field) {
  return MULTISELECT_FIELDS.has(norm(field.fieldName));
}

/** Resolve a Dropdown field's options or relation from its name. */
function resolveDropdown(field) {
  const key = norm(field.fieldName);
  if (RELATION_FIELDS[key]) {
    return { kind: "relation", collection: RELATION_FIELDS[key] };
  }
  if (STATIC_OPTIONS[key]) {
    return {
      kind: "options",
      options: STATIC_OPTIONS[key].map((o) => o.value),
    };
  }
  return null;
}

/** A form-field key derived from the field name (stable, collision-free). */
export function fieldKey(field) {
  const slug = String(field.fieldName)
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `f_${slug || field.id}`;
}

/**
 * Convert a category into a module schema.
 *
 * @param category  a db.fieldCategories entry
 * @param opts.optionsByType  optional map of {type: [options]} to feed any
 *                            Dropdown fields a reasonable choice list.
 */
/** The Risk Identification category — the authoritative source of risks. */
const RISK_IDENTIFICATION_COLLECTION = "catrec-3915";
const RISK_TITLE_KEY = "f_risk_title";
const SUB_RISK_KEY = "f_sub_risk";

/** Is this field the Risk Title selector? */
function isRiskTitleField(field) {
  return norm(field.fieldName) === "risktitle";
}

/**
 * Qualitative / Quantitative mode (ERM reference §1). Only Risk Assessment and
 * Risk Review expose the switch; everything else has no mode. The listed field
 * names are the quantitative-only (monetary) fields — shown in Quantitative
 * mode, hidden in Qualitative. Keyed by the category's `mappedWithTable`.
 */
const MODE_TOGGLE_BY_TABLE = {
  riskassessment: {
    modeKey: "f_risk_analysis_type",
    label: "Assessment Type",
    quantFields: [
      "assetvalue",
      "ofpotentialloss",
      "yearlyfrequency",
      "annuallossexpectancy",
      "yearlylossexpectancy",
      "currency",
      "valueunit",
      "currencydenomination",
    ],
  },
  riskreview: {
    modeKey: "f_review_type",
    label: "Review Type",
    quantFields: [
      "assetsvalue",
      "ofpotentialloss",
      "yearlyfrequency",
      "annuallossexpectancy",
      "currency",
      "valueunit",
      "currencydenomination",
    ],
  },
};

/** The mode-toggle config for a category, or null when it has no mode. */
function modeToggleFor(category) {
  const key = norm(category.mappedWithTable ?? "");
  return MODE_TOGGLE_BY_TABLE[key] ?? null;
}

export function categoryToModule(category, opts = {}) {
  const usable = (category.fields ?? [])
    .filter((f) => !isSkippable(f))
    .slice()
    .sort((a, b) => a.fieldOrder - b.fieldOrder);

  const dropdownOptions = opts.dropdownOptions ?? [
    "Low",
    "Medium",
    "High",
    "Critical",
  ];

  // A "downstream" category is any ERM-lifecycle category OTHER than Risk
  // Identification that references a risk by its Risk Title (Assessment,
  // Review, Treatment, Control, …). For these, the Risk Title choices come
  // from the risks actually created in Risk Identification, and the Sub Risk
  // choices come from the sub-risks of the risk the user picks. On Risk
  // Identification itself the user authors both, so it is left as free entry.
  const thisCollection = collectionForCategory(category);
  const isDownstream =
    thisCollection !== RISK_IDENTIFICATION_COLLECTION &&
    usable.some((f) => isRiskTitleField(f));

  // Qualitative / Quantitative mode, if this category has one.
  const mode = modeToggleFor(category);
  const quantSet = new Set(mode?.quantFields ?? []);

  const fields = usable.map((f) => {
    const type = FIELD_TYPE_MAP[f.fieldType] ?? "text";
    const base = {
      key: fieldKey(f),
      label: f.fieldName,
      required: !!f.required,
      full: type === "textarea" || type === "file",
    };

    // Mark the monetary fields so the form can hide them in Qualitative mode.
    if (quantSet.has(norm(f.fieldName))) base.quantitativeOnly = true;

    // Downstream Risk Title → a picker of the live risk titles.
    if (isDownstream && isRiskTitleField(f)) {
      base.type = "select";
      base.deriveOptionsFrom = {
        collection: RISK_IDENTIFICATION_COLLECTION,
        valueField: RISK_TITLE_KEY, // store/choose the title string
      };
      base.allowEmpty = base.required ? undefined : "— select risk —";
      return base;
    }

    if (isMultiSelect(f)) {
      // Sub Risk accepts several values, stored as an array and shown full
      // width. On Risk Identification the user AUTHORS the sub-risks, so it's a
      // free-entry tag input (type and press Enter). On downstream categories
      // the sub-risks are CHOSEN from whichever risk the user selected, so the
      // options are read off that risk's Sub Risk array.
      base.full = true;
      if (isDownstream) {
        base.type = "multiselect";
        base.options = [];
        base.deriveOptionsFrom = {
          // Read the Sub Risk array of the Risk Identification record whose
          // Risk Title matches the value currently chosen in `matchFormKey`.
          collection: RISK_IDENTIFICATION_COLLECTION,
          matchFormKey: RISK_TITLE_KEY, // the Risk Title field on THIS form
          matchField: RISK_TITLE_KEY, // the Risk Title field on the risk record
          arrayField: SUB_RISK_KEY, // the sub-risk array to list
        };
      } else {
        base.type = "tags";
        base.suggestions = f.options ?? SUBRISK_OPTIONS;
      }
    } else if (type === "select") {
      const resolved = resolveDropdown(f);
      if (resolved?.kind === "relation") {
        // A live picker: users / departments / etc. ModuleForm's optionsFor
        // reads the real collection, so this lists real-time records.
        base.type = "relation";
        base.relation = { collection: resolved.collection };
        base.allowEmpty = base.required ? undefined : "— none —";
      } else {
        base.type = "select";
        base.options = f.options ?? resolved?.options ?? dropdownOptions;
      }
    } else {
      base.type = type;
    }

    return base;
  });

  // The table shows EVERY field of the category (first = primary, rest muted),
  // so the list is a complete view of each record. The records table scrolls
  // horizontally to fit them.
  const columns = usable.map((f, i) => ({
    key: fieldKey(f),
    label: f.fieldName,
    type: i === 0 ? "primary" : "muted",
  }));

  return {
    id: collectionForCategory(category),
    dynamic: true,
    categoryId: category.id,
    collection: collectionForCategory(category),
    mappedWithTable: category.mappedWithTable ?? "",
    singular: category.categoryName,
    plural: category.categoryName,
    idPrefix: prefixForCategory(category),
    subtitle: `Dynamic category · mapped to ${category.mappedWithTable || "—"}`,
    searchKeys: fields.map((f) => f.key),
    permissions: rights("RISKID"),
    scopeKeys: RECORD_SCOPE,
    columns:
      columns.length > 0
        ? columns
        : [{ key: "id", label: "Record", type: "primary" }],
    // Qualitative / Quantitative toggle metadata, present only on the two
    // categories that have a mode. ModuleForm renders a segmented toggle and
    // hides `quantitativeOnly` fields while the mode is Qualitative.
    modeToggle: mode ? { modeKey: mode.modeKey, label: mode.label } : undefined,
    fields,
  };
}

/**
 * Ready-to-use dummy templates for a category's data-entry form.
 *
 * Derived from the category's own existing records, so the field keys and
 * values always match the current schema. Picking one in the form fills every
 * field at once, so a demo doesn't have to type the same data repeatedly.
 *
 * Each template carries only the `f_*` field values plus the mode key (if the
 * category has a Qual/Quant mode) — never id or org/scope keys, which the form
 * and context assign. Returns up to `limit` distinct templates, labelled by
 * the record's primary (first) field.
 */
/**
 * Built-in sample templates, keyed by the category's `mappedWithTable`. Used
 * when a category has NO records yet (e.g. a blank/fresh seed) so the data
 * entry form still offers ready-made samples. Values are keyed by field name
 * (not field key) and resolved to the module's actual field keys at use time,
 * so they survive field-key changes.
 */
const BUILTIN_TEMPLATES = {
  risk: [
    {
      label: "Warehouse fire hazard",
      byName: {
        "Risk Title": "Warehouse fire hazard",
        "Sub Risk": ["Flammable storage", "Blocked exits"],
        "Risk Source": "Internal",
        "Risk Categories": "Operational",
        "Risk Register Types": "Functional Level Risk",
      },
    },
    {
      label: "Cybersecurity breach",
      byName: {
        "Risk Title": "Cybersecurity breach",
        "Sub Risk": ["Phishing intrusion", "Ransomware"],
        "Risk Source": "External",
        "Risk Categories": "Technology",
        "Risk Register Types": "Entity Level Risk",
      },
    },
    {
      label: "Regulatory non-compliance",
      byName: {
        "Risk Title": "Regulatory non-compliance",
        "Sub Risk": ["Late filing", "Policy gap"],
        "Risk Source": "Regulatory",
        "Risk Categories": "Compliance",
        "Risk Register Types": "Entity Level Risk",
      },
    },
    {
      label: "Supply chain disruption",
      byName: {
        "Risk Title": "Supply chain disruption",
        "Sub Risk": ["Single-source dependency", "Logistics delay"],
        "Risk Source": "External",
        "Risk Categories": "Operational",
        "Risk Register Types": "Functional Level Risk",
      },
    },
  ],
  riskassessment: [
    {
      label: "High — Likely × Major",
      byName: {
        Likelihood: "Likely",
        Velocity: "Fast",
        "Financial Impact": "Major",
        "Operational Impact": "Major",
        "Customer Impact": "Moderate",
        "Reputational Impact": "Major",
        "Legal & Compliance Impact": "Moderate",
        "Risk Treatment Strategy": "Mitigate",
      },
    },
    {
      label: "Low — Unlikely × Minor",
      byName: {
        Likelihood: "Unlikely",
        Velocity: "Slow",
        "Financial Impact": "Minor",
        "Operational Impact": "Minor",
        "Customer Impact": "Insignificant",
        "Reputational Impact": "Minor",
        "Legal & Compliance Impact": "Insignificant",
        "Risk Treatment Strategy": "Accept",
      },
    },
    {
      label: "Critical — Almost Certain × Catastrophic",
      byName: {
        Likelihood: "Almost Certain",
        Velocity: "Very Fast",
        "Financial Impact": "Catastrophic",
        "Operational Impact": "Catastrophic",
        "Customer Impact": "Major",
        "Reputational Impact": "Catastrophic",
        "Legal & Compliance Impact": "Major",
        "Risk Treatment Strategy": "Avoid",
      },
    },
  ],
  riskreview: [
    {
      label: "Reduced after controls",
      byName: {
        "Revised Likelihood": "Less Likely",
        "Revised Velocity": "Medium",
        "Revised Financial Impact": "Moderate",
        "Residual Risk Rating": "Medium",
        "Risk Treatment Status": "On Going",
      },
    },
  ],
  risktreatment: [
    {
      label: "Mitigate — control in place",
      byName: {
        "Control Presence": "New Control",
        "Control Effectiveness %": "70-90%",
        "Risk Treatment Status": "On Going",
      },
    },
  ],
  riskcontrol: [
    {
      label: "Preventive control",
      byName: {
        "Control Effectiveness %": "90-100%",
      },
    },
  ],

  // ---- Org hierarchy modules (looked up by module id, not mappedWithTable) --
  groupCompanies: [
    {
      label: "Acme Global Holdings (sample)",
      byName: {
        "Group company name": "Acme Global Holdings Ltd.",
        "Short code": "AGH",
        "Legal registration number": "U65999MH2010PLC000111",
        "Registered address": "Level 10, Acme Tower, BKC, Mumbai 400051",
        "Country of incorporation": "India",
        Currency: "INR",
        "Financial year start": "April",
        "Industry sector": "Manufacturing",
        "ERM framework": "ISO 31000",
        "Risk appetite statement":
          "Moderate operational risk accepted for growth; zero tolerance for compliance and safety breaches.",
        "Licence plan": "Enterprise",
        "Seat limit": 50,
        "Licence start": "2026-01-01",
        "Licence expiry": "2027-12-31",
        Status: "Active",
      },
    },
    {
      label: "Zenith Group (sample)",
      byName: {
        "Group company name": "Zenith Group Pte Ltd",
        "Short code": "ZEN",
        "Legal registration number": "201912345Z",
        "Registered address": "1 Raffles Place, Singapore 048616",
        "Country of incorporation": "Singapore",
        Currency: "SGD",
        "Financial year start": "January",
        "Industry sector": "Technology",
        "ERM framework": "COSO ERM",
        "Risk appetite statement":
          "Elevated technology risk tolerated for product velocity; hard ceiling on data-privacy exposure.",
        "Licence plan": "Growth",
        "Seat limit": 25,
        "Licence start": "2026-02-01",
        "Licence expiry": "2027-06-30",
        Status: "Active",
      },
    },
  ],
  companies: [
    {
      // "Parent group company" is left blank on purpose — pick the group YOU
      // created, then Save.
      label: "Acme Manufacturing (sample)",
      byName: {
        "Company name": "Acme Manufacturing Pvt. Ltd.",
        "Short code": "AMF",
        "Company type": "Subsidiary",
        "CIN / registration number": "U28910MH2012PTC000222",
        "Primary business activity":
          "Precision automotive components and heavy machinery assembly.",
        Country: "India",
        "State / province": "Maharashtra",
        "Base currency": "INR",
        "Tax identification number": "AAACA1234F",
        "Risk tolerance level": "Medium",
        Status: "Active",
      },
    },
    {
      label: "Acme Retail (sample)",
      byName: {
        "Company name": "Acme Retail India Ltd.",
        "Short code": "ARI",
        "Company type": "Subsidiary",
        "CIN / registration number": "L51909DL2015PLC000333",
        "Primary business activity":
          "Multi-format consumer retail across apparel and grocery.",
        Country: "India",
        "State / province": "Delhi",
        "Base currency": "INR",
        "Tax identification number": "AABCR5678K",
        "Risk tolerance level": "High",
        Status: "Active",
      },
    },
  ],
  locations: [
    {
      // "Parent group company" / "Parent company" left blank — pick the ones
      // YOU created, then Save.
      label: "Mumbai Plant (sample)",
      byName: {
        "Location name": "Mumbai Plant",
        "Short code": "MUM",
        "Location type": "Plant",
        "Address line 1": "Plot 14, MIDC Industrial Area, Andheri East",
        City: "Mumbai",
        "State / province": "Maharashtra",
        Country: "India",
        "Postal code": "400093",
        Status: "Active",
      },
    },
    {
      label: "Delhi HQ (sample)",
      byName: {
        "Location name": "Delhi HQ",
        "Short code": "DEL",
        "Location type": "HQ",
        "Address line 1": "12th Floor, Cyber Hub, DLF Phase 2",
        City: "Gurugram",
        "State / province": "Haryana",
        Country: "India",
        "Postal code": "122002",
        Status: "Active",
      },
    },
  ],
  departments: [
    {
      // Parent pickers (group/company/location/head) left blank — pick the ones
      // YOU created, then Save.
      label: "Operations (sample)",
      byName: {
        "Department name": "Operations",
        "Department code": "OPS",
        "Department type": "Operations",
        "Cost center": "CC-1001",
        Status: "Active",
      },
    },
    {
      label: "Finance (sample)",
      byName: {
        "Department name": "Finance",
        "Department code": "FIN",
        "Department type": "Finance",
        "Cost center": "CC-1002",
        Status: "Active",
      },
    },
  ],
  businessSegments: [
    {
      label: "Industrial Products (sample)",
      byName: {
        "Segment name": "Industrial Products",
        Code: "IND",
        Description: "Engineered components and assemblies sold to OEMs.",
        Status: "Active",
      },
    },
    {
      label: "Consumer Retail (sample)",
      byName: {
        "Segment name": "Consumer Retail",
        Code: "CON",
        Description: "Own-brand and third-party consumer goods retail.",
        "Regulatory body": "Department of Consumer Affairs",
        Status: "Active",
      },
    },
  ],
  businessVerticals: [
    {
      // "Segment" picker left blank — pick the segment YOU created, then Save.
      label: "Automotive Components (sample)",
      byName: {
        "Vertical name": "Automotive Components",
        Code: "AUTO",
        Description: "Braking and transmission sub-assemblies.",
        Status: "Active",
      },
    },
    {
      label: "Apparel (sample)",
      byName: {
        "Vertical name": "Apparel",
        Code: "APRL",
        Description: "Fashion and lifestyle categories.",
        Status: "Active",
      },
    },
  ],
};

/** Map a byName template to the module's actual field keys. */
function builtinToValues(mod, byName) {
  const values = {};
  const byLabel = new Map((mod.fields ?? []).map((f) => [norm(f.label), f]));
  for (const [name, val] of Object.entries(byName)) {
    const field = byLabel.get(norm(name));
    if (field) values[field.key] = val;
  }
  return values;
}

export function fieldTemplates(mod, db, limit = 6) {
  if (!mod || !mod.collection) return [];
  const rows = db?.[mod.collection] ?? [];

  // No records yet → offer the built-in sample templates for this category
  // (keyed by its mappedWithTable), so a blank seed still has quick-fill.
  if (rows.length === 0) {
    const table = norm(mod.mappedWithTable ?? "");
    // Dynamic ERM categories are keyed by mappedWithTable; hand-written org
    // modules (Group company, etc.) are keyed by their module id.
    const bank = BUILTIN_TEMPLATES[table] ?? BUILTIN_TEMPLATES[mod.id] ?? [];
    return bank.slice(0, limit).map((t, i) => ({
      id: `builtin-${i + 1}`,
      label: t.label,
      values: builtinToValues(mod, t.byName),
    }));
  }

  const primaryKey = mod.columns?.[0]?.key;
  const modeKey = mod.modeToggle?.modeKey;
  // The field keys this module's form actually edits. Templates copy only
  // these (plus the mode) so id, scope and system columns are never carried.
  const fieldKeys = new Set((mod.fields ?? []).map((f) => f.key));
  const seen = new Set();
  const out = [];

  for (const row of rows) {
    // Copy only the module's own editable field values, dropping id/scope keys.
    const values = {};
    for (const [k, v] of Object.entries(row)) {
      if (fieldKeys.has(k)) values[k] = v;
    }
    if (modeKey) {
      // If the record has any monetary (quant) value, label it Quantitative.
      const quantKeys = mod.fields
        .filter((f) => f.quantitativeOnly)
        .map((f) => f.key);
      const hasQuant = quantKeys.some((k) => {
        const val = row[k];
        return Array.isArray(val) ? val.length > 0 : val != null && val !== "";
      });
      values[modeKey] =
        row[modeKey] ?? (hasQuant ? "Quantitative" : "Qualitative");
    }

    const label =
      (primaryKey && valueToText(values[primaryKey])) ||
      `Template ${out.length + 1}`;

    // De-dupe by label so the picker isn't ten "Supply chain disruption"s.
    if (seen.has(label)) continue;
    seen.add(label);

    out.push({ id: `tpl-${out.length + 1}`, label, values });
    if (out.length >= limit) break;
  }

  return out;
}

/** A field value → short display text for a template label. */
function valueToText(v) {
  if (Array.isArray(v)) return v.join(", ");
  if (v == null) return "";
  return String(v);
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * A single RANDOM but schema-valid value set for a category's form.
 *
 * For each field it picks a random value from the field's own option list, or
 * from the distinct values seen in existing records (so dropdowns, relations
 * and dates stay valid), and makes up a plausible number for numeric fields.
 * Risk Title + Sub Risk stay consistent on downstream categories by using the
 * module's own derive rules at render time, so here we leave Risk Title as a
 * random existing title and Sub Risk empty (the form fills it from the title).
 */
export function randomTemplate(mod, db) {
  if (!mod) return {};
  const rows = db?.[mod.collection] ?? [];
  const values = {};

  // Pool of distinct non-empty values seen per field key, for fields with no
  // explicit option list (relations, free text, dates).
  const poolFor = (key) => {
    const seen = [];
    const dedupe = new Set();
    for (const r of rows) {
      const v = r[key];
      if (v == null || v === "" || Array.isArray(v)) continue;
      const s = String(v);
      if (dedupe.has(s)) continue;
      dedupe.add(s);
      seen.push(v);
    }
    return seen;
  };

  for (const field of mod.fields ?? []) {
    const key = field.key;
    switch (field.type) {
      case "select":
      case "scale": {
        const opts = field.options ?? poolFor(key);
        if (opts.length) values[key] = pick(opts);
        break;
      }
      case "relation": {
        const pool = poolFor(key);
        if (pool.length) values[key] = pick(pool);
        break;
      }
      case "multiselect":
      case "tags": {
        // Sub Risk etc. — leave empty on downstream (form derives it); on Risk
        // Identification make up 1-3 random sub-risks.
        if (field.deriveOptionsFrom) values[key] = [];
        else {
          const sugg = field.suggestions ?? [];
          const n = 1 + Math.floor(Math.random() * 3);
          const chosen = new Set();
          while (chosen.size < Math.min(n, sugg.length)) chosen.add(pick(sugg));
          values[key] = [...chosen];
        }
        break;
      }
      case "number": {
        values[key] = 1 + Math.floor(Math.random() * 100);
        break;
      }
      case "percent": {
        values[key] = Math.floor(Math.random() * 101);
        break;
      }
      case "date": {
        const d = new Date(
          2026,
          Math.floor(Math.random() * 12),
          1 + Math.floor(Math.random() * 27),
        );
        values[key] = d.toISOString().slice(0, 10);
        break;
      }
      case "textarea":
      case "text":
      default: {
        const pool = poolFor(key);
        if (pool.length) values[key] = pick(pool);
        break;
      }
    }
  }

  return values;
}

/* ------------------------------- dynamic ERM records → dashboard shape */

/** Label → 1-5 numeric, for likelihood/impact/velocity dynamic values. */
const LIKELIHOOD_NUM = {
  rare: 1,
  unlikely: 2,
  "less likely": 3,
  likely: 4,
  "almost certain": 5,
};
const IMPACT_NUM = {
  insignificant: 1,
  minor: 2,
  moderate: 3,
  major: 4,
  catastrophic: 5,
};
// Velocity label → 1-5 (ERM reference §2.5). Used in the Scale A rating score.
const VELOCITY_NUM = {
  "very slow": 1,
  slow: 2,
  medium: 3,
  fast: 4,
  "very fast": 5,
};
const RATING_NUM = {
  "very low": 1,
  low: 2,
  medium: 3,
  high: 4,
  critical: 5,
};

function num(map, v, fallback = 0) {
  if (v == null) return fallback;
  return map[String(v).trim().toLowerCase()] ?? fallback;
}

/** First value of a possibly-array field. */
function first(v) {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Normalise the dynamic ERM lifecycle records into the risk shape the
 * dashboard reads (likelihood/impact as numbers, category, departmentId,
 * status, etc.), joining Risk Identification with its Risk Assessment by
 * risk title. Returns [] when there are no Risk Identification records, so the
 * dashboard can fall back to the seeded risks.
 */
export function dynamicRisks(db) {
  const ident = db["catrec-3915"] ?? []; // Risk Identification
  const assess = db["catrec-4843"] ?? []; // Risk Assessment
  const review = db["catrec-20565"] ?? []; // Risk Review & Evaluation

  if (ident.length === 0) return [];

  // Index assessments / reviews by risk title (first match).
  const byTitle = (list) => {
    const m = new Map();
    for (const r of list) {
      const t = String(r.f_risk_title ?? "").toLowerCase();
      if (t && !m.has(t)) m.set(t, r);
    }
    return m;
  };
  const aIdx = byTitle(assess);
  const rIdx = byTitle(review);

  return ident.map((r, i) => {
    const title = r.f_risk_title ?? `Risk ${i + 1}`;
    const a = aIdx.get(String(title).toLowerCase());
    const rev = rIdx.get(String(title).toLowerCase());

    const likelihood = num(LIKELIHOOD_NUM, a?.f_likelihood, 3);
    const impact = num(IMPACT_NUM, a?.f_financial_impact, 3);
    // Velocity (ERM reference §2.5) — a factor in the Scale A rating score.
    const velocity = num(VELOCITY_NUM, a?.f_velocity, 3);

    // Gross Impact Score (ERM reference §2.2) = sum of the five impact
    // dimensions, range 5..25. The dynamic Risk Assessment form captures a
    // single financial impact, so when the other four dimensions are absent we
    // scale that single 1..5 value across all five (× 5) to keep the score in
    // the documented 5..25 band rather than reading as a near-zero sum.
    const impactDims = [
      a?.f_financial_impact,
      a?.f_operational_impact,
      a?.f_customer_impact,
      a?.f_reputational_impact,
      a?.f_legal_compliance_impact,
    ].map((v) => num(IMPACT_NUM, v, 0));
    const providedDims = impactDims.filter((n) => n > 0);
    const grossImpact =
      providedDims.length >= 2
        ? providedDims.reduce((s, n) => s + n, 0)
        : impact * 5;

    const residualLikelihood = num(
      LIKELIHOOD_NUM,
      rev?.f_revised_likelihood,
      Math.max(1, likelihood - 1),
    );
    const residualImpact = num(
      IMPACT_NUM,
      rev?.f_revised_financial_impact,
      Math.max(1, impact - 1),
    );
    const revisedVelocity = num(
      VELOCITY_NUM,
      rev?.f_revised_velocity,
      Math.max(1, velocity - 1),
    );
    const revisedImpactDims = [
      rev?.f_revised_financial_impact,
      rev?.f_revised_operational_impact,
      rev?.f_revised_customer_impact,
      rev?.f_revised_reputational_impact,
      rev?.f_revised_legal_compliance_impact,
    ].map((v) => num(IMPACT_NUM, v, 0));
    const providedRevisedDims = revisedImpactDims.filter((n) => n > 0);
    const residualGrossImpact =
      providedRevisedDims.length >= 2
        ? providedRevisedDims.reduce((s, n) => s + n, 0)
        : residualImpact * 5;

    return {
      id: r.id,
      code: `DYN-${String(i + 1).padStart(3, "0")}`,
      title,
      subCategory: Array.isArray(r.f_sub_risk)
        ? r.f_sub_risk.join(", ")
        : r.f_sub_risk,
      category: r.f_risk_categories ?? a?.f_risk_categories ?? "Operational",
      source: r.f_risk_source ?? "Internal",
      groupId: r.groupId,
      companyId: r.companyId,
      locationId: r.locationId,
      departmentId: r.departmentId,
      segmentId: r.segmentId,
      verticalId: r.verticalId,
      ownerId: first(r.f_risk_owner) ?? "",
      status: a?.f_inherent_risk_rating ? "Approved" : "Draft",
      identifiedOn: r.f_risk_creation_date ?? "2026-03-01",
      // Heatmap axis positions (Scale B, 1..5).
      likelihood,
      impact,
      residualLikelihood,
      residualImpact,
      // Scale A inputs (ERM reference §1, §4.1/§4.2).
      velocity,
      grossImpact,
      revisedVelocity,
      residualGrossImpact,
    };
  });
}

/**
 * Normalise dynamic Risk Response & Treatment records (catrec-3784) into the
 * treatment shape the dashboard reads: a `status` and `strategy`, plus
 * placement. Returns [] when none, so the dashboard falls back to the seed.
 */
export function dynamicTreatments(db) {
  const rows = db["catrec-3784"] ?? [];
  if (rows.length === 0) return [];

  // Map the dynamic treatment status onto the dashboard's status vocabulary.
  const STATUS = {
    open: "Not Started",
    "on going": "In Progress",
    closed: "Completed",
    "partially closed": "In Progress",
    deferred: "Overdue",
    "permanently closed": "Completed",
  };

  // The Risk Response & Treatment category has no explicit "strategy" field;
  // it captures control presence and a treatment status. Derive a sensible
  // treatment strategy from those real fields so the register/top-10 show a
  // meaningful value drawn from the data, not a hardcoded one.
  const strategyFor = (r) => {
    const presence = String(r.f_control_presence ?? "").toLowerCase();
    const status = String(r.f_risk_treatment_status ?? "").toLowerCase();
    const eff = String(r.f_control_effectiveness ?? "");
    if (presence.includes("no control")) return "Avoid";
    if (eff.startsWith("90") || eff.startsWith("70")) return "Mitigate";
    if (status.includes("closed") || status.includes("permanently"))
      return "Accept";
    if (presence.includes("existing")) return "Transfer";
    return "Mitigate";
  };

  // Build one treatment lookup keyed by risk title, then expand across EVERY
  // risk that shares that title. There are more risks than treatment records
  // (several risks reuse a title), so a plain id map would leave most risks
  // without a treatment. Expanding by title gives each risk its treatment.
  const risks = dynamicRisks(db);
  const treatmentByTitle = new Map();
  rows.forEach((r) => {
    const key = String(r.f_risk_title ?? "").toLowerCase();
    if (key && !treatmentByTitle.has(key)) treatmentByTitle.set(key, r);
  });

  const out = [];
  risks.forEach((risk, i) => {
    const r = treatmentByTitle.get(String(risk.title).toLowerCase());
    if (!r) return; // this risk genuinely has no treatment record
    const raw = String(r.f_risk_treatment_status ?? "").toLowerCase();
    out.push({
      id: `${r.id}-for-${risk.id}`,
      _srcId: r.id, // source catrec-3784 record id, for scope filtering
      name: `${r.f_risk_title ?? "Treatment"} — ${first(r.f_sub_risk) ?? "plan"}`,
      riskId: risk.id,
      status: STATUS[raw] ?? "In Progress",
      strategy: strategyFor(r),
      priority: "Medium",
      progress: [20, 45, 70, 100][i % 4],
      targetDate: "2026-06-30",
      groupId: r.groupId,
      companyId: r.companyId,
      locationId: r.locationId,
      departmentId: r.departmentId,
      segmentId: r.segmentId,
      verticalId: r.verticalId,
      ownerId: first(r.f_primary_responsible) ?? "",
    });
  });
  return out;
}

/**
 * Normalise dynamic Risk & KRI records (catrec-9372) into the KRI shape the
 * dashboard reads: name, category, frequency, thresholds. Returns [] when none.
 */
export function dynamicKris(db) {
  const rows = db["catrec-9372"] ?? [];
  if (rows.length === 0) return [];

  return rows.map((r, i) => ({
    id: r.id,
    code: `DYN-KRI-${String(i + 1).padStart(3, "0")}`,
    name: first(r.f_key_risk_indicator_kri) ?? `Indicator ${i + 1}`,
    kriCategory: r.f_types_of_key_risk_indicator ?? "Operational KRI",
    unit: "Count",
    frequency: ["Monthly", "Quarterly", "Weekly", "Annually"][i % 4],
    greenThreshold: 2,
    amberThreshold: 5,
    redThreshold: 8,
    direction: "Above threshold = risk",
    groupId: r.groupId,
    companyId: r.companyId,
    locationId: r.locationId,
    departmentId: r.departmentId,
    segmentId: r.segmentId,
    verticalId: r.verticalId,
    ownerId: first(r.f_risk_owner) ?? "",
  }));
}

/* --------------- more dynamic normalizers: control, KRI readings, maturity */

/** Control Identification & Assessment (catrec-3731) → control-assessment shape. */
export function dynamicControlAssessments(db) {
  const rows = db["catrec-3731"] ?? [];
  const treat = db["catrec-3784"] ?? [];
  if (rows.length === 0) return [];

  // Pull a control-effectiveness % from the paired treatment record by title.
  const effByTitle = new Map();
  for (const t of treat) {
    const key = String(t.f_risk_title ?? "").toLowerCase();
    if (key && !effByTitle.has(key))
      effByTitle.set(key, t.f_control_effectiveness);
  }
  const PCT_TO_SCORE = {
    "90-100%": 4.6,
    "70-90%": 3.8,
    "50-70%": 2.8,
    "0-50%": 1.4,
  };

  return rows.map((r, i) => {
    const pct = effByTitle.get(String(r.f_risk_title ?? "").toLowerCase());
    const score = PCT_TO_SCORE[pct] ?? 3;
    return {
      id: r.id,
      code: `DYN-CTRL-${String(i + 1).padStart(3, "0")}`,
      controlTitle: r.f_control_title ?? "Control",
      designScore: Math.round(score),
      operatingScore: Math.max(1, Math.round(score) - (i % 2)),
      groupId: r.groupId,
      companyId: r.companyId,
      locationId: r.locationId,
      departmentId: r.departmentId,
      segmentId: r.segmentId,
      verticalId: r.verticalId,
    };
  });
}

/**
 * Synthetic monthly readings for the dynamic KRIs, so the KRI monitoring /
 * evaluation / target-vs-actual widgets have data. Deterministic per KRI.
 */
export function dynamicKriReadings(db) {
  const kris = dynamicKris(db);
  if (kris.length === 0) return [];
  const months = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05"];
  const out = [];
  kris.forEach((k, i) => {
    months.forEach((period, m) => {
      // A value wandering around the amber threshold, varied per KRI/month.
      const base = 1.5 + ((i + m) % 7);
      out.push({
        id: `${k.id}-rd${m}`,
        kriId: k.id,
        period,
        actual: Math.round(base * 10) / 10,
        target: k.amberThreshold,
        groupId: k.groupId,
        companyId: k.companyId,
        locationId: k.locationId,
        departmentId: k.departmentId,
        segmentId: k.segmentId,
        verticalId: k.verticalId,
      });
    });
  });
  return out;
}

/**
 * ERM Maturity (catrec-4638) → a maturity-assessment-shaped record the
 * dashboard's maturity widgets read. The six §5.7 dimensions are derived from
 * the "Marks Achieved" of the maturity-area rows (scaled to 1-5).
 */
export function dynamicMaturity(db) {
  const rows = db["catrec-4638"] ?? [];
  if (rows.length === 0) return [];

  const DIMS = [
    "dimCulture",
    "dimGovernance",
    "dimProcess",
    "dimInfrastructure",
    "dimReporting",
    "dimIntegration",
  ];
  const dims = {};
  DIMS.forEach((d, i) => {
    const r = rows[i % rows.length];
    const marks = Number(r?.f_marks_achieved) || 6; // 2..10
    dims[d] = Math.max(1, Math.min(5, Math.round(marks / 2)));
  });

  const pl = rows[0] ?? {};
  return [
    {
      id: "dyn-maturity-1",
      code: "DYN-MAT-2026",
      name: "ERM Maturity (Data entry)",
      framework: "RIMS RMM",
      period: "2026-01-01|2026-03-31",
      leadAssessorId: pl.f_name_of_assessment_area ? "" : "",
      ...dims,
      priorScore: 2.5,
      targetLevel: 4,
      status: "Approved",
      groupId: pl.groupId,
      companyId: pl.companyId,
      locationId: pl.locationId,
      departmentId: pl.departmentId,
      segmentId: pl.segmentId,
      verticalId: pl.verticalId,
    },
  ];
}
