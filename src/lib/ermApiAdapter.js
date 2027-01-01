/**
 * ERM API adapter — bridges the live backend's dynamic category/field metadata
 * and risk records to the shape the Data Entry UI (FormField/DataTable) wants.
 *
 * The backend drives the form entirely from field metadata returned by
 * `/erm/field/get-all-category-fields/{moduleId}`. Each field carries a
 * `systemFieldName` (the stable key used in the risk payload), a `fieldType`,
 * and visibility flags (`required`, `disabled`, `showGridColumn`, `showInView`,
 * `fieldOrder`). This module turns that metadata into:
 *
 *   - a form schema (list of { key, label, type, required, options }) for
 *     rendering with the existing FormField control, and
 *   - helpers to read a risk record into form values and to build the
 *     `/erm/risk/save` payload back out.
 *
 * Static dropdown option lists come straight from the ERM Management contract
 * (§3), keyed by `systemFieldName`. Fields the contract marks as API-driven
 * (users / branches / departments / segments / verticals) are rendered as
 * selects fed by lookups the caller passes in.
 */

/* ------------------------------------------------------- static option lists */

const O = (...labels) => labels;

/**
 * Hard-coded dropdown values by `systemFieldName`, transcribed from the ERM
 * Management contract §3. Keys are matched case-insensitively.
 */
