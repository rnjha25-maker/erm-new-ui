import { useMemo, useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import FormField from '../components/FormField'
import Modal from '../components/Modal'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import StatCard from '../components/StatCard'
import { AlertIcon, BuildingIcon, KeyIcon, PeopleIcon } from '../components/icons'
import { useErm } from '../context/ErmContext'
import { organizationApi, USE_API, ApiError } from '../api'
import {
  PLANS_LABELS,
} from '../lib/options'
import { licenseStatus, seatsForPlan, stateLabel, stateTone } from '../lib/licensing'

/**
 * Super Admin licensing console.
 *
 * One row per tenant (group company) with its plan, seat usage, validity and
 * live status. This is the screen that answers "how many users does each org
 * have, and is their licence still valid" — and it's where a lapsed licence
 * gets renewed, which is the only way to unblock a locked-out tenant.
 *
 * Gated by SYSCFG_VIEW, which only the Super Admin holds, so this never shows
 * for a tenant's own admins.
 */
export default function LicensingView() {
  const { all, renewLicense, can } = useErm()

  const groups = all('groupCompanies')
  const users = all('users')
  const mayRenew = can('HIER_EDIT')

  const rows = useMemo(
    () => groups.map((g) => ({ ...g, status: licenseStatus(g, { users }) })),
    [groups, users],
  )

  const [renewing, setRenewing] = useState(null) // the group being renewed

  const expired = rows.filter((r) => r.status.state === 'expired')
  const expiring = rows.filter((r) => r.status.state === 'expiring')
  const atCap = rows.filter((r) => r.status.atCap)
  const totalSeats = rows.reduce((n, r) => n + (r.status.seatLimit || 0), 0)
  const usedSeats = rows.reduce((n, r) => n + r.status.seatsUsed, 0)

  const columns = [
    { key: 'name', label: 'Tenant' },
    { key: 'plan', label: 'Plan' },
    { key: 'seats', label: 'Seats' },
    { key: 'window', label: 'Validity' },
    { key: 'state', label: 'Status' },
  ]

  function cell(row, column) {
    const s = row.status
    switch (column.key) {
      case 'name':
        return (
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: row.brandColor || 'var(--color-accent)' }}
            />
            <span className="font-head font-semibold">{row.name}</span>
          </span>
        )

      case 'plan':
        return s.plan ? <Badge tone="info">{s.plan}</Badge> : <span className="text-xs text-muted">—</span>

      case 'seats': {
        if (!s.seatLimit) return <span className="text-xs text-muted">no limit</span>
        const pct = Math.min(100, Math.round((s.seatsUsed / s.seatLimit) * 100))
        const tone = s.atCap ? 'bg-warn' : pct >= 80 ? 'bg-accent-2' : 'bg-accent'
        return (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-dim">
              <span className={`block h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
            </span>
            <span className="text-xs font-semibold tabular-nums">
              {s.seatsUsed}/{s.seatLimit}
            </span>
            {s.overSeats > 0 && <Badge tone="warn">+{s.overSeats} over</Badge>}
            {s.atCap && s.overSeats === 0 && <Badge tone="secondary">full</Badge>}
          </span>
        )
      }

      case 'window':
        return s.expiry ? (
          <span className="whitespace-nowrap text-xs">
            <span className="block text-muted">{row.licenseStart || '—'} →</span>
            <span className="block font-semibold">{s.expiry}</span>
          </span>
        ) : (
          <span className="text-xs text-muted">—</span>
        )

      case 'state': {
        const daysText =
          s.state === 'none'
            ? ''
            : s.daysLeft < 0
              ? `${Math.abs(s.daysLeft)}d ago`
              : `${s.daysLeft}d left`
        return (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Badge tone={stateTone(s.state)}>{stateLabel(s.state)}</Badge>
            {daysText && <span className="text-2xs text-muted tabular-nums">{daysText}</span>}
          </span>
        )
      }

      default:
        return row[column.key] ?? '—'
    }
  }

  return (
    <>
      <PageHeading title="Licensing">
        Every tenant's plan, seat usage and licence validity. Renewing a lapsed
        licence here is what lets its users sign back in.
      </PageHeading>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tenants" value={rows.length} tone="accent" Icon={BuildingIcon} index={0} />
        <StatCard
          label="Seats used"
          value={`${usedSeats}/${totalSeats}`}
          tone="info"
          Icon={PeopleIcon}
          index={1}
        />
        <StatCard
          label="Expired"
          value={expired.length}
          tone="warn"
          warn={expired.length > 0}
          Icon={AlertIcon}
          index={2}
        />
        <StatCard
          label="Expiring soon"
          value={expiring.length}
          tone="secondary"
          Icon={KeyIcon}
          index={3}
        />
      </div>

      {(expired.length > 0 || atCap.length > 0) && (
        <div
          role="alert"
          className="border-warn/35 bg-warn-soft text-warn mb-4 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            {expired.length > 0 && (
              <>
                {expired.map((r) => r.name).join(', ')} {expired.length === 1 ? 'has' : 'have'} an
                expired licence — their users are locked out until renewed.
              </>
            )}
            {expired.length > 0 && atCap.length > 0 && ' '}
            {atCap.length > 0 && (
              <>
                {atCap.map((r) => r.name).join(', ')} {atCap.length === 1 ? 'is' : 'are'} at the seat
                cap — no new users can be added.
              </>
            )}
          </span>
        </div>
      )}

      <Panel title="Tenants" hint="plan · seats · validity" index={4} bodyClassName="overflow-x-auto">
        <DataTable
          columns={columns}
          rows={rows}
          cell={cell}
          caption="Licence status by tenant"
          actions={
            mayRenew
              ? (row) => (
                  <Button variant="subtle" size="sm" onClick={() => setRenewing(row)}>
                    {row.status.state === 'expired' ? 'Renew' : 'Manage'}
                  </Button>
                )
              : undefined
          }
        />
      </Panel>

      {renewing && (
        <RenewDialog
          group={renewing}
          onClose={() => setRenewing(null)}
          onRenew={async (patch) => {
            // Call the licence API here (the Super Admin licensing console is
            // the legitimate place to provision / renew a tenant's licence).
            // Update when the tenant already carries a backend licence id,
            // otherwise create one. The local renew keeps the demo UI in sync.
            if (USE_API) {
              const licenseId = renewing.licenseId ?? renewing.licenceId ?? null
              const payload = {
                organizationId: Number(renewing.organizationId ?? renewing.orgId) || undefined,
                planType: patch.plan || undefined,
                startDate: renewing.licenseStart || new Date().toISOString().slice(0, 10),
                endDate: patch.licenseExpiry,
                seatLimit: patch.seatLimit || undefined,
                gracePeriodDays: Number(renewing.gracePeriodDays) || 15,
                autoRenew: Boolean(renewing.autoRenew),
              }
              try {
                if (licenseId) await organizationApi.updateLicense(licenseId, payload)
                else await organizationApi.createLicense(payload)
              } catch (err) {
                // Surface the failure but still apply the local change so the
                // demo console reflects the intended state.
                // eslint-disable-next-line no-console
                console.error('Licence API call failed:', err instanceof ApiError ? err.message : err)
              }
            }
            renewLicense(renewing.id, patch)
            setRenewing(null)
          }}
        />
      )}
    </>
  )
}

/* ----------------------------------------------------------------- renew */

/**
 * Renew or adjust a tenant's licence. Pre-fills from the current values; the
 * expiry defaults forward one year from today for a quick renew, and picking a
 * plan fills in that plan's default seat count.
 */
function RenewDialog({ group, onClose, onRenew }) {
  const oneYearOut = new Date()
  oneYearOut.setFullYear(oneYearOut.getFullYear() + 1)
  const defaultExpiry = oneYearOut.toISOString().slice(0, 10)

  const [plan, setPlan] = useState(group.plan ?? '')
  const [seatLimit, setSeatLimit] = useState(group.seatLimit ?? '')
  const [licenseExpiry, setExpiry] = useState(defaultExpiry)

  function pickPlan(next) {
    setPlan(next)
    // Suggest the plan's default seats, but let the admin override.
    const seats = seatsForPlan(next)
    if (seats) setSeatLimit(seats)
  }

  return (
    <Modal
      open
      title={`Licence — ${group.name}`}
      description="Extend validity and adjust the plan or seat limit."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              onRenew({
                plan: plan || null,
                seatLimit: Number(seatLimit) || 0,
                licenseExpiry,
              })
            }
          >
            Save licence
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="renew-plan"
          label="Plan"
          type="select"
          value={plan}
          onChange={pickPlan}
          options={[{ value: '', label: '— unlicensed —' }, ...PLANS_LABELS.map((p) => ({ value: p, label: p }))]}
        />
        <FormField
          id="renew-seats"
          label="Seat limit"
          type="number"
          value={seatLimit}
          onChange={setSeatLimit}
          field={{ min: 1 }}
          hint={`${group.status.seatsUsed} in use now`}
        />
        <FormField
          id="renew-expiry"
          label="New expiry"
          type="date"
          value={licenseExpiry}
          onChange={setExpiry}
          full
          hint="Defaults to one year from today."
        />
      </div>
    </Modal>
  )
}
