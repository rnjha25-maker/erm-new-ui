import Panel from './Panel'
import StatCard from './StatCard'
import Badge from './Badge'
import { ChartIcon, ClipboardIcon, GaugeIcon, ShieldIcon } from './icons'
import { inherent } from '../lib/risk'

/**
 * "My dashboard" — a personalised, role-aware summary shown at the top of the
 * Risk dashboard. Every user gets a dashboard tailored to their job: the same
 * scope-filtered data, but surfaced as the few numbers that matter to *their*
 * role.
 *
 *   Maker   (Analyst / Manager) → my risks, my open actions
 *   Checker (Head / Approver)   → items waiting for my approval
 *   Monitor (KRI Monitor)       → KRIs and breaches
 *   Reader  (CRO / Executive)   → top-line posture across scope
 *   Auditor                     → recent activity to review
 *   Admin   (Super/Group/Co.)   → configuration + totals
 *
 * All inputs are already scope-filtered by DashboardView, so this component
 * only *presents* — it does no access logic of its own.
 */

/** Group the many role codes into five dashboard "personas". */
function personaFor(roleCode = '') {
  const code = String(roleCode).toUpperCase()
  if (/SUPER_ADMIN|GROUP_ADMIN|COMPANY_ADMIN/.test(code)) return 'admin'
  if (/AUDITOR/.test(code)) return 'auditor'
  if (/KRI_MONITOR/.test(code)) return 'monitor'
  if (/APPROVER|HEAD|CRO|EXECUTIVE|REVIEWER/.test(code)) return 'checker'
  return 'maker' // Risk Manager, Risk Analyst, Custom, fallback
}

const PERSONA_LABEL = {
  admin: 'Administrator view',
  auditor: 'Assurance view',
  monitor: 'KRI monitoring view',
  checker: 'Oversight & approval view',
  maker: 'Risk operator view',
}

export default function MyWorkPanel({
  session,
  risks = [],
  treatments = [],
  kris = [],
  kriReadings = [],
  approvals = [],
  overdue = [],
  maturityOverall = null,
  onNavigate,
}) {
  const user = session?.user ?? {}
  const roleCode = session?.role?.code ?? session?.role?.id ?? ''
  const roleName = session?.role?.name ?? 'User'
  const persona = personaFor(roleCode)

  const firstName = String(user.name ?? 'there').split(' ')[0]

  // ---- shared computations (all already scoped) --------------------------
  const myRisks = risks.filter((r) => r.ownerId === session?.userId)
  const myActions = treatments.filter(
    (t) => t.ownerId === session?.userId && t.status !== 'Completed',
  )
  const criticalHigh = risks.filter((r) => ['Critical', 'High'].includes(inherent(r).band)).length
  const pendingApprovals = approvals.filter((a) => a.status === 'Pending' || a.status === 'Overdue').length
  const breachedKris = kris.filter((k) => {
    const latest = kriReadings
      .filter((rd) => rd.kriId === k.id)
      .sort((a, b) => String(b.period).localeCompare(String(a.period)))[0]
    if (!latest) return false
    return Number(latest.actual) >= Number(k.redThreshold ?? k.amberThreshold ?? Infinity)
  }).length

  // ---- per-persona stat sets ---------------------------------------------
  let stats = []
  let hint = ''

  if (persona === 'maker') {
    hint = 'Your risks and the actions assigned to you'
    stats = [
      { label: 'My risks', value: myRisks.length, Icon: ShieldIcon, tone: 'accent', to: 'data-entry' },
      { label: 'My open actions', value: myActions.length, Icon: ClipboardIcon, tone: myActions.length ? 'secondary' : 'accent', to: 'data-entry' },
      { label: 'Critical / High in my scope', value: criticalHigh, Icon: GaugeIcon, tone: criticalHigh ? 'warn' : 'accent' },
      { label: 'Total risks in scope', value: risks.length, Icon: ChartIcon, tone: 'info' },
    ]
  } else if (persona === 'checker') {
    hint = 'Items waiting on your review and approval'
    stats = [
      { label: 'Pending my approval', value: pendingApprovals, Icon: ClipboardIcon, tone: pendingApprovals ? 'warn' : 'accent', to: 'approvals' },
      { label: 'Overdue items', value: overdue.length, Icon: GaugeIcon, tone: overdue.length ? 'secondary' : 'accent' },
      { label: 'Critical / High risks', value: criticalHigh, Icon: ShieldIcon, tone: criticalHigh ? 'warn' : 'accent' },
      { label: 'Total risks in scope', value: risks.length, Icon: ChartIcon, tone: 'info' },
    ]
  } else if (persona === 'monitor') {
    hint = 'Key risk indicators and threshold breaches'
    stats = [
      { label: 'KRIs tracked', value: kris.length, Icon: GaugeIcon, tone: 'info', to: 'kriReadings' },
      { label: 'Breached (Red)', value: breachedKris, Icon: ShieldIcon, tone: breachedKris ? 'warn' : 'accent' },
      { label: 'Risks in scope', value: risks.length, Icon: ChartIcon, tone: 'info' },
      { label: 'Critical / High', value: criticalHigh, Icon: ClipboardIcon, tone: criticalHigh ? 'secondary' : 'accent' },
    ]
  } else if (persona === 'auditor') {
    hint = 'Activity and posture to review — read only'
    stats = [
      { label: 'Risks in scope', value: risks.length, Icon: ShieldIcon, tone: 'info' },
      { label: 'Treatments logged', value: treatments.length, Icon: ClipboardIcon, tone: 'info' },
      { label: 'Critical / High', value: criticalHigh, Icon: GaugeIcon, tone: criticalHigh ? 'secondary' : 'accent' },
      { label: 'Audit trail', value: 'View', Icon: ChartIcon, tone: 'accent', to: 'audit' },
    ]
  } else {
    // admin
    hint = 'Programme posture and configuration'
    stats = [
      { label: 'Risks in scope', value: risks.length, Icon: ShieldIcon, tone: 'info' },
      { label: 'Critical / High', value: criticalHigh, Icon: GaugeIcon, tone: criticalHigh ? 'warn' : 'accent' },
      { label: 'Maturity level', value: maturityOverall?.level ?? '—', Icon: ClipboardIcon, tone: 'accent' },
      { label: 'Configure categories', value: 'Open', Icon: ChartIcon, tone: 'accent', to: 'category-management' },
    ]
  }

  return (
    <Panel
      title={`Welcome, ${firstName}`}
      hint={hint}
      index={0}
      action={<Badge tone="accent">{PERSONA_LABEL[persona]}</Badge>}
    >
      <div className="mb-3 text-xs text-muted">
        Signed in as <span className="font-semibold text-ink">{roleName}</span> ·
        scope <span className="font-semibold text-ink">{session?.scope?.label ?? '—'}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            Icon={s.Icon}
            tone={s.tone}
            onClick={s.to && onNavigate ? () => onNavigate(s.to) : undefined}
          />
        ))}
      </div>
    </Panel>
  )
}
