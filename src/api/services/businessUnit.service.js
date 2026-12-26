/**
 * Business Segment (L5) and Business Vertical (L6).
 *
 * Segments classify a company's revenue/operating lines; verticals sit under a
 * segment. Both expose CRUD plus by-company / by-department (and by-segment for
 * verticals) reads.
 */

import { get, post, put, del } from '../client'

/* --------------------------------------------------------- business segment */

export const createBizSegment = (payload) =>
  post('/org/business-segment/create', payload)
export const updateBizSegment = (payload) =>
  put('/org/business-segment/update', payload)
export const deleteBizSegment = (id) => del(`/org/business-segment/delete/${id}`)
export const getBizSegmentById = (businessSegmentId) =>
  get(`/org/business-segment/${businessSegmentId}`)
export const getBizSegmentsByCompany = (companyId) =>
  get(`/org/business-segment/get-all-by-company-id/${companyId}`)
export const getBizSegmentsByDepartment = (departmentId) =>
  get(`/org/business-segment/get-all-by-department-id/${departmentId}`)

/* -------------------------------------------------------- business vertical */

export const createBizVertical = (payload) =>
  post('/org/business-vertical/create', payload)
export const updateBizVertical = (payload) =>
  put('/org/business-vertical/update', payload)
export const deleteBizVertical = (id) => del(`/org/business-vertical/delete/${id}`)
export const getBizVerticalById = (businessVerticalId) =>
  get(`/org/business-vertical/${businessVerticalId}`)
export const getBizVerticalsByCompany = (companyId) =>
  get(`/org/business-vertical/get-all-by-company-id/${companyId}`)
export const getBizVerticalsBySegment = (segmentId) =>
  get(`/org/business-vertical/get-all-by-segment-id/${segmentId}`)
export const getBizVerticalsByDepartment = (departmentId) =>
  get(`/org/business-vertical/get-all-by-department-id/${departmentId}`)
