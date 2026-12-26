/**
 * Users — CRUD plus scoped list reads (by organization, by company, by branch).
 *
 * The `/user-setup/users/*` surface is the canonical one; `getAllUsersErm`
 * hits the ERM-side list used by risk-owner dropdowns.
 */

import { get, post, put, del } from "../client";

/* ----------------------------------------------- /user-setup/users family */

/** Users by organization id (the primary list for admin screens). */
export const getAllUsersByOrg = (organizationId) =>
  get(`/user-setup/users/all/${organizationId}`);
/** Users scoped to a company. */
export const getUsersByCompany = (companyId) =>
  get(`/user-setup/users/all/${companyId}`);
/** Alternate by-org read used by some flows. */
export const getUsersByOrgId = (orgId) =>
  get(`/user-setup/users/all-by-org/${orgId}`);
export const getUserById = (userId) => get(`/user-setup/users/${userId}`);
export const createUser = (payload) => post("/user-setup/users/save", payload);
export const updateUser = (payload) => put("/user-setup/users/update", payload);
export const deleteUser = (userId) => del(`/user-setup/users/delete/${userId}`);

/* ----------------------------------------------------------- ERM-side list */

/** Flat user list for ERM dropdowns (risk owner, approver, etc.). */
export const getAllUsersErm = () => get("/erm/user/user-list");

/* ----------------------------------------------- role-scoped user lists */

/**
 * Users that hold a specific ROLE within a company. These power the ERM form
 * dropdowns so each field only lists users who actually have that role (e.g.
 * the Risk Owner dropdown shows only risk owners), rather than every user.
 */
export const getUsersByRole = (companyId, roleKey) =>
  get(`/users/by-role/${companyId}/${roleKey}`);
export const getRiskReportingUsers = (companyId) =>
  get(`/users/by-role/risk-reporting/${companyId}`);
export const getRiskOwnerUsers = (companyId) =>
  get(`/users/by-role/risk-owner/${companyId}`);
export const getRiskChampionUsers = (companyId) =>
  get(`/users/by-role/risk-champion/${companyId}`);
export const getPrimaryResponsibleUsers = (companyId) =>
  get(`/users/by-role/primary-responsible/${companyId}`);
export const getControlOwnerUsers = (companyId) =>
  get(`/users/by-role/control-owner/${companyId}`);
export const getApproverUsers = (companyId) =>
  get(`/users/by-role/approver/${companyId}`);
/** Every user in a company (the fallback when no role list applies). */
export const getAllUsersByCompanyErm = (companyId) =>
  get(`/users/all/${companyId}`);
