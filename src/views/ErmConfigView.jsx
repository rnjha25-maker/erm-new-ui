import { useState } from 'react'
import Badge from '../components/Badge'
import Button from '../components/Button'
import FormField from '../components/FormField'
import PageHeading from '../components/PageHeading'
import Panel from '../components/Panel'
import ScopeBanner from '../components/ScopeBanner'
import { useErm } from '../context/ErmContext'
import { BANDS } from '../lib/risk'

/**
 * ERM configuration.
 *
 * The appetite threshold and review cadence are the two settings that change
 * what the dashboard reports, so they're editable. The scales are shown but
 * fixed — changing 5x5 to another size would invalidate every stored score in
 * the register, which is more than a demo should quietly do.
 */
export default function ErmConfigView() {
  const { db, updateErmConfig, can } = useErm()
  const config = db.ermConfig

  const mayEdit = can('SYSCFG_EDIT')

  const [threshold, setThreshold] = useState(String(config.appetiteThreshold))
  const [cadence, setCadence] = useState(String(config.reviewCadenceDays))
  const [saved, setSaved] = useState(false)

  const dirty =
    Number(threshold) !== config.appetiteThreshold ||
    Number(cadence) !== config.reviewCadenceDays

  function save(event) {
    event.preventDefault()

    updateErmConfig({
      appetiteThreshold: Math.min(25, Math.max(1, Number(threshold) || 1)),
      reviewCadenceDays: Math.max(1, Number(cadence) || 1),
    })

    setSaved(true)
    window.setTimeout(() => setSaved(false), 2200)
  }

  return (
    <>
      <PageHeading title="ERM configuration">
        Scoring scales, risk appetite and the review cadence used across the register.
      </PageHeading>

      <ScopeBanner />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel
          title="Risk appetite"
          hint={`Current threshold: ${config.appetiteThreshold}`}
          index={1}
        >
          <form onSubmit={save}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="erm-threshold"
                label="Appetite threshold"
                type="number"
                value={threshold}
                onChange={setThreshold}
                disabled={!mayEdit}
                hint="Residual scores above this are flagged as breaches. Range 1–25."
              />
              <FormField
                id="erm-cadence"
                label="Review cadence (days)"
                type="number"
                value={cadence}
                onChange={setCadence}
                disabled={!mayEdit}
                hint="How often each risk should be revisited."
              />
            </div>

            {mayEdit && (
              <div className="mt-5 flex items-center gap-2.5">
                <Button variant="primary" type="submit" disabled={!dirty}>
                  Save configuration
                </Button>
                {saved && <Badge tone="accent">Saved</Badge>}
              </div>
            )}
          </form>
        </Panel>

        <Panel title="Severity bands" hint="likelihood × impact" index={2}>
          <ul className="m-0 list-none space-y-2 p-0">
            {BANDS.map((band) => (
              <li
                key={band.name}
                className="flex items-center gap-3 rounded-xl border border-line bg-sheen px-3.5 py-2.5"
              >
                <Badge tone={band.tone}>{band.name}</Badge>
                <span className="text-sm text-muted">
                  score {band.min}
                  {band.name === 'Critical' ? '–25' : `–${nextBandMin(band) - 1}`}
                </span>
                {config.appetiteThreshold >= band.min && band.name !== 'Low' && (
                  <span className="ml-auto text-xs text-muted">within appetite</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Likelihood scale" index={3}>
          <ScaleList items={config.likelihoodScale} />
        </Panel>

        <Panel title="Impact scale" index={4}>
          <ScaleList items={config.impactScale} />
        </Panel>

        <Panel title="Risk statuses" index={5}>
          <div className="flex flex-wrap gap-2">
            {config.statuses.map((status) => (
              <Badge key={status} tone="info">
                {status}
              </Badge>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            Statuses available when logging or updating a risk.
          </p>
        </Panel>

        <Panel title="Risk categories" hint={`${db.riskCategories.length} defined`} index={6}>
          <div className="flex flex-wrap gap-2">
            {db.riskCategories.map((category) => (
              <Badge key={category.id} tone={category.tone}>
                {category.name}
              </Badge>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            Every risk is filed under exactly one category. These drive the dashboard breakdown.
          </p>
        </Panel>
      </div>
    </>
  )
}

/** Bands are ordered high to low, so the next one up gives the upper bound. */
function nextBandMin(band) {
  const index = BANDS.findIndex((b) => b.name === band.name)
  return index > 0 ? BANDS[index - 1].min : 26
}

function ScaleList({ items }) {
  return (
    <ul className="m-0 list-none space-y-1.5 p-0">
      {items.map((step) => (
        <li key={step.value} className="flex items-center gap-3 text-sm">
          <span className="font-head grid size-6.5 shrink-0 place-items-center rounded-xs bg-accent-faint text-xs font-bold text-accent">
            {step.value}
          </span>
          {step.label}
        </li>
      ))}
    </ul>
  )
}
