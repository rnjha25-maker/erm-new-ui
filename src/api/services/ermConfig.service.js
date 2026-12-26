/**
 * ERM configuration — the dynamic Modules / Categories / Fields engine.
 *
 * This is what powers the Super-Admin "Category Management" surface: modules
 * hold categories, categories hold fields, and the data-entry forms are built
 * from them. Two prefixes again — `/erm/*` reads and `/org/*` authoring.
 */

import { get, post, del } from "../client";

/* ---------------------------------------------------------------- modules */

// Modules and categories change only when a Super Admin edits the setup, so they
// are cached for a few minutes; any config write clears them (see api/client.js).
export const getAllModules = () => get("/erm/module/all", { cache: true });
export const getAllModulesFromApi = () => get("/org/module/all");

/* ------------------------------------------------- org ↔ module mapping */

/**
 * The modules/categories/fields currently assigned to an organization.
 * Used to pre-select the mapping screen.
 */
export const getOrgModules = (orgId) =>
  get(`/org/organization/get-modules/${orgId}`);

/**
 * Assign modules → categories → fields to an organization. Field-level
 * mapping: the payload is
 *   { orgId, orgModules: [ { moduleId, categories: [ { categoryId, orgId,
 *     fieldIds: [...] } ] } ] }
 * (orgId repeats at the top and inside every category — the live contract).
 */
export const updateOrgModules = (payload) =>
  post("/org/organization/update-module", payload);

/* ------------------------------------------------------------- categories */

/** Categories (with their fields) for a module. */
export const getCategoriesByModuleId = (moduleId) =>
  get(`/erm/field/get-all-category-fields/${moduleId}`, { cache: true });
export const getCategoryById = (categoryId) =>
  get(`/erm/field/get-category/${categoryId}`);
/** Create or update a category (and its fields). */
export const createCategory = (payload) => post("/org/field/save", payload);
export const deleteCategory = (id) => del(`/org/field/delete-category/${id}`);

/**
 * Categories + fields for a module, from the AUTHORING side (Super Admin).
 * The `/erm/field/*` reads above 401 for the Super Admin; this one works.
 * Field rows carry `{ id, fieldName, fieldType, required, systemFieldId, fieldOrder }`.
 */
export const getCategoryFieldsForAuthoring = (moduleId) =>
  get(`/org/field/get-all-category-fields/${moduleId}`);

/**
 * Save a category with its COMPLETE field list (create, edit or remove).
 * Verified live contract — see lib/categoryFields.js for the body shape.
 * NOTE: the backend replaces the whole list and issues NEW field ids.
 */
export const saveCategoryFields = (payload) => post("/org/field/save", payload);

/** Delete ONE field. Other fields keep their ids (verified live). */
export const deleteCategoryField = (fieldId) =>
  del(`/org/field/delete-field/${fieldId}`);

/* ----------------------------------------------------- system tables/columns */

/** System tables a category can map onto, for an organization. */
export const getSystemTables = (organizationId) =>
  get(`/org/field/get-system-tables/${organizationId}`);
/** Columns of a named system table (for field mapping). */
export const getSystemTableColumns = (tableName) =>
  get(`/org/field/get-system-table-by-name/${tableName}`);
