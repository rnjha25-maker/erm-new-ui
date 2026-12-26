/**
 * Audit log — fetch with optional filters.
 */

import { get, query } from '../client'

/** Audit log entries. `params` serializes optional filters (actor, action, date). */
export const getAuditLogs = (params = {}) => get(`/audit/logs${query(params)}`)
