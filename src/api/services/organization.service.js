/**
 * Organization (tenant) + licensing + plans.
 *
 * Endpoints per the API reference (Organization section). The organization is
 * the top-level tenant; licences and plans hang off it.
 */

import { get, post, put, del } from "../client";

/* ------------------------------------------------------------- licensing */

export const createLicense = (payload) => post("/org/license/create", payload);
export const updateLicense = (licenseId, payload) =>
  put(`/org/license/update/${licenseId}`, payload);
export const validateLicense = (licenseId) =>
  get(`/org/license/validate/${licenseId}`);

/* ---------------------------------------------------------- organizations */

export const getAllOrganizations = () => get("/org/organization/all");
export const getOrganizationById = (id) => get(`/org/organization/${id}/0`);
export const createOrganization = (payload) =>
  post("/org/organization/create", payload);
export const updateOrganization = (payload) =>
  put("/org/organization/update", payload);
export const deleteOrganization = (id) => del(`/org/organization/delete/${id}`);

/** Modules (with categories/fields) already assigned to an organization. */
export const getModulesByOrganization = (orgId) =>
  get(`/org/organization/get-modules/${orgId}`);

/* ----------------------------------------------------------------- plans */

// Plans change rarely — cache so the org form opens without a round-trip.
export const getAllPlans = () => get("/org/plan/get-allPlans", { cache: true });
