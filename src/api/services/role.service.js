/**
 * Roles, Rights and their mappings (RBAC).
 *
 *   /org/role/*               — role CRUD + by-company read
 *   /org/right/*              — right CRUD
 *   /org/role-right-mapping/* — which rights a role (entity) holds
 *
 * `saveRole` doubles as create and update server-side (the API reference maps
 * both to POST /org/role/save).
 */

import { get, post, del } from "../client";

/* ------------------------------------------------------------------ roles */

// Roles rarely change during a session — cache so the user form's role
// multi-select is instant after the first open.
export const getAllRoles = () => get("/org/role/all", { cache: true });
export const getRoleById = (roleId) => get(`/org/role/${roleId}`);
export const getRolesByCompany = (companyId) =>
  get(`/org/role/company/${companyId}`);
export const saveRole = (payload) => post("/org/role/save", payload);
export const deleteRole = (roleId) => del(`/org/role/delete/${roleId}`);

/* ----------------------------------------------------------------- rights */

export const getAllRights = () => get("/org/right/all");
export const getRightById = (rightId) => get(`/org/right/${rightId}`);
export const saveRight = (payload) => post("/org/right/save", payload);
export const deleteRight = (rightId) => del(`/org/right/delete/${rightId}`);

/* ------------------------------------------------------ role-right mapping */

/** Rights currently mapped to a role/entity. */
export const getRoleRightMappings = (entityId) =>
  get(`/org/role-right-mapping/get-mappings/${entityId}`);
/**
 * Replace a role's rights with the given mapping set.
 * IMPORTANT (verified live): the persisting body uses the `rights` key —
 *   { roleId, rights: [{ rightId, view, create, update, delete, export,
 *                        print, approve, reject, cancel }] }
 * Sending `rightMapings` returns "Mapped successfully" but saves nothing.
 */
export const updateRoleWithMappings = (payload) =>
  post("/org/role-right-mapping/map", payload);
/** Legacy mapping endpoint (kept for parity with the service layer). */
export const mapRoleRights = (payload) =>
  post("/role-right-mapping/map", payload);
