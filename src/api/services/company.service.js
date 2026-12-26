/**
 * Company (legal entity) — both route families the app uses.
 *
 * The backend exposes two prefixes for companies that the Angular client
 * reached independently:
 *   /org-setup/company/*  — the org-setup CRUD surface
 *   /org/company/*        — the ERM-side reads
 * Both are provided so callers can pick whichever their flow expects.
 */

import { get, post, put, del } from '../client'

/* ----------------------------------------------- /org-setup/company family */

export const getAllCompanies = (organizationId) =>
  get(`/org-setup/company/all/${organizationId}`)
export const getCompanyById = (companyId) => get(`/org-setup/company/${companyId}`)
export const createCompany = (payload) => post('/org-setup/company/create', payload)
export const updateCompany = (payload) => put('/org-setup/company/update', payload)
export const deleteCompany = (companyId) =>
  del(`/org-setup/company/delete/${companyId}`)

/* ---------------------------------------------------- /org/company family */

export const getAllCompaniesByOrg = (orgId) => get(`/org/company/all/${orgId}`)
export const getCompanyByIdOrg = (companyId) => get(`/org/company/${companyId}`)
export const createCompanyOrg = (payload) => post('/org/company/create', payload)
export const deleteCompanyOrg = (companyId) =>
  del(`/org/company/delete/${companyId}`)
