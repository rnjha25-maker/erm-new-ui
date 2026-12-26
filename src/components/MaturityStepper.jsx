import { CheckIcon, LockIcon } from './icons'

/**
 * ERM maturity stepper — the reference dashboard's "ERM Maturity Levels" track.
 *
 * A five-node progress rail (one node per §5.7 maturity level) with the
 * current level marked, beside three status cards: current status, percent
 * progress, and the next level to reach. Driven by the real maturity score,
 * so the marker and percentages reflect the latest assessment.
 *
 * Props:
 *   levels   ordered level names, e.g. ['Initial','Developing',...]
 *   current  1-based index of the achieved level
 *   score    numeric score (used for the achievement %)
 *   max      top of the scale (default = levels.length)
 */
export default function MaturityStepper({ levels, current, score, max }) {
  const top = max ?? levels.length
  const achieved = Math.max(1, Math.min(top, current))
  const pct = Math.round((Number(score) / top) * 100)
  const currentName = levels[achieved - 1]
  const nextName = achieved < top ? levels[achieved] : null
  const toGo = Math.max(0, 100 - pct)

  return (
    <div className="grid items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
      {/* ------------------------------------------------------- the rail */}
      <div className="px-2 py-4">
        <div className="relative flex items-start justify-between">
          {/* connecting line behind the nodes */}
          <div className="absolute top-5 right-5 left-5 h-1 rounded-full bg-ink-faint" aria-hidden="true" />
          <div
            className="absolute top-5 left-5 h-1 rounded-full bg-accent transition-[width] duration-slow"
            style={{ width: `calc((100% - 2.5rem) * ${(achieved - 1) / (top - 1)})` }}
            aria-hidden="true"
          />

          {levels.map((name, i) => {
            const step = i + 1
            const done = step < achieved
            const isCurrent = step === achieved
            const locked = step > achieved
            return (
              <div key={name} className="relative z-10 flex w-20 flex-col items-center gap-2 text-center">
                {isCurrent && (
                  <span className="font-head absolute -top-7 rounded-full bg-accent-2 px-2 py-0.5 text-2xs font-bold whitespace-nowrap text-white">
                    CURRENT · {pct}%
                  </span>
                )}
                <span
                  className={`grid size-10 place-items-center rounded-full text-white transition-transform duration-base ${
                    isCurrent
                      ? 'bg-accent scale-110 shadow-cta ring-4 ring-accent/20'
                      : done
                        ? 'bg-accent-strong'
                        : 'bg-ink-dim'
                  }`}
                >
                  {done ? (
                    <CheckIcon className="size-4" />
                  ) : isCurrent ? (
                    <span className="text-base font-bold">★</span>
                  ) : (
                    <LockIcon className="size-3.5" />
                  )}
                </span>
                <span className={`font-head text-xs font-semibold ${locked ? 'text-muted' : 'text-ink'}`}>
                  {name}
                </span>
                <span className="text-2xs text-muted">Level {step}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* --------------------------------------------------- status cards */}
      <div className="grid gap-3">
        <div className="rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="font-head text-2xs font-semibold tracking-wide text-accent uppercase">
              Current status
            </span>
            <span className="size-2.5 rounded-full bg-accent" aria-hidden="true" />
          </div>
          <p className="font-head mt-1 text-2xl font-bold text-accent">{currentName}</p>
          <p className="text-xs text-muted">
            Level {achieved} of {top}
          </p>
        </div>

        <div className="rounded-2xl border border-accent-2/30 bg-accent-2-soft px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="font-head text-2xs font-semibold tracking-wide text-accent-2 uppercase">
              Achievement
            </span>
            <span className="text-accent-2" aria-hidden="true">★</span>
          </div>
          <p className="font-head mt-1 text-2xl font-bold text-accent-2">{pct}%</p>
          <p className="text-xs text-muted">Progress made</p>
        </div>

        <div className="rounded-2xl border border-line px-4 py-3">
          <span className="font-head text-2xs font-semibold tracking-wide text-muted uppercase">
            Next level
          </span>
          <p className="font-head mt-1 text-2xl font-bold">{nextName ?? 'Top level reached'}</p>
          <p className="text-xs text-muted">{nextName ? `${toGo}% to go` : 'Fully optimized'}</p>
        </div>
      </div>
    </div>
  )
}
