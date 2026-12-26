import { useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import SegmentedToggle from '../components/SegmentedToggle'
import StatCard from '../components/StatCard'
import { CheckIcon, ClipboardIcon, SignOutIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'

/**
 * BRD §8 — alerts, notifications and the email dashboard.
 *
 * Three things on one screen, matching the three sub-sections:
 *   §8.1  the engine's switches — what is enabled, and per-user digest mode
 *   §8.2  the trigger matrix — 18 events with recipients, priority, delivery
 *   §8.3  a preview of the rendered email dashboard sections
 *
 * The matrix is editable data rather than a static table, because §8.1
 * requires every alert type to be switchable "at system level (admin) and
 * user preference level".
 *
 * What this build cannot do, stated rather than mocked: nothing is actually
 * sent. There is no SMTP integration, no SendGrid or SES, no DKIM/SPF, no
 * bounce handling and no SMS gateway. The trigger matrix and the scheduled
 * reports are configuration only.
 */

const TABS = [
  { id: 'matrix', label: 'Trigger matrix' },
  { id: 'inbox', label: 'Notification centre' },
  { id: 'preview', label: 'Email preview' },
]

export default function NotificationsView({ onNavigate }) {
  const { session, db, all, can, label, toggleAlertTrigger, markNotificationRead } = useErm()

  const [tab, setTab] = useState('matrix')

  const triggers = all('alertTriggers')
  const mine = all('notifications').filter((n) => n.userId === session.userId)
  const unread = mine.filter((n) => !n.read)
  const mayEdit = can('NOTIFY_EDIT')

  const reports = all('emailReports')

  return (
    <>
      <PageHeading title="Alerts & notifications">
        The §8.2 trigger matrix, your in-app notification centre, and what the §8.3 scheduled
        email dashboard contains.
      </PageHeading>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Triggers enabled"
          value={`${triggers.filter((t) => t.enabled).length}/${triggers.length}`}
          tone="accent"
          Icon={CheckIcon}
          index={0}
        />
        <StatCard
          label="Critical-priority alerts"
          value={triggers.filter((t) => t.priority === 'Critical').length}
          tone="warn"
          Icon={SignOutIcon}
          index={1}
        />
        <StatCard label="Unread for you" value={unread.length} tone="info" Icon={ClipboardIcon} index={2} />
        <StatCard
          label="Scheduled email reports"
          value={reports.filter((r) => r.status === 'Active').length}
          tone="secondary"
          Icon={ClipboardIcon}
          index={3}
        />
      </div>

      <Panel
        title={TABS.find((t) => t.id === tab).label}
        hint={
          tab === 'matrix'
            ? 'BRD §8.2 — 18 trigger events'
            : tab === 'inbox'
              ? 'BRD §8.1 — in-app notification centre'
              : 'BRD §8.3.2 — rendered sections'
        }
        index={4}
        bodyClassName={tab === 'matrix' ? 'overflow-x-auto' : ''}
        action={<SegmentedToggle options={TABS} value={tab} onChange={setTab} label="Notification view" />}
      >
        {tab === 'matrix' && (
          <>
            <DataTable
              columns={[
                { key: 'event', label: 'Trigger event' },
                { key: 'recipients', label: 'Recipients' },
                { key: 'priority', label: 'Priority' },
                { key: 'delivery', label: 'Delivery mode' },
                { key: 'enabled', label: 'Enabled' },
              ]}
              rows={triggers}
              caption="Email alert trigger matrix"
              cell={(row, column) => {
                if (column.key === 'event')
                  return <span className="font-head text-base font-semibold">{row.event}</span>
                if (column.key === 'priority') {
                  const tone =
                    row.priority === 'Critical' ? 'warn' : row.priority === 'High' ? 'secondary' : 'info'
                  return <Badge tone={tone}>{row.priority}</Badge>
                }
                if (column.key === 'enabled') {
                  return mayEdit ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={row.enabled}
                      aria-label={`${row.enabled ? 'Disable' : 'Enable'} ${row.event}`}
                      onClick={() => toggleAlertTrigger(row.id)}
                      className="flex items-center gap-2"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative h-4 w-7 shrink-0 rounded-full transition-colors duration-fast ${
                          row.enabled ? 'bg-accent' : 'bg-ink-dim'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 size-3 rounded-full bg-white transition-[left] duration-fast ${
                            row.enabled ? 'left-3.5' : 'left-0.5'
                          }`}
                        />
                      </span>
                      <span className="text-2xs font-semibold text-muted">
                        {row.enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  ) : (
                    <Badge tone={row.enabled ? 'accent' : 'neutral'}>
                      {row.enabled ? 'On' : 'Off'}
                    </Badge>
                  )
                }
                return <span className="text-xs text-muted">{row[column.key]}</span>
              }}
            />

            <p className="mt-3.5 text-xs text-muted">
              Switching a trigger off here is the system-level control of §8.1. Per-user digest
              mode (immediate / daily / weekly) lives on the user profile, §4.5.
              {!mayEdit && ' Your role has View only on this page, so the switches are read-only.'}
            </p>
          </>
        )}

        {tab === 'inbox' && (
          <>
            {mine.length === 0 ? (
              <EmptyState>Nothing has been sent to you yet.</EmptyState>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {mine.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-2xl border px-3.5 py-3 ${
                      n.read ? 'border-line bg-transparent' : 'border-accent/35 bg-accent-faint'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && <Badge tone="accent">New</Badge>}
                      <Badge
                        tone={
                          n.priority === 'Critical' ? 'warn' : n.priority === 'High' ? 'secondary' : 'info'
                        }
                      >
                        {n.priority}
                      </Badge>
                      <span className="font-head min-w-0 flex-1 truncate text-base font-semibold">
                        {n.title}
                      </span>
                      <span className="shrink-0 text-2xs text-muted tabular-nums">{n.at}</span>
                    </div>

                    <p className="mt-1.5 text-sm text-muted">{n.body}</p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-2xs text-muted">Triggered by: {n.event}</span>

                      <span className="ml-auto flex gap-2">
                        {n.view && (
                          <Button variant="subtle" size="sm" onClick={() => onNavigate?.(n.view)}>
                            Open
                          </Button>
                        )}
                        {!n.read && (
                          <Button variant="subtle" size="sm" onClick={() => markNotificationRead(n.id)}>
                            Mark read
                          </Button>
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-3.5 text-xs text-muted">
              §8.1 also specifies a bell icon with an unread badge in the top bar, which this
              build provides. Real-time delivery over WebSocket, SMS and the HTML email
              templates are backend concerns and are not implemented.
            </p>
          </>
        )}

        {tab === 'preview' && (
          <>
            {reports.length === 0 ? (
              <EmptyState>No scheduled email dashboards configured.</EmptyState>
            ) : (
              <div className="grid gap-3">
                {reports.map((report) => (
                  <article key={report.id} className="rounded-2xl border border-line-strong bg-sheen p-3.5">
                    <header className="flex flex-wrap items-center gap-2">
                      <span className="font-head text-base font-bold">{report.name}</span>
                      <Badge tone={report.status === 'Active' ? 'accent' : 'neutral'}>
                        {report.status}
                      </Badge>
                      <span className="ml-auto text-2xs text-muted">
                        {report.schedule} · {report.scheduleAt}
                      </span>
                    </header>

                    <p className="mt-1.5 text-xs text-muted">
                      Subject: <span className="font-head">{report.subjectTemplate}</span>
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      To {report.recipientIds.length} platform user
                      {report.recipientIds.length === 1 ? '' : 's'}
                      {report.externalRecipients.length > 0 &&
                        ` and ${report.externalRecipients.length} external address${
                          report.externalRecipients.length === 1 ? '' : 'es'
                        }`}
                      {report.attachPdf && ' · PDF attached'}
                    </p>

                    <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-1.5 p-0">
                      {report.sections.map((section) => (
                        <li
                          key={section}
                          className="font-head rounded-lg border border-accent/35 bg-accent-tint px-2 py-1 text-2xs font-semibold text-accent"
                        >
                          {section}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}

            <p className="mt-3.5 text-xs text-muted">
              §8.3 requires the email body to render the dashboard inline as HTML so it reads
              without logging in. That rendering runs server-side and is out of scope here —
              what you see is the configuration that would drive it.
            </p>
          </>
        )}
      </Panel>
    </>
  )
}
