import { useMemo, useState } from 'react'
import Badge, { categoryTone, statusTone } from '../components/Badge'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import ModuleForm from '../components/ModuleForm'
import { persistToSeed } from '../lib/seedPersist'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { AlertIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import { licenseStatus, stateLabel, stateTone } from '../lib/licensing'
import { MATURITY_DIMENSIONS, scaleValue } from '../lib/options'
import {
  BANDS,
  controlEffectiveness,
  inherent,
  kriStatus,
  kriVariance,
  maturityScore,
  readingsFor,
  residual,
} from '../lib/risk'
import { filterByText } from '../lib/search'

/**
 * One screen for every module in the registry.
 *
 * Rows come back already narrowed to the session's scope, and each action is
 * gated on the module's own permission codes — so the same component renders
 * a full management screen for a System Admin and a read-only list for an
 * Auditor without either case being special.
 */
export default function ModuleView({ module, query = '' }) {
  const { rows, can, label, all, lookup, create, update, remove, deleteBlocked, deleteImpact } =
    useErm()

  const [editing, setEditing] = useState(null) // { record } | { record: null } | null
  const [deleting, setDeleting] = useState(null)

  const scopedRows = rows(module)
  const visible = useMemo(
    () => filterByText(scopedRows, query, module.searchKeys),
    [scopedRows, query, module.searchKeys],
  )

  const mayCreate = can(module.permissions.create)
  const mayEdit = can(module.permissions.edit)
  const mayDelete = can(module.permissions.delete)

  const [formError, setFormError] = useState(null)

  function handleSubmit(values) {
    if (editing?.record) {
      update(module, editing.record.id, values)
      persistToSeed(module.collection, { ...editing.record, ...values })
    } else {
      // create() returns an { error } object when a guard (e.g. the licence
      // seat cap) refuses, rather than throwing — surface it and keep the
      // form open so the user can see why nothing was created.
      const result = create(module, values)
      if (result && result.error) {
        setFormError(result.error)
        return
      }
      // Persist the new record to seed.json (dev only).
      if (result && result.id) persistToSeed(module.collection, result)
    }
    setFormError(null)
    setEditing(null)
  }

  function handleDelete() {
    remove(module, deleting.id)
    setDeleting(null)
  }

  /** Formats one cell. Column `type` decides; relations resolve through the db. */
  function cell(row, column) {
    switch (column.type) {
      case 'primary':
        return <span className="font-head text-base font-semibold">{row[column.key]}</span>

      case 'code':
        return (
          <code className="font-head rounded-sm bg-ink-faint px-1.5 py-0.5 text-2xs font-semibold whitespace-nowrap">
            {row[column.key]}
          </code>
        )

      case 'muted':
        return <span className="text-xs text-muted">{row[column.key] || '—'}</span>

      case 'status':
        return <Badge tone={statusTone(row[column.key])}>{row[column.key]}</Badge>

      case 'tag':
        return <Badge tone={categoryTone(row[column.key])}>{row[column.key]}</Badge>

      case 'relation':
        return <span className="whitespace-nowrap">{label(column.relation, row[column.key])}</span>

      case 'rights': {
        const grants = row.grants?.length ?? 0
        const denies = row.denies?.length ?? 0

        if (grants === 0 && denies === 0) return <span className="text-xs text-muted">—</span>

        return (
          <span className="flex flex-wrap items-center gap-1">
            {grants > 0 && <Badge tone="accent">+{grants} granted</Badge>}
            {denies > 0 && <Badge tone="warn">−{denies} denied</Badge>}
          </span>
        )
      }

      case 'severity': {
        const { score, band, tone } = inherent(row)
        if (!score) return <span className="text-xs text-muted">Unscored</span>

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{score}</span>
            <Badge tone={tone}>{band}</Badge>
          </span>
        )
      }

      case 'residual': {
        const { score } = residual(row)
        if (!score) return <span className="text-xs text-muted">—</span>

        const delta = inherent(row).score - score

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{score}</span>
            {delta > 0 && <span className="text-xs font-semibold text-accent">−{delta}</span>}
          </span>
        )
      }

      /* ---------------------------------------- BRD auto-calculated cells */

      /** §5.2.1 / §5.5 — a bare 1–25 score with its rating band. */
      case 'scoreBand': {
        const score = Number(row[column.key]) || 0
        if (!score) return <span className="text-xs text-muted">—</span>

        const band = BANDS.find((b) => score >= b.min) ?? BANDS.at(-1)
        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{score}</span>
            <Badge tone={band.tone}>{band.name}</Badge>
          </span>
        )
      }

      /** §5.3.2 — one leg of the 1–5 effectiveness scale. */
      case 'scale5': {
        const n = scaleValue(row[column.key])
        if (!n) return <span className="text-xs text-muted">—</span>

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{n}</span>
            <span aria-hidden="true" className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((step) => (
                <span
                  key={step}
                  className={`h-3 w-1 rounded-full ${step <= n ? 'bg-accent' : 'bg-ink-dim'}`}
                />
              ))}
            </span>
          </span>
        )
      }

      /** §5.3.2 Control Effectiveness Rating. */
      case 'effectiveness': {
        const { display, rating, tone } = controlEffectiveness(row)
        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{display}</span>
            <Badge tone={tone}>{rating}</Badge>
          </span>
        )
      }

      /** §5.4 Progress (%) — slider value as a bar. */
      case 'progress': {
        const pct = Math.max(0, Math.min(100, Number(row[column.key]) || 0))
        return (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-dim"
            >
              <span
                className={`block h-full rounded-full ${pct === 100 ? 'bg-accent' : 'bg-accent-2'}`}
                style={{ width: `${pct}%` }}
              />
            </span>
            <span className="text-xs font-semibold tabular-nums">{pct}%</span>
          </span>
        )
      }

      /** §5.5 Change in Risk Level, §5.6.2 Trend Direction. */
      case 'trend': {
        const value = row[column.key]
        if (!value) return <span className="text-xs text-muted">—</span>

        const tone =
          value === 'Increased' || value === 'Deteriorating'
            ? 'warn'
            : value === 'Decreased' || value === 'Improving'
              ? 'accent'
              : 'info'

        return <Badge tone={tone}>{value}</Badge>
      }

      /** §5.6.2 Status (Auto-classified) — Green / Amber / Red. */
      case 'trafficLight': {
        const kri = lookup('kris', row.kriId)
        const { status, tone } = kriStatus(kri, row.actual)

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden="true"
              className={`size-2.5 shrink-0 rounded-full ${
                tone === 'warn' ? 'bg-warn' : tone === 'secondary' ? 'bg-accent-2' : tone === 'accent' ? 'bg-accent' : 'bg-ink-dim'
              }`}
            />
            <Badge tone={tone}>{status}</Badge>
          </span>
        )
      }

      /** §5.6.2 Variance from Previous Period. */
      case 'variance': {
        const history = readingsFor(all('kriReadings'), row.kriId)
        const index = history.findIndex((r) => r.id === row.id)
        const previous = index >= 0 ? history[index + 1] : null
        const variance = kriVariance(row.actual, previous?.actual)

        if (!variance) return <span className="text-xs text-muted">—</span>

        return (
          <span
            className={`text-xs font-semibold tabular-nums ${
              variance.absolute >= 0 ? 'text-ink' : 'text-ink'
            }`}
          >
            {variance.display}
          </span>
        )
      }

      /** §5.6.1 the three thresholds, as a single compact cell. */
      case 'thresholds':
        return (
          <span className="flex items-center gap-1 whitespace-nowrap font-head text-2xs font-semibold tabular-nums">
            <span className="rounded-sm bg-accent-tint px-1.5 py-0.5 text-accent">
              {row.greenThreshold ?? '—'}
            </span>
            <span className="rounded-sm bg-accent-2-soft px-1.5 py-0.5">
              {row.amberThreshold ?? '—'}
            </span>
            <span className="rounded-sm bg-warn-soft px-1.5 py-0.5">
              {row.redThreshold ?? '—'}
            </span>
          </span>
        )

      /** §5.7 Overall Maturity Score + Maturity Level. */
      case 'maturity': {
        const { display, level, tone } = maturityScore(row, MATURITY_DIMENSIONS)
        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-head text-base font-bold tabular-nums">{display}</span>
            <Badge tone={tone}>{level}</Badge>
          </span>
        )
      }

      /** §6.1 Approval Stages — how many, and who the first approver is. */
      case 'stages': {
        const stages = row.stages ?? []
        if (stages.length === 0) return <span className="text-xs text-muted">none</span>

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Badge tone="info">{stages.length} stage{stages.length === 1 ? '' : 's'}</Badge>
            <span className="truncate text-xs text-muted">{stages[0]?.name}</span>
          </span>
        )
      }

      /** §6.1 the summed stage deadlines, as the workflow's end-to-end SLA. */
      case 'sla': {
        const total = (row.stages ?? []).reduce(
          (sum, stage) => sum + (Number(stage.deadlineDays) || 0),
          0,
        )
        if (!total) return <span className="text-xs text-muted">—</span>

        return (
          <span className="text-xs font-semibold tabular-nums">
            {total} working day{total === 1 ? '' : 's'}
          </span>
        )
      }

      case 'toggle':
        return row[column.key] ? (
          <Badge tone="accent">On</Badge>
        ) : (
          <span className="text-xs text-muted">Off</span>
        )

      /** Licence status — a badge plus days-to-expiry, from the live status. */
      case 'license': {
        const status = licenseStatus(row, { users: all('users') })
        if (status.state === 'none') return <span className="text-2xs text-muted">unlicensed</span>

        const daysText =
          status.daysLeft < 0
            ? `${Math.abs(status.daysLeft)}d ago`
            : `${status.daysLeft}d left`

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Badge tone={stateTone(status.state)}>{stateLabel(status.state)}</Badge>
            <span className="text-2xs text-muted tabular-nums">{daysText}</span>
          </span>
        )
      }

      /** §3.2.1 brand colour — the swatch plus its hex, or an inherit note. */
      case 'swatch': {
        const hex = row[column.key]
        if (!hex) return <span className="text-2xs text-muted">inherits</span>

        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="size-4 shrink-0 rounded-full border border-line-strong"
              style={{ backgroundColor: hex }}
            />
            <code className="text-2xs text-muted">{hex}</code>
          </span>
        )
      }

      case 'count': {
        const list = row[column.key]
        const n = Array.isArray(list) ? list.length : 0
        return n === 0 ? (
          <span className="text-xs text-muted">none</span>
        ) : (
          <Badge tone="info">{n}</Badge>
        )
      }

      case 'number': {
        const value = row[column.key]
        return value === '' || value === undefined || value === null ? (
          <span className="text-xs text-muted">—</span>
        ) : (
          <span className="font-head text-base font-semibold tabular-nums">{value}</span>
        )
      }

      default:
        return row[column.key] || <span className="text-muted">—</span>
    }
  }

  const blocked = deleting ? deleteBlocked(module, deleting.id) : null
  const nameOf = (row) => row?.name ?? row?.title ?? row?.code ?? row?.id

  return (
    <>
      <PageHeading title={module.plural}>{module.subtitle}</PageHeading>

      <ScopeBanner module={module} />

      <Panel
        title={`All ${module.plural.toLowerCase()}`}
        hint={query ? `Filtered by “${query}”` : undefined}
        bodyClassName="overflow-x-auto"
        index={1}
        action={
          mayCreate && (
            <Button variant="primary" Icon={PlusIcon} onClick={() => setEditing({ record: null })}>
              New {module.singular.toLowerCase()}
            </Button>
          )
        }
      >
        <DataTable
          columns={module.columns}
          rows={visible}
          cell={cell}
          caption={`${module.plural} visible within your scope`}
          empty={
            scopedRows.length === 0
              ? `No ${module.plural.toLowerCase()} inside your scope yet.`
              : `No ${module.plural.toLowerCase()} match that search.`
          }
          actions={
            mayEdit || mayDelete
              ? (row) => (
                  <>
                    {mayEdit && (
                      <Button
                        variant="subtle"
                        size="icon"
                        aria-label={`Edit ${nameOf(row)}`}
                        onClick={() => setEditing({ record: row })}
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                    )}

                    {mayDelete && (
                      <Button
                        variant="subtle"
                        size="icon"
                        aria-label={`Delete ${nameOf(row)}`}
                        onClick={() => setDeleting(row)}
                        className="hover:text-warn"
                      >
                        <TrashIcon className="size-3.5" />
                      </Button>
                    )}
                  </>
                )
              : undefined
          }
        />
      </Panel>

      <Modal
        wide
        open={editing !== null}
        title={editing?.record ? `Edit ${module.singular.toLowerCase()}` : `New ${module.singular.toLowerCase()}`}
        description={module.subtitle}
        onClose={() => {
          setFormError(null)
          setEditing(null)
        }}
      >
        {editing !== null && (
          <>
            {formError && (
              <div
                role="alert"
                className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm"
              >
                <AlertIcon className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <ModuleForm
              module={module}
              record={editing.record}
              onSubmit={handleSubmit}
              onCancel={() => {
                setFormError(null)
                setEditing(null)
              }}
            />
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete this ${module.singular.toLowerCase()}?`}
        name={nameOf(deleting)}
        blocked={blocked}
        impact={deleting && !blocked ? deleteImpact(module, deleting.id) : []}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </>
  )
}
