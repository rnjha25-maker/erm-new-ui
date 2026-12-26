/**
 * Storage / Documents — upload + download.
 *
 * Upload sends multipart/form-data. Download returns the raw Response so the
 * caller can read it as a Blob and trigger a browser save.
 */

import { post, request } from '../client'

/** Upload a document. `formData` is a FormData with the file (+ any metadata). */
export const uploadDocument = (formData) =>
  post('/storage/upload', formData, { form: true })

/** Download a document by id — resolves to a Blob. */
export async function downloadDocument(documentId) {
  const res = await request(`/storage/download/${documentId}`, { raw: true })
  return res.blob()
}
