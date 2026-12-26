/**
 * Bulk Import — CSV validate → process → status/errors, plus template download.
 */

import { get, post, request, query } from '../client'

/** Validate a CSV before processing. `formData` carries the file. */
export const validateBulkImport = (formData) =>
  post('/erm/bulk-import/validate', formData, { form: true })
/** Process an already-validated CSV. */
export const processBulkImport = (formData) =>
  post('/erm/bulk-import/process', formData, { form: true })
/** In-memory status for a processed import. */
export const getBulkImportStatus = (importId) =>
  get(`/erm/bulk-import/${importId}/status`)
/** Stored validation errors for a processed import. */
export const getBulkImportErrors = (importId) =>
  get(`/erm/bulk-import/${importId}/errors`)

/** Download a CSV template for a module — resolves to a Blob. */
export async function getBulkImportTemplate(moduleId, templateType) {
  const res = await request(
    `/erm/bulk-import/template/${moduleId}${query({ templateType })}`,
    { raw: true },
  )
  return res.blob()
}
