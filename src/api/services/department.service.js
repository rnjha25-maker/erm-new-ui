/**
 * Department / Function — functional units within a branch.
 *
 * Two prefixes:
 *   /org-setup/department/*  — CRUD + by-branch / by-company / by-org reads
 *   /org/department/*        — ERM-side create + by-organization read
 */

import { get, post, put, del } from '../client'

/* -------------------------------------------- /org-setup/department family */

export const getDepartmentsByBranch = (branchId) =>
  get(`/org-setup/department/all/${branchId}`)
export const getDepartmentsByCompany = (companyId) =>
  get(`/org-setup/department/all/${companyId}`)
export const getAllDepartments = (organizationId) =>
  get(`/org-setup/department/all/${organizationId}`)
export const getDepartmentById = (departmentId) =>
  get(`/org-setup/department/${departmentId}`)
export const createDepartment = (payload) => post('/org-setup/department/create', payload)
export const updateDepartment = (payload) => put('/org-setup/department/update', payload)
export const deleteDepartment = (departmentId) =>
  del(`/org-setup/department/delete/${departmentId}`)

/* ------------------------------------------------ /org/department family */

export const createDepartmentOrg = (payload) => post('/org/department/create', payload)
export const getDepartmentsByOrganization = (organizationId) =>
  get(`/org/department/all-by-organization-id/${organizationId}`)