export const STATIC_OPTIONS_MAP = {
  risksource: O(
    "External",
    "Internal",
    "Regulatory",
    "Market",
    "Technology",
    "Environmental",
  ),
  riskanalysistype: O("Qualitative", "Quantitative"),
  // The backend `category` is an enum — it must receive the UPPERCASE value
  // (STRATEGIC, OPERATIONAL, …) while the UI shows a readable label.
  category: [
    { value: "FINANCIAL", label: "Financial" },
    { value: "OPERATIONAL", label: "Operational" },
    { value: "STRATEGIC", label: "Strategic" },
    { value: "COMPLIANCE", label: "Compliance" },
    { value: "REPUTATIONAL", label: "Reputational" },
    { value: "REPORTING", label: "Reporting" },
  ],
  subcategory: O(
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
  revisedlikelihood: O(
    "Almost Certain",
    "Likely",
    "Less Likely",
    "Unlikely",
    "Rare",
  ),
  velocity: O("Very Slow", "Slow", "Medium", "Fast", "Very Fast"),
  revisedvelocity: O("Very Slow", "Slow", "Medium", "Fast", "Very Fast"),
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
  likelihoodprobability: O("80-100%", "60-80%", "40-60%", "20-40%", "0-20%"),
  reviseimpactscore: O("1-5", "6-10", "11-15", "16-20", "21-25"),
  residualriskscorerange: O("Low", "Medium", "High", "Critical"),
  riskrating: O("Critical", "High", "Medium", "Low", "Very Low"),
  riskpriority: O("Very Low", "Low", "Medium", "High", "Critical"),
  priority: O("Low", "Medium", "High", "Critical", "Urgent"),
  riskstatus: O(
    "Active",
    "Closed",
    "Under Review",
    "Open",
    "In Progress",
    "Delegated",
    "Deferred",
  ),
  controlstatus: O(
    "Active",
    "Inactive",
    "Open",
    "Closed",
    "In Progress",
    "Delegated",
    "Deferred",
  ),
  controltype: O(
    "Preventive",
    "Detective",
    "Corrective",
    "Deterrent",
    "No Control",
  ),
  controlmechanism: O(
    "System Control",
    "Hybrid Control",
    "Manual Control",
    "No Control",
  ),
  controlpresence: O("Existing Control", "New Control"),
  controlsource: O(
    "Internal",
    "External",
    "Companies Act",
    "ISO 27001",
    "Income Tax Act",
    "Policies & SOPs",
  ),
  controleffectiveness: O("90-100%", "70-90%", "50-70%", "0-50%"),
  controlevaluationstatus: O(
    "Largely Effective",
    "Effective",
    "Partially Effective",
    "Not Effective",
    "Not Applicable",
  ),
  controlevaluationby: O(
    "Cross Functional Team (CFT)",
    "Auditor",
    "CRO & Team",
    "Risk owner & Team",
    "Control owner & Team",
  ),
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
  risktreatmentstatus: O(
    "Permanently Closed",
    "Closed",
    "On Going",
    "Deferred",
    "Open",
    "Partially Closed",
  ),
  risktreatmentstrategy: O("Accept", "Avoid", "Mitigate", "Transfer"),
  riskappetite: O(
    "Within Risk Appetite",
    "Risk Appetite Breached but within Risk Tolerance",
    "Risk Tolerance Breached",
  ),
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
  reviewtype: O("Qualitative", "Quantitative"),
  riskevaluationfrequency: O(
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
  riskassessmentfrequency: O(
    "Monthly",
    "Quarterly",
    "Annually",
    "Semi-Annually",
  ),
  reportingfrequency: O(
    "Daily",
    "Weekly",
    "Monthly",
    "Quarterly",
    "Half Yearly",
    "Annual",
  ),
  riskregistertype: O(
    "Entity Level Risk",
    "Functional Level Risk",
    "Location Level Risk",
  ),
  escalationrequired: O("Yes", "No"),
  evidancerequired: O("Yes", "No"),
  evidencerequire: O("Yes", "No"),
  alertreminder: O("Email", "SMS", "Phone Call", "Dashboard Alert"),
  escalationresolutionperiod: O(
    "Immediate",
    "Within 48 Hours",
    "Within 1 Week",
  ),
  currency: O("USD", "EUR", "GBP", "INR", "JPY"),
  currencydenomination: O(
    "Rs. Thousand",
    "Lakh",
    "Crore",
    "Million",
    "Billion",
    "Trillion",
  ),
  valueunit: O("Thousand", "Lakh", "Crore", "Million", "Billion", "Trillion"),
  kraating: O("Excellent", "Good", "Satisfactory", "Needs Improvement", "Poor"),
  krarating: O(
    "Excellent",
    "Good",
    "Satisfactory",
    "Needs Improvement",
    "Poor",
  ),
  status: O("Completed", "In Progress", "Not Started", "Pending Review"),
  // Risk & KRI specific dropdowns (keyed by their normalised system/label name).
  keyriskindicator: O(
    "Customer Complaints",
    "System Downtime",
    "Fraud Incidents",
    "Regulatory Fines",
    "Audit Findings",
    "Employee Turnover",
    "Revenue Loss",
  ),
  // KRA & KPI Review — the KPI dropdown values.
  keyperformanceindicator: O(
    "Revenue Growth",
    "Process Efficiency",
    "Market Share",
    "Cost Reduction",
    "Customer Satisfaction",
    "Compliance Rate",
    "Employee Productivity",
    "Quality Score",
  ),
  typesofkpi: O(
    "Leading KPI",
    "Lagging KPI",
    "Financial KPI",
    "Operational KPI",
    "Strategic KPI",
  ),
  typesofkeyriskindicator: O("Leading", "Lagging", "Coincident"),
  typeofkeyriskindicator: O("Leading", "Lagging", "Coincident"),
  kritype: O("Leading", "Lagging", "Coincident"),
  unitofmeasurement: O("Count", "Percentage", "Amount", "Ratios", "Days"),
  measurementunit: O("Count", "Percentage", "Amount", "Ratios", "Days"),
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
  kpievaluationfrequency: O(
    "Monthly",
    "Quarterly",
    "Semi-Annually",
    "Annually",
  ),
};

/**
 * Fallback option lists keyed by the field's human LABEL (normalised), used
 * when the backend sends no `systemFieldName` (or one that doesn't match a
 * STATIC_OPTIONS_MAP key). Lets dropdowns resolve by their visible name —
 * e.g. "Risk Appetite Level", "Value Unit", "Types of Key Risk Indicator".
 */
export const LABEL_OPTION_ALIASES = {
  risktitle: null, // API-driven elsewhere; keep out of statics
  keyriskindicatorkri: "keyriskindicator",
  keyriskindicator: "keyriskindicator",
  typesofkeyriskindicator: "typesofkeyriskindicator",
  typeofkeyriskindicator: "typesofkeyriskindicator",
  riskappetitelevel: "riskappetitelevel",
  riskappetitestatus: "riskappetitestatus",
  valueunit: "valueunit",
  currency: "currency",
  unitofmeasurement: "unitofmeasurement",
  measurableparameters: "unitofmeasurement",
  krievaluationfrequency: "krievaluationfrequency",
  kraevaluationfrequency: "kraevaluationfrequency",
  kpievaluationfrequency: "kpievaluationfrequency",
  krarating: "krarating",
  kraating: "kraating",
  rating: "krarating",
  status: "status",
  typesofkpi: "typesofkeyriskindicator",
  typeofkpi: "typesofkeyriskindicator",
  risktolerancestatus: "risktolerancestatus",
  riskacceptancelevel: "riskacceptancelevel",
  riskevaluationfrequency: "riskevaluationfrequency",
};

/**
 * Fallback API-lookup source keyed by the field's human LABEL (normalised),
 * for when `systemFieldName` is missing. Mirrors API_FIELD_SOURCE buckets.
 */
export const API_FIELD_LABEL_SOURCE = {
  riskowner: "riskOwners",
  businessfunctionalowner: "riskOwners",
  riskchampion: "riskChampions",
  controlowner: "controlOwners",
  approver: "approvers",
  primaryresponsible: "primaryResponsibles",
  kraevaluationby: "users",
  krievaluationby: "users",
  kpievaluationby: "users",
  evaluationby: "users",
  riskreporting: "riskReporting",
  reporting: "riskReporting",
  reportingto: "riskReporting",
  reportingby: "riskReporting",
  reportingmanager: "riskReporting",
  departmentfunction: "departments",
  department: "departments",
  function: "departments",
  businessfunction: "departments",
  location: "branches",
  businesssegment: "segments",
  businessvertical: "verticals",
};

/**
 * `systemFieldName`s that are fed by an API lookup rather than a static list.
 * Value is the lookup bucket the caller supplies in `lookups`.
 */
export const API_FIELD_SOURCE = {
  riskownerid: "riskOwners",
  riskchampionid: "riskChampions",
  primaryresponsible: "primaryResponsibles",
  riskowner: "riskOwners",
  riskchampion: "riskChampions",
  controlowner: "controlOwners",
  controlownerid: "controlOwners",
  approver: "approvers",
  riskreporting: "riskReporting",
  reporting: "riskReporting",
  reportingmanager: "riskReporting",
  riskassessmentby: "users",
  riskevaluationby: "users",
  evaluationby: "users",
  assignedtoprimaryresponsible: "primaryResponsibles",
  businessfunctionalowner: "riskOwners",
  branchid: "branches",
  location: "branches",
  function: "departments",
  businessfunction: "departments",
  departmentfunction: "departments",
  department: "departments",
  businesssegment: "segments",
  businessvertical: "verticals",
};

/* ----------------------------------------------- Risk Assessment mode (§2.1) */

/**
 * Quantitative-only assessment fields — hidden in Qualitative mode and cleared
 * when switching to Qualitative. Keyed by normalised name.
 */
export const QUANTITATIVE_ONLY_FIELDS = new Set([
  "assetvalue",
  "offpotentialloss",
  "ofpotentialloss",
  "yearlyfrequency",
  "annuallossexpectancy",
  "yearlylossexpectancy",
  "currency",
  "valueunit",
  "currencydenomination",
]);

/** The five impact dimensions (dropdown in Qual, number input in Quant). */
export const IMPACT_FIELD_KEYS = new Set([
  "financialimpact",
  "operationalimpact",
  "customerimpact",
  "reputationalimpact",
  "legalcomplianceimpact",
]);

/**
 * Quantitative-only REVIEW fields — hidden in Qualitative review. Note the
 * review uses `assetsValue` / `perOfPotentialLoss` (assessment uses
 * `assetValue` / `offPotentialLoss`).
 */
export const REVIEW_QUANTITATIVE_FIELDS = new Set([
  "assetsvalue",
  "perofpotentialloss",
  "yearlyfrequency",
  "annuallossexpectancy",
  "currency",
  "valueunit",
  "currencydenomination",
]);

/** Revised impact dimensions (review). */
export const REVISED_IMPACT_FIELD_KEYS = new Set([
  "revisedfinancialimpact",
  "revisedoperationalimpact",
  "revisedcustomerimpact",
  "revisedreputationalimpact",
  "revisedlegalcomplianceimpact",
]);

export function isImpactField(field) {
  return (
    IMPACT_FIELD_KEYS.has(normKey(field?.key)) ||
    IMPACT_FIELD_KEYS.has(normKey(field?.label))
  );
}

/** Does this category carry the Qualitative/Quantitative mode toggle? */
export function hasAssessmentMode(category) {
  const name = String(category?.categoryName ?? "").toLowerCase();
  const table = normKey(category?.mappedWithTable ?? "");
  return (
    table === "riskassessment" ||
    (name.includes("assessment") &&
      !name.includes("control") &&
      !name.includes("maturity"))
  );
}

/** Does this category carry the Review Type (Qual/Quant) toggle? */
export function hasReviewMode(category) {
  const name = String(category?.categoryName ?? "").toLowerCase();
  const table = normKey(category?.mappedWithTable ?? "");
  return (
    table.includes("riskreview") ||
    name.includes("review") ||
    (name.includes("evaluation") &&
      !name.includes("maturity") &&
      !name.includes("kri") &&
      !name.includes("kpi"))
  );
}

/**
 * Unified mode config for a category, or null when it has no Qual/Quant mode.
 *   kind       : 'assessment' | 'review'
 *   modeKey    : the payload key for the mode (riskAnalysisType / reviewType)
 *   label      : the toggle label
 *   quantOnly  : Set of quant-only field names hidden in Qualitative
 *   impactsNumeric : impacts render as number in Quantitative (assessment only)
 */
export function modeConfigFor(category) {
  if (hasAssessmentMode(category)) {
    return {
      kind: "assessment",
      modeKey: "riskAnalysisType",
      label: "Assessment Type",
      quantOnly: QUANTITATIVE_ONLY_FIELDS,
      impactsNumeric: true,
    };
  }
  if (hasReviewMode(category)) {
    return {
      kind: "review",
      modeKey: "reviewType",
      label: "Review Type",
      quantOnly: REVIEW_QUANTITATIVE_FIELDS,
      impactsNumeric: false, // review impacts stay dropdowns in both modes
    };
  }
  return null;
}

export function isQuantitativeOnlyField(field, category) {
  const cfg = category ? modeConfigFor(category) : null;
  const set = cfg?.quantOnly ?? QUANTITATIVE_ONLY_FIELDS;
  return set.has(normKey(field?.key)) || set.has(normKey(field?.label));
}

/* --------------------------------------------- Risk & KRI frequency (Monthly/Quarterly) */

const MONTH_KEYS = new Set([
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "monthlytarget",
  "monthlyactual",
]);
const QUARTER_KEYS = new Set([
  "q1",
  "q2",
  "q3",
  "q4",
  "quarter1",
  "quarter2",
  "quarter3",
  "quarter4",
  "quarterlytarget",
  "quarterlyactual",
]);

/**
 * Current reporting period label — "<Mon> <Year>" (e.g. "Oct 2026").
 * Despite the Angular name getCurrentQuarter, it's a month-year label.
 */
export function getCurrentQuarter() {
  const d = new Date();
  const mon = d.toLocaleString("en-US", { month: "short" });
  return `${mon} ${d.getFullYear()}`;
}

/** Is this the Risk Escalation category? */
export function hasEscalation(category) {
  const name = String(category?.categoryName ?? "").toLowerCase();
  const table = normKey(category?.mappedWithTable ?? "");
  return (
    name.includes("escalation") ||
    table === "escalation" ||
    table === "esclation"
  );
}

/** Does this category carry the Monthly/Quarterly frequency toggle (KRI/KPI)? */
export function hasFrequencyToggle(category) {
  const name = String(category?.categoryName ?? "").toLowerCase();
  const table = normKey(category?.mappedWithTable ?? "");
  return (
    table.includes("kri") ||
    table.includes("kpi") ||
    table.includes("kpa") ||
    name.includes("kri") ||
    name.includes("kpi")
  );
}

/**
 * The frequency a period field belongs to: 'Monthly' | 'Quarterly' | null.
 * Untagged fields (null) are common to both views and always shown.
 */
export function fieldFrequencyType(field) {
  const nk = normKey(field?.systemFieldName ?? field?.key);
  const nl = normKey(field?.fieldName ?? field?.label);
  if (MONTH_KEYS.has(nk) || MONTH_KEYS.has(nl)) return "Monthly";
  if (QUARTER_KEYS.has(nk) || QUARTER_KEYS.has(nl)) return "Quarterly";
  if (nk.includes("monthly") || nl.includes("monthly")) return "Monthly";
  if (nk.includes("quarter") || nl.includes("quarter")) return "Quarterly";
  return null;
}

/* ------------------------------------------------------------- field typing */

/** Backend `fieldType` → FormField control type. */
export function renderTypeFor(field) {
  const t = String(field.fieldType ?? "").toLowerCase();
  if (t === "none") return "none";
  if (t.includes("text area") || t === "textarea") return "textarea";
  if (t.includes("dropdown") || t === "select") return "select";
  if (t.includes("date")) return "date";
  if (t === "number") return "number";
  if (t.includes("file")) return "file";
  if (t === "tags" || t.includes("tag")) return "tags";
  return "text";
}

/**
 * The order the ERM categories are shown in. Each entry lists the name
 * fragments that identify that category (matched loosely, case-insensitive), so
 * a renamed or abbreviated category still lands in its place.
 *
 *   1 Risk Identification            6 Risk & KRI
 *   2 Risk Assessment                7 KRA & KPI
 *   3 Control Identification & Ass.  8 Risk Escalation
 *   4 Risk Response & Treatment      9 ERM Maturity Assessment
 *   5 Risk Review & Evaluation
 */
export const CATEGORY_ORDER = [
  ["risk identification"],
  ["risk assessment"],
  ["control identification"],
  ["risk response", "risk treatment"],
  ["risk review"],
  ["risk & kri"],
  ["kra & kpi"],
  ["risk escalation", "escalation"],
  ["erm maturity"],
];

/** Position of a category in CATEGORY_ORDER, or -1 when it is not one of them. */
export function categoryRank(name) {
  const n = String(name ?? "")
    .trim()
    .toLowerCase();
  if (!n) return -1;
  return CATEGORY_ORDER.findIndex((keys) => keys.some((k) => n.includes(k)));
}

/**
 * Sort categories into CATEGORY_ORDER. Anything not in the list (a category a
 * Super Admin added) goes after them, keeping the order the API gave. The sort
 * is stable and returns a new array.
 */
export function sortCategories(list, nameOf = (c) => c?.categoryName ?? c?.displayLabel) {
  const rank = (c) => {
    const r = categoryRank(nameOf(c));
    return r < 0 ? CATEGORY_ORDER.length : r;
  };
  return (list ?? [])
    .map((c, i) => ({ c, i, r: rank(c) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.c);
}

/** Normalise a system field name for keyed lookups. */
export function normKey(name) {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** The stable form/payload key for a field: prefer systemFieldName. */
export function keyFor(field) {
  return field.systemFieldName || field.fieldName || `fld_${field.id}`;
}

/**
 * Is a field shown on the create/update form?
 *
 * Hidden when it is a `None` auto column, or the backend disables it. (The
 * contract's auto-calc exceptions apply to Assessment/Review, not Risk
 * Identification, so the simple rule is sufficient for the risk form.)
 */
export function isFormVisible(field) {
  if (renderTypeFor(field) === "none") return false;
  if (field.disabled === true) return false;
  return true;
}

/**
 * Build a form schema from the API category's `fields`.
 *
 * @param category  the category object: { categoryName, fields: [...] }
 * @param lookups   { users, branches, departments, segments, verticals } where
 *                  each is an array of { value, label } option objects.
 * @param opts.mode 'Qualitative' | 'Quantitative' — Risk Assessment mode. In
 *                  Qualitative, quantitative-only fields are dropped and the
 *                  five impacts are dropdowns; in Quantitative the impacts are
 *                  number inputs and the monetary/ALE fields are shown.
 */
export function buildFormSchema(category, lookups = {}, opts = {}) {
  const mode = opts.mode === "Quantitative" ? "Quantitative" : "Qualitative";
  const modeCfg = modeConfigFor(category);
  const assessmentMode = !!modeCfg; // has a Qual/Quant toggle
  const impactsNumeric = modeCfg?.impactsNumeric === true;
  // Risk & KRI Monthly/Quarterly frequency view.
  const freqToggle = hasFrequencyToggle(category);
  const frequency = opts.frequency === "Quarterly" ? "Quarterly" : "Monthly";
  // Risk Escalation field shaping.
  const escalation = hasEscalation(category);

  const fields = [...(category.fields ?? [])]
    .sort((a, b) => (a.fieldOrder ?? 0) - (b.fieldOrder ?? 0))
    .filter(isFormVisible)
    .map((f) => {
      let type = renderTypeFor(f);

      // Promote to a dropdown when the backend sent a plain text field but the
      // field is clearly an enumerated one we have options for (e.g. Currency
      // arrives as "Input Field" on the KRI form). Only text → select; never
      // touch textarea/date/number/file/tags.
      if (type === "text") {
        const nk = normKey(f.systemFieldName);
        const nl = normKey(f.fieldName ?? f.systemFieldName);
        const hasOptions =
          API_FIELD_SOURCE[nk] ||
          API_FIELD_LABEL_SOURCE[nl] ||
          STATIC_OPTIONS_MAP[nk] ||
          STATIC_OPTIONS_MAP[LABEL_OPTION_ALIASES[nl] ?? ""] ||
          STATIC_OPTIONS_MAP[nl];
        if (hasOptions) type = "select";
      }

      const base = {
        key: keyFor(f),
        label: f.fieldName ?? f.systemFieldName,
        type,
        required: !!f.required,
        full: type === "textarea" || type === "file",
      };

      // Risk creation PERIOD (a text field) defaults to the current month-year
      // ("Oct 2026"). A Date-Picker variant is left as a real date input.
      if (
        normKey(f.systemFieldName) === "riskcreationbyperiod" &&
        type !== "date"
      ) {
        base.default = getCurrentQuarter();
      }

      // Risk Escalation relabels (display only; systemFieldName unchanged).
      if (escalation) {
        const nk = normKey(f.systemFieldName);
        if (nk === "discretion" || nk === "description") {
          base.label = "Description / Issue";
        } else if (nk === "action") {
          base.label = "Suggested Action";
        }
      }

      // Sub Risk accepts MULTIPLE values — render it as a tag input (type a
      // value, press Enter to add). The backend labels it an "Input Field",
      // so we override the control here. On downstream categories the form
      // turns this read-only and fills it from the chosen risk instead.
      if (isSubRiskField(base)) {
        base.type = "tags";
        base.full = true;
        base.subRisk = true; // save as [{ subRiskName }] per the backend DTO
        type = "tags";
        return base;
      }

      // Control Sub-Title — a tags input; each tag becomes a sub-control
      // object { subControlId, controlSubTitle } in the payload.
      if (
        normKey(f.systemFieldName).includes("controlsubtitle") ||
        normKey(f.fieldName).includes("controlsubtitle")
      ) {
        base.type = "tags";
        base.full = true;
        base.controlSubTitle = true;
        type = "tags";
        return base;
      }

      // Supporting Evidence — a real file upload, deferred to after save on
      // Risk Treatment. Flagged so the form captures a File and the field is
      // kept OUT of the JSON payload.
      if (
        normKey(f.systemFieldName).includes("supportingevidance") ||
        normKey(f.systemFieldName).includes("supportingevidence") ||
        normKey(f.fieldName).includes("supportingevidence") ||
        type === "file"
      ) {
        base.type = "file";
        base.full = true;
        base.evidence = true;
        type = "file";
        return base;
      }

      // Risk Assessment: the five impacts are band dropdowns (Catastrophic …
      // Insignificant) in BOTH Qualitative and Quantitative modes.
      if (impactsNumeric && isImpactField(base)) {
        base.type = "select";
        const opt =
          STATIC_OPTIONS_MAP[normKey(f.systemFieldName)] ??
          STATIC_OPTIONS_MAP.financialimpact;
        base.options = opt.map((o) =>
          typeof o === "string" ? { value: o, label: o } : o,
        );
        // Always start unselected — never pre-pick the first option.
        base.allowEmpty = "— select —";
        return base;
      }

      if (type === "select") {
        const nk = normKey(f.systemFieldName);
        // Label fallback: the backend sometimes omits systemFieldName (then nk
        // is ""), so also resolve by the field's human name.
        const nl = normKey(f.fieldName ?? f.systemFieldName);

        // 1) API-driven source — by system name, else by label.
        const source = API_FIELD_SOURCE[nk] || API_FIELD_LABEL_SOURCE[nl];
        if (source && lookups[source]) {
          base.options = lookups[source];
        } else {
          // 2) Static options — by system name, else by the label alias map.
          const aliasKey = LABEL_OPTION_ALIASES[nl];
          const opts =
            STATIC_OPTIONS_MAP[nk] ??
            (aliasKey ? STATIC_OPTIONS_MAP[aliasKey] : undefined) ??
            STATIC_OPTIONS_MAP[nl] ??
            [];
          // Options may be plain strings (value === label) or { value, label }
          // objects — the latter lets a field send a backend enum value while
          // showing a readable label (e.g. category COMPLIANCE → "Compliance").
          base.options = opts.map((o) =>
            typeof o === "string" ? { value: o, label: o } : o,
          );
        }
        // Every dropdown starts on the empty placeholder, required or not.
        base.allowEmpty = "— select —";
      }

      // Tag KRI/KPI period fields with their frequency so the toggle can
      // show/hide them.
      if (freqToggle) {
        const ft = fieldFrequencyType(f);
        if (ft) base.frequencyType = ft;
      }

      return base;
    })
    // In Qualitative mode, the monetary/ALE fields are hidden (assessment uses
    // QUANTITATIVE_ONLY_FIELDS, review uses REVIEW_QUANTITATIVE_FIELDS).
    .filter((base) => {
      if (
        assessmentMode &&
        mode === "Qualitative" &&
        isQuantitativeOnlyField(base, category)
      ) {
        return false;
      }
      // KRI/KPI: show only period fields matching the current frequency view.
      if (
        freqToggle &&
        base.frequencyType &&
        base.frequencyType !== frequency
      ) {
        return false;
      }
      // Risk Escalation: hide the "Escalation Required" field.
      if (escalation && normKey(base.key) === "escalationrequired") {
        return false;
      }
      return true;
    });

  return fields;
}

/* ===========================================================================
 * Risk LIST records — the array-of-fields shape.
 *
 * `/erm/risk/all-risks` returns `data.content` as a list where EACH record is
 * an array of `{ fieldName, fieldType, value }` entries (not a flat object).
 * The helpers below read that shape: they key cells by `fieldName`, derive the
 * table columns from the fields a record actually carries, and pull the id out
 * of the `fieldName:"id"` / `fieldType:"None"` entry.
 * ======================================================================== */

/** Is a record the array-of-fields shape (vs a flat object)? */
function isFieldArray(record) {
  return (
    Array.isArray(record) && record.length > 0 && typeof record[0] === "object"
  );
}

/** Turn an array-of-fields record into a flat map keyed by fieldName. */
export function flattenRecord(record) {
  if (!isFieldArray(record)) return record ?? {};
  const flat = {};
  for (const entry of record) {
    if (entry && entry.fieldName != null) flat[entry.fieldName] = entry.value;
  }
  // Also expose each value under its systemFieldName (the stable key the forms
  // use), without overwriting a value already stored under that exact name.
  for (const entry of record) {
    const sys = entry?.systemFieldName;
    if (sys != null && sys !== "" && !(sys in flat)) flat[sys] = entry.value;
  }
  return flat;
}

/** Pull the id off a record (the `id` / `None` entry, or a flat `id`/`riskId`). */
export function recordId(record, preferredField) {
  if (!record) return null
  if (isFieldArray(record)) {
    const names = [preferredField, 'id', 'esclationId', 'escalationId']
      .filter(Boolean).map(normKey)
    for (const name of names) {
      const entry = record.find((e) => normKey(e.fieldName) === name)
      if (entry?.value != null) return entry.value
    }
    return null
  }

  // List responses contain foreign riskId values alongside the record's own ID.
  // Use the category's identity when available, including the control DTO alias.
  const aliases = preferredField === 'controlId' ? ['riskControlId'] : []
  for (const key of [preferredField, ...aliases, 'id', 'riskControlId',
    'riskResponseTreatmentId', 'riskReviewId', 'assessmentId', 'kpaKpiReviewId',
    'kriId', 'kpiId', 'controlId', 'maturityId', 'esclationId', 'escalationId',
    'riskIdPk', 'riskId']) {
    if (key && record[key] != null) return record[key]
  }
  return null
}

/* ===========================================================================
 * Category -> endpoint binding.
 *
 * Each ERM lifecycle category maps to its own list/save/delete endpoints. The
 * registry keys off the category name (normalised) so the generic Data Entry
 * view drives every category through one code path. `idField` names the save
 * payload key the backend expects (0 = create). `remove: null` means the
 * backend exposes no delete for that resource.
 * ======================================================================== */

export const CATEGORY_ENDPOINTS = {
  "risk identification": {
    list: "getAllRisks",
    save: "saveRisk",
    remove: "deleteRisk",
    idField: "riskId",
    listParams: { page: 0, size: 10, sort: "id,desc" },
  },
  "risk assessment": {
    list: "getAllRiskAssessments",
    save: "saveRiskAssessment",
    remove: null,
    idField: "assessmentId",
    listParams: { page: 0, size: 10 },
  },
  "risk response & treatment": {
    list: "getAllRiskTreatments",
    save: "saveRiskTreatment",
    remove: null,
    idField: "riskResponseTreatmentId",
    listParams: { page: 0, size: 10 },
    isTreatment: true,
  },
  "risk treatment": {
    list: "getAllRiskTreatments",
    save: "saveRiskTreatment",
    remove: null,
    idField: "riskResponseTreatmentId",
    listParams: { page: 0, size: 10 },
    isTreatment: true,
  },
  "control identification & assessment": {
    list: "getAllRiskControls",
    save: "saveRiskControl",
    remove: "deleteRiskControl",
    idField: "riskControlId",
    listParams: { page: 0, size: 10 },
  },
  "risk control": {
    list: "getAllRiskControls",
    save: "saveRiskControl",
    remove: "deleteRiskControl",
    idField: "riskControlId",
    listParams: { page: 0, size: 10 },
  },
  "risk review & evaluation": {
    list: "getAllRiskReviews",
    save: "saveRiskReview",
    remove: "deleteRiskReview",
    idField: "riskReviewId",
    listParams: { page: 0, size: 10 },
  },
  "risk review": {
    list: "getAllRiskReviews",
    save: "saveRiskReview",
    remove: "deleteRiskReview",
    idField: "riskReviewId",
    listParams: { page: 0, size: 10 },
  },
  "risk & kri (key risk indicators)": {
    list: "getAllKri",
    save: "saveKriKpi",
    remove: "deleteKri",
    idField: "kriId",
    listParams: { page: 0, size: 10 },
    isKri: true,
  },
  "risk & kri": {
    list: "getAllKri",
    save: "saveKriKpi",
    remove: "deleteKri",
    idField: "kriId",
    listParams: { page: 0, size: 10 },
    isKri: true,
  },
  "kra & kpi review & evaluation": {
    list: "getAllKpaKpiReviews",
    save: "saveKpaKpiReview", // POST /erm/kpa-kpi-review (base path, no /save)
    remove: "deleteKpaKpiReview",
    idField: "kpaKpiReviewId",
    listParams: {},
    isKpaKpi: true,
  },
  "kra & kpi review": {
    list: "getAllKpaKpiReviews",
    save: "saveKpaKpiReview",
    remove: "deleteKpaKpiReview",
    idField: "kpaKpiReviewId",
    listParams: {},
    isKpaKpi: true,
  },
  "risk escalation": {
    list: "getAllEscalations",
    save: "saveEscalation",
    remove: "deleteEscalation",
    idField: "esclationId", // backend's (misspelled) id key — kept as-is
    listParams: { page: 0, size: 10 },
    isEscalation: true,
  },
  escalation: {
    list: "getAllEscalations",
    save: "saveEscalation",
    remove: "deleteEscalation",
    idField: "esclationId",
    listParams: { page: 0, size: 10 },
    isEscalation: true,
  },
  "erm maturity assessment & evaluation": {
    list: "getAllMaturity",
    save: "saveMaturity",
    remove: "deleteMaturity",
    idField: "maturityId",
    listParams: { page: 0, size: 10 },
  },
  "erm maturity assessment": {
    list: "getAllMaturity",
    save: "saveMaturity",
    remove: "deleteMaturity",
    idField: "maturityId",
    listParams: { page: 0, size: 10 },
  },
};

/** Find the endpoint binding for a category by its (normalised) name. */
export function endpointsForCategory(category) {
  const name = String(category?.categoryName ?? "")
    .trim()
    .toLowerCase();
  if (!name) return null;
  if (CATEGORY_ENDPOINTS[name]) return CATEGORY_ENDPOINTS[name];
  // Loose contains-match so minor naming drift still binds.
  for (const [key, cfg] of Object.entries(CATEGORY_ENDPOINTS)) {
    if (name.includes(key) || key.includes(name)) return cfg;
  }
  return null;
}

/**
 * Columns for the records table.
 *
 * Preferred source is the records themselves: the list response describes its
 * own fields, so we take the field order from the first record and drop the
 * hidden `None` id column. Falls back to the category metadata when there are
 * no records yet.
 */
export function buildColumns(category, records = []) {
  const sample = records.find(isFieldArray);
  let cols = null;
  if (sample) {
    // Columns follow the order the API returned the fields in. Nothing here
    // sorts by label or position-indexes the values: each column is keyed by
    // the field's systemFieldName when the record carries it (stable even when
    // two fields share a label), else by its fieldName.
    const fromSample = sample
      .filter((e) => String(e.fieldType).toLowerCase() !== "none")
      .map((e) => ({
        key: e.systemFieldName || e.fieldName,
        label: e.fieldName,
      }));
    if (fromSample.length > 0) cols = fromSample;
  }
  if (!cols) {
    // No records yet: use the category metadata, ordered by the API's fieldOrder.
    const meta = [...(category?.fields ?? [])]
      .sort((a, b) => (a.fieldOrder ?? 0) - (b.fieldOrder ?? 0))
      .filter((f) => renderTypeFor(f) !== "none" && f.showGridColumn !== false)
      .map((f) => ({
        key: f.fieldName ?? f.systemFieldName,
        label: f.fieldName,
      }));
    cols = meta.length > 0 ? meta : [{ key: "id", label: "Record" }];
  }
  // Risk Title always leads the grid. The backend already sends it first, so
  // this changes nothing in that case; it only guards against it arriving later.
  const titleAt = cols.findIndex(
    (c) => normKey(c.label) === "risktitle" || normKey(c.key) === "risktitle",
  );
  if (titleAt > 0)
    cols = [cols[titleAt], ...cols.slice(0, titleAt), ...cols.slice(titleAt + 1)];
  return cols.map((c, i) => ({ ...c, primary: i === 0 }));
}
/**
 * Column-label → candidate record keys, for flat records whose field names
 * don't line up with the human column label after normalising. Keyed by the
 * NORMALISED column label; values are the backend keys to try in order.
 * (Mostly KRA & KPI Review, whose grid labels differ from its JSON keys.)
 */
const CELL_KEY_ALIASES = {
  keyresponsibilityareas: [
    "kpa",
    "keyPerformanceArea",
    "keyResponsibilityAreas",
  ],
  keyperformanceindicator: [
    "keyPerformanceIndicator",
    "keyPerformanceIndicators",
    "keyRiskIndicator",
    "keyRiskIndicatorKri",
  ],
  keyperformanceindicators: [
    "keyPerformanceIndicator",
    "keyPerformanceIndicators",
    "keyRiskIndicator",
  ],
  keyriskindicator: [
    "keyRiskIndicator",
    "keyRiskIndicatorKri",
    "keyPerformanceIndicator",
  ],
  keyriskindicatorkri: [
    "keyRiskIndicatorKri",
    "keyRiskIndicator",
    "keyPerformanceIndicator",
  ],
  typesofkpi: [
    "typesOfKpi",
    "typesOfKeyRiskIndicator",
    "typesOfKeyRiskIndicatorKri",
  ],
  typesofkeyriskindicator: [
    "typesOfKeyRiskIndicator",
    "typesOfKpi",
    "typesOfKeyRiskIndicatorKri",
  ],
  functionalowner: [
    "functionalOwner",
    "ownerName",
    "riskOwnerName",
    "businessFunctionalOwnerName",
  ],
  targetvalue: ["targetValue", "target", "targets"],
  actualvalue: ["actualValue", "actuals"],
  kraevaluationfrequency: [
    "kriEvaluationFrequency",
    "kpiEvaluationFrequency",
    "keyRiskEvaluationFrequency",
    "reportingFrequency",
  ],
  evaluationby: ["evaluationByName", "evaluationBy", "kriEvaluationByName"],
  department: [
    "departmentName",
    "department",
    "departmentFunction",
    "businessFunction",
  ],
  unitofmeasurement: ["unitOfMeasurement", "measurableParameters"],
  // ERM Maturity Assessment & Evaluation — flat record keys.
  ermmaturityassessmentareas: [
    "assessmentArea",
    "assessmentAreaName",
    "maturityAssessmentArea",
    "ermMaturityAssessmentAreas",
  ],
  nameofassessmentarea: [
    "assessmentAreaName",
    "nameOfAssessmentArea",
    "assessmentArea",
    "organisationName",
    "organizationName",
  ],
  keyassessmentparameters: [
    "keyAssessmentParameters",
    "keyAssessmentParameter",
    "assessmentParameters",
    "parameterName",
  ],
  weightagescore: ["weightageScore", "totalWeightageScore"],
  marksachieved: ["marksAchieved", "marks", "marksObtained"],
  overallmaturitylevel: ["overallMaturityLevel", "maturityLevel"],
  lastassessmentevaluationdate: ["lastAssessmentDate", "lastEvaluationDate"],
  nextassessmentevaluation: ["nextAssessmentDate", "nextEvaluationDate"],
};

/** Read a cell value out of a record by column key (fieldName). */
export function cellValue(record, key) {
  if (isFieldArray(record)) {
    // systemFieldName first (stable), then the label; never by array position.
    const entry =
      record.find((e) => e.systemFieldName && e.systemFieldName === key) ??
      record.find((e) => e.fieldName === key);
    return entry ? entry.value : undefined;
  }

  // Flat record: try the exact key first, then resolve by normalised name so
  // a human column label ("Business Objectives") matches a camelCase JSON key
  // ("businessObjectives"), then fall back to the alias list.
  if (record && typeof record === "object") {
    if (record[key] !== undefined) return record[key];

    const nk = normKey(key);

    // Explicit aliases first (handles labels that don't normalise to the key).
    const aliases = CELL_KEY_ALIASES[nk];
    if (aliases) {
      for (const cand of aliases) {
        if (record[cand] !== undefined && record[cand] !== null)
          return record[cand];
      }
    }

    // Generic normalised-name match against the record's own keys.
    for (const rk of Object.keys(record)) {
      if (normKey(rk) === nk) return record[rk];
    }
  }

  return record?.[key];
}

/* --------------------------------------------------------- record <-> values */

/**
 * Read a risk record into form values keyed by the form schema's field keys.
 *
 * The list record is an array of `{fieldName, value}`; the form schema keys by
 * `systemFieldName`. We match on the human `fieldName` (the schema carries the
 * label, which equals the record's fieldName), falling back to the key itself.
 */
export function recordToValues(record, schema) {
  const byName = flattenRecord(record);
  const values = {};
  for (const field of schema) {
    // Resolve the value robustly:
    //   1) by label / key against the flattened field-array map, then
    //   2) via cellValue on the raw record (normalised-name + alias match),
    // so flat camelCase records (KRA & KPI, etc.) prefill on edit too.
    let raw = byName[field.label] ?? byName[field.key];
    if (raw === undefined || raw === null || raw === "") {
      const viaCell =
        cellValue(record, field.label) ?? cellValue(record, field.key);
      if (viaCell !== undefined && viaCell !== null) raw = viaCell;
    }
    values[field.key] =
      raw === undefined || raw === null
        ? field.type === "tags"
          ? []
          : ""
        : raw;
  }
  return values;
}

/**
 * Build a save payload from form values.
 *
 * The id field (`riskId`, `controlId`, …) is named per the category binding;
 * 0 creates, an existing id updates. Form keys are the backend's
 * systemFieldNames, so values pass through directly. The caller may pass extra
 * scope ids (verticalId, companyId, etc.) to merge in.
 */
export function valuesToSavePayload(
  values,
  {
    id = 0,
    idField = "riskId",
    extra = {},
    schema = [],
    isAssessment = false,
    isTreatment = false,
    isKri = false,
    isKpaKpi = false,
  } = {},
) {
  const out = { ...values };

  // Evidence (file) fields never go in the JSON body — they upload separately.
  for (const field of schema) {
    if (field.evidence) delete out[field.key];
  }

  // Sub Risk on Risk Identification is an array of names the user authors —
  // the backend expects SubRiskDTO objects [{ subRiskName }]. On downstream
  // forms (assessment, etc.) Sub Risk is instead a single subRiskId picked
  // from the chosen risk, so it must pass through untouched. We only wrap when
  // the value is an array of name strings (the authoring case).
  if (!isAssessment) {
    for (const field of schema) {
      if (!field.subRisk) continue;
      const raw = out[field.key];
      if (!Array.isArray(raw)) continue; // a single id → leave as-is
      out[field.key] = raw
        .map((n) => String(n ?? "").trim())
        .filter(Boolean)
        .map((subRiskName) => ({ subRiskName }));
    }
  }

  // Control Sub-Title tags → [{ subControlId, controlSubTitle }] (1-based).
  for (const field of schema) {
    if (!field.controlSubTitle) continue;
    const raw = out[field.key];
    const tags = Array.isArray(raw) ? raw : raw ? [raw] : [];
    out[field.key] = tags
      .map((t) => String(t ?? "").trim())
      .filter(Boolean)
      .map((controlSubTitle, i) => ({ subControlId: i + 1, controlSubTitle }));
  }

  // Risk Assessment post-processing (contract §2.1 / save-assessment).
  if (isAssessment) {
    applyAssessmentPayload(out, schema);
  } else {
    // All categories: coerce relation id dropdowns and dates. Assessment does
    // this inside applyAssessmentPayload already.
    coerceIdsAndDates(out, schema);
  }

  // Risk Treatment: resolve riskSubIds.
  if (isTreatment) {
    applyTreatmentPayload(out);
  }

  // Risk & KRI: subRiskIds array + defaults.
  if (isKri) {
    applyKriPayload(out);
  }

  // KRA & KPI: enum/date normalization + canonical mapping.
  if (isKpaKpi) {
    applyKpaKpiPayload(out);
  }

  // Strip internal helper keys (e.g. __cachedSubRiskIds) from the body.
  for (const k of Object.keys(out)) {
    if (k.startsWith("__")) delete out[k];
  }

  return {
    [idField]: id || 0,
    ...extra,
    ...out,
  };
}

/** Normalised names whose value is a dropdown id (int-coerced for assessment). */
const ID_DROPDOWN_KEYS = new Set([
  "riskid",
  "subriskid",
  "riskownerid",
  "riskchampionid",
  "primaryresponsible",
  "riskreporting",
  "reporting",
  "reportingmanager",
  "riskassessmentby",
  "function",
  // Escalation relation ids.
  "escalationby",
  "assignedtoprimaryresponsible",
  "reportinglevel",
]);

/** First sub-risk id found on the payload, scanning every sub-risk-named key. */
function pickSubRiskId(out) {
  // Direct keys first.
  for (const k of ["subRiskId", "subriskid", "subRisk", "subrisk"]) {
    const v = out[k];
    if (v != null && v !== "" && !Array.isArray(v)) {
      const n = parseInt(v, 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  // Any key that normalises to a sub-risk id field.
  for (const [k, v] of Object.entries(out)) {
    const nk = normKey(k);
    if (
      (nk === "subrisk" || nk === "subriskid" || nk === "risksubs") &&
      !Array.isArray(v)
    ) {
      const n = parseInt(v, 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

/**
 * Risk Treatment payload shaping: resolve riskSubIds.
 *   - a chosen subRiskId        → [subRiskId]
 *   - else cached sub-risk ids  → [...all]
 *   - else                      → [] (NEVER [riskId] — the backend rejects a
 *     riskId used as a subRiskId: "Selected sub risk does not belong …")
 */
function applyTreatmentPayload(out) {
  const toInt = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  };
  const subRiskId = pickSubRiskId(out);
  const cached = out.__cachedSubRiskIds; // [ids] seeded by the form on risk pick

  let riskSubIds;
  if (subRiskId != null) {
    riskSubIds = [subRiskId];
  } else if (Array.isArray(cached) && cached.length) {
    // No explicit pick → send the risk's actual sub-risk ids (valid ids).
    riskSubIds = cached.map(toInt).filter((n) => n > 0);
  } else {
    // No valid sub-risk id available — send empty, never the riskId.
    riskSubIds = [];
  }
  out.riskSubIds = riskSubIds;
  if (subRiskId != null) out.subRiskId = subRiskId;
  delete out.__cachedSubRiskIds;
}

/**
 * Risk & KRI payload shaping:
 *   - subRiskIds: from subRisk/subRiskId/subRiskIds, else cached, else [0]
 *   - int-coerce riskId/riskOwner/reporting/kriEvaluationBy
 *   - reportingFrequency defaults to frequencyType || 'Monthly'
 *   - status defaults to 'Active'
 */
function applyKriPayload(out) {
  const toInt = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  };

  // subRiskIds
  const single = out.subRiskId ?? out.subriskid;
  const existing = out.subRiskIds ?? out.subriskids;
  const cached = out.__cachedSubRiskIds;
  let subRiskIds;
  if (single != null && single !== "" && toInt(single) > 0) {
    subRiskIds = [toInt(single)];
  } else if (Array.isArray(existing) && existing.length) {
    subRiskIds = existing.map(toInt).filter((x) => x > 0);
  } else if (Array.isArray(cached) && cached.length) {
    subRiskIds = cached.map(toInt).filter((x) => x > 0);
  } else {
    subRiskIds = [0];
  }
  if (subRiskIds.length === 0) subRiskIds = [0];
  out.subRiskIds = subRiskIds;
  delete out.subriskids;
  delete out.__cachedSubRiskIds;

  // Int id dropdowns.
  for (const key of Object.keys(out)) {
    const nk = normKey(key);
    if (["riskid", "riskowner", "reporting", "k*evaluationby"].includes(nk)) {
      out[key] = toInt(out[key]);
    }
    if (
      nk === "krievaluationby" ||
      nk === "kpievaluationby" ||
      nk === "evaluationby"
    ) {
      out[key] = toInt(out[key]);
    }
  }

  // Defaults.
  if (!out.reportingFrequency) {
    out.reportingFrequency = out.frequencyType || "Monthly";
  }
  if (!out.status) out.status = "Active";
}

/* ------------------------------------------------- KRA & KPI (kpa-kpi-review) */

/** Frequency label → backend enum. */
function freqEnum(v) {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();
  if (!s) return "";
  if (s === "daily") return "DAILY";
  if (s === "weekly") return "WEEKLY";
  if (s === "monthly") return "MONTHLY";
  if (s === "quarterly") return "QUARTERLY";
  if (s.includes("half") || s.includes("semi")) return "HALF_YEARLY";
  if (s.includes("annual") || s === "yearly") return "ANNUALLY";
  if (s.includes("ad hoc") || s === "adhoc") return "AD_HOC";
  return String(v)
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
}

/** Status label → backend enum (default ACTIVE). */
function statusEnum(v) {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();
  if (!s) return "ACTIVE";
  if (s === "draft" || s === "not started") return "DRAFT";
  if (s === "active") return "ACTIVE";
  if (
    ["in review", "in progress", "pending review", "under review"].includes(s)
  )
    return "IN_REVIEW";
  if (s === "completed") return "COMPLETED";
  if (s === "overdue") return "OVERDUE";
  if (s === "inactive" || s === "closed") return "INACTIVE";
  return "ACTIVE";
}

/** Clamp a date to present/future (backend @FutureOrPresent). Returns ISO date. */
function futureDate(v) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  if (!v) return todayStr;
  const d = String(v).slice(0, 10);
  return d < todayStr ? todayStr : d;
}

/** First non-empty value among candidate keys (by normalised name). */
function pickKey(out, ...candidates) {
  const wanted = candidates.map(normKey);
  for (const key of Object.keys(out)) {
    if (wanted.includes(normKey(key)) && out[key] !== "" && out[key] != null) {
      return out[key];
    }
  }
  return undefined;
}

/**
 * KRA & KPI payload shaping (kpa-kpi-review):
 *   - canonical field mapping (kpa, keyPerformanceIndicator, ownerId, …)
 *   - frequency + status normalised to enums
 *   - dueDate / nextEvaluationDate clamped to present/future
 *   - int-coerce ownerId / kpiEvaluationBy / riskId
 * The spread of the original visible fields is preserved; named fields are
 * coerced on top.
 */
function applyKpaKpiPayload(out) {
  const toInt = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  };

  const kpa = pickKey(out, "kpa", "keyPerformanceArea");
  if (kpa !== undefined) out.kpa = String(kpa);

  const kpi = pickKey(
    out,
    "keyPerformanceIndicator",
    "keyPerformanceIndicators",
  );
  if (kpi !== undefined) out.keyPerformanceIndicator = String(kpi);

  const ownerId = pickKey(
    out,
    "ownerId",
    "businessFunctionalOwner",
    "riskOwner",
    "owner",
  );
  if (ownerId !== undefined) out.ownerId = toInt(ownerId);

  const evalBy = pickKey(out, "kpiEvaluationBy", "evaluationBy");
  if (evalBy !== undefined) out.kpiEvaluationBy = toInt(evalBy);

  const kpiFreq = pickKey(
    out,
    "kpiEvaluationFrequency",
    "evaluationFrequency",
    "reportingFrequency",
  );
  if (kpiFreq !== undefined) out.kpiEvaluationFrequency = freqEnum(kpiFreq);

  const repFreq = pickKey(
    out,
    "reportingFrequency",
    "kpiEvaluationFrequency",
    "evaluationFrequency",
  );
  out.reportingFrequency = freqEnum(repFreq ?? kpiFreq);

  out.status = statusEnum(pickKey(out, "status"));

  for (const key of Object.keys(out)) {
    const nk = normKey(key);
    if (nk === "duedate" || nk === "nextevaluationdate")
      out[key] = futureDate(out[key]);
    if (nk === "riskid") out[key] = toInt(out[key]);
  }
}

/**
 * Coerce relation-id dropdowns to integers and date fields to YYYY-MM-DD, for
 * non-assessment categories (Control, Treatment, Review, …).
 */
function coerceIdsAndDates(out, schema) {
  const toInt = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  };

  // subRiskIds must be a List<Long> (array of numbers), not a string. The Risk
  // Review (and any non-assessment) form may hold it as a single string id
  // ("101285"), a comma-joined string, a single number, or an array — coerce
  // every case into an integer array so the backend can deserialize it. (The
  // assessment path deletes subRiskIds, treatment uses riskSubIds, and KRI
  // handles it in applyKriPayload, so this only touches the fall-through path.)
  for (const key of Object.keys(out)) {
    const nk = normKey(key);
    if (nk !== "subriskids") continue;
    const raw = out[key];
    let ids;
    if (Array.isArray(raw)) {
      ids = raw;
    } else if (typeof raw === "string") {
      ids = raw.split(/[,\s]+/);
    } else {
      ids = [raw];
    }
    out[key] = ids.map(toInt).filter((n) => n > 0);
  }

  for (const key of Object.keys(out)) {
    if (
      ID_DROPDOWN_KEYS.has(normKey(key)) &&
      out[key] !== undefined &&
      out[key] !== null
    ) {
      // Don't clobber structured arrays (e.g. subRisk objects).
      if (!Array.isArray(out[key]) && typeof out[key] !== "object") {
        out[key] = toInt(out[key]);
      }
    }
  }
  for (const field of schema) {
    if (field.type !== "date") continue;
    const v = out[field.key];
    if (v) out[field.key] = String(v).slice(0, 10);
  }
}

/**
 * In-place assessment payload shaping:
 *   - riskId / subRiskId and owner-style dropdowns → integers (0 if empty)
 *   - subRiskId resolved from subRiskIds[0] when not set, then subRiskIds dropped
 *   - riskRatingScore forced to an integer
 *   - date fields normalised to YYYY-MM-DD
 */
function applyAssessmentPayload(out, schema) {
  const toInt = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : 0;
  };

  // subRiskId from subRiskIds[0] if the single id wasn't chosen.
  const subIds = out.subRiskIds ?? out.subriskids;
  if (
    (out.subRiskId == null || out.subRiskId === "") &&
    Array.isArray(subIds) &&
    subIds.length
  ) {
    out.subRiskId = subIds[0];
  }
  delete out.subRiskIds;
  delete out.subriskids;

  // Int-coerce id dropdowns by key name.
  for (const key of Object.keys(out)) {
    if (ID_DROPDOWN_KEYS.has(normKey(key)) && out[key] !== undefined) {
      out[key] = toInt(out[key]);
    }
  }

  // riskRatingScore must be an integer.
  for (const key of Object.keys(out)) {
    if (normKey(key) === "riskratingscore") out[key] = toInt(out[key]);
  }

  // residualRiskRatingCriteria is a backend Long (1–5). The UI may hold the
  // label ("Medium") or the code — coerce to the numeric code either way.
  const CRITERIA_CODE = {
    critical: 5,
    high: 4,
    medium: 3,
    low: 2,
    "very low": 1,
    verylow: 1,
  };
  for (const key of Object.keys(out)) {
    if (normKey(key) !== "residualriskratingcriteria") continue;
    const raw = out[key];
    if (raw === "" || raw == null) {
      out[key] = 0;
    } else if (!Number.isNaN(Number(raw))) {
      out[key] = toInt(raw);
    } else {
      out[key] = CRITERIA_CODE[String(raw).trim().toLowerCase()] ?? 0;
    }
  }

  // Dates → YYYY-MM-DD.
  for (const field of schema) {
    if (field.type !== "date") continue;
    const v = out[field.key];
    if (v) out[field.key] = String(v).slice(0, 10);
  }
}

/* ===========================================================================
 * Risk Title / Sub Risk linkage (contract §2.4, §2.5, §4.1).
 *
 * Downstream categories (Assessment, Treatment, Control, Review, KRI/KPI) pick
 * a risk by Risk Title. Selecting it loads the risk (`get-risk/{id}`) and
 * auto-fills Sub Risk, Risk Owner and Department/Function from that risk.
 * ======================================================================== */

/** Normalised names that denote the Risk Title field. */
const RISK_TITLE_KEYS = new Set(["risktitle", "risktitles"]);
/** Normalised names that denote the Sub Risk field. */
const SUB_RISK_KEYS = new Set([
  "subrisk",
  "subrisks",
  "risksubs",
  "subriskid",
  "subriskids",
  "risksubids",
]);
/** Normalised names for the risk-id reference field (Control uses riskId). */
const RISK_ID_KEYS = new Set(["riskid"]);

export function isRiskTitleField(field) {
  return (
    RISK_TITLE_KEYS.has(normKey(field?.key)) ||
    RISK_TITLE_KEYS.has(normKey(field?.label))
  );
}
export function isSubRiskField(field) {
  return (
    SUB_RISK_KEYS.has(normKey(field?.key)) ||
    SUB_RISK_KEYS.has(normKey(field?.label))
  );
}
export function isRiskIdField(field) {
  return (
    RISK_ID_KEYS.has(normKey(field?.key)) ||
    RISK_ID_KEYS.has(normKey(field?.label))
  );
}

/** Does this category reference a risk (so Risk Title should be a picker)? */
export function isDownstreamCategory(category, schema) {
  const name = String(category?.categoryName ?? "")
    .trim()
    .toLowerCase();
  if (name === "risk identification") return false;
  return (schema ?? []).some((f) => isRiskTitleField(f) || isRiskIdField(f));
}

/**
 * Normalise the risk dropdown payload into `[{ id, title }]`.
 * The dropdown returns light risk rows; fall back to the full risk list shape
 * (array-of-fields) when necessary.
 */
export function parseRiskDropdown(data) {
  const list = Array.isArray(data) ? data : (data?.content ?? data?.data ?? []);
  const out = [];
  for (const row of list) {
    if (isFieldArray(row)) {
      const flat = flattenRecord(row);
      const id = recordId(row);
      const title = flat["Risk Title"] ?? flat.risktitle ?? flat.riskTitle;
      if (id != null && title) out.push({ id, title: String(title) });
      continue;
    }
    const id = row?.riskId ?? row?.id ?? row?.value ?? row?.key;
    let title =
      row?.risktitle ??
      row?.riskTitle ??
      row?.title ??
      row?.riskName ??
      row?.name ??
      row?.label;
    // Last resort: any key that looks like a risk title.
    if (!title && row && typeof row === "object") {
      for (const [k, v] of Object.entries(row)) {
        if (normKey(k).includes("risktitle") || normKey(k) === "title") {
          title = v;
          break;
        }
      }
    }
    if (id != null && title) out.push({ id, title: String(title) });
  }
  // De-dupe by title, keep first id.
  const seen = new Set();
  return out.filter((r) => (seen.has(r.title) ? false : seen.add(r.title)));
}

/**
 * Pull the auto-fill values out of a full risk detail (`get-risk/{id}`).
 *
 * Returns a plain map keyed by NORMALISED field name, so the form can place
 * each value onto whatever key it actually uses:
 *   subrisk          → array of sub-risk names
 *   riskowner        → owner name / id
 *   businessfunction → department/function name / id
 */
export function riskAutoFillFromDetail(detail) {
  if (!detail) return {};
  // Sub-risks carry both id and name: [{ subRiskId, subRiskName }].
  const subEntries = Array.isArray(detail.subRisk) ? detail.subRisk : [];
  const subs = subEntries
    .map((s) => s?.subRiskName ?? s?.name ?? s)
    .filter(Boolean);
  const subOptions = subEntries
    .map((s) => ({
      value: s?.subRiskId ?? s?.id ?? "",
      label: s?.subRiskName ?? s?.name ?? String(s?.subRiskId ?? ""),
    }))
    .filter((o) => o.value !== "" || o.label);
  const firstSubId = subEntries[0]?.subRiskId ?? subEntries[0]?.id ?? "";

  return {
    // Display names (for Risk Identification-style free text).
    subrisk: subs,
    subrisks: subs,
    risksubs: subs,
    // Structured options + the resolved id, for downstream (assessment) forms.
    __subRiskOptions: subOptions,
    subriskid: firstSubId,
    subriskids: subEntries
      .map((s) => s?.subRiskId ?? s?.id)
      .filter((v) => v != null),
    riskowner: detail.riskOwnerName ?? detail.riskOwnerId ?? "",
    riskownerid: detail.riskOwnerId ?? "",
    riskchampion: detail.riskChampionName ?? detail.riskChampionId ?? "",
    riskchampionid: detail.riskChampionId ?? "",
    businessfunction: detail.functionName ?? detail.function ?? "",
    businessfunctionalowner: detail.riskOwnerName ?? detail.riskOwnerId ?? "",
    departmentfunction: detail.functionName ?? detail.function ?? "",
    function: detail.functionName ?? detail.function ?? "",
    department: detail.functionName ?? detail.function ?? "",
    businesssegment: detail.businessSegmentName ?? detail.businessSegment ?? "",
    businessvertical:
      detail.businessVerticalName ?? detail.businessVertical ?? "",
    risktitle: detail.risktitle ?? detail.riskTitle ?? "",
    riskid: detail.riskId ?? "",
  };
}

/* ===========================================================================
 * Relation lookups (contract §4.1).
 *
 * The API-driven fields (Department, Business Segment, Business Vertical,
 * Location, Risk Owner, Risk Champion, …) are dropdowns fed by live records.
 * `buildLookups` normalises each source list into `[{ value: id, label }]`
 * that buildFormSchema drops straight onto those fields.
 * ======================================================================== */

/** First present key from a row, else ''. */
function firstOf(row, keys) {
  for (const k of keys) {
    if (row?.[k] !== undefined && row?.[k] !== null && row?.[k] !== "")
      return row[k];
  }
  return "";
}

/** Normalise an arbitrary list payload into [{ value, label }]. */
function toOptions(data, idKeys, labelKeys) {
  const list = Array.isArray(data)
    ? data
    : (data?.content ??
      data?.users ??
      data?.userList ??
      data?.departments ??
      data?.branches ??
      data?.businessSegments ??
      data?.businessVerticals ??
      data?.data ??
      []);
  const out = [];
  const seen = new Set();
  for (const row of list) {
    const value = firstOf(row, idKeys);
    const label = firstOf(row, labelKeys) || String(value);
    if (value === "" || seen.has(value)) continue;
    seen.add(value);
    out.push({ value, label: String(label) });
  }
  return out;
}

/**
 * Build the relation lookups consumed by the form dropdowns.
 *
 * User fields are ROLE-SCOPED: each role bucket (riskOwners, riskChampions,
 * approvers, primaryResponsibles, controlOwners, riskReporting) is fed by the
 * matching `/users/by-role/...` list so a dropdown only shows users who hold
 * that role — not every user. When a role list is empty or wasn't loaded, the
 * bucket falls back to the full `users` list so the control never goes blank.
 */
export function buildLookups({
  users,
  departments,
  segments,
  verticals,
  branches,
  riskOwners,
  riskChampions,
  approvers,
  primaryResponsibles,
  controlOwners,
  riskReporting,
} = {}) {
  const USER_ID_KEYS = ["userId", "id", "value"];
  const USER_LABEL_KEYS = [
    "name",
    "fullName",
    "userName",
    "firstName",
    "email",
    "label",
  ];
  const allUsers = toOptions(users, USER_ID_KEYS, USER_LABEL_KEYS);
  // A role bucket uses its own role-scoped list, falling back to all users.
  const roleBucket = (list) => {
    const opts = toOptions(list, USER_ID_KEYS, USER_LABEL_KEYS);
    return opts.length > 0 ? opts : allUsers;
  };
  return {
    users: allUsers,
    riskOwners: roleBucket(riskOwners),
    riskChampions: roleBucket(riskChampions),
    approvers: roleBucket(approvers),
    primaryResponsibles: roleBucket(primaryResponsibles),
    controlOwners: roleBucket(controlOwners),
    riskReporting: roleBucket(riskReporting),
    departments: toOptions(
      departments,
      ["departmentId", "id", "value"],
      ["departmentName", "name", "label"],
    ),
    segments: toOptions(
      segments,
      ["businessSegmentId", "bizSegmentId", "id", "value"],
      ["businessSegmentName", "bizSegmentName", "name", "label"],
    ),
    verticals: toOptions(
      verticals,
      ["businessVerticalId", "bizVerticalId", "id", "value"],
      ["businessVerticalName", "bizVerticalName", "name", "label"],
    ),
    branches: toOptions(
      branches,
      ["branchId", "id", "value"],
      ["branchName", "name", "label"],
    ),
  };
}

/* ===========================================================================
 * Risk Review — prefill from the risk's latest assessment.
 *
 * When a risk is picked on the Review form, find that risk's newest assessment
 * and carry its ratings forward into the Revised fields (only where empty).
 * ======================================================================== */

/** Flatten an assessment record (flat object OR array-of-fields) to a plain map. */
function flattenAssessment(record) {
  if (isFieldArray(record)) return flattenRecord(record);
  return record ?? {};
}

/**
 * Backend appetite bucket for a saved Risk Appetite Status. Accepts the three
 * dropdown texts the form offers, the backend's own bucket labels, and the enum
 * keys, so both wordings of the middle one ("Risk Appetite Breached but within
 * Risk Tolerance" / "Appetite Breached but within Tolerance") land together.
 * Returns null for empty or unrecognised text.
 */
export function appetiteKeyFromText(text) {
  const s = String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  if (!s) return null;
  if (/appetite breached|breached but within/.test(s)) return "APPETITE_BREACHED";
  if (/tolerance breached/.test(s)) return "TOLERANCE_BREACHED";
  if (s === "within" || /within (risk )?appetite/.test(s)) return "WITHIN";
  return null;
}

/**
 * What the Risk Review listing holds for one risk: the Risk Appetite Status on
 * its newest review record. Matches by riskId, else by Risk Title. Read-only:
 * nothing here changes what the dashboard shows, it is evidence for comparison.
 *
 * @returns {{ state: 'none'|'empty'|'found', raw: string|null, key: string|null, reviewId: any }}
 *   none  - no review record belongs to this risk
 *   empty - a review exists but its appetite is blank
 *   found - a review exists with a value (`raw` as saved, `key` its bucket or null)
 */
export function appetiteFromReviews(reviews, { riskId, title } = {}) {
  const idNum = Number(riskId);
  const titleStr = String(title ?? "")
    .trim()
    .toLowerCase();
  const mine = (Array.isArray(reviews) ? reviews : [])
    .map((r) => ({ map: flattenAssessment(r) }))
    .filter(({ map }) => {
      const refId = Number(readByNorm(map, "riskId", "risk_id"));
      if (idNum && refId) return refId === idNum;
      const refTitle = String(readByNorm(map, "riskTitle", "risktitle", "Risk Title") ?? "")
        .trim()
        .toLowerCase();
      return Boolean(titleStr) && refTitle === titleStr;
    });
  if (mine.length === 0) return { state: "none", raw: null, key: null, reviewId: null };
  const idOf = (m) => Number(readByNorm(m, "riskReviewId", "reviewId", "id")) || 0;
  const newest = mine.reduce((a, b) => (idOf(b.map) > idOf(a.map) ? b : a));
  const raw = readByNorm(newest.map, "riskAppetiteStatus", "riskAppetiteLevel", "riskAppetite");
  const reviewId = idOf(newest.map) || null;
  if (raw === undefined) return { state: "empty", raw: null, key: null, reviewId };
  return { state: "found", raw: String(raw), key: appetiteKeyFromText(raw), reviewId };
}

/** Read a value from a flat map by any candidate key, normalised-matched. */
function readByNorm(map, ...candidates) {
  const wanted = candidates.map(normKey);
  for (const [k, v] of Object.entries(map ?? {})) {
    if (wanted.includes(normKey(k)) && v !== "" && v != null) return v;
  }
  return undefined;
}

/** The assessment's riskId / title (for matching). */
function assessmentRiskRef(map) {
  return {
    riskId: readByNorm(map, "riskId", "risk_id"),
    title: readByNorm(map, "riskTitle", "risktitle", "Risk Title"),
    assessmentId: readByNorm(map, "assessmentId", "id"),
  };
}

/**
 * Pick the latest assessment for a risk from a list.
 *   - match by riskId first (the guaranteed identity), else by title label
 *   - among matches, the highest assessmentId = most recently created
 *   - if nothing matches, fall back to the newest overall
 */
export function findLatestAssessment(assessments, { riskId, title } = {}) {
  const list = (Array.isArray(assessments) ? assessments : []).map((a) => ({
    raw: a,
    map: flattenAssessment(a),
  }));
  if (list.length === 0) return null;

  const idNum = Number(riskId);
  const titleStr = String(title ?? "")
    .trim()
    .toLowerCase();

  const matches = list.filter(({ map }) => {
    const ref = assessmentRiskRef(map);
    if (idNum && Number(ref.riskId) === idNum) return true;
    if (
      !idNum &&
      titleStr &&
      String(ref.title ?? "")
        .trim()
        .toLowerCase() === titleStr
    )
      return true;
    return false;
  });

  const pool = matches.length ? matches : list;
  const newest = pool.reduce((best, cur) => {
    const b = Number(assessmentRiskRef(best.map).assessmentId) || 0;
    const c = Number(assessmentRiskRef(cur.map).assessmentId) || 0;
    return c > b ? cur : best;
  });
  return newest?.map ?? null;
}

/**
 * Map an assessment (flattened) onto the review's Revised fields. Returns a
 * map keyed by NORMALISED review field name so the form can place each value
 * onto whatever key it uses. Includes a fallback seed (reviseImpactScore /
 * residualRiskScoreRange / residualRiskRating) from the assessment's computed
 * fields in case the review can't recompute.
 */
export function assessmentToReviewAutofill(assessmentMap) {
  const m = assessmentMap ?? {};
  const out = {};
  const set = (key, ...from) => {
    const v = readByNorm(m, ...from);
    if (v !== undefined) out[key] = v;
  };

  set("revisedlikelihood", "likelihood");
  set("likelihoodprobability", "likelihoodProbability");
  set("revisedvelocity", "velocity");
  set("revisedfinancialimpact", "financialImpact");
  set("revisedoperationalimpact", "operationalImpact");
  set("revisedcustomerimpact", "customerImpact");
  set("revisedreputationalimpact", "reputationalImpact");
  set(
    "revisedlegalcomplianceimpact",
    "legalComplianceImpact",
    "legal & compliance impact",
  );
  set("assetsvalue", "assetsValue", "assetValue", "assets value");
  set(
    "perofpotentialloss",
    "perOfPotentialLoss",
    "offPotentialLoss",
    "% of potential loss",
  );
  set("yearlyfrequency", "yearlyFrequency");
  set("annuallossexpectancy", "annualLossExpectancy");
  set("currency", "currency");
  set("valueunit", "valueUnit");

  // Fallback seeds (used only if the review can't recompute from the above).
  const gross = readByNorm(m, "grossImpactScore");
  const ratingScore = readByNorm(
    m,
    "riskRatingScore",
    "inherentRiskRatingScore",
  );
  const rating = readByNorm(m, "riskRating");
  out.__seed = {
    reviseimpactscore: gross,
    residualriskscorerange: ratingScore,
    residualriskrating: numericToResidualRating(rating),
  };

  return out;
}

/** Convert a 1–5 code (or pass through a label) to a residual rating label. */
function numericToResidualRating(v) {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  if (Number.isFinite(n)) {
    return (
      { 1: "Very Low", 2: "Low", 3: "Medium", 4: "High", 5: "Critical" }[n] ??
      String(v)
    );
  }
  return String(v);
}
