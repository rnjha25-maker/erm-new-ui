import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import SegmentedToggle from '../components/SegmentedToggle'
import StatCard from '../components/StatCard'
import { CheckIcon, ClipboardIcon, SignOutIcon, UserCheckIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import { MODULES } from '../lib/modules'
import { filterByText } from '../lib/search'
import { USE_API } from '../api'
import LiveApproverDashboard from './live/LiveApproverDashboard'

/**
 * BRD §6 — the approval inbox.
 *
 * §6.1 configures *how* a submission routes; this screen is where the routing
 * lands. Every pending item shows which stage it is at, who owns the decision
 * and how its SLA is tracking, because §6.1's "Approval Deadline (days)" and
 * "Escalation Trigger (days)" are meaningless to a user without an age.
 *
 * Deciding is gated on the module's own `approve` right from the §4.4 matrix,
 * not on a single blanket permission — §4.2 is explicit that a Risk Manager
 * "cannot approve own submissions" and a Risk Analyst cannot approve at all.
 */

const FILTERS = [
  { id: 'mine', label: 'Awaiting me' },
  { id: 'pending', label: 'All pending' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'closed', label: 'Decided' },
]

/** Collection -> the module schema that owns it, for labels and rights. */
const MODULE_BY_COLLECTION = Object.fromEntries(
  Object.values(MODULES).map((mod) => [mod.collection, mod]),
)

export default function ApprovalsView({ query = '', onNavigate }) {
  // Live API mode uses the backend-driven approver dashboard; demo mode keeps
  // the seed-backed inbox below.
  if (USE_API) return <LiveApproverDashboard />
  return <SeedApprovalsView query={query} onNavigate={onNavigate} />
}

function SeedApprovalsView({ query = '', onNavigate }) {
  const { session, scoped, all, can, label, decideApproval } = useErm()

  const [filter, setFilter] = useState('mine')
  const [deciding, setDeciding] = useState(null) // { row, action }
  const [comment, setComment] = useState('')

  /** Approvals are company-partitioned, so they narrow like any other record. */
  const inScope = scoped('approvals', { groupKey: 'groupId', companyKey: 'companyId' })

  const rows = useMemo(() => {
    const byFilter = inScope.filter((row) => {
      if (filter === 'mine') {
        return row.status !== 'Approved' && row.status !== 'Rejected' && row.approverId === session.userId
      }
      if (filter === 'pending') return row.status === 'Pending' || row.status === 'Overdue'
      if (filter === 'overdue') return row.status === 'Overdue'
      return row.status === 'Approved' || row.status === 'Rejected'
    })

    return filterByText(byFilter, query, ['module', 'stage', 'recordId'])
  }, [inScope, filter, query, session.userId])

  const pending = inScope.filter((r) => r.status === 'Pending')
  const overdue = inScope.filter((r) => r.status === 'Overdue')
  const mine = inScope.filter(
    (r) => r.approverId === session.userId && (r.status === 'Pending' || r.status === 'Overdue'),
  )

  /** §4.2 separation of duties: you cannot decide what you submitted. */
  function blockedReason(row) {
    const mod = MODULE_BY_COLLECTION[row.collection]
    const code = mod?.permissions.approve

    if (code && !can(code)) {
      return `Your role has no Approve right on ${mod.singular.toLowerCase()} records.`
    }
    if (row.submittedBy === session.userId) {
      return 'Separation of duties — you submitted this item, so you cannot decide it.'
    }
    if (row.approverId !== session.userId) {
      return `This stage is assigned to ${label('users', row.approverId)}.`
    }
    return null
  }

  const columns = [
    { key: 'module', label: 'Module' },
    { key: 'recordId', label: 'Record' },
    { key: 'stage', label: 'Stage' },
    { key: 'approverId', label: 'Approver' },
    { key: 'submittedBy', label: 'Submitted by' },
    { key: 'dueOn', label: 'SLA' },
    { key: 'status', label: 'Status' },
  ]

  function recordTitle(row) {
    const list = all(row.collection) ?? []
    const record = list.find((r) => r.id === row.recordId)
    if (!record) return row.recordId
    return record.code ?? record.title ?? record.name ?? row.recordId
  }

  function cell(row, column) {
    switch (column.key) {
      case 'module':
        return <Badge tone="info">{row.module}</Badge>

      case 'recordId': {
        const mod = MODULE_BY_COLLECTION[row.collection]
        const reachable = mod && can(mod.permissions.view)

        return reachable ? (
          <button
            type="button"
            onClick={() => onNavigate?.(mod.id)}
            className="font-head text-left text-base font-semibold underline decoration-line-strong underline-offset-2 hover:text-accent"
          >
            {recordTitle(row)}
          </button>
        ) : (
          <span className="font-head text-base font-semibold">{recordTitle(row)}</span>
        )
      }

      case 'stage':
        return <span className="text-xs">{row.stage}</span>

      case 'approverId':
      case 'submittedBy':
        return (
          <span className="whitespace-nowrap text-xs">
            {label('users', row[column.key])}
            {column.key === 'approverId' && row.approverId === session.userId && (
              <Badge tone="accent" className="ml-1.5">
                You
              </Badge>
            )}
          </span>
        )

      case 'dueOn': {
        const days = daysUntil(row.dueOn)
        const late = days < 0

        return (
          <span className="whitespace-nowrap">
            <span className="block text-xs text-muted">{row.dueOn}</span>
            <span
              className={`block text-2xs font-semibold tabular-nums ${late ? 'text-warn' : 'text-muted'}`}
            >
              {late ? `${Math.abs(days)}d overdue` : `${days}d left`}
            </span>
          </span>
        )
      }

      case 'status': {
        const tone =
          row.status === 'Overdue'
            ? 'warn'
            : row.status === 'Approved'
              ? 'accent'
              : row.status === 'Rejected'
                ? 'warn'
                : 'info'
        return <Badge tone={tone}>{row.status}</Badge>
      }

      default:
        return row[column.key] ?? '—'
    }
  }

  function submitDecision() {
    decideApproval(deciding.row.id, deciding.action, comment)
    setDeciding(null)
    setComment('')
  }

  const commentRequired = deciding?.action === 'Rejected'

  return (
    <>
      <PageHeading title="Approval inbox">
        Submissions routed to you by the §6 workflow engine, with the stage, the approver and
        the SLA each item is tracking against.
      </PageHeading>

      <ScopeBanner />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Awaiting your decision" value={mine.length} tone="accent" Icon={UserCheckIcon} index={0} />
        <StatCard label="Pending across scope" value={pending.length} tone="info" Icon={ClipboardIcon} index={1} />
        <StatCard label="Past SLA" value={overdue.length} tone="warn" Icon={SignOutIcon} index={2} />
        <StatCard
          label="Active workflows"
          value={all('workflows').filter((w) => w.active).length}
          tone="secondary"
          Icon={CheckIcon}
          index={3}
        />
      </div>

      <Panel
        title="Queue"
        hint={query ? `Filtered by “${query}”` : undefined}
        index={4}
        bodyClassName="overflow-x-auto"
        action={
          <SegmentedToggle
            options={FILTERS}
            value={filter}
            onChange={setFilter}
            label="Filter the approval queue"
          />
        }
      >
        {rows.length === 0 ? (
          <EmptyState>
            {filter === 'mine'
              ? 'Nothing is waiting on your decision.'
              : 'No approvals match this filter inside your scope.'}
          </EmptyState>
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            cell={cell}
            caption="Approval queue within your scope"
            actions={(row) => {
              if (row.status === 'Approved' || row.status === 'Rejected') {
                return <span className="text-2xs text-muted">{row.comment || 'decided'}</span>
              }

              const blocked = blockedReason(row)

              if (blocked) {
                return (
                  <span title={blocked} className="text-2xs text-muted">
                    no rights
                  </span>
                )
              }

              return (
                <>
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => {
                      setDeciding({ row, action: 'Approved' })
                      setComment('')
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    className="hover:text-warn"
                    onClick={() => {
                      setDeciding({ row, action: 'Rejected' })
                      setComment('')
                    }}
                  >
                    Reject
                  </Button>
                </>
              )
            }}
          />
        )}
      </Panel>

      <Panel
        title="Standard approval chains"
        hint="BRD §6.2 — defaults per module"
        index={5}
        className="mt-4"
        bodyClassName="overflow-x-auto"
      >
        <DataTable
          columns={[
            { key: 'module', label: 'Module' },
            { key: 'chain', label: 'Default approval chain' },
            { key: 'escalation', label: 'Escalation trigger' },
          ]}
          rows={all('workflows').map((w) => ({ ...w, id: w.id }))}
          caption="Default approval chain per module"
          cell={(row, column) => {
            if (column.key === 'module') return <Badge tone="info">{row.module}</Badge>

            if (column.key === 'chain') {
              return (
                <span className="flex flex-wrap items-center gap-1 text-xs">
                  {(row.stages ?? []).map((stage, i) => (
                    <span key={i} className="flex items-center gap-1">
                      {i > 0 && (
                        <span aria-hidden="true" className="text-muted">
                          →
                        </span>
                      )}
                      <span className="rounded-md bg-sheen px-1.5 py-0.5">{stage.name}</span>
                      <span className="text-2xs text-muted tabular-nums">
                        {stage.deadlineDays}d
                      </span>
                    </span>
                  ))}
                </span>
              )
            }

            return (
              <span className="text-xs text-muted">
                Not actioned in {row.escalateAfter} day{row.escalateAfter === 1 ? '' : 's'} →{' '}
                {label('users', row.escalationApproverId)}
              </span>
            )
          }}
        />
      </Panel>

      <Modal
        open={deciding !== null}
        title={deciding?.action === 'Approved' ? 'Approve submission' : 'Reject submission'}
        description={
          deciding
            ? `${deciding.row.module} · ${deciding.row.stage} · ${recordTitle(deciding.row)}`
            : undefined
        }
        onClose={() => setDeciding(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeciding(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={commentRequired && !comment.trim()}
              onClick={submitDecision}
            >
              {deciding?.action === 'Approved' ? 'Approve' : 'Reject'}
            </Button>
          </>
        }
      >
        <FormField
          id="approval-comment"
          label="Comment"
          type="textarea"
          value={comment}
          onChange={setComment}
          required={commentRequired}
          hint={
            commentRequired
              ? 'BRD §6.1 — the workflow requires a reason on rejection.'
              : 'Optional. Recorded on the audit trail either way.'
          }
          full
        />
      </Modal>
    </>
  )
}

/** Whole days from today until `date`; negative when already past. */
function daysUntil(date) {
  const target = new Date(`${date}T00:00:00`)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((target - now) / 86400000)
}
