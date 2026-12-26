import { useMemo, useState } from 'react'
import { useErm } from '../context/ErmContext'
import { authApi, USE_API, ApiError, getToken, getCurrentUser } from '../api'
import { SCOPE, buildSession, superAdminUserId } from '../lib/access'
import { isSuperAdminUser } from '../lib/profile'
import { LEVELS } from '../lib/hierarchy'
import { stagger } from '../lib/motion'
import Badge from './Badge'
import BrandLogo from './BrandLogo'
import ThemePicker from './ThemePicker'
import {
  BranchIcon,
  BuildingIcon,
  CompanyIcon,
  DepartmentIcon,
  GridIcon,
  LayersIcon,
  VerticalIcon,
} from './icons'

/**
 * A single role-identifying string from a live `currentUser` payload, used to
 * map a scoped admin onto the right seed-session tier at sign-in. Checks the
 * common top-level fields and the first role row.
 */
function liveRoleHint(currentUser) {
  if (!currentUser) return ''
  const first = Array.isArray(currentUser.roles) ? currentUser.roles[0] : null
  const candidates = [
    currentUser.roleTypeCode,
    currentUser.roleCode,
    currentUser.roleName,
    currentUser.role,
    currentUser.userType,
    currentUser.type,
    first?.roleTypeCode,
    first?.code,
    first?.name,
    first?.roleName,
    first?.roleCode,
  ]
  return candidates.find((v) => typeof v === 'string' && v.trim()) ?? ''
}

const SCOPE_ICON = {
  [SCOPE.ALL]: GridIcon,
  [SCOPE.GROUP]: BuildingIcon,
  [SCOPE.COMPANY]: CompanyIcon,
  [SCOPE.LOCATION]: BranchIcon,
  [SCOPE.DEPARTMENT]: DepartmentIcon,
  [SCOPE.SEGMENT]: LayersIcon,
  [SCOPE.VERTICAL]: VerticalIcon,
}

/** Icon per §3.1 level, keyed by the `icon` field on lib/hierarchy.js LEVELS. */
const LEVEL_ICON = {
  building: BuildingIcon,
  company: CompanyIcon,
  branch: BranchIcon,
  department: DepartmentIcon,
  layers: LayersIcon,
  vertical: VerticalIcon,
}




/**
 * Sign-in.
 *
 * Two even halves: the brand panel on the left, the console preview holding
 * the actual form on the right. Both follow the active theme, so the first
 * thing you see is already the palette you'll be working in.
 *
 * The quick-pick list is the point of the demo: the same build renders a
 * different product depending on which admin level signs in, and switching
 * between them should take one click rather than a credential.
 *
 * The email field still works — it resolves against the users collection —
 * so the flow reads like a real login rather than a role switcher.
 */
