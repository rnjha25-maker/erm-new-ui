import { useMemo } from 'react'
import { useErm } from '../context/ErmContext'
import { accessKpis } from '../lib/governance'
import HorizontalBars from './HorizontalBars'
import StatCard from './StatCard'
import { PeopleIcon, ShieldIcon, ClockIcon, KeyIcon } from './icons'

/**
 * Access governance KPIs — the RRAM framework's G17 "Access KPIs" MI pack
 * (ERM_Role_Rights_Access_Matrix.xlsx), drawn from real data.
 *
 * Everything here comes from lib/governance.accessKpis() over the live db, so
 * the numbers always match the users, roles and assignments actually present:
 *   • users by privilege tier (0 highest → 5 read-only/external)
 *   • multi-role users, overdue access reviews, SoD exceptions, expiring grants
 *   • rights held per role (how much each role can do across all modules)
 */

/** Tier 0 is the most privileged, so it gets the warning wash; 5 the calmest. */
const TIER_TONE = {
  0: 'warn',
  1: 'secondary',
  2: 'accent',
  3: 'info',
  4: 'info',
  5: 'neutral',
}

const TIER_LABEL = {
  0: 'Tier 0 · Platform',
  1: 'Tier 1 · Oversight',
  2: 'Tier 2 · Risk operator',
  3: 'Tier 3 · Contributor',
  4: 'Tier 4 · Assurance',
  5: 'Tier 5 · Read-only',
}

export default function AccessGovernance() {
  const { db } = useErm()

  const { kpis, tierBars, rightsBars } = useMemo(() => {
    const kpis = accessKpis(db)

    const tierBars = Object.entries(kpis.byTier)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([tier, value]) => ({
        label: TIER_LABEL[tier] ?? `Tier ${tier}`,
        value,
        tone: TIER_TONE[tier] ?? 'accent',
      }))

    // Rights held per role, as a share of the whole catalogue — how powerful
    // each role is. Sorted widest-first.
    const total = (db.permissions ?? []).length || 1
    const rightsBars = (db.roles ?? [])
      .map((r) => ({
        label: r.name,
        value: r.permissions?.length ?? 0,
        tone: TIER_TONE[r.rram?.tier] ?? 'accent',
        pct: Math.round(((r.permissions?.length ?? 0) / total) * 100),
      }))
      .sort((a, b) => b.value - a.value)

    return { kpis, tierBars, rightsBars }
  }, [db])

  return (
    <div className="grid gap-4">
      {/* KPI tiles — the headline governance numbers. */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          value={kpis.totalUsers}
          label="Users under management"
          tone="accent"
          Icon={PeopleIcon}
          index={0}
        />
        <StatCard
          value={kpis.multiRoleCount}
          label="Multi-role users"
          tone="info"
          Icon={KeyIcon}
          index={1}
        />
        <StatCard
          value={kpis.overdueReviewCount}
          label="Overdue access reviews"
          tone="warn"
          warn={kpis.overdueReviewCount > 0}
          Icon={ClockIcon}
          index={2}
        />
        <StatCard
          value={kpis.sodExceptionCount}
          label="Segregation-of-duty exceptions"
          tone="secondary"
          warn={kpis.sodExceptionCount > 0}
          Icon={ShieldIcon}
          index={3}
        />
      </div>

      {/* Users by privilege tier. */}
      <div>
        <p className="font-head mb-2 text-2xs tracking-wide text-muted uppercase">
          Users by privilege tier (RRAM Role Master)
        </p>
        <HorizontalBars data={tierBars} unit="users" />
      </div>

      {/* Rights held per role, across the full module catalogue. */}
      <div>
        <p className="font-head mb-2 text-2xs tracking-wide text-muted uppercase">
          Rights held per role · {(db.permissions ?? []).length} in the catalogue
        </p>
        <HorizontalBars data={rightsBars} unit="rights" />
      </div>
    </div>
  )
}
