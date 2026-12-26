import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import SegmentedToggle from '../components/SegmentedToggle'
import { useErm } from '../context/ErmContext'
import { LIFECYCLE_MODULES, HIERARCHY_MODULES } from '../lib/modules'
import { inherent, residual } from '../lib/risk'

/**
 * BRD §7 "Reports & Export" and §10.1 "Data Export".
 *
 * Any collection the session can view is exportable as CSV, generated in the
 * browser from the already scope-narrowed rows — so an export can never
 * contain more than the screen it came from. §10.1 requires exports to be
 * logged in the audit trail, which they are.
 *
 * CSV only. §10.1 also names Excel and PDF; both need a server-side renderer
 * (§9.1 specifies Puppeteer or WeasyPrint) and are not available here.
 */

const GROUPS = [
  { id: 'lifecycle', label: 'ERM lifecycle' },
  { id: 'hierarchy', label: 'Org hierarchy' },
]

export default function ReportsView() {
  const { rows, can, all, label, record } = useErm()

  const [group, setGroup] = useState('lifecycle')
  const [exported, setExported] = useState(null)

  const modules = group === 'lifecycle' ? LIFECYCLE_MODULES : HIERARCHY_MODULES

  /** Only modules the session holds a View right on can be exported. */
  const available = useMemo(
    () => modules.filter((mod) => can(mod.permissions.view)),
    [modules, can],
  )

  function exportCsv(mod) {
    const data = rows(mod)
    const columns = mod.columns.map((c) => c.key)

    const header = mod.columns.map((c) => c.label)
    const body = data.map((row) =>
      columns.map((key) => {
        const column = mod.columns.find((c) => c.key === key)
        let value = row[key]

        // Resolve relations to their display name, so the export is readable
        // rather than a sheet of internal ids.
        if (column?.type === 'relation') value = label(column.relation, row[key])
        if (column?.type === 'severity') value = inherent(row).score
        if (column?.type === 'residual') value = residual(row).score
        if (Array.isArray(value)) value = value.join('; ')

        return value ?? ''
      }),
    )

    const csv = [header, ...body]
      .map((line) => line.map(csvCell).join(','))
      .join('\r\n')

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `komorebi-${mod.id}-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)

    // §10.1 — "exports are logged in audit trail".
    record('REPORT_CREATE', `${mod.plural} export`, `${data.length} rows exported as CSV`)
    setExported({ id: mod.id, count: data.length })
  }

  return (
    <>
      <PageHeading title="Reports & export">
        Export any module you can view. Rows are already narrowed to your scope, so an export
        can never contain more than the screen it came from.
      </PageHeading>

      <ScopeBanner />

      <Panel
        title="Available exports"
        hint="BRD §7 · §10.1 — CSV, logged to the audit trail"
        index={1}
        bodyClassName="overflow-x-auto"
        action={<SegmentedToggle options={GROUPS} value={group} onChange={setGroup} label="Module group" />}
      >
        {available.length === 0 ? (
          <EmptyState>
            Your role has no View right on any module in this group, so there is nothing to
            export.
          </EmptyState>
        ) : (
          <DataTable
            columns={[
              { key: 'plural', label: 'Module' },
              { key: 'page', label: 'BRD page' },
              { key: 'count', label: 'Rows in scope' },
              { key: 'columns', label: 'Columns' },
            ]}
            rows={available.map((mod) => ({ ...mod, count: rows(mod).length }))}
            caption="Modules available for export"
            cell={(row, column) => {
              if (column.key === 'plural')
                return <span className="font-head text-base font-semibold">{row.plural}</span>
              if (column.key === 'page') return <Badge tone="info">{row.page}</Badge>
              if (column.key === 'count')
                return (
                  <span className="font-head text-base font-bold tabular-nums">{row.count}</span>
                )
              return <span className="text-xs text-muted">{row.columns.length}</span>
            }}
            actions={(row) => (
              <Button
                variant="subtle"
                size="sm"
                disabled={row.count === 0}
                onClick={() => exportCsv(row)}
              >
                {exported?.id === row.id ? `Exported ${exported.count}` : 'Export CSV'}
              </Button>
            )}
          />
        )}
      </Panel>

      <Panel title="Not in this build" hint="needs a server-side renderer" index={2} className="mt-4">
        <ul className="m-0 grid list-none gap-1.5 p-0 text-xs text-muted sm:grid-cols-2">
          {[
            'Excel (.xlsx) and PDF export — §10.1',
            'Scheduled background export with email delivery — §9.3',
            'Bulk data import from structured Excel templates — §10.1',
            'Full-text search across records and documents — §9.1 Elasticsearch',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink-dim" />
              {item}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}

/** RFC 4180 quoting — a comma, quote or newline forces quoting. */
function csvCell(value) {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
