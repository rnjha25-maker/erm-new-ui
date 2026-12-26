import { useMemo } from 'react'
import DataTable from '../components/DataTable'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { useErm } from '../context/ErmContext'
import { filterByText } from '../lib/search'

const COLUMNS = [
  { key: 'at', label: 'When' },
  { key: 'actor', label: 'Actor' },
  { key: 'action', label: 'Action' },
  { key: 'entity', label: 'Record' },
  { key: 'detail', label: 'Detail' },
]

/**
 * Audit log.
 *
 * Entries are appended by the context on every mutation, so anything done in
 * the demo shows up here alongside the seeded history.
 */
export default function AuditView({ query = '' }) {
  const { db } = useErm()

  const entries = useMemo(
    () => filterByText(db.auditLog, query, ['actor', 'action', 'entity', 'detail']),
    [db.auditLog, query],
  )

  function cell(row, column) {
    switch (column.key) {
      case 'at':
        return <span className="text-xs text-muted whitespace-nowrap tabular-nums">{row.at}</span>

      case 'actor':
        return <span className="font-head text-base font-semibold whitespace-nowrap">{row.actor}</span>

      case 'action':
        return (
          <code className="font-head rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs font-semibold whitespace-nowrap">
            {row.action}
          </code>
        )

      case 'entity':
        return <span className="whitespace-nowrap">{row.entity}</span>

      default:
        return <span className="text-xs text-muted">{row.detail}</span>
    }
  }

  return (
    <>
      <PageHeading title="Audit log">
        Every change made in this session, newest first, plus the seeded history.
      </PageHeading>

      <ScopeBanner />

      <Panel
        title="Activity"
        hint={`${entries.length} of ${db.auditLog.length} entries`}
        bodyClassName="overflow-x-auto"
        index={1}
      >
        <DataTable
          columns={COLUMNS}
          rows={entries}
          cell={cell}
          caption="Audit trail of changes to the demo database"
          empty="No audit entries match that search."
        />
      </Panel>
    </>
  )
}
