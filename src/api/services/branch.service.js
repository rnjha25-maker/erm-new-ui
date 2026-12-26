/**
 * Branch / Location — physical operating sites under a company.
 *
 * Two prefixes, as the app uses both:
 *   /org-setup/branch/*  — full CRUD
 *   /org/branch/*        — ERM-side create + by-company read
 */

import { get, post, put, del } from '../client'

/* ------------------------------------------------ /org-setup/branch family */

export const getAllBranches = (companyId) => get(`/org-setup/branch/all/${companyId}`)
export const getBranchById = (branchId) => get(`/org-setup/branch/${branchId}`)
export const createBranch = (payload) => post('/org-setup/branch/create', payload)
export const updateBranch = (payload) => put('/org-setup/branch/update', payload)
export const deleteBranch = (branchId) => del(`/org-setup/branch/${branchId}`)
export const checkBranchApi = () => get('/org-setup/branch/health')

/* ----------------------------------------------------- /org/branch family */

export const createBranchOrg = (payload) => post('/org/branch/create', payload)
export const getBranchesByCompany = (companyId) =>
  get(`/org/branch/get-all-branches-by-company-id/${companyId}`)
