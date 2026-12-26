/**
 * Enumerations quoted from the BRD, kept in one place.
 *
 * Every list here is a "Validation / Options" cell from the requirements
 * document, so a reviewer can check a dropdown against the spec without
 * reading the schema that consumes it. Section references are on each list.
 */

/* ---------------------------------------------------------------- shared */

export const STATUS = ["Active", "Inactive"];

/** ISO 3166 subset — the demo data only spans these. */
export const COUNTRIES = [
  "India",
  "Singapore",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Germany",
  "Australia",
];

/** ISO 4217 subset. §3.2.1 Currency, §3.2.2 Base Currency. */
export const CURRENCIES = ["INR", "SGD", "AED", "GBP", "USD", "EUR", "AUD"];

/** §3.2.1 Financial Year Start — month picker. */
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/* ------------------------------------------- §3 organizational hierarchy */

/** §3.2.1 Industry Sector — configurable master list. */
export const INDUSTRY_SECTORS = [
  "Banking & Financial Services",
  "Insurance",
  "Manufacturing",
  "Retail & Consumer",
  "Technology",
  "Healthcare",
  "Energy & Utilities",
  "Logistics & Transport",
  "Telecommunications",
  "Other",
];

/** §3.2.1 ERM Framework. */
export const ERM_FRAMEWORKS = ["ISO 31000", "COSO ERM", "NIST RMF", "Custom"];

/** §3.2.2 Company Type. */
export const COMPANY_TYPES = ["Subsidiary", "JV", "Associate", "Branch"];

/** §3.2.2 Risk Tolerance Level. */
export const RISK_TOLERANCE = ["Low", "Medium", "High", "Critical"];

/** §3.2.2 Compliance Frameworks — multi-select. */
export const COMPLIANCE_FRAMEWORKS = [
  "GDPR",
  "SOX",
  "ISO 27001",
  "ISO 31000",
  "PCI DSS",
  "HIPAA",
  "Basel III",
  "RBI Guidelines",
];

/** §3.2.3 Location Type. */
export const LOCATION_TYPES = ["HQ", "Branch", "Plant", "Warehouse", "Office"];

/** §3.2.4 Department Type. */
export const DEPARTMENT_TYPES = [
  "Operations",
  "Support",
  "Governance",
  "Finance",
  "IT",
  "HR",
  "Legal & Compliance",
  "Sales & Marketing",
  "Procurement",
];

/* ------------------------------------------------ §5.1 risk identification */

export const RISK_CATEGORIES = [
  "Strategic",
  "Operational",
  "Financial",
  "Compliance",
  "Reputational",
  "Technology",
  "Environmental",
  "HR",
  "Third-Party",
  "Other",
];

export const RISK_SOURCES = [
  "Internal",
  "External",
  "Regulatory",
  "Market",
  "Vendor",
  "Force Majeure",
];

export const STAKEHOLDERS = [
  "Internal",
  "External",
  "Regulatory",
  "Investor",
  "Customer",
  "Employee",
];

/** §5.1.1 Status — system-managed. */
export const RISK_STATUS = [
  "Draft",
  "Submitted",
  "Under Review",
  "Approved",
  "Closed",
];

/* -------------------------------------------------- §5.2 risk assessment */

export const ASSESSMENT_TYPES = [
  "Initial",
  "Periodic",
  "Triggered",
  "Post-Incident",
];

export const METHODOLOGIES = [
  "Qualitative",
  "Semi-Quantitative",
  "Quantitative",
];

/** §5.2.1 Inherent Likelihood — 1..5 with the BRD's descriptors. */
export const LIKELIHOOD = [
  "1 — Rare",
  "2 — Unlikely",
  "3 — Possible",
  "4 — Likely",
  "5 — Almost Certain",
];

/** §5.2.1 Inherent Impact — 1..5. */
export const IMPACT = [
  "1 — Negligible",
  "2 — Minor",
  "3 — Moderate",
  "4 — Major",
  "5 — Critical",
];

export const VELOCITY = [
  "Immediate (<24h)",
  "Short-term (days)",
  "Medium-term (weeks)",
  "Long-term (months+)",
];

export const VULNERABILITY = ["Low", "Medium", "High"];

export const LOSS_DISTRIBUTIONS = ["Normal", "Log-normal", "Triangular"];

export const APPETITE_THRESHOLD = [
  "Within Appetite",
  "At Tolerance",
  "Beyond Tolerance",
];

/* ------------------------------------------------------- §5.3 controls */

export const CONTROL_TYPES = [
  "Preventive",
  "Detective",
  "Corrective",
  "Directive",
  "Compensating",
];

export const CONTROL_CATEGORIES = [
  "Policy",
  "Process",
  "Technical",
  "Physical",
  "Administrative",
];

export const CONTROL_FREQUENCY = [
  "Continuous",
  "Daily",
  "Weekly",
  "Monthly",
  "Quarterly",
  "Annually",
  "Ad-hoc",
];

export const AUTOMATION_LEVELS = [
  "Manual",
  "Semi-Automated",
  "Fully Automated",
];

export const CONTROL_STATUS = ["Active", "Inactive", "Planned", "Under Review"];

export const TESTING_APPROACHES = [
  "Walkthroughs",
  "Observation",
  "Reperformance",
  "Inquiry",
  "Analytical",
];

/** §5.3.2 Control Design / Operating Effectiveness — 1..5. */
export const EFFECTIVENESS = [
  "1 — Inadequate",
  "2 — Needs Improvement",
  "3 — Adequate",
  "4 — Good",
  "5 — Excellent",
];

