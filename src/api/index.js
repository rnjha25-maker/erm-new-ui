/**
 * API barrel — one import surface for the whole service layer.
 *
 * Usage:
 *   import { api } from '@/api'            // namespaced: api.risk.getAllRisks()
 *   import { authApi, riskApi } from '@/api'  // or grab a single namespace
 *   import { request, ApiError, USE_API } from '@/api'  // low-level bits
 *
 * Services are grouped to mirror the API reference's 24 categories. Nothing
 * here touches React — these are plain async functions returning unwrapped
 * `data`, so they can be wired into context, hooks or called directly.
 */

export * from "./config";
export {
  request,
  get,
  post,
  put,
  del,
  query,
  ApiError,
  getToken,
  setToken,
  clearToken,
  getCurrentUser,
  setCurrentUser,
  clearCurrentUser,
  onUnauthorized,
  onSessionChange,
  onLoadingChange,
  isLoading,
  invalidateCache,
  inBackground,
} from "./client";

import * as authApi from "./services/auth.service";
import * as organizationApi from "./services/organization.service";
import * as companyApi from "./services/company.service";
import * as branchApi from "./services/branch.service";
import * as departmentApi from "./services/department.service";
import * as businessUnitApi from "./services/businessUnit.service";
import * as geographyApi from "./services/geography.service";
import * as userApi from "./services/user.service";
import * as roleApi from "./services/role.service";
import * as ermConfigApi from "./services/ermConfig.service";
import * as riskApi from "./services/risk.service";
import * as dashboardApi from "./services/dashboard.service";
import * as approvalApi from "./services/approval.service";
import * as notificationApi from "./services/notification.service";
import * as storageApi from "./services/storage.service";
import * as auditApi from "./services/audit.service";
import * as bulkImportApi from "./services/bulkImport.service";
import * as healthApi from "./services/health.service";

export {
  authApi,
  organizationApi,
  companyApi,
  branchApi,
  departmentApi,
  businessUnitApi,
  geographyApi,
  userApi,
  roleApi,
  ermConfigApi,
  riskApi,
  dashboardApi,
  approvalApi,
  notificationApi,
  storageApi,
  auditApi,
  bulkImportApi,
  healthApi,
};

/** Namespaced facade: api.<category>.<fn>() */
export const api = {
  auth: authApi,
  organization: organizationApi,
  company: companyApi,
  branch: branchApi,
  department: departmentApi,
  businessUnit: businessUnitApi,
  geography: geographyApi,
  user: userApi,
  role: roleApi,
  ermConfig: ermConfigApi,
  risk: riskApi,
  dashboard: dashboardApi,
  approval: approvalApi,
  notification: notificationApi,
  storage: storageApi,
  audit: auditApi,
  bulkImport: bulkImportApi,
  health: healthApi,
};
