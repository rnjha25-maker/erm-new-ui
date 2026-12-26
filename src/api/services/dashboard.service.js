/**
 * ERM Dashboard — aggregates, risk register, performance charts, CSV export.
 *
 * Scope ids (companyId/branchId/functionId) must be POSITIVE when sent. The
 * UI uses '0' to mean "All", so `query()` (which drops '' but not '0') must be
 * fed a cleaned object — callers should omit a scope id entirely rather than
 * pass 0, which the backend rejects as "User is outside the organization."
 */

import { get, query, request } from "../client";

/** Drop any scope id that is 0 / '0' / falsy so it isn't sent as 0. */
function scopeParams(params = {}) {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === 0 || v === "0" || v === null || v === undefined || v === "")
      continue;
    out[k] = v;
  }
  return out;
}

/**
 * Params for GET /erm/dashboard/overview.
 *
 * The scope ids (companyId/branchId/functionId) follow the same "omit, never
 * send 0/null" rule as the rest of the dashboard — the user's authenticated
 * context decides the default scope. But pagination offsets (page,
 * performancePage) are legitimately 0, so they must survive the cleanse. We
 * therefore clean the scope ids separately and keep the paging/reporting
 * params verbatim (dropping only blank optionals).
 */
function overviewParams({
  year,
  yearType,
  periodType,
  companyId,
  branchId,
  functionId,
  indicator,
  frequency,
  page,
  size,
  performancePage,
  performanceSize,
  performanceRecordId,
} = {}) {
  const out = { ...scopeParams({ companyId, branchId, functionId }) };

  // Reporting window / indicator selectors — sent when present.
  if (year !== undefined && year !== null && year !== "") out.year = year;
  if (yearType) out.yearType = yearType;
  if (periodType) out.periodType = periodType;
  if (indicator) out.indicator = indicator;
  if (frequency) out.frequency = frequency;

  // Pagination — 0 is a valid page/offset, so keep it (only drop undefined).
  if (page !== undefined && page !== null) out.page = page;
  if (size !== undefined && size !== null) out.size = size;
  if (performancePage !== undefined && performancePage !== null)
    out.performancePage = performancePage;
  if (performanceSize !== undefined && performanceSize !== null)
    out.performanceSize = performanceSize;

  // Selected single-line-chart record — only when the user picked one.
  if (
    performanceRecordId !== undefined &&
    performanceRecordId !== null &&
    performanceRecordId !== "" &&
    performanceRecordId !== 0 &&
    performanceRecordId !== "0"
  )
    out.performanceRecordId = performanceRecordId;

  return out;
}

/* --------------------------------------------------- role-tiered dashboards */

export const getBasicUserDashboard = (period) => get(`/erm/basic/${period}`);
export const getAdvancedUserDashboard = (period) =>
  get(`/erm/advanced/${period}`);
export const getAdminUserDashboard = (period) => get(`/erm/admin/${period}`);
export const getDashboardData = (period) =>
  get(`/org/dashboard/get-dashboard-data/${period}`);

/* --------------------------------------------------------- ERM summary set */

export const getErmDashboardSummary = (params = {}) =>
  get(`/erm/dashboard/erm-summary${query(scopeParams(params))}`);
export const getErmDashboardSummaryV2 = (params = {}) =>
  get(`/erm/dashboard/erm-summary-v2${query(scopeParams(params))}`);
export const getErmRiskRegister = (params = {}) =>
  get(`/erm/dashboard/risk-register${query(scopeParams(params))}`);

/** KRI/KPI target-vs-actual series. Params per buildChartQuery (see reference). */
export const getDashboardPerformanceChart = (params = {}) =>
  get(`/erm/dashboard/charts/performance${query(scopeParams(params))}`);

/**
 * Combined ERM dashboard overview (additive read-only endpoint).
 *
 * `GET /erm/dashboard/overview` returns every dashboard section in one
 * envelope: headline totals, the `{key,displayLabel,count}` summaries,
 * ratingWiseStatus, a precomputed heatmap, the breakdown panels, financial
 * exposure, maturity, a paginated risk register and a paginated indicator
 * performance set. Org/user scope is derived from the token, so only the
 * documented query params are sent.
 *
 * Params (all optional, defaults applied server-side):
 *   year (1900–2200), yearType CALENDAR|FINANCIAL, periodType YEAR|H1|H2|Q1..Q4,
 *   companyId/branchId/functionId (positive — omit for "all"),
 *   indicator KRI|KPI, frequency MONTHLY|QUARTERLY,
 *   page/size (register paging 1–100), performancePage/performanceSize
 *   (independent indicator paging), performanceRecordId (select one series).
 */
export const getErmDashboardOverview = (params = {}, opts = {}) =>
  get(`/erm/dashboard/overview${query(overviewParams(params))}`, opts);

/** Risk register CSV — returns a Blob for a browser download. */
export async function downloadErmRiskRegisterCsv(params = {}) {
  const res = await request(
    `/erm/dashboard/erm-summary/risk-register.csv${query(scopeParams(params))}`,
    { raw: true, headers: { Accept: "text/csv" }, timeout: 60000 },
  );
  return res.blob();
}
