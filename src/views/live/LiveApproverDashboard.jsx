import { useCallback, useEffect, useMemo, useState } from 'react'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import FormField from '../../components/FormField'
import Modal from '../../components/Modal'
import PageHeading from '../../components/PageHeading'
import Panel from '../../components/Panel'
import SegmentedToggle from '../../components/SegmentedToggle'
import StatCard from '../../components/StatCard'
import { ClipboardIcon, SignOutIcon, UserCheckIcon } from '../../components/icons'
import { ApiError, approvalApi } from '../../api'

/**
 * Live approver dashboard (GET /erm/approvals/dashboard).
 *
 * One call returns pending / upcomingDue / overdue / history; each becomes a
 * tab. Decisions go through PUT /erm/approvals/{id}/decision. Reject requires
 * a comment (frontend-enforced); approve's comment is optional.
 *
 * Priority / displayed status are DERIVED here, not sent by the backend
 * (backend keeps status PENDING and only bumps escalationLevel):
 *   escalationLevel > 0 or overdue → High  · label ESCALATED / OVERDUE
 *   daysUntilDue <= 7              → Medium · label PENDING
 *   else                          → Low    · label PENDING
 */

const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'upcoming', label: 'Upcoming due' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'history', label: 'History' },
]

/** Whole days until an ISO date/time; negative when past. null when absent. */
function daysUntil(dueAt) {
  if (!dueAt) return null
  const due = new Date(dueAt)
  if (Number.isNaN(due.getTime())) return null
  const now = new Date()
  return Math.ceil((due.getTime() - now.getTime()) / 86400000)
}

/** Derive { priority, statusLabel, tone } from a raw approval row. */
function derive(row, bucket) {
  const level = Number(row.escalationLevel ?? row.escalation_level ?? 0) || 0
  const days = daysUntil(row.dueAt ?? row.dueDate ?? row.due_at)
  const isOverdue = bucket === 'overdue' || (days != null && days < 0)
  const decided = bucket === 'history' || isDecided(row)

  if (decided) {
    const s = String(row.status ?? '').toUpperCase()
    const tone = s === 'APPROVED' ? 'accent' : s === 'REJECTED' ? 'warn' : 'neutral'
    return { priority: '—', statusLabel: s || 'DECIDED', tone }
  }
  if (level > 0 || isOverdue) {
    return { priority: 'High', statusLabel: isOverdue ? 'OVERDUE' : 'ESCALATED', tone: 'warn' }
  }
  if (days != null && days <= 7) {
    return { priority: 'Medium', statusLabel: 'PENDING', tone: 'info' }
  }
  return { priority: 'Low', statusLabel: 'PENDING', tone: 'neutral' }
}

function isDecided(row) {
  const s = String(row.status ?? '').toUpperCase()
  return s === 'APPROVED' || s === 'REJECTED'
}

function rowId(row) {
  return row.approvalId ?? row.id ?? row.approval_id
}

function toList(data) {
  if (Array.isArray(data)) return data
  return data?.content ?? data?.data ?? []
}