export default function LoginCard({ theme, onThemeChange }) {
  const { db, signIn } = useErm()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Two-step live sign-in: 'credentials' → (OTP sent) → 'otp' → verified.
  const [step, setStep] = useState('credentials')
  const [otp, setOtp] = useState('')

  /** One representative account per admin level, in hierarchy order. */
  const featured = useMemo(() => {
    const pick = (code) => {
      const role = db.roles.find((r) => r.code === code)
      const user = db.users.find((u) => u.roleId === role?.id && u.status === 'Active')
      return user && role ? { user, role } : null
    }

    return [
      pick('SUPER_ADMIN'),
      pick('GROUP_ADMIN'),
      pick('COMPANY_ADMIN'),
      pick('RISK_MANAGER'),
      pick('DEPT_HEAD'),
      pick('RISK_ANALYST'),
    ].filter(Boolean)
  }, [db.roles, db.users])

  const others = useMemo(
    () =>
      db.users
        .filter((user) => !featured.some((f) => f.user.id === user.id))
        .map((user) => ({ user, role: db.roles.find((r) => r.id === user.roleId) })),
    [db.users, db.roles, featured],
  )

  function enter(userId) {
    // Let the card settle out before the console mounts.
    setLeaving(true)
    window.setTimeout(() => signIn(userId), 220)
  }

  /** Step two: verify the OTP, then mount the console on success. */
  async function handleVerifyOtp(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await authApi.verifyOtp({ email, otp })
      if (!getToken()) {
        throw new ApiError('Verification did not return a session. Please try again.')
      }
      enter(landingUserId(email))
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not verify that code. Please try again.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  /** Resend by re-running the login step (backend re-sends an OTP). */
  async function handleResendOtp() {
    setError('')
    setSubmitting(true)
    try {
      await authApi.login(email, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the code.')
    } finally {
      setSubmitting(false)
    }
  }

  /** Go back to the email/password step. */
  function backToCredentials() {
    setStep('credentials')
    setOtp('')
    setError('')
  }

  /** Find the seed user that matches an email (used to mount the console). */
  function seedUserByEmail(value) {
    return db.users.find(
      (user) => user.email.toLowerCase() === value.trim().toLowerCase(),
    )
  }

  /**
   * Which seed user to mount the console as after a live sign-in.
   *
   * The backend's Super Admin carries no tenant and no role rows (an empty /
   * blank `roles` payload), so there's nothing to build a session from
   * directly. When the stored `currentUser` reads as a Super Admin, land on
   * the seed Super Admin user — that gives the SUPER_ADMIN session, which the
   * §4.4 matrix already grants full access across org hierarchy, user & role
   * management, companies, branches, departments, segments and verticals, plus
   * their own dashboard.
   *
   * Otherwise fall back to the account that matches the signed-in email, then
   * to the first seed user, exactly as before.
   */
  function landingUserId(value) {
    const current = getCurrentUser()

    // Platform Super Admin → the seed Super Admin user.
    if (isSuperAdminUser(current)) {
      const superId = superAdminUserId(db)
      if (superId) return superId
    }

    // Otherwise prefer the seed account that matches the signed-in email.
    const byEmail = seedUserByEmail(value)
    if (byEmail) return byEmail.id

    // No email match: mount a seed user whose ROLE TIER matches the live role,
    // so a scoped admin lands on a scoped session — NOT on usr-root (the seed
    // Super Admin), which was the old `db.users[0]` fallback and is what made
    // an Org Admin see the Super Admin console.
    const userByRoleCode = (code) => {
      const role = db.roles.find((r) => r.code === code)
      return db.users.find((u) => u.roleId === role?.id && u.status === 'Active')?.id ?? null
    }

    const hint = liveRoleHint(current)
    const mapped =
      /(group|org|organization|tenant)[_\s-]?admin/i.test(hint) ? userByRoleCode('GROUP_ADMIN') :
      /company[_\s-]?admin/i.test(hint) ? userByRoleCode('COMPANY_ADMIN') :
      null

    // Final fallback: a non-Super-Admin seed account (never usr-root).
    const fallback =
      mapped ??
      userByRoleCode('GROUP_ADMIN') ??
      db.users.find((u) => u.roleId !== 'role-super-admin' && u.status === 'Active')?.id ??
      db.users[0]?.id
    return fallback
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    // Live mode: authenticate against the real backend. On success the bearer
    // token is stored by authApi.login; we then mount the console for the
    // matching account. (Session data is still seed-backed for now — wiring
    // the live session is the next migration step.)
    if (USE_API) {
      setSubmitting(true)
      try {
        const data = await authApi.login(email, password)
        // If the backend already returned a token, there's no OTP step —
        // go straight in. Otherwise move to the OTP screen to complete login.
        if (getToken()) {
          enter(landingUserId(email))
        } else {
          // Credentials accepted; an OTP has been sent. Advance to step two.
          setStep('otp')
        }
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Sign-in failed. Check your connection and try again.'
        setError(msg)
      } finally {
        setSubmitting(false)
      }
      return
    }

    // --- the OTP branch and its helpers live below (handleVerifyOtp) ---

    // Demo mode: resolve the email against the local users collection.
    const match = seedUserByEmail(email)

    if (!match) {
      setError('No account with that email. Pick one of the demo accounts below.')
      return
    }

    if (match.status !== 'Active') {
      setError(`${match.name}'s account is ${match.status.toLowerCase()}.`)
      return
    }

    enter(match.id)
  }

  /**
   * Where a demo account actually lands.
   *
   * Resolved by building the real session rather than re-deriving it here —
   * the role's scope is only a ceiling, and buildSession walks up the §4.3
   * chain when an assignment is missing. Duplicating that logic is how the
   * card ends up promising a department scope to someone with no department.
   */
  function scopeOf(user) {
    const session = buildSession(db, user.id)
    return session ? session.scope.label : '—'
  }

  return (
    /* Even halves on desktop, each owning its own scroll so the brand panel
       stays put while the account list scrolls on a short viewport. Below
       `md` it stacks and the page scrolls as one. */
    <div className="flex min-h-dvh flex-col md:h-dvh md:flex-row md:overflow-hidden">
      {/* The hairline is what makes the halves read as two panels. In the
          light themes the panel and the canvas sit close in tone — measured,
          no panel value separates them while still clearing 3:1 behind the
          wordmark — so the division is drawn rather than implied. */}
      <aside className="bg-brand-panel flex w-full shrink-0 flex-col justify-center gap-7 border-line-strong px-10 py-16 text-ink max-md:gap-5 max-md:border-b max-md:px-6 max-md:py-10 md:w-1/2 md:overflow-y-auto md:border-r lg:px-14">
        <BrandLogo size="hero" wordClassName="text-wordmark" />

        <p className="max-w-100 text-2xl font-semibold max-md:text-xl">
          Enterprise risk, organized by who owns it.
        </p>

        <p className="max-w-110 text-base text-muted">
          Identify, assess, treat and monitor risk across a six-level organizational
          hierarchy. Role, scope and page permission decide what each person sees — a
          department never reads another department's register.
        </p>

        {/* The §3.1 containment chain, which is the thing the product is
            actually built around. Reads as a feature list and stays true to
            the model, unlike the §4.3 scope labels that were here before —
            those are written from a role's point of view ("Their company")
            and only make sense inside the roles table. */}
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {LEVELS.map((level) => {
            const Icon = LEVEL_ICON[level.icon] ?? GridIcon

            return (
              <li
                key={level.id}
                className="flex items-center gap-2 rounded-xl border border-line-strong px-2.5 py-1.5"
              >
                <Icon className="text-wordmark size-3.5 shrink-0" />
                <span className="font-head text-2xs font-bold text-muted tabular-nums">
                  {level.id}
                </span>
                <span className="text-xs font-semibold whitespace-nowrap">{level.title}</span>
              </li>
            )
          })}
        </ul>
      </aside>

      {/* Scroll container and centring must be different elements.
          `items-center` on the scroll container itself pushes an over-tall
          card's top above the scroll origin, where it is clipped and cannot
          be scrolled to.

          `main` therefore stays a plain block: the wrapper below is a
          block-level child, so `min-h-full` resolves against `main`'s height
          and then grows freely past it when the card is taller. Centring
          happens inside that wrapper.

          `main` must NOT be a flex container and the wrapper must NOT be
          `flex-1`. That pair looks equivalent and is not: `min-h-full`
          replaces a flex item's `min-height: auto`, which is the only thing
          stopping `flex-shrink` from pinning it to exactly 100% height — and
          a pinned wrapper reintroduces the clipping this fixes. */}
      <main className="canvas w-full flex-1 md:w-1/2 md:overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-5 max-md:p-3">
          <div
            className={`glass w-full max-w-130 rounded-6xl px-7 py-6 transition-[scale,opacity] duration-base ease-exit max-md:px-5 max-md:py-6 ${
              leaving ? 'scale-95 opacity-0' : 'animate-pop'
            }`}
          >
          {/* `relative z-20` is load-bearing — this row animates, which makes
              it a stacking context, so the theme popover can't escape it. */}
          <div
            className="animate-rise-sm relative z-20 mb-4 flex items-center gap-2.5"
            style={stagger(0, { base: 120 })}
          >
            <Badge tone="accent">ERM</Badge>

            <span className="ml-auto">
              <ThemePicker theme={theme} onChange={onThemeChange} />
            </span>
          </div>

          <h1
            className="animate-rise-sm mb-1.5 text-2xl font-semibold"
            style={stagger(1, { base: 120 })}
          >
            {step === 'otp' ? 'Verify it\u2019s you' : 'Welcome back'}
          </h1>
          <p
            className="animate-rise-sm mb-4 text-base text-muted"
            style={stagger(2, { base: 120 })}
          >
            {step === 'otp'
              ? `We sent a one-time code to ${email}. Enter it below to finish signing in.`
              : 'Sign in to manage risk across your organization.'}
          </p>

          {step === 'credentials' && (
          <form onSubmit={handleSubmit}>
            <Field
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(next) => {
                setEmail(next)
                setError('')
              }}
              index={3}
            />
            <Field
              id="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder={USE_API ? 'Your password' : 'Any password works in this demo'}
              value={password}
              onChange={setPassword}
              index={4}
              required={USE_API}
            />

            {error && (
              <p className="animate-rise-sm mb-3 text-xs font-semibold text-warn">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={stagger(5, { base: 120 })}
              className="bg-brand font-head animate-rise-sm mb-5 w-full rounded-xl py-3 text-md font-semibold text-white shadow-cta transition-[filter,scale,box-shadow] duration-fast ease-spring hover:scale-[1.02] hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          )}

          {step === 'otp' && (
          <form onSubmit={handleVerifyOtp}>
            <Field
              id="otp"
              label="One-time code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter the 6-digit code"
              value={otp}
              onChange={(next) => {
                setOtp(next.replace(/[^0-9]/g, '').slice(0, 6))
                setError('')
              }}
              index={3}
            />

            {error && (
              <p className="animate-rise-sm mb-3 text-xs font-semibold text-warn">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting || otp.length < 4}
              style={stagger(5, { base: 120 })}
              className="bg-brand font-head animate-rise-sm mb-3 w-full rounded-xl py-3 text-md font-semibold text-white shadow-cta transition-[filter,scale,box-shadow] duration-fast ease-spring hover:scale-[1.02] hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
            >
              {submitting ? 'Verifying…' : 'Verify & continue'}
            </button>

            <div className="animate-rise-sm flex items-center justify-between text-xs" style={stagger(6, { base: 120 })}>
              <button
                type="button"
                onClick={backToCredentials}
                className="font-semibold text-muted transition-colors duration-fast hover:text-ink"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={submitting}
                className="font-semibold text-accent transition-colors duration-fast hover:brightness-110 disabled:opacity-50"
              >
                Resend code
              </button>
            </div>
          </form>
          )}

          {/* Demo-only quick-pick. In live API mode there are no local
              accounts to pick from — sign-in goes through the real backend —
              so this whole block is hidden and only the real login form shows. */}
          {!USE_API && (
          <>
          <div
            className="animate-rise-sm mb-2.5 flex items-center gap-2.5"
            style={stagger(6, { base: 120 })}
          >
            <span className="h-px flex-1 bg-line-strong" />
            <span className="font-head text-2xs tracking-wide text-muted">
              OR PICK AN ACCESS LEVEL
            </span>
            <span className="h-px flex-1 bg-line-strong" />
          </div>

          {/* Two columns from `sm` up, and compact rows.
              This is the card's height driver: six single-column rows ran it
              to ~1000px, past every common viewport, which forced the whole
              column to scroll. Two columns of three plus tighter rows keep
              the card inside the viewport so it sits still and centred.

              The scope badge that used to close each row is gone — it was
              the widest element here and said the same thing as the scope on
              the second line. The icon still carries the tier. */}
          {/* Single-line cells, three across. This block is what decides
              whether the card fits the viewport: as six stacked two-line rows
              it ran the card to ~1000px and forced the column to scroll. Two
              rows of three keeps the whole card inside a 625px-tall viewport,
              so it sits still and centred instead.

              The person and their scope move to the `title`, because the role
              is what you are choosing here — the name only mattered once you
              had already decided. */}
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {featured.map(({ user, role }, i) => {
              const Icon = SCOPE_ICON[role.scope] ?? GridIcon

              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => enter(user.id)}
                  style={stagger(i + 7, { base: 120 })}
                  title={`${role.name} — sign in as ${user.name}, scoped to ${scopeOf(user)}`}
                  /* `min-w-0` is load-bearing. As a grid item this cell's
                     automatic minimum size is its min-content width, which
                     the role name alone can exceed in a narrow column.
                     Without the override the column cannot shrink and the
                     grid overflows the card. */
                  className="group animate-rise-sm flex min-w-0 items-center gap-1.5 rounded-xl border border-line-strong bg-sheen px-2 py-2 text-left transition-[background-color,border-color,translate] duration-fast ease-swift hover:border-accent/40 hover:bg-accent-faint active:scale-[0.99]"
                >
                  <span className="grid size-6.5 shrink-0 place-items-center rounded-xs bg-accent-tint text-accent transition-transform duration-fast ease-spring group-hover:scale-110">
                    <Icon className="size-3" />
                  </span>

                  <span className="font-head min-w-0 flex-1 truncate text-xs font-bold">
                    {role.name}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Disclosure summary and the demo-build note share one line. They
              were two stacked blocks costing ~60px of height for two short
              sentences. */}
          <details className="animate-fade group" style={stagger(10, { base: 120 })}>
            <summary className="font-head flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-muted transition-colors duration-fast hover:text-ink">
              <span>All {others.length} demo accounts</span>
              <span aria-hidden="true" className="h-px flex-1 bg-line" />
              <span className="text-2xs font-normal">
                JSON + local storage, no backend
              </span>
            </summary>

            <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
              {others.map(({ user, role }) => (
                <button
                  key={user.id}
                  type="button"
                  disabled={user.status !== 'Active'}
                  title={
                    user.status !== 'Active' ? `Account ${user.status.toLowerCase()}` : undefined
                  }
                  onClick={() => enter(user.id)}
                  className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-2 text-left transition-colors duration-fast hover:border-accent/30 hover:bg-sheen disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{user.name}</span>
                    <span className="block truncate text-2xs text-muted">{role?.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </details>
          </>
          )}

          </div>
        </div>
      </main>
    </div>
  )
}

function Field({ id, label, value, onChange, index = 0, required = true, ...inputProps }) {
  return (
    <div className="animate-rise-sm mb-4" style={stagger(index, { base: 120 })}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-3 text-md text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
        {...inputProps}
      />
    </div>
  )
}
