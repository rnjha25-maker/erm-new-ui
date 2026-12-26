/**
 * Approvals — maker-checker workflow inbox.
 *
 * `decide()` is the approve/reject action; the dashboard reads split pending /
 * upcoming / overdue / history so each panel can load independently.
 */

import { get, post, put } from '../client'

export const createApproval = (payload) => post('/erm/approvals', payload)

/** Combined pending + upcoming + overdue + history for the current approver. */
export const getApprovalDashboard = () => get('/erm/approvals/dashboard')
export const getApprovalHistory = () => get('/erm/approvals/dashboard/history')
export const getOverdueApprovals = () => get('/erm/approvals/dashboard/overdue')
export const getUpcomingDueApprovals = () => get('/erm/approvals/dashboard/upcoming-due')

/** Approvals assigned to the current user. */
export const getPendingApprovals = () => get('/erm/approvals/pending')
/** Where to redirect after login (an approver may land on their inbox). */
export const getLoginTarget = () => get('/erm/approvals/login-target')

/** Approve or reject. `decision` body carries the verdict + comment. */
export const decideApproval = (approvalId, decision) =>
  put(`/erm/approvals/${approvalId}/decision`, decision)