export default function LiveApproverDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('pending')

  const [deciding, setDeciding] = useState(null) // { row, action: 'APPROVED'|'REJECTED' }
  const [comment, setComment] = useState('')
  const [working, setWorking] = useState(false)
  const [decideError, setDecideError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const d = await approvalApi.getApprovalDashboard()
      setData(d ?? {})
    } catch (err) {
      // The approval endpoints resolve the approver from the auth token. When
      // the session is missing/expired the backend answers 400 "User not
      // found" (not 401), so spell that out rather than showing a bare,
      // confusing message or an empty queue.
      const raw = err instanceof ApiError ? err.message : ''
      const identityFailure =
        err instanceof ApiError &&
        (err.status === 'UNAUTHORIZED' ||
          err.httpStatus === 401 ||
          err.httpStatus === 403 ||
          /user not found|not authori[sz]ed|session/i.test(raw))
      setError(
        identityFailure
          ? 'Your session could not be verified, so your approvals can’t be loaded. Please sign out and sign in again.'
          : raw || 'Could not load the approval dashboard.',
      )
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const buckets = useMemo(() => {
    const d = data ?? {}
    return {
      pending: toList(d.pending),
      upcoming: toList(d.upcomingDue ?? d.upcoming ?? d.upcomingDueApprovals),
      overdue: toList(d.overdue),
      history: toList(d.history),
    }
  }, [data])

  const rows = buckets[tab] ?? []

  async function submitDecision() {
    const id = rowId(deciding.row)
    if (id == null) return
    const isReject = deciding.action === 'REJECTED'
    if (isReject && !comment.trim()) {
      setDecideError('A comment is required to reject.')
      return
    }
    setWorking(true)
    setDecideError('')
    try {
      await approvalApi.decideApproval(id, { status: deciding.action, comment: comment.trim() })
      setDeciding(null)
      setComment('')
      await load()
      // Let notifications refresh promptly after a decision.
      window.dispatchEvent(new CustomEvent('erm:notifications-refresh'))
    } catch (err) {
      setDecideError(err instanceof ApiError ? err.message : 'Could not record the decision.')
    } finally {
      setWorking(false)
    }
  }

  const columns = [
    { key: 'subject', label: 'Subject' },
    { key: 'sourceModule', label: 'Module' },
    { key: 'sourceRecordId', label: 'Record' },
    { key: 'submitter', label: 'Submitter' },
    { key: 'dueAt', label: 'Due' },
    { key: 'priority', label: 'Priority' },
    { key: 'status', label: 'Status' },
  ]

  function cell(row, column) {
    const d = derive(row, tab)
    switch (column.key) {
      case 'subject':
        return (
          <span className="font-head font-semibold">
            {row.subject ?? row.title ?? `Approval #${rowId(row)}`}
          </span>
        )
      case 'sourceModule':
        return row.sourceModule ? <Badge tone="info">{row.sourceModule}</Badge> : <span className="text-muted">—</span>
      case 'sourceRecordId':
        return <span className="text-xs tabular-nums">{row.sourceRecordId ?? '—'}</span>
      case 'submitter':
        return <span className="text-xs">{row.submitterName ?? row.submitter ?? row.submitterId ?? '—'}</span>
      case 'dueAt': {
        const dueAt = row.dueAt ?? row.dueDate ?? row.due_at
        if (!dueAt) return <span className="text-muted">—</span>
        const days = daysUntil(dueAt)
        const late = days != null && days < 0
        return (
          <span className="whitespace-nowrap">
            <span className="block text-xs text-muted">{String(dueAt).slice(0, 10)}</span>
            {days != null && (
              <span className={`block text-2xs font-semibold tabular-nums ${late ? 'text-warn' : 'text-muted'}`}>
                {late ? `${Math.abs(days)}d overdue` : `${days}d left`}
              </span>
            )}
          </span>
        )
      }
      case 'priority':
        return d.priority === '—' ? <span className="text-muted">—</span> : <Badge tone={d.tone}>{d.priority}</Badge>
      case 'status':
        return <Badge tone={d.tone}>{d.statusLabel}</Badge>
      default:
        return row[column.key] ?? '—'
    }
  }

  return (
    <>
      <PageHeading title="Approvals">
        Submissions routed to you for a decision. Loaded live from the ERM approval workflow.
      </PageHeading>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-3 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
        >
          <span className="flex-1">{error}</span>
          <Button variant="subtle" size="sm" onClick={load}>
            Retry
          </Button>
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pending" value={buckets.pending.length} tone="info" Icon={ClipboardIcon} index={0} />
        <StatCard label="Upcoming due" value={buckets.upcoming.length} tone="secondary" Icon={UserCheckIcon} index={1} />
        <StatCard label="Overdue" value={buckets.overdue.length} tone="warn" Icon={SignOutIcon} index={2} />
        <StatCard label="Decided" value={buckets.history.length} tone="accent" Icon={ClipboardIcon} index={3} />
      </div>

      <Panel
        title="Approval queue"
        hint={loading ? 'Loading…' : `${rows.length} in ${tab}`}
        index={4}
        bodyClassName="overflow-x-auto"
        action={<SegmentedToggle options={TABS} value={tab} onChange={setTab} label="Approval bucket" />}
      >
        {loading ? (
          <EmptyState>Loading approvals…</EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState>Nothing in {tab}.</EmptyState>
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            cell={cell}
            rowKey={(r) => rowId(r) ?? JSON.stringify(r).slice(0, 24)}
            caption={`Approvals — ${tab}`}
            actions={
              tab === 'history'
                ? (row) => <span className="text-2xs text-muted">{row.comment || 'decided'}</span>
                : (row) => (
                    <>
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() => {
                          setDeciding({ row, action: 'APPROVED' })
                          setComment('')
                          setDecideError('')
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="subtle"
                        size="sm"
                        className="hover:text-warn"
                        onClick={() => {
                          setDeciding({ row, action: 'REJECTED' })
                          setComment('')
                          setDecideError('')
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  )
            }
          />
        )}
      </Panel>

      <Modal
        open={deciding !== null}
        title={deciding?.action === 'APPROVED' ? 'Approve submission' : 'Reject submission'}
        description={
          deciding
            ? deciding.row.subject ?? `Approval #${rowId(deciding.row)}`
            : undefined
        }
        onClose={() => {
          if (!working) setDeciding(null)
        }}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeciding(null)} disabled={working}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={working || (deciding?.action === 'REJECTED' && !comment.trim())}
              onClick={submitDecision}
            >
              {working ? 'Saving…' : deciding?.action === 'APPROVED' ? 'Approve' : 'Reject'}
            </Button>
          </>
        }
      >
        {decideError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
          >
            {decideError}
          </div>
        )}
        <FormField
          id="decision-comment"
          label="Comment"
          type="textarea"
          value={comment}
          onChange={setComment}
          required={deciding?.action === 'REJECTED'}
          hint={
            deciding?.action === 'REJECTED'
              ? 'A reason is required to reject.'
              : 'Optional. Recorded on the decision.'
          }
          full
        />
      </Modal>
    </>
  )
}