export const ASSESSMENT_STATUS = ["Draft", "Submitted", "Approved", "Overdue"];

/* ------------------------------------------------------ §5.4 treatment */

export const RESPONSE_STRATEGIES = [
  "Accept",
  "Avoid",
  "Transfer",
  "Mitigate",
  "Exploit (Opportunity)",
  "Share",
];

export const PRIORITIES = ["Critical", "High", "Medium", "Low"];

export const TREATMENT_STATUS = [
  "Not Started",
  "In Progress",
  "Completed",
  "Overdue",
  "Cancelled",
];

/* --------------------------------------------------------- §5.5 review */

export const REVIEW_TYPES = [
  "Scheduled",
  "Triggered",
  "Post-Incident",
  "Regulatory",
];

export const REVIEW_FREQUENCY = [
  "Monthly",
  "Quarterly",
  "Semi-Annual",
  "Annual",
];

export const RECOMMENDATIONS = [
  "Continue Monitoring",
  "Escalate",
  "Close Risk",
  "Reassign",
];

/* ------------------------------------------------------------ §5.6 KRI */

export const KRI_CATEGORIES = ["Lagging", "Leading", "Mixed"];

export const MEASUREMENT_UNITS = [
  "Percentage",
  "Count",
  "Currency",
  "Ratio",
  "Score",
  "Days",
  "Other",
];

export const KRI_DATA_SOURCES = [
  "Manual Entry",
  "System Integration",
  "External Data Feed",
];

export const KRI_FREQUENCY = ["Daily", "Weekly", "Monthly", "Quarterly"];

/** §5.6.1 Threshold Direction. */
export const THRESHOLD_DIRECTION = [
  "Above threshold = risk",
  "Below threshold = risk",
];

/* ------------------------------------------------------- §5.7 maturity */

export const MATURITY_SCOPES = ["Company", "Department", "Segment", "Group"];

export const MATURITY_FRAMEWORKS = [
  "RIMS RMM",
  "CMMI",
  "ISO 31000-based",
  "Custom",
];

/** §5.7 Maturity Level (Overall) — the band names for 1..5. */
export const MATURITY_LEVELS = [
  "Initial",
  "Developing",
  "Defined",
  "Managed",
  "Optimized",
];

/** §5.7 the six assessed dimensions, in document order. */
export const MATURITY_DIMENSIONS = [
  { key: "dimCulture", label: "Risk Culture" },
  { key: "dimGovernance", label: "Risk Governance" },
  { key: "dimProcess", label: "Risk Process" },
  { key: "dimInfrastructure", label: "Risk Infrastructure" },
  { key: "dimReporting", label: "Risk Reporting" },
  { key: "dimIntegration", label: "Risk Integration" },
];

export const MATURITY_STATUS = [
  "In Progress",
  "Submitted",
  "Under Review",
  "Approved",
  "Published",
];

/* ------------------------------------------------------- §6 workflow */

export const WORKFLOW_TYPES = [
  "Sequential",
  "Parallel",
  "Conditional",
  "Hybrid",
];

export const APPROVER_TYPES = [
  "Specific User",
  "Role",
  "Department Head",
  "Location Head",
  "CRO",
];

export const ON_REJECTION = [
  "Return to Submitter",
  "Reassign",
  "Escalate",
  "Cancel",
];

export const REMINDER_FREQUENCY = [
  "Daily",
  "Every 2 Days",
  "Weekly before deadline",
];

export const APPROVAL_STATUS = ["Pending", "Approved", "Rejected", "Overdue"];

/* -------------------------------------------------- §8 notifications */

export const ALERT_PRIORITY = ["Normal", "High", "Critical"];

export const DIGEST_MODES = ["Immediate", "Daily digest", "Weekly digest"];

export const EMAIL_SCHEDULES = ["Daily", "Weekly", "Monthly", "Custom CRON"];

export const EMAIL_PERIODS = [
  "Current Week",
  "Current Month",
  "Current Quarter",
  "Custom range",
];

/** §8.3.1 Report Sections — toggled per scheduled email. */
export const EMAIL_SECTIONS = [
  "Risk Summary KPIs",
  "Heat Map Image",
  "KRI Status",
  "Top 10 Risks",
  "Overdue Items",
  "Treatment Progress",
  "Maturity Score",
];

/* ------------------------------------------------------ §4.5 user profile */

export const ACCOUNT_STATUS = ["Active", "Suspended", "Locked"];

export const DASHBOARD_LAYOUTS = ["Default", "Compact", "Detailed"];

export const NOTIFICATION_CHANNELS = ["Email", "In-app", "SMS"];

export const LANGUAGES = ["English", "Hindi", "German", "French"];

export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];

/* ------------------------------------------------------- licence plans */

/**
 * Licence plan names for the group-company dropdown. The seat defaults and
 * status logic live in lib/licensing.js; this is just the label list the
 * schema's select field needs.
 */
export const PLANS_LABELS = ["Trial", "Starter", "Growth", "Enterprise"];

/* ------------------------------------------------------------- helpers */

/** The leading integer of a "3 — Possible" style option. */
export function scaleValue(option) {
  const n = Number.parseInt(String(option ?? ""), 10);
  return Number.isNaN(n) ? 0 : n;
}

/** Turns a plain string list into `{ value, label }` pairs. */
export function asOptions(list) {
  return list.map((item) => ({ value: item, label: item }));
}
