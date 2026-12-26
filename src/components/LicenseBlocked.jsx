import { useErm } from '../context/ErmContext'
import { daysUntil } from '../lib/licensing'
import BrandMark from './BrandMark'
import Button from './Button'
import { AlertIcon, SignOutIcon } from './icons'

/**
 * The lock-out screen shown instead of the console when a user's tenant
 * licence has expired.
 *
 * The user can see *why* and *who to talk to*, but nothing else — their data
 * is behind the lapsed licence. The only ways out are to sign out, or (if
 * they happen to be a group admin) that a Super Admin renews the licence.
 * Super Admin never lands here; they're exempt so they can do the renewing.
 */
export default function LicenseBlocked() {
  const { session, signOut } = useErm()

  const group = session.scope.group
  const expiry = group?.licenseExpiry
  const daysAgo = expiry ? Math.abs(daysUntil(expiry)) : null

  return (
    <div className="canvas grid min-h-dvh place-items-center p-6">
      <div className="glass animate-pop w-full max-w-120 rounded-6xl px-8 py-9 text-center max-md:px-5 max-md:py-7">
        <div className="mb-5 flex items-center justify-center gap-2.5">
          <BrandMark className="size-10" />
          <span className="font-head text-xl font-bold">
            <span className="sr-only">KOMOREBI</span>
            <span aria-hidden="true">KOMOREBI</span>
          </span>
        </div>

        <span className="bg-warn-soft text-warn mx-auto mb-4 grid size-14 place-items-center rounded-full">
          <AlertIcon className="size-7" />
        </span>

        <h1 className="font-head mb-2 text-2xl font-bold">Licence expired</h1>

        <p className="mb-1.5 text-base text-muted">
          {group?.name ?? 'Your organization'}'s KOMOREBI licence expired
          {expiry ? (
            <>
              {' '}on <span className="font-semibold text-ink">{expiry}</span>
              {daysAgo ? ` — ${daysAgo} day${daysAgo === 1 ? '' : 's'} ago` : ''}
            </>
          ) : null}
          .
        </p>

        <p className="mb-6 text-sm text-muted">
          Access is paused for everyone in this organization until the licence
          is renewed. Please contact your platform administrator to restore
          access — once renewed, you can sign straight back in.
        </p>

        <div className="rounded-2xl border border-line bg-sheen px-4 py-3 text-left">
          <p className="font-head text-2xs font-semibold tracking-wide text-muted uppercase">
            Signed in as
          </p>
          <p className="mt-1 text-sm font-semibold">{session.user.name}</p>
          <p className="text-xs text-muted">
            {session.role?.name} · {group?.name}
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <Button variant="primary" Icon={SignOutIcon} onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
