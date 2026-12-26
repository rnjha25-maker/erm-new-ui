import { cloneElement, createContext, isValidElement, useContext, useEffect, useRef, useState } from 'react'
import { useSeen } from '../hooks/useSeen'
import Badge from './Badge'
import DataTable from './DataTable'
import EmptyState from './EmptyState'
import MaturityStepper from './MaturityStepper'
import RiskResponseTreatmentPanel from './RiskResponseTreatmentPanel'
import Modal from './Modal'
import Panel from './Panel'
import SegmentedToggle from './SegmentedToggle'
import SortableBoard from './SortableBoard'
import StatCard from './StatCard'
import { ChartBar, ChartBarSeries, ChartLine, ChartPie, ChartRadar, ChartScatter } from './RiskCharts'
import Button from './Button'
import { ArrowDownIcon, GaugeIcon, ShieldIcon } from './icons'
import { dashboardApi, inBackground, riskApi } from '../api'
import {
  COMPLIANCE_SERIES,
  analyzeCoverage,
  bandTone,
  formatCurrencyUnit,
      appetiteDisplay,
  isUnknownKey,

  formatExposure,
  performanceSeriesLabel,
  ratingStatusSeries,
  toBarData,
  CYCLE,
  toBreakdownChart,
  toComplianceRows,
  toHeatmapMatrix,
  toKpiPeriodicalRow,
  toKriRow,
  toPerformanceLine,
  toPieData,
  toRatingStatusRows,
  toTrendLine,
} from '../lib/dashboardOverview'
import { setDataEntryTarget } from '../lib/dataEntryTarget'
import { appetiteFromReviews, sortCategories } from '../lib/ermApiAdapter'
import { RISK_BANDS, RISK_BAND_COLORS, normalizeRiskBand, riskBandFromScore } from '../lib/riskBand'
import ClaudeDots from './ClaudeDots'

/**
 * ERM Dashboard — live overview, rendered from GET /erm/dashboard/overview.
 *
 * Every section is independent (contract rule #1): each reads its own key and
 * shows a small "No data" note when empty, so a missing section never breaks
 * the page. Null headline metrics (overdueEvaluations, upcomingReview,
 * totalKris, highRiskKris) are *business-undefined* — they render "Not
 * configured" with the backend's explanation, never 0.
 *
 * Pagination for the risk register and the indicator performance set is
 * independent and server-driven; this component only emits page-change
 * callbacks and the parent re-queries.
 */

/** Maturity band ladder (low → high) — labels for the entity-wise stepper. */
const MATURITY_BAND_LABELS = ['Nascent', 'Emerging', 'Developed', 'Integrated', 'Advanced']

/** The five maturity bands with ranges + definitions (same as static). */
const MATURITY_CRITERIA = [
  { label: 'Nascent', range: '0–20%', color: 'var(--color-warn)', blurb: 'Risk management is informal and reactive. Significant improvement needed towards all parameters.' },
  { label: 'Emerging', range: '20–40%', color: 'var(--color-accent-2)', blurb: 'Leveraged maturity level. Some processes are in place but need consistency and enhancement.' },
  { label: 'Developed', range: '40–60%', color: '#d4b106', blurb: 'Defined and widely used. Processes are well established but could reach fuller integration.' },
  { label: 'Integrated', range: '60–80%', color: 'var(--color-accent)', blurb: 'Fully integrated across the organization with regular monitoring and reporting.' },
  { label: 'Advanced', range: '80–100%', color: 'var(--color-accent-strong)', blurb: 'Risk management fully embedded, optimized and tied to value creation.' },
]

/* ------------------------------------------------- precomputed heatmap */

const BAND_FILL = {
  accent: 'var(--color-accent)',
  info: 'var(--color-info)',
  secondary: 'var(--color-accent-2)',
  warn: 'var(--color-warn)',
  neutral: 'var(--color-ink-dim)',
}

const SCALE_WORDS = { 1: 'Very Low', 2: 'Low', 3: 'Medium', 4: 'High', 5: 'Very High' }

/**
 * Paints the server-precomputed 5×5 heatmap. Colour comes from each cell's
 * dominant level key (already resolved into a tone by toHeatmapMatrix); the UI
 * never recomputes likelihood × impact. Impact runs down the rows (worst top),
 * likelihood across the columns (worst right).
 */
/** A level pill in the heat map's own palette (same colours as the chips and legend). */
function LevelPill({ level, label }) {
  const band = normalizeRiskBand(level)
  const c = RISK_BAND_COLORS[band] ?? RISK_BAND_COLORS.Unassessed
  return (
    <span
      className="font-head inline-block shrink-0 rounded px-2 py-0.5 text-[10px] font-bold whitespace-nowrap"
      style={{ background: c.fill, color: c.text }}
    >
      {label ?? (band === 'Unassessed' ? 'Unrated' : band)}
    </span>
  )
}

/** A tinted version of a colour: readable on both the dark and the light theme. */
const tint = (fill, pct) => `color-mix(in srgb, ${fill} ${pct}%, transparent)`

function HeatmapStat({ label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2">
      <span className="block text-2xs text-muted">{label}</span>
      <span className={`font-head mt-0.5 block text-xl leading-tight font-bold tabular-nums ${tone === 'warn' ? 'text-warn' : ''}`}>
        {value}
      </span>
      {sub && <span className="block text-[10px] leading-snug text-muted">{sub}</span>}
    </div>
  )
}

/**
 * The 5×5 likelihood × impact map, plus what is on it and what is not.
 *
 * Colour rules, as the data contract defines them:
 *   - A cell holding risks takes the level of the risk(s) in it
 *     (`dominantRiskLevelKey`), shown as a solid chip with the risk's name.
 *   - An empty cell is only a faint tint of its zone (what it WOULD be rated).
 * The number in a cell's corner is the cell score (likelihood × impact
 * position, 1–25). A risk's own score, in the list, is its residual score.
 *
 *   unplotted   risks the API returned no cell for: [{ riskId, riskTitle, rating, owner, score }]
 *   onOpenRisk  (title) => void, opens that risk in Risk Review & Evaluation
 *   onOpenAll   () => void, opens the whole category (clicking the grid)
 */
function OverviewHeatmap({ matrix, unplotted = [], onOpenRisk, onOpenAll }) {
  const likelihoods = [1, 2, 3, 4, 5]
  // Axis names come from the API (Rare … Likely, Insignificant … Catastrophic);
  // the generic scale words are only a fallback.
  const axisLabel = (axis, position, fallback) =>
    axis?.find((a) => a.position === position)?.displayLabel ?? fallback
  const lName = (l) => axisLabel(matrix.likelihoodAxis, l, SCALE_WORDS[l])
  const iName = (i) => axisLabel(matrix.impactAxis, i, SCALE_WORDS[i])
  const impactRange = (position) => {
    const a = matrix.impactAxis?.find((x) => x.position === position)
    return a && a.minScore != null && a.maxScore != null ? `${a.minScore}–${a.maxScore}` : null
  }
  const colourOf = (key) => RISK_BAND_COLORS[normalizeRiskBand(key)] ?? RISK_BAND_COLORS.Unassessed

  const risks = matrix.riskList ?? []
  const legend = matrix.riskLevelLegend ?? []
  const plotted = matrix.plottedRisks ?? risks.length
  const total = matrix.totalRisks
  const notPlotted = matrix.unplottedRisks ?? (total != null && plotted != null ? total - plotted : unplotted.length)
  const cellOf = new Map()
  for (const row of matrix.rows) for (const cell of row.cells) for (const r of cell.risks) cellOf.set(String(r.id), cell)

  // Worst level among the plotted risks.
  const topLevel = risks.reduce(
    (best, r) => (RISK_BANDS.indexOf(normalizeRiskBand(r.level)) > RISK_BANDS.indexOf(best) ? normalizeRiskBand(r.level) : best),
    'Unassessed',
  )
  const moreUnlisted = Math.max(0, (Number(notPlotted) || 0) - unplotted.length)

  return (
    <div className="grid gap-4">
      {/* ---- at a glance */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <HeatmapStat
          label="On the map"
          value={total != null ? `${plotted} of ${total}` : String(plotted)}
          sub="risks with a likelihood × impact cell"
        />
        <HeatmapStat
          label="Not on the map"
          value={String(notPlotted ?? 0)}
          sub={notPlotted > 0 ? 'the API returned no cell for them' : 'every risk is placed'}
          tone={notPlotted > 0 ? 'warn' : undefined}
        />
        <div className="rounded-xl border border-line px-3 py-2">
          <span className="block text-2xs text-muted">Highest level on the map</span>
          <span className="mt-1 block">
            {topLevel === 'Unassessed' ? <span className="font-head text-xl font-bold">—</span> : <LevelPill level={topLevel} />}
          </span>
          <span className="block text-[10px] leading-snug text-muted">
            {risks.length ? `${risks.filter((r) => normalizeRiskBand(r.level) === topLevel).length} at this level` : 'nothing plotted yet'}
          </span>
        </div>
        <HeatmapStat
          label="Fast-moving ⚡"
          value={String(matrix.fastMovingRisks ?? risks.filter((r) => r.fastMoving).length)}
          sub="velocity Rapid or Very Rapid"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* ---- the map */}
        <div className="min-w-0">
          <div
            className={onOpenAll ? 'cursor-pointer' : ''}
            {...(onOpenAll
              ? {
                  role: 'link',
                  tabIndex: 0,
                  title: 'Open in Data entry',
                  onClick: onOpenAll,
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onOpenAll()
                    }
                  },
                }
              : {})}
          >
            <div className="flex gap-2">
              <div className="grid place-items-center">
                <span className="font-head text-2xs tracking-wide text-muted [writing-mode:vertical-rl] rotate-180">
                  IMPACT →
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div
                  role="table"
                  aria-label="Risk counts by likelihood and impact"
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: 'minmax(5.5rem, auto) repeat(5, minmax(0, 1fr))' }}
                >
                  {matrix.rows.map((row) => (
                    <div key={row.impact} role="row" className="contents">
                      <div role="rowheader" className="flex flex-col items-end justify-center pr-1.5 text-right">
                        <span className="font-head text-2xs font-semibold text-ink">{iName(row.impact)}</span>
                        {impactRange(row.impact) && (
                          <span className="text-[10px] text-muted tabular-nums">{impactRange(row.impact)}</span>
                        )}
                      </div>
                      {row.cells.map((cell) => {
                        const occupied = cell.count > 0
                        const zone = colourOf(cell.zoneKey)
                        const level = colourOf(cell.riskLevelKey ?? cell.zoneKey)
                        const shown = cell.risks.slice(0, 2)
                        const hidden = cell.count - shown.length
                        const where = `${lName(cell.likelihood)} likelihood × ${iName(cell.impact)} impact`
                        const tip = occupied
                          ? `${where} · cell score ${cell.score} · ${normalizeRiskBand(cell.zoneKey)} zone\n${cell.risks
                              .map((r) => `${r.title}: ${r.levelLabel ?? normalizeRiskBand(r.level)}${r.score != null ? ` (${r.basis === 'INHERENT' ? 'inherent' : 'residual'} score ${r.score})` : ''}`)
                              .join('\n')}`
                          : `${where} · cell score ${cell.score} · ${normalizeRiskBand(cell.zoneKey)} zone · no risks`
                        return (
                          <div
                            key={cell.likelihood}
                            role="cell"
                            title={tip}
                            className="relative flex min-h-[4.6rem] flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-center"
                            style={
                              occupied
                                ? { background: tint(level.fill, 30), border: `2px solid ${level.fill}` }
                                : { background: tint(zone.fill, 20), border: `1px solid ${tint(zone.fill, 38)}` }
                            }
                          >
                            <span className="absolute top-1 left-1.5 text-[10px] leading-none font-semibold text-ink tabular-nums" style={{ opacity: occupied ? 0.8 : 0.55 }}>
                              {cell.score}
                            </span>
                            {cell.fastMoving > 0 && (
                              <span className="absolute top-1 right-1.5 text-[10px] leading-none" title="Fast-moving risk in this cell">
                                ⚡
                              </span>
                            )}
                            {/* Wide screens: a named chip per risk. Phones: the cells are too narrow for
                                names, so a count badge stands in; the names are in the list below. */}
                            {occupied && (
                              <span
                                className="mt-3 grid size-5 place-items-center rounded-full text-[10px] font-bold sm:hidden"
                                style={{ background: level.fill, color: level.text }}
                              >
                                {cell.count}
                              </span>
                            )}
                            {shown.map((r) => (
                              <span
                                key={r.id}
                                className="mt-2 hidden max-w-full truncate rounded px-1.5 py-0.5 text-[10px] leading-tight font-bold first:mt-3 sm:block"
                                style={{ background: colourOf(r.level).fill, color: colourOf(r.level).text }}
                              >
                                {r.title}
                              </span>
                            ))}
                            {hidden > 0 && <span className="hidden text-[10px] font-semibold text-ink sm:inline">+{hidden} more</span>}
                          </div>
                        )
                      })}
                    </div>
                  ))}
                  <div />
                  {likelihoods.map((l) => (
                    <div key={l} role="columnheader" className="font-head pt-1 text-center text-2xs font-semibold text-ink">
                      {lName(l)}
                    </div>
                  ))}
                </div>
                <p className="font-head mt-1 text-center text-2xs tracking-wide text-muted">LIKELIHOOD →</p>
              </div>
            </div>
          </div>

          {/* ---- how to read it */}
          <div className="mt-3 grid gap-1.5 rounded-xl border border-line px-3 py-2.5 text-2xs text-muted">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-head font-semibold text-ink">Chip = risk rating</span>
              {['Critical', 'High', 'Medium', 'Low', 'Very Low'].map((band) => {
                const row = legend.find((r) => normalizeRiskBand(r.key) === band)
                return (
                  <span key={band} className="flex items-center gap-1">
                    <span className="size-2.5 rounded-sm" style={{ background: RISK_BAND_COLORS[band].fill }} aria-hidden="true" />
                    {band}
                    {row && <span className="font-semibold text-ink tabular-nums">({row.count})</span>}
                  </span>
                )
              })}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-head font-semibold text-ink">Cell tint = zone</span>
              {['Very Low', 'Low', 'Medium', 'High', 'Critical'].map((band) => (
                <span key={band} className="flex items-center gap-1">
                  <span className="size-2.5 rounded-sm" style={{ background: tint(RISK_BAND_COLORS[band].fill, 40), border: `1px solid ${RISK_BAND_COLORS[band].fill}` }} aria-hidden="true" />
                  {band}
                </span>
              ))}
            </div>
            <p className="leading-snug">
              The number in a cell's corner is its score (likelihood × impact position, 1–25). A risk's own score, in the
              list, is its{' '}
              {matrix.inherentScoredRisks > 0 ? 'residual score, or its inherent score where it has no review' : 'residual score'}.
            </p>
          </div>
        </div>

        {/* ---- what is on the map, and what is not */}
        <div className="grid gap-3">
          <section className="rounded-xl border border-line">
            <h3 className="font-head border-b border-line px-3 py-2 text-xs font-semibold">
              Risks on the map <span className="text-muted tabular-nums">({risks.length})</span>
            </h3>
            {risks.length === 0 ? (
              <p className="px-3 py-3 text-2xs text-muted">No risk has a likelihood × impact cell yet.</p>
            ) : (
              <ul className="m-0 grid max-h-[26rem] list-none gap-0 overflow-y-auto p-0">
                {risks.map((r) => {
                  const cell = cellOf.get(String(r.id))
                  return (
                    <li key={r.id} className="border-b border-line last:border-b-0">
                      <button
                        type="button"
                        onClick={() => onOpenRisk?.(r.title)}
                        className="grid w-full gap-0.5 px-3 py-2 text-left hover:bg-sheen"
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="font-head min-w-0 text-xs font-semibold break-words">{r.title}</span>
                          <LevelPill level={r.level} label={r.levelLabel ?? undefined} />
                        </span>
                        <span className="text-[11px] leading-snug text-muted">
                          {[r.likelihoodLabel, r.impactLabel].every(Boolean) ? `${r.likelihoodLabel} × ${r.impactLabel}` : 'position set'}
                          {cell ? ` · cell score ${cell.score}` : ''}
                        </span>
                        <span className="text-[11px] leading-snug text-muted">
                          {r.score != null && (
                            <span className="font-semibold text-ink tabular-nums">
                              {r.basis === 'INHERENT' ? 'Inherent' : 'Residual'} {r.score}
                            </span>
                          )}
                          {r.owner ? `${r.score != null ? ' · ' : ''}${r.owner}` : ''}
                          {r.velocityLabel ? ` · ${r.velocityLabel}${r.fastMoving ? ' ⚡' : ''}` : ''}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {(unplotted.length > 0 || notPlotted > 0) && (
            <section className="rounded-xl border border-warn/35">
              <h3 className="font-head border-b border-warn/35 px-3 py-2 text-xs font-semibold text-warn">
                Not on the map <span className="tabular-nums">({notPlotted})</span>
              </h3>
              <p className="px-3 pt-2 text-[11px] leading-snug text-muted">
                The API gave these risks no cell. If a likelihood or an impact is missing on a risk's review, filling it in
                places the risk on the map.
              </p>
              <ul className="m-0 mt-1 grid max-h-[22rem] list-none gap-0 overflow-y-auto p-0">
                {unplotted.map((r) => (
                  <li key={r.riskId} className="border-t border-line first:border-t-0">
                    <button
                      type="button"
                      onClick={() => onOpenRisk?.(r.riskTitle)}
                      className="grid w-full gap-0.5 px-3 py-2 text-left hover:bg-sheen"
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-head min-w-0 text-xs font-semibold break-words">{r.riskTitle}</span>
                        {r.rating ? <LevelPill level={r.rating} /> : null}
                      </span>
                      <span className="text-[11px] leading-snug text-muted">
                        {r.score != null && <span className="font-semibold text-ink tabular-nums">Residual {r.score}</span>}
                        {r.owner ? `${r.score != null ? ' · ' : ''}${r.owner}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {moreUnlisted > 0 && (
                <p className="border-t border-line px-3 py-2 text-[11px] text-muted">
                  +{moreUnlisted} more not loaded on this page. Open Risk Review to see them all.
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
/* ---------------------------------------------------- small UI helpers */

/** Server-driven pager: Prev / page indicator / Next. */
function Pager({ page, size, totalElements, hasNext, onChange, label = 'rows' }) {
  const from = totalElements === 0 ? 0 : page * size + 1
  const to = totalElements != null ? Math.min((page + 1) * size, totalElements) : (page + 1) * size
  return (
    <div className="mt-3 flex items-center justify-between gap-2 text-2xs text-muted">
      <span className="tabular-nums">
        {totalElements != null
          ? `${from}–${to} of ${totalElements} ${label}`
          : `Page ${page + 1}`}
      </span>
      <span className="flex gap-1.5">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onChange(page - 1)}
          className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
        >
          Prev
        </button>
        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onChange(page + 1)}
          className="font-head rounded-lg border border-line-strong px-2.5 py-1 font-semibold transition-colors duration-fast enabled:hover:bg-sheen enabled:hover:text-ink disabled:opacity-40"
        >
          Next
        </button>
      </span>
    </div>
  )
}

const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-IN') : v ?? '—')

/* ---- Static-dashboard table styling: coloured headers + rating pills. ---- */

/** Fill colour for a severity band, matching RiskReportTables RATING_FILL. */
const RATING_FILL = {
  CRITICAL: 'var(--color-warn)',
  HIGH: 'var(--color-accent-2)',
  MEDIUM: '#d4b106',
  MODERATE: '#d4b106',
  LOW: 'var(--color-accent)',
  VERY_LOW: 'var(--color-accent-strong)',
  UNKNOWN: 'var(--color-muted)', // solid neutral grey (ink-dim is a see-through divider tint)
}

/** Normalise a band key ("Very Low" / "VERY_LOW") to the RATING_FILL key. */
const bandKey = (b) =>
  String(b ?? '')
    .toUpperCase()
    .replace(/[\s-]+/g, '_')

/** A coloured rating pill, same look as the static report tables. */
function RatingPill({ label }) {
  if (!label) return <span className="text-muted">—</span>
  return (
    <span
      className="font-head inline-block rounded px-2.5 py-1 text-2xs font-bold text-white"
      style={{ background: RATING_FILL[bandKey(label)] ?? RATING_FILL.UNKNOWN }}
    >
      {prettyStatus(label)}
    </span>
  )
}

/** Risk rating legend — the coloured dots row shown beside report titles. */
function RatingLegend() {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs">
      <span className="font-head font-semibold text-muted">Risk rating legend</span>
      {['Critical', 'High', 'Medium', 'Low', 'Very Low'].map((r) => (
        <span key={r} className="flex items-center gap-1 text-muted">
          <span className="size-2.5 rounded-full" style={{ background: RATING_FILL[bandKey(r)] }} aria-hidden="true" />
          {r}
        </span>
      ))}
    </span>
  )
}

/** KPI rating legend — matches the static KpiRatingLegend. */
function KpiRatingLegend() {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs">
      <span className="font-head font-semibold text-muted">KPI rating legend</span>
      {[
        ['Unsatisfactory', 'var(--color-warn)'],
        ['Needs Improvement', 'var(--color-accent-2)'],
        ['Meet Expectation', 'var(--color-info)'],
        ['Satisfactory', 'var(--color-accent)'],
      ].map(([label, color]) => (
        <span key={label} className="flex items-center gap-1 text-muted">
          <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
          {label}
        </span>
      ))}
    </span>
  )
}

/**
 * A report table in the EXACT static-dashboard style: a rounded bordered
 * wrapper, a coloured header row (accent / accent-2 / info), and hover rows.
 * `columns` is `[{ key, label, render? }]`; `headerBg` is a CSS colour token.
 */
function ReportTable({
  columns,
  rows,
  rowKey,
  headerBg = 'var(--color-accent-strong)',
  caption,
  bare = false,
  onRowClick,
}) {
  // `bare` drops the outer border/rounding so the table can sit flush under a
  // banner (no white gap between the banner and the coloured header row).
  const wrapClass = bare
    ? 'overflow-hidden'
    : 'overflow-hidden rounded-2xl border border-line-strong'
  const clickable = typeof onRowClick === 'function'
  return (
    <div className={wrapClass}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="text-left text-white" style={{ background: headerBg }}>
              {columns.map((c) => (
                <th key={c.key} className="px-3 py-2 text-2xs font-bold whitespace-nowrap">
                  {c.label}
                </th>
              ))}
              {clickable && <th className="px-3 py-2 text-2xs font-bold whitespace-nowrap">Open</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={rowKey(row, i)}
                onClick={clickable ? () => onRowClick(row, i) : undefined}
                title={clickable ? 'Open in Data entry' : undefined}
                className={`border-t border-line transition-colors duration-fast hover:bg-sheen ${
                  clickable ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((c, ci) => {
                  // Full value on hover for any cell that can truncate.
                  const raw = row[c.key]
                  const tip = raw == null || typeof raw === 'object' ? undefined : String(raw)
                  return (
                    <td key={c.key} className="px-3 py-2" title={tip}>
                      {c.render ? c.render(row, i) : (
                        <span className={ci === 0 ? 'font-head block max-w-44 truncate font-semibold' : 'text-xs text-muted'}>
                          {row[c.key] ?? '—'}
                        </span>
                      )}
                    </td>
                  )
                })}
                {clickable && (
                  <td className="px-3 py-2">
                    <span className="font-head text-2xs font-semibold text-accent whitespace-nowrap">View →</span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Turn an enum-ish status (APPROVED / UNDER_REVIEW) into "Approved" / "Under Review". */
function prettyStatus(s) {
  return String(s)
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/** First present (non-empty) value across a list of candidate keys. */
const pick = (row, keys) => {
  for (const k of keys) {
    const v = row?.[k]
    if (v !== undefined && v !== null && v !== '') return v
  }
  return undefined
}

/**
 * Normalise a raw risk-register row to the keys the table renders. The backend
 * varies the field names (riskName/title, riskLikelihood, riskStatus,
 * inherentRiskScore, residualRiskRating, …), which is why Likelihood and Status
 * showed as "—". This maps every known variant onto the canonical key so each
 * column fills from whichever name the API actually sent.
 */
const normalizeRegisterRow = (row = {}) => ({
  ...row,
  riskId: pick(row, ['riskId', 'id', 'riskRegisterId']),
  riskTitle: pick(row, ['riskTitle', 'riskName', 'title', 'name']) ?? '—',
  category: pick(row, ['category', 'riskCategory', 'categoryName']) ?? '—',
  owner: pick(row, ['owner', 'riskOwner', 'riskOwnerName', 'ownerName']) ?? '—',
  likelihood: pick(row, [
    'likelihood',
    'riskLikelihood',
    'inherentLikelihood',
    'likelihoodScore',
    'likelihoodValue',
  ]),
  impact: pick(row, ['impact', 'riskImpact', 'inherentImpact', 'impactScore', 'impactValue']),
  inherentScore: pick(row, [
    'inherentScore',
    'inherentRiskScore',
    'inherentRiskRatingScore',
    'grossScore',
  ]),
  residualScore: pick(row, [
    'residualScore',
    'residualRiskScore',
    'residualRiskScoreRange',
    'netScore',
  ]),
  rating: pick(row, ['rating', 'riskRating', 'inherentRiskRating', 'ratingBand', 'riskLevel']),
  status: pick(row, ['status', 'riskStatus', 'workflowStatus', 'lifecycleStatus', 'approvalStatus']),
})

/**
 * Fixed-height, full-width box around a Recharts chart.
 *
 * Recharts' ResponsiveContainer measures its parent; inside a CSS grid cell
 * (min-width:0, items-start) that parent can report a zero height on first
 * paint and the chart collapses to nothing — panel title and legend show, but
 * the graph area is blank. Giving the chart an explicit height here guarantees
 * a measurable box so every graph actually draws.
 */
const DataEntryLinkContext = createContext(null)

/**
 * Click a slice/bar → Data Entry narrowed to it.
 *
 * `to` is the category the whole chart belongs to. `sliceTo(row, series)` may
 * return { category, id?, search? } for the clicked slice; returning null (or
 * giving no `sliceTo`) falls back to opening the whole category. Only charts
 * whose slices are saved as plain text in a listing column get a `sliceTo`.
 */
function ChartBox({ height = 240, to = null, sliceTo = null, children }) {
  const open = useContext(DataEntryLinkContext)
  const [ref, seen] = useSeen()
  // Set by a slice click so the wrapper's own click (the same event bubbling up)
  // doesn't also open the whole category over it.
  const handled = useRef(false)
  // The box keeps its height before the chart mounts, so nothing jumps when it
  // renders in.
  if (!to || !open) {
    return (
      <div ref={ref} className="w-full" style={{ minHeight: height }}>
        {seen ? children : null}
      </div>
    )
  }
  const onSlice = (row, series) => {
    handled.current = true
    const target = sliceTo?.(row, series)
    if (target?.category) open(target.category, target.id ?? null, target.search ?? '')
    else open(to)
  }
  const body = seen
    ? sliceTo && isValidElement(children)
      ? cloneElement(children, { onSelect: onSlice })
      : children
    : null
  return (
    <div
      ref={ref}
      className="w-full cursor-pointer"
      style={{ minHeight: height }}
      role="link"
      tabIndex={0}
      title="Open in Data entry"
      onClick={() => {
        if (handled.current) {
          handled.current = false
          return
        }
        open(to)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open(to)
        }
      }}
    >
      {body}
    </div>
  )
}

/**
 * Slice → listing search. The slice's label is what the listing column holds
 * (Operational, External, Finance, Location Level Risk, Mitigate, On Going…).
 * The "Unknown" bucket has no value to search for, so it opens the category.
 */
const bySearch = (category) => (row) =>
  row?.label && !isUnknownKey(row.key ?? row.label) ? { category, search: String(row.label) } : null

/**
 * Appetite slice → the text the Risk Review listing saves. The backend's own
 * label for the middle bucket differs from the form's wording, so search on the
 * part both share.
 */
const APPETITE_SEARCH = {
  WITHIN: 'Within Risk Appetite',
  APPETITE_BREACHED: 'Appetite Breached',
  TOLERANCE_BREACHED: 'Tolerance Breached',
}
const appetiteSlice = (row) =>
  APPETITE_SEARCH[row?.key] ? { category: 'risk review', search: APPETITE_SEARCH[row.key] } : null

/* ----------------------------------------------- coverage / bind report */

const STATUS_META = {
  bound: { tone: 'accent', label: 'Bound', dot: 'bg-accent' },
  empty: { tone: 'secondary', label: 'Empty', dot: 'bg-accent-2' },
  missing: { tone: 'warn', label: 'Missing', dot: 'bg-warn' },
  na: { tone: 'neutral', label: 'Not configured', dot: 'bg-ink-dim' },
}

/**
 * A data-binding scorecard: for every contract section it shows whether the
 * live payload bound data, came back empty, is missing, or is intentionally
 * unavailable — plus a headline "X of Y sections bound". Lets you see at a
 * glance how much of the dashboard the API is actually feeding.
 */
function CoverageReport({ data, index }) {
  // Collapsed on load: a diagnostic panel, so it stays out of the way until opened.
  const [open, setOpen] = useState(false)
  const { rows, totals } = analyzeCoverage(data)
  if (rows.length === 0) return null

  const pct = totals.total ? Math.round((totals.bound / totals.total) * 100) : 0

  return (
    <Panel
      title="Live data coverage"
      hint={`${totals.bound} of ${totals.total} sections bound (${pct}%)`}
      index={index}
      action={
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="coverage-body"
        >
          {open ? 'Hide' : 'Show'}
          <ArrowDownIcon className={`size-3.5 transition-transform duration-fast ${open ? 'rotate-180' : ''}`} />
        </Button>
      }
    >
      {open && (
      <div id="coverage-body">
      {/* headline counters */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {['bound', 'empty', 'missing', 'na'].map((s) => (
          <div key={s} className="rounded-xl border border-line px-3 py-2">
            <span className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${STATUS_META[s].dot}`} aria-hidden="true" />
              <span className="text-2xs text-muted">{STATUS_META[s].label}</span>
            </span>
            <span className="font-head mt-1 block text-2xl font-bold tabular-nums">
              {totals[s]}
            </span>
          </div>
        ))}
      </div>

      {/* progress bar: bound vs the rest */}
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-ink-faint" aria-hidden="true">
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>

      {/* per-section grid */}
      <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2">
        {rows.map((r) => (
          <li
            key={r.key}
            title={r.detail}
            className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2"
          >
            <span className={`size-2.5 shrink-0 rounded-full ${STATUS_META[r.status].dot}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{r.label}</span>
              <span className="block truncate text-2xs text-muted">
                <code className="text-muted">{r.key}</code> · {r.detail}
              </span>
            </span>
            <Badge tone={STATUS_META[r.status].tone}>{STATUS_META[r.status].label}</Badge>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-2xs text-muted">
        <strong>Bound</strong> = API returned data the UI draws. <strong>Empty</strong> = key
        present but no rows (nothing to chart). <strong>Missing</strong> = key absent from the
        response. <strong>Not configured</strong> = intentionally null, pending a business
        definition.
      </p>
      </div>
      )}
    </Panel>
  )
}

/* ------------------------------ Target vs actual: period toggles (KRI / KPI) */
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** 1–12 from "2026-01", "2026-01-15", "Jan" or "January"; null if unknown. */
function monthOfPeriod(label) {
  const s = String(label ?? '').trim()
  const iso = s.match(/^\d{4}-(\d{2})/)
  if (iso) return Number(iso[1])
  const q = s.match(/^Q([1-4])$/i)
  if (q) return (Number(q[1]) - 1) * 3 + 1
  const idx = MONTH_NAMES.indexOf(s.slice(0, 3).toLowerCase())
  return idx >= 0 ? idx + 1 : null
}

/** Quarter 1–4 of a month; financial year starts in April. */
function quarterOf(month, financial) {
  const m = financial ? (month + 8) % 12 : month - 1 // 0-based offset into the year
  return Math.floor(m / 3) + 1
}

function sumOrNull(values) {
  const nums = values.filter((v) => v != null)
  return nums.length ? nums.reduce((a, b) => a + b, 0) : null
}

/**
 * Line chart of target vs actual with the same controls as the reference
 * dashboard: Monthly / Quarterly, Q1–Q4 filter, Calendar / Financial year.
 */
function PerformanceChart({ points, to }) {
  const [view, setView] = useState('Monthly')
  const [quarter, setQuarter] = useState('all')
  const [basis, setBasis] = useState('Calendar')
  const financial = basis === 'Financial'

  const rows = toPerformanceLine(points).map((r) => ({
    ...r,
    month: monthOfPeriod(r.label),
    // "2026-02-01" reads as "2026-02" on the axis.
    label: /^\d{4}-\d{2}/.test(String(r.label)) ? String(r.label).slice(0, 7) : r.label,
  }))
  const hasActual = rows.some((r) => r.Actual != null)
  const hasTarget = rows.some((r) => r.Target != null)
  // Financial year runs Apr → Mar, so order the months that way.
  const ordered = financial
    ? [...rows].sort((a, b) => ((a.month ?? 0) + 8) % 12 - ((b.month ?? 0) + 8) % 12)
    : rows

  let shown = ordered
  if (quarter !== 'all') {
    shown = ordered.filter((r) => r.month != null && quarterOf(r.month, financial) === Number(quarter))
  }
  if (view === 'Quarterly') {
    shown = [1, 2, 3, 4]
      .map((q) => {
        const inQ = ordered.filter((r) => r.month != null && quarterOf(r.month, financial) === q)
        return {
          label: `Q${q}`,
          Actual: sumOrNull(inQ.map((r) => r.Actual)),
          Target: sumOrNull(inQ.map((r) => r.Target)),
          count: inQ.length,
        }
      })
      .filter((r) => r.count > 0 && (quarter === 'all' || Number(quarter) === Number(r.label.slice(1))))
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SegmentedToggle
          label="Period view"
          value={view}
          onChange={setView}
          options={[
            { id: 'Monthly', label: 'Monthly' },
            { id: 'Quarterly', label: 'Quarterly' },
          ]}
        />
        <SegmentedToggle
          label="Quarter filter"
          value={quarter}
          onChange={setQuarter}
          options={[
            { id: 'all', label: 'All' },
            { id: '1', label: 'Q1' },
            { id: '2', label: 'Q2' },
            { id: '3', label: 'Q3' },
            { id: '4', label: 'Q4' },
          ]}
        />
        <SegmentedToggle
          label="Year basis"
          value={basis}
          onChange={setBasis}
          options={[
            { id: 'Calendar', label: 'Calendar' },
            { id: 'Financial', label: 'Financial' },
          ]}
        />
      </div>
      {!hasActual ? (
        <EmptyState>No readings recorded for this indicator yet.</EmptyState>
      ) : shown.length >= 2 ? (
        <>
          <ChartBox to={to} height={240}>
            <ChartLine
              data={shown}
              series={[
                ...(hasTarget ? [{ key: 'Target', label: 'Target', color: 'var(--color-info)' }] : []),
                { key: 'Actual', label: 'Actual', color: 'var(--color-accent)' },
              ]}
            />
          </ChartBox>
          {!hasTarget && (
            <p className="mt-2 text-2xs text-muted">No target or threshold is set for this indicator.</p>
          )}
        </>
      ) : (
        <EmptyState>Not enough periods to chart this indicator.</EmptyState>
      )}
    </>
  )
}

/**
 * Panel heading from the response. The title follows the reference wording
 * ("Target Vs Actual Performance- KRI / KPI / KRA"); the hint names the selected
 * indicator with its currency / unit when the response has them.
 */
function performanceHeading(kind, series) {
  const label = kind === 'KPI' && /\bKRA\b/i.test(`${series?.source ?? ''} ${series?.indicator ?? ''}`) ? 'KRA' : kind
  const meta = [series?.indicator, formatCurrencyUnit(series ?? {}), series?.measurementUnit]
    .filter(Boolean)
    .join(' · ')
  return {
    title: `Target Vs Actual Performance- ${label}`,
    hint: meta ? `${meta} · by period` : `${label} performance by period`,
  }
}

/** KPI target vs actual. Needs the `kpiPerformanceSeries` section from the API. */
function KpiPerformancePanel({ series: rawSeries, evaluationRows, index }) {
  const hasActual = (list) => list.some((s) => (s.points ?? []).some((p) => p.actual != null))
  const evalSeries = (Array.isArray(evaluationRows) ? evaluationRows : []).map((r) => ({
    recordId: r.id,
    indicator: r.indicator,
    measurementUnit: r.uom,
    source: r.source,
    points: (r.readings ?? []).map((x) => ({ period: x.period, actual: x.actual, target: x.target })),
  }))
  // Prefer the dedicated series; use the KRA & KPI evaluation readings when the
  // series carries no values yet.
  const series = Array.isArray(rawSeries) && hasActual(rawSeries) ? rawSeries : evalSeries.length ? evalSeries : rawSeries
  const present = Array.isArray(series)
  const [selected, setSelected] = useState(null)
  const current = present
    ? (series.find((s) => String(s.recordId) === String(selected)) ?? series.find((s) => hasActual([s])) ?? series[0] ?? null)
    : null
  return (
    <Panel
      title={performanceHeading('KPI', current).title}
      hint={present ? performanceHeading('KPI', current).hint : 'not configured'}
      index={index}
    >
      {!present ? (
        <EmptyState>
          Not configured: the API response has no <code>kpiPerformanceSeries</code> section.
        </EmptyState>
      ) : series.length === 0 ? (
        <EmptyState>No KPI performance in range.</EmptyState>
      ) : (
        <>
          {series.length > 1 && (
            <label className="mb-3 block">
              <span className="mb-1.5 block text-sm font-semibold">Indicator</span>
              <select
                value={String(current?.recordId ?? '')}
                onChange={(e) => setSelected(e.target.value || null)}
                className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
              >
                {series.map((s) => (
                  <option key={s.recordId} value={s.recordId}>
                    {performanceSeriesLabel(s)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {current && (
            <p className="mb-2 text-xs text-muted">
              {current.indicator || `Record ${current.recordId}`}
              {formatCurrencyUnit(current) && ` · ${formatCurrencyUnit(current)}`}
              {current.measurementUnit && ` · ${current.measurementUnit}`}
            </p>
          )}
          <PerformanceChart key={String(current?.recordId)} points={current?.points ?? []} to="kra & kpi" />
        </>
      )}
    </Panel>
  )
}

/* ------------------------------- Heatmap: risks by velocity (scatter) */
const VELOCITY_BANDS = {
  'Very Rapid': { color: 'var(--color-warn)', note: 'impact evident in a month' },
  Rapid: { color: 'var(--color-accent-2)', note: 'impact evident in a quarter' },
  Moderate: { color: 'var(--color-info)', note: 'impact evident in a few quarters' },
  Slow: { color: 'var(--color-accent)', note: 'impact evident in a year' },
  'Very Slow': { color: 'var(--color-muted)', note: 'impact evident over years' },
}

/** Any velocity wording from the API → one of the five bands. */
function velocityBandOf(raw) {
  const s = String(raw ?? '').toLowerCase().replace(/[_-]+/g, ' ').trim()
  if (!s) return null
  if (/very (rapid|fast)|immediate|instant/.test(s)) return 'Very Rapid'
  if (/very slow/.test(s)) return 'Very Slow'
  if (/rapid|fast|short/.test(s)) return 'Rapid'
  if (/slow|long/.test(s)) return 'Slow'
  if (/moderate|medium/.test(s)) return 'Moderate'
  return null
}

/** Impact score (e.g. 18 of 5–25) → 1–5 position using the API's impact axis. */
function impactPosition(score, impactAxis) {
  const n = Number(score)
  if (!Number.isFinite(n)) return 0
  const hit = (impactAxis ?? []).find((a) => n >= a.minScore && n <= a.maxScore)
  if (hit) return hit.position
  return n <= 5 ? Math.round(n) : Math.min(5, Math.max(1, Math.ceil(n / 5)))
}

/** True when the viewport is at least `min` px wide (names on the chart need room). */
function useWide(min = 640) {
  const query = `(min-width:${min}px)`
  const [wide, setWide] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia ? true : window.matchMedia(query).matches,
  )
  useEffect(() => {
    const m = window.matchMedia?.(query)
    if (!m) return undefined
    const on = () => setWide(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return wide
}

/** Fastest first. A band's position here is its speed rank. */
const VELOCITY_ORDER = ['Very Rapid', 'Rapid', 'Moderate', 'Slow', 'Very Slow']

function VelocityPill({ band, label }) {
  const meta = band ? VELOCITY_BANDS[band] : null
  return (
    <span
      className="font-head inline-block shrink-0 rounded px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-white"
      style={{ background: meta?.color ?? 'var(--color-muted)' }}
    >
      {label ?? band ?? 'No velocity'}
    </span>
  )
}

/**
 * Risks by velocity: likelihood × impact, each dot coloured by how fast the
 * risk would bite.
 *
 *   riskInfo    Map of riskId → { rating, owner, score } from the rest of the dashboard
 *   unplotted   risks the API gave no point for: [{ riskId, riskTitle, rating, owner, score }]
 *   onOpenRisk  (title) => void, opens that risk in Data Entry
 */
function VelocityHeatmapPanel({
  points,
  likelihoodAxis,
  impactAxis,
  summary,
  index,
  riskInfo = new Map(),
  unplotted = [],
  onOpenRisk,
}) {
  const wide = useWide()
  const present = Array.isArray(points)
  const axisName = (axis, position) => axis?.find((a) => a.position === position)?.displayLabel ?? String(position)

  // 1. Each point → a grid cell and a velocity band.
  const placed = (present ? points : [])
    .map((p) => {
      const band = velocityBandOf(p.velocityBand ?? p.velocity)
      const x = impactPosition(p.impact, impactAxis)
      const y = Math.round(Number(p.likelihood)) || 0
      const title = String(p.displayLabel ?? p.riskId ?? '')
      const info = riskInfo.get(String(p.riskId)) ?? {}
      return { p, band, x, y, title, id: p.riskId, ...info }
    })
    .filter((d) => d.x > 0 && d.y > 0 && d.y <= 5)

  // 2. Risks that share a cell would sit on top of each other: stack them
  //    vertically inside the cell so each stays visible and labelled.
  const perCell = new Map()
  for (const d of placed) {
    const k = `${d.x}-${d.y}`
    perCell.set(k, [...(perCell.get(k) ?? []), d])
  }
  const data = []
  for (const group of perCell.values()) {
    const n = group.length
    const step = n > 1 ? Math.min(0.26, 0.6 / (n - 1)) : 0
    group.forEach((d, i) => {
      const meta = d.band ? VELOCITY_BANDS[d.band] : null
      const said = String(d.p.velocity ?? '').trim()
      data.push({
        x: d.x,
        y: d.y + ((n - 1) / 2 - i) * step,
        name: d.title.length > 22 ? `${d.title.slice(0, 21)}…` : d.title,
        fullName: d.title,
        where: `${axisName(likelihoodAxis, d.y)} likelihood × ${axisName(impactAxis, d.x)} impact`,
        velocity: d.band ? (said && said !== d.band ? `${d.band} — ${said}` : d.band) : 'Velocity not set',
                color: meta?.color ?? 'var(--color-muted)',
        r: 7,
        hollow: !d.band, // no velocity: an open ring, so it is not mistaken for "Very Slow"
      })
    })
  }

  // 3. Cell tint from the heat map's own zones, when it has them.
  const zones = Array.isArray(summary?.cells)
    ? summary.cells
        .filter((c) => c.likelihoodPosition != null && c.impactPosition != null)
        .map((c) => ({
          x: c.impactPosition,
          y: c.likelihoodPosition,
          color: (RISK_BAND_COLORS[normalizeRiskBand(c.cellLevelKey)] ?? RISK_BAND_COLORS.Unassessed).fill,
        }))
    : null

  const ticks = (axis) =>
    Array.isArray(axis) && axis.length
      ? [...axis].sort((a, b) => a.position - b.position).map((a) => ({ value: a.position, label: a.displayLabel }))
      : null

  const total = summary?.totalRisks
  const notPlotted = total != null ? Math.max(0, total - placed.length) : unplotted.length
  const moreUnlisted = Math.max(0, notPlotted - unplotted.length)
  const countByBand = new Map()
  for (const d of placed) if (d.band) countByBand.set(d.band, (countByBand.get(d.band) ?? 0) + 1)
    const noVelocity = placed.filter((d) => !d.band).length
  const fastest = VELOCITY_ORDER.find((b) => countByBand.has(b)) ?? null
  const fastCount = (countByBand.get('Very Rapid') ?? 0) + (countByBand.get('Rapid') ?? 0)
  // Fastest first, then the higher score.
  const listed = [...placed].sort(
    (a, b) =>
      (a.band ? VELOCITY_ORDER.indexOf(a.band) : 9) - (b.band ? VELOCITY_ORDER.indexOf(b.band) : 9) ||
      (Number(b.score) || 0) - (Number(a.score) || 0),
  )

  return (
    <Panel
      title="Heatmap — risks by velocity"
      hint={
        !present
          ? 'not configured'
          : `likelihood × impact, coloured by velocity${total != null ? ` · ${placed.length} of ${total} risks plotted` : ''}`
      }
      index={index}
    >
      {!present ? (
        <EmptyState>
          Not configured: the API response has no <code>velocityHeatmap</code> section.
        </EmptyState>
      ) : placed.length === 0 && unplotted.length === 0 ? (
        <EmptyState>No risk has a velocity point in range.</EmptyState>
      ) : (
        <div className="grid gap-4">
          {/* ---- at a glance */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <HeatmapStat
              label="On the chart"
              value={total != null ? `${placed.length} of ${total}` : String(placed.length)}
              sub="risks the API placed by velocity"
            />
            <HeatmapStat
              label="Not on the chart"
              value={String(notPlotted)}
              sub={notPlotted > 0 ? 'the API returned no velocity point' : 'every risk is placed'}
              tone={notPlotted > 0 ? 'warn' : undefined}
            />
            <div className="rounded-xl border border-line px-3 py-2">
              <span className="block text-2xs text-muted">Fastest on the chart</span>
              <span className="mt-1 block">
                {fastest ? <VelocityPill band={fastest} /> : <span className="font-head text-xl font-bold">—</span>}
              </span>
              <span className="block text-[10px] leading-snug text-muted">
                {fastest ? `${countByBand.get(fastest)} at this speed` : 'nothing plotted yet'}
              </span>
            </div>
            <HeatmapStat label="Fast-moving ⚡" value={String(fastCount)} sub="Rapid or Very Rapid" />
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
            {/* ---- the chart */}
            <div className="min-w-0">
              {placed.length === 0 ? (
                <EmptyState>No risk has a likelihood × impact position on this chart.</EmptyState>
              ) : (
                <ChartBox to="risk assessment" height={380}>
                  <ChartScatter
                    data={data}
                    height={380}
                    xTicks={ticks(impactAxis)}
                    yTicks={ticks(likelihoodAxis)}
                    zones={zones}
                    labels={wide}
                  />
                </ChartBox>
              )}

              {/* ---- how to read it */}
              <div className="mt-3 grid gap-2 rounded-xl border border-line px-3 py-2.5 text-2xs text-muted">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
                  {VELOCITY_ORDER.map((band) => (
                    <span key={band} className="grid gap-0.5">
                      <span className="flex items-center gap-1.5 text-ink">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: VELOCITY_BANDS[band].color }} aria-hidden="true" />
                        <span className="font-semibold">{band}</span>
                        <span className="font-semibold tabular-nums">({countByBand.get(band) ?? 0})</span>
                      </span>
                      <span className="text-[10px] leading-snug">{VELOCITY_BANDS[band].note}</span>
                    </span>
                  ))}
                  {noVelocity > 0 && (
                    <span className="grid gap-0.5">
                      <span className="flex items-center gap-1.5 text-ink">
                        <span className="size-2.5 shrink-0 rounded-full border-2 border-dashed" style={{ borderColor: 'var(--color-muted)' }} aria-hidden="true" />
                        <span className="font-semibold">No velocity</span>
                        <span className="font-semibold tabular-nums">({noVelocity})</span>
                      </span>
                      <span className="text-[10px] leading-snug">placed, but no velocity set</span>
                    </span>
                  )}
                </div>
                <p className="leading-snug">
                  <span className="font-head font-semibold text-ink">Dot colour = velocity.</span>{' '}
                  {zones ? 'The tint behind each cell is its zone, as on the Risk heat map. ' : ''}
                  Risks in the same cell are stacked so each stays visible.
                </p>
              </div>
            </div>

            {/* ---- what is on the chart, and what is not */}
            <div className="grid gap-3">
              <section className="rounded-xl border border-line">
                <h3 className="font-head border-b border-line px-3 py-2 text-xs font-semibold">
                  Risks on the chart <span className="text-muted tabular-nums">({placed.length})</span>
                </h3>
                {placed.length === 0 ? (
                  <p className="px-3 py-3 text-2xs text-muted">No risk has a velocity point yet.</p>
                ) : (
                  <ul className="m-0 grid max-h-[26rem] list-none gap-0 overflow-y-auto p-0">
                    {listed.map((d) => (
                      <li key={d.id} className="border-b border-line last:border-b-0">
                        <button
                          type="button"
                          onClick={() => onOpenRisk?.(d.title)}
                          className="grid w-full gap-0.5 px-3 py-2 text-left hover:bg-sheen"
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-head min-w-0 text-xs font-semibold break-words">{d.title}</span>
                            <VelocityPill band={d.band} label={d.band ? undefined : 'No velocity'} />
                          </span>
                          <span className="text-[11px] leading-snug text-muted">
                            {axisName(likelihoodAxis, d.y)} × {axisName(impactAxis, d.x)}
                            {d.p.velocity && d.band && String(d.p.velocity) !== d.band ? ` · “${d.p.velocity}”` : ''}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-snug text-muted">
                            {d.rating ? <LevelPill level={d.rating} /> : null}
                            {d.score != null && <span className="font-semibold text-ink tabular-nums">Residual {d.score}</span>}
                            {d.owner ? <span>{d.owner}</span> : null}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {(unplotted.length > 0 || notPlotted > 0) && (
                <section className="rounded-xl border border-warn/35">
                  <h3 className="font-head border-b border-warn/35 px-3 py-2 text-xs font-semibold text-warn">
                    Not on the chart <span className="tabular-nums">({notPlotted})</span>
                  </h3>
                  <p className="px-3 pt-2 text-[11px] leading-snug text-muted">
                    The API returned no velocity point for these risks. If a velocity, likelihood or impact is missing on a
                    risk's review, filling it in should place it on the chart.
                  </p>
                  <ul className="m-0 mt-1 grid max-h-[22rem] list-none gap-0 overflow-y-auto p-0">
                    {unplotted.map((r) => (
                      <li key={r.riskId} className="border-t border-line first:border-t-0">
                        <button
                          type="button"
                          onClick={() => onOpenRisk?.(r.riskTitle)}
                          className="grid w-full gap-0.5 px-3 py-2 text-left hover:bg-sheen"
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-head min-w-0 text-xs font-semibold break-words">{r.riskTitle}</span>
                            {r.rating ? <LevelPill level={r.rating} /> : null}
                          </span>
                          <span className="text-[11px] leading-snug text-muted">
                            {r.score != null && <span className="font-semibold text-ink tabular-nums">Residual {r.score}</span>}
                            {r.owner ? `${r.score != null ? ' · ' : ''}${r.owner}` : ''}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {moreUnlisted > 0 && (
                    <p className="border-t border-line px-3 py-2 text-[11px] text-muted">
                      +{moreUnlisted} more not loaded on this page.
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}
/* ------------------------------------------- Risk register CSV export */
/**
 * Downloads the whole register (the backend ignores page/size for the CSV) for
 * the selected year, period, company, branch and function.
 * GET /erm/dashboard/erm-summary/risk-register.csv
 */
function RiskRegisterExportButton({ query = {} }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function download() {
    setBusy(true)
    setError(null)
    try {
      const { year, periodType, companyId, branchId, functionId } = query
      const blob = await dashboardApi.downloadErmRiskRegisterCsv({
        year,
        periodType,
        companyId,
        branchId,
        functionId,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `risk-register_${periodType || 'YEAR'}_${year || new Date().getFullYear()}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err?.message || 'Could not download the risk register.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="flex items-center gap-2">
      {error && (
        <span role="alert" className="text-2xs text-warn">
          {error}
        </span>
      )}
      <Button size="sm" variant="ghost" Icon={ArrowDownIcon} onClick={download} disabled={busy} aria-busy={busy}>
        {busy ? 'Downloading…' : 'Export CSV'}
      </Button>
    </span>
  )
}

/* ------------------------------------------- stat card → risk details */
/**
 * Lists the risks behind a stat card's number. Built from data the dashboard
 * already holds (movement summary, register, rating & appetite, top risks), so
 * it opens instantly and needs no extra request.
 */
function RiskDetailModal({ detail, onClose, onOpenDataEntry, onOpenReview }) {
  const rows = detail?.rows ?? []
  const review = detail?.review ?? []

  // When a row's appetite is UNKNOWN, read the Risk Review listing so what is
  // actually saved there can be shown beside it. Read-only evidence: the value
  // the backend returned is never replaced. Skipped when no row needs it.
  const needsCheck = rows.some((r) => String(r.appetite ?? '').toUpperCase() === 'UNKNOWN')
  const [reviews, setReviews] = useState({ state: 'idle', list: [] })
  useEffect(() => {
    if (!detail || !needsCheck) {
      setReviews({ state: 'idle', list: [] })
      return undefined
    }
    let cancelled = false
    setReviews({ state: 'loading', list: [] })
    // Background: this is a side lookup and must not raise the full-screen loader.
    inBackground(() => riskApi.getAllRiskReviews({ page: 0, size: 100 }))
      .then((d) => {
        if (cancelled) return
        const list = Array.isArray(d) ? d : (d?.content ?? d?.data ?? [])
        setReviews({ state: 'ready', list })
      })
      .catch(() => {
        if (!cancelled) setReviews({ state: 'error', list: [] })
      })
    return () => {
      cancelled = true
    }
  }, [detail, needsCheck])

  /** What the listing holds for a row, or the state of the lookup. */
  const checkFor = (r) => {
    if (reviews.state === 'loading') return { state: 'loading' }
    if (reviews.state === 'error') return { state: 'error' }
    if (reviews.state !== 'ready') return null
    return appetiteFromReviews(reviews.list, { riskId: r.riskId, title: r.riskTitle })
  }
  const [copied, setCopied] = useState(false)
  // Risk ID + the raw response fields, as JSON, ready to send to the backend.
  async function copyReview() {
    try {
      const withCheck = review.map((raw) => {
        const row = rows.find((x) => String(x.riskId) === String(raw.riskId))
        const c = row ? checkFor(row) : null
        return c && c.state && !['loading', 'error'].includes(c.state)
          ? { ...raw, riskReviewListing: { state: c.state, savedAppetite: c.raw ?? null, reviewId: c.reviewId ?? null } }
          : raw
      })
      await navigator.clipboard.writeText(JSON.stringify(withCheck, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }
  const expected = detail?.expected
  return (
    <Modal
      wide
      open={detail != null}
      title={detail?.title ?? ''}
      description={detail ? `${rows.length} risk${rows.length === 1 ? '' : 's'}` : undefined}
      onClose={onClose}
      footer={
        <>
          {review.length > 0 && (
            <Button variant="ghost" onClick={copyReview}>
              {copied ? 'Copied' : `Copy ${review.length} unknown-appetite for review`}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={onOpenDataEntry}>
            Open in Data entry
          </Button>
        </>
      }
    >
      {rows.length === 0 ? (
        <EmptyState>No risks to show for this card.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <DataTable
            caption={detail.title}
            rows={rows}
            rowKey={(r) => r.riskId}
            columns={[
              { key: 'riskId', label: 'Risk ID' },
              { key: 'riskTitle', label: 'Risk' },
              { key: 'category', label: 'Category' },
              { key: 'owner', label: 'Owner' },
              { key: 'rating', label: 'Rating' },
              { key: 'appetite', label: 'Appetite' },
              { key: 'acceptance', label: 'Acceptance' },
              { key: 'listing', label: 'Listing' },
            ]}
            cell={(r, c) => {
              switch (c.key) {
                case 'riskId':
                  return <span className="text-xs text-muted tabular-nums">{r.riskId}</span>
                case 'riskTitle':
                  return <span className="font-head text-sm font-semibold">{r.riskTitle}</span>
                case 'rating':
                  return <RatingPill label={r.rating} />
                case 'appetite': {
                  const a = appetiteDisplay(r.appetite, checkFor(r))
                  return (
                    <span className="block text-xs">
                      <span className="whitespace-nowrap">{a.text}</span>
                      {a.note && (
                        <span className={`mt-0.5 block max-w-52 text-2xs leading-snug ${a.mismatch ? 'font-semibold text-warn' : 'text-muted'}`}>
                          {a.note}
                        </span>
                      )}
                    </span>
                  )
                }
                case 'listing':
                  return (
                    <Button size="sm" variant="ghost" onClick={() => onOpenReview?.(r)}>
                      Open review
                    </Button>
                  )
                default:
                  return <span className="text-xs whitespace-nowrap">{r[c.key] ? prettyStatus(r[c.key]) : '—'}</span>
              }
            }}
          />
        </div>
      )}
      {expected != null && Number(expected) !== rows.length && (
        <p className="mt-3 text-2xs text-muted">
          The card counts {expected}, but only {rows.length} could be matched from the loaded
          data. Open Data entry for the full list.
        </p>
      )}
    </Modal>
  )
}

/**
 * Blocks that start HALF width, so each pair of charts sits side by side and either
 * one can be dragged left or right. Everything else starts full width.
 */
const DEFAULT_HALF_BLOCKS = [
  'pie:risk-summary-by-source',
  'pie:erm-risk-summary',
  'pie:risk-summary-by-impact',
  'pie:risk-summary-priority-based',
  'pie:risk-summary-by-treatment-strategy',
  'pie:qualitative-and-quantitative-risk-analysis',
  'panel:rating-wise-status-overview',
  'pie:risk-appetite-status',
  'pie:risk-ratings-status-overview',
  'pie:risk-register-type',
  'panel:erm-maturity-company-wise',
  'panel:erm-maturity-function-wise',
  'panel:reporting-frequency',
  'panel:risk-by-status',
  'panel:my-action-items',
  'panel:approval-queue',
]

/* ---------------------------------------- §17 extra graphs (presence-checked) */
const BAND_KEYS = new Set(['critical', 'high', 'medium', 'low', 'very low', 'very_low', 'verylow', 'unassessed'])

/**
 * Graphs that only render when the API returns their key. An absent key shows
 * a "Not configured" note instead of an empty chart.
 */
const EXTRA_GRAPHS = [
  { key: 'departmentExposure', title: 'Department-wise risk exposure', hint: 'department from Risk Identification · rating from Risk Review', to: 'risk review', joinBy: 'department', stacked: true },
  { key: 'ratingsByLevel', title: 'Risk Acceptance Level', hint: 'entity / functional / location by band', to: 'risk review', stacked: false },
  { key: 'ratingsByCategoryBar', title: 'Risk Rating by Category', hint: 'category from Risk Identification · rating from Risk Review', to: 'risk review', joinBy: 'category', stacked: false },
  { key: 'categoryByBand', title: 'Category-wise ratings', hint: 'category from Risk Identification · rating from Risk Review', to: 'risk review', joinBy: 'category', swap: true, stacked: false },
]

function ExtraGraphPanel({ spec, rows, index, sliceTo = null }) {
  const present = Array.isArray(rows)
  const { data: cData, series: rawSeries } = toBreakdownChart(present ? rows : [])
  // Non-band series (e.g. categories) get a palette instead of band colours.
  const series = rawSeries.map((s, i) => ({
    ...s,
    // Same theme palette as the existing category pie, so colours follow the
    // active company theme instead of fixed hex values.
    color: BAND_KEYS.has(String(s._bandKey).toLowerCase()) ? s.color : CYCLE[i % CYCLE.length],
  }))
  return (
    <Panel title={spec.title} hint={present ? spec.hint : 'not configured'} index={index}>
      {!present ? (
        <EmptyState>
          Not configured: the API response has no <code>{spec.key}</code> section.
        </EmptyState>
      ) : cData.length === 0 ? (
        <EmptyState>No data in range.</EmptyState>
      ) : (
        <ChartBox to={spec.to} sliceTo={sliceTo} height={300}>
          <ChartBarSeries data={cData} series={series} stacked={spec.stacked} height={300} />
        </ChartBox>
      )}
    </Panel>
  )
}

/* ------------------------------------------------------------- the view */

export default function DashboardOverview({
  data,
  loading,
  error,
  onRegisterPage,
  onPerformancePage,
  onSelectPerformanceRecord,
  selectedPerformanceRecordId,
  showCoverage = true,
  onNavigate,
  query,
}) {
  // Jump to the Data Entry listing for a given ERM category. Remembers the
  // target so ErmApiRecordsView preselects it, then routes to that screen.
  const openDataEntry = (categoryName, recordId = null, search = '') => {
    if (!onNavigate) return
    setDataEntryTarget(categoryName, recordId, search)
    onNavigate('data-entry')
  }
  // Stat-card details modal. Declared here, above the early returns below, so
  // the hook order is the same on every render.
  const [riskDetail, setRiskDetail] = useState(null) // { title, rows, expected } | null
  if (loading && !data) {
    return (
      <Panel title="ERM overview" hint="loading live data" index={2}>
        <div className="flex items-center justify-center gap-3 py-8">
          <ClaudeDots size={48} />
          <span className="font-head text-sm font-semibold text-muted">Loading dashboard…</span>
        </div>
      </Panel>
    )
  }

  if (error) {
    return (
      <Panel title="ERM overview" hint="live data" index={2}>
        <EmptyState>
          Couldn’t load the dashboard overview: {error.message || 'request failed'}.
        </EmptyState>
      </Panel>
    )
  }

  if (!data) return null

  const {
    riskLevelSummary = [],
    riskSummaryPriorityBased = [],
    riskByCategory = [],
    riskBySource = [],
    riskByImpact = [],
    treatmentStrategy = [],
    assessmentType = [],
    riskAppetiteStatus = [],
    ratingWiseStatus = [],
    riskHeatmap,
    riskRatingByLocation = [],
    riskRatingByCategory = [],
    functionWiseRiskRating = [],
    riskRatingByOwner = [],
    financialExposureByRisk = [],
    ermMaturityFunctionWise = [],
    ermMaturityCompanyWise = [],
    riskRegister = [],
    riskRegisterPage,
    performanceSeries = [],
    performancePage,
    performance = [],
    // §17–§39 additions (live overview, additive keys).
    riskTrend = [],
    riskByStatus = [],
    topRisks = [],
    riskByDepartment = [],
    reportingFrequencyDistribution = [],
    treatmentPlanStatus = [],
    functionWiseCompliance = [],
    kriEvaluation = [],
    kpiPeriodical = [],
    riskRatingAppetite = [],
    dynamicCategoryRecords = [],
    // Second batch of BE fields now bound.
    ratingsByGroupCompany = [],
    ratingsByCategory = [],
    ratingsByDepartment = [],
    kriStatusOverview = [],
    kriAppetiteEvaluation = [],
    kraKpiEvaluation = [],
    controlEffectiveness,
    approvalQueue = [],
    overdueItems = [],
    myActionItems = [],
    unavailableMetrics = {},
    notes,
  } = data

  const levelBars = toBarData(riskLevelSummary)
  // Headline strip. A value shows only when the API returns it; otherwise the
  // card says "Not configured" (never a fabricated 0).
  const pickNum = (...keys) => {
    for (const k of keys) {
      const v = data[k]
      if (v != null && v !== '' && Number.isFinite(Number(v))) return Number(v)
    }
    return null
  }
  const criticalFromLevels = levelBars.find((b) => String(b.key).toUpperCase() === 'CRITICAL')?.value ?? null
  const headlineCards = [
    { label: 'Total No. of Risk', value: pickNum('totalRisks'), tone: 'info', Icon: GaugeIcon, match: () => true },
    { label: 'Total No. of Critical Risk', value: pickNum('criticalRisks', 'totalCriticalRisks') ?? criticalFromLevels, tone: 'warn', Icon: ShieldIcon, match: (r) => bandOf(r) === 'Critical' },
    { label: 'Within Risk Appetite', value: pickNum('withinRiskAppetite'), tone: 'accent', Icon: ShieldIcon, match: (r) => r.appetite === 'WITHIN' },
    { label: 'Risk Tolerance Breached', value: pickNum('riskToleranceBreached'), tone: 'warn', Icon: ShieldIcon, match: (r) => r.appetite === 'TOLERANCE_BREACHED' },
    { label: 'No of Acceptable Risk', value: pickNum('acceptableRisks', 'acceptableRisk', 'noOfAcceptableRisk'), tone: 'accent', Icon: ShieldIcon, match: (r) => String(r.acceptance ?? '').startsWith('ACCEPTABLE') },
    { label: 'No of Unacceptable Risk', value: pickNum('unacceptableRisks', 'unacceptableRisk', 'noOfUnacceptableRisk'), tone: 'secondary', Icon: ShieldIcon, match: (r) => r.acceptance === 'UNACCEPTABLE_RISK' },
  ]
  const heatmapMatrix = toHeatmapMatrix(riskHeatmap)
  const ratingRows = toRatingStatusRows(ratingWiseStatus)

  // Performance line: the live backend ships every indicator under
  // `performanceSeries` (each with its own `points`), and `performance` is an
  // empty array. Pick the selected series (or the first one), and chart its
  // points. Fall back to the legacy flat `performance` array if that's all
  // that's present.
  const selectedSeries =
    performanceSeries.find(
      (s) => String(s.recordId) === String(selectedPerformanceRecordId),
    ) ??
    // Default to the first indicator that actually has readings.
    performanceSeries.find((s) => (s.points ?? []).some((p) => p.actual != null)) ??
    performanceSeries[0] ??
    null
  // The API leaves `target` null for KRIs. Use the indicator's amber threshold
  // (the level it should stay within) as the target line, as the existing KRI
  // chart does, but only for periods that have an actual reading.
  const thresholdRow = (Array.isArray(kriEvaluation) ? kriEvaluation : []).find(
    (k) => String(k.id) === String(selectedSeries?.recordId),
  )
  const amber = thresholdRow?.amberThreshold
  const perfPoints = selectedSeries?.points
    ? selectedSeries.points.map((p) => ({
        ...p,
        target: p.target ?? (p.actual != null && amber != null ? Number(amber) : null),
      }))
    : Array.isArray(performance) && performance.length
      ? performance
      : []
  const perfLine = toPerformanceLine(perfPoints)
  // The header's KRI / KPI toggle is sent as `indicator`, and the API fills
  // `performanceSeries` with that kind. Name the panel after what it holds.
  const indicatorKind = query?.indicator === 'KPI' ? 'KPI' : 'KRI'

  // Normalise register rows so Likelihood/Status/scores fill regardless of the
  // exact backend key names (see normalizeRegisterRow).
  const registerRows = (Array.isArray(riskRegister) ? riskRegister : []).map(normalizeRegisterRow)
  // The rating & appetite rows can arrive with `inherent: null`. The register
  // carries each risk's inherent SCORE, so when the rating is missing, derive it
  // from that score with the same bands as every other rating. Only risks on the
  // loaded register page can be matched; the rest stay "—".
  const inherentByRiskId = new Map()
  for (const r of registerRows) {
    if (r.riskId != null && r.inherentScore != null && Number(r.inherentScore) > 0) {
      inherentByRiskId.set(String(r.riskId), riskBandFromScore(r.inherentScore))
    }
  }
  const appetiteRows = (Array.isArray(riskRatingAppetite) ? riskRatingAppetite : []).map((r) => {
    const given = r.inherent ?? r.inherentRating
    if (given) return r
    const derived = inherentByRiskId.get(String(r.riskId))
    return derived && derived !== 'Unassessed' ? { ...r, inherent: derived } : r
  })

  // Entity-level maturity for the stepper: prefer the company-wide entry,
  // else the first function entry. Score is 0–100 from the API; the stepper
  // works on the band scale (1–5), so map both the level and the score.
  const maturityEntity = (() => {
    const src = ermMaturityCompanyWise?.[0] ?? ermMaturityFunctionWise?.[0] ?? null
    if (!src) return null
    const score100 = Number(src.totalWeightageScore) || 0
    const levelIdx = MATURITY_BAND_LABELS.findIndex(
      (l) => l.toLowerCase() === String(src.overallMaturityLevel ?? '').toLowerCase(),
    )
    // level 1-based; fall back to deriving the band from the score.
    const current =
      levelIdx >= 0
        ? levelIdx + 1
        : Math.max(1, Math.min(5, Math.ceil(score100 / 20) || 1))
    return { label: src.displayLabel, level: current, score5: score100 / 20 }
  })()

  // Framework scorecard data from live maturity — one point per entity (the
  // API gives a single weighted score per entity, not per-dimension scores,
  // so the radar/bars compare entities rather than fabricating dimensions).
  const maturityAll = [...(ermMaturityFunctionWise ?? []), ...(ermMaturityCompanyWise ?? [])]
  const maturityRadar = maturityAll.map((m) => ({
    label: (m.displayLabel ?? '').length > 12 ? `${m.displayLabel.slice(0, 11)}…` : m.displayLabel,
    value: Math.round(((Number(m.totalWeightageScore) || 0) / 100) * 5),
  }))
  const maturityBars = maturityAll.map((m) => ({
    label: (m.displayLabel ?? '').length > 12 ? `${m.displayLabel.slice(0, 11)}…` : m.displayLabel,
    value: Math.round(Number(m.totalWeightageScore) || 0),
  }))
  // Average maturity = sum of all DEPARTMENT scores ÷ number of departments.
  // The company-wide entry is a separate roll-up, so it is left out; counting it
  // would weight the company score as if it were one more department. Falls
  // back to the company entries only when no department scores exist.
  const maturityScoreOf = (m) => Number(m.totalWeightageScore) || 0
  const departmentScores = (ermMaturityFunctionWise ?? []).filter(
    (m) => m.totalWeightageScore != null && m.totalWeightageScore !== '',
  )
  const averageSource = departmentScores.length ? departmentScores : (ermMaturityCompanyWise ?? [])
  const maturityAudit = averageSource.length
    ? Math.round((averageSource.reduce((s, m) => s + maturityScoreOf(m), 0) / averageSource.length) * 10) / 10
    : null
  const breakdownPanels = [
    { title: 'Risk rating by location', rows: riskRatingByLocation, index: 13, entity: 'location' },
    { title: 'Risk rating by category', rows: riskRatingByCategory, index: 14, entity: 'category', joinBy: 'category' },
    { title: 'Function-wise risk rating', rows: functionWiseRiskRating, index: 15, entity: 'function', joinBy: 'department' },
    { title: 'Risk rating by owner', rows: riskRatingByOwner, index: 16, entity: 'owner', joinBy: 'owner' },
  ]

  // §17–§39 derived data.
  const trendLine = toTrendLine(riskTrend)
  const statusBars = toBarData(riskByStatus)
  // `riskByDepartment` can come back with the department id as its label
  // ("108193"). Other sections of the same response carry the same ids with
  // names, so build an id → name map from them and swap the label in.
  const departmentNames = new Map()
  for (const list of [ratingsByDepartment, data.departmentExposure, functionWiseRiskRating]) {
    for (const row of Array.isArray(list) ? list : []) {
      if (row?.key != null && row.displayLabel && String(row.displayLabel) !== String(row.key)) {
        departmentNames.set(String(row.key), row.displayLabel)
      }
    }
  }
  for (const row of ermMaturityFunctionWise ?? []) {
    const id = row?.departmentIds?.[0]
    if (id != null && row.displayLabel) departmentNames.set(String(id), row.displayLabel)
  }
  const deptBars = toBarData(
    (riskByDepartment ?? []).map((r) => {
      const named = departmentNames.get(String(r.key))
      const isIdLabel = r.displayLabel == null || String(r.displayLabel) === String(r.key)
      return named && isIdLabel ? { ...r, displayLabel: named } : r
    }),
  )
  // Register-type breakdown: not part of the contract yet, so it only renders
  // if the response carries one of these keys.
  const registerTypeBars = toBarData(
    data.riskByRegisterType ?? data.riskRegisterTypeStatus ?? data.riskRegisterTypes ?? [],
  )
  const freqBars = toBarData(reportingFrequencyDistribution)
  const treatmentBars = toBarData(treatmentPlanStatus)
  const complianceRows = toComplianceRows(functionWiseCompliance)
  const kriRows = (Array.isArray(kriEvaluation) ? kriEvaluation : []).map(toKriRow)
  const kpiRows = (Array.isArray(kpiPeriodical) ? kpiPeriodical : []).map(toKpiPeriodicalRow)
  const dynCatReason = unavailableMetrics?.['dynamicCategoryRecords.count']
  // dynamicCategoryRecords.count is intentionally null for now (table-scope
  // pending), so these can't be charted — list the categories with the reason.
  const dynCats = sortCategories(
    Array.isArray(dynamicCategoryRecords) ? dynamicCategoryRecords : [],
    (c) => c.displayLabel,
  )

  // Second batch: rating cuts (breakdown bars), KRI tables, control effectiveness.
  const kriOverviewRows = (Array.isArray(kriStatusOverview) ? kriStatusOverview : []).map(toKriRow)
  const kriAppetiteRows = (Array.isArray(kriAppetiteEvaluation) ? kriAppetiteEvaluation : []).map(toKriRow)
  const kraKpiRows = (Array.isArray(kraKpiEvaluation) ? kraKpiEvaluation : []).map(toKpiPeriodicalRow)
  const ratingCutPanels = [
    { title: 'Ratings by group company', rows: ratingsByGroupCompany, entity: 'company' },
    { title: 'Ratings by category', rows: ratingsByCategory, entity: 'category', joinBy: 'category' },
    { title: 'Ratings by department', rows: ratingsByDepartment, entity: 'department', joinBy: 'department' },
  ]
  const riskMovementSummaryRows = Array.isArray(data.riskMovementSummary?.rows) ? data.riskMovementSummary.rows : []
  const controlByRating = toBarData(controlEffectiveness?.byRating ?? [])

  // ---- Stat-card details: one merged row per risk, from what is already loaded.
  const riskIndex = (() => {
    const byId = new Map()
    const put = (id, patch) => {
      if (id == null) return
      const key = String(id)
      byId.set(key, { riskId: id, ...(byId.get(key) ?? {}), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v != null && v !== '' && v !== '—')) })
    }
    for (const r of riskMovementSummaryRows) put(r.riskId, { riskTitle: r.riskTitle, rating: r.rating, department: r.riskSubTitle })
    for (const r of topRisks ?? []) put(r.riskId, { riskTitle: r.riskTitle, owner: r.owner, rating: r.band })
    for (const r of registerRows) put(r.riskId, { riskTitle: r.riskTitle, category: r.category, owner: r.owner, rating: r.rating, score: r.residualScore })
    for (const r of appetiteRows) {
      put(r.riskId, { rating: r.residual, appetite: r.appetite, acceptance: r.acceptanceStatus })
    }
    return [...byId.values()].map((r) => ({ ...r, riskTitle: r.riskTitle ?? `Risk ${r.riskId}` }))
  })()
  const bandOf = (r) => normalizeRiskBand(r.rating)
  // Risks the heat map did not place: every risk we know of, minus those it plotted.
  // Only risks loaded on this page are known; the panel says how many more there are.
  const plottedIds = new Set((heatmapMatrix?.riskList ?? []).map((r) => String(r.id)))
  const unplottedRisks = riskIndex
    .filter((r) => !plottedIds.has(String(r.riskId)))
    .map((r) => ({ riskId: r.riskId, riskTitle: r.riskTitle, rating: r.rating, owner: r.owner, score: r.score }))
        .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))
  // The same for the velocity chart: rating / score / owner by risk id, and the
  // risks the API gave no velocity point for.
  const riskInfoById = new Map(riskIndex.map((r) => [String(r.riskId), r]))
  const velocityIds = new Set((Array.isArray(data.velocityHeatmap) ? data.velocityHeatmap : []).map((p) => String(p.riskId)))
  const unplottedVelocity = riskIndex
    .filter((r) => !velocityIds.has(String(r.riskId)))
    .map((r) => ({ riskId: r.riskId, riskTitle: r.riskTitle, rating: r.rating, owner: r.owner, score: r.score }))
    .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))
  // The rating & appetite rows carry only a risk id; the title comes from the
  // merged risk list so the listing can be searched by it.
  const titleOfRisk = (id) => riskIndex.find((x) => String(x.riskId) === String(id))?.riskTitle ?? ''
  const openRiskDetail = (title, predicate, expected) => {
    const rows = riskIndex.filter(predicate)
    const ids = new Set(rows.map((r) => String(r.riskId)))
    // Raw rating-and-appetite entries whose appetite the backend could not
    // classify, for the data review it asked for (risk ID + raw fields).
    const review = (Array.isArray(riskRatingAppetite) ? riskRatingAppetite : []).filter(
      (r) => ids.has(String(r.riskId)) && String(r.appetite ?? '').toUpperCase() === 'UNKNOWN',
    )
    setRiskDetail({ title, rows, expected, review })
  }

  /**
   * A bar segment = one entity (category, department, owner…) in one rating band.
   * The entity comes from Risk Identification and the rating from Risk Review, and
   * neither listing has both columns. So work out which risks fall in that entity
   * AND band from the data already loaded, and open Risk Review searched for those
   * risks' titles (the one field the two listings share; "|" separates them).
   *
   *   joinBy  which per-risk value the bar groups by: 'category' | 'department' | 'owner'
   *   swap    true when the axis holds the BAND and the series hold the entity
   *
   * Returns null (the whole Review list opens) when there is no per-risk value to
   * join on, as for location, or when no loaded risk matches.
   */
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const entityBandSlice = (joinBy, swap = false) => {
    if (!joinBy) return null
    return (row, series) => {
      const entity = norm(swap ? (series?.label ?? series?.key) : (row?.label ?? row?.key))
      const band = normalizeRiskBand(
        swap ? (row?.label ?? row?.key) : (series?._bandKey ?? series?.key ?? series?.label),
      )
      if (!entity || band === 'Unassessed') return null
      const titles = riskIndex
        .filter((r) => norm(r[joinBy]) === entity && bandOf(r) === band)
        .map((r) => r.riskTitle)
        .filter(Boolean)
      return titles.length ? { category: 'risk review', search: titles.join('|') } : null
    }
  }

  return (
    <DataEntryLinkContext.Provider value={onNavigate ? openDataEntry : null}>
    <RiskDetailModal
      detail={riskDetail}
      onClose={() => setRiskDetail(null)}
      onOpenDataEntry={() => {
          setRiskDetail(null)
          openDataEntry('risk identification')
        }}
        onOpenReview={(row) => {
          setRiskDetail(null)
          // Risk Review & Evaluation holds Risk Appetite Status; the search box
          // is pre-filled so the listing opens on this risk.
          openDataEntry('risk review', null, row.riskTitle)
        }}
    />
    <SortableBoard storageKey="erm:dashboard-layout:v1" defaultHalf={DEFAULT_HALF_BLOCKS} className="grid gap-4">
      {/* ------------------------------------------- Data coverage scorecard */}
      {showCoverage && <CoverageReport key="coverage" data={data} index={1} />}

      {/* ------------------------------------------- Headline totals (§2) */}
      <div key="headline-stats" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {headlineCards.map((c, i) => (
          <StatCard
            key={c.label}
            label={c.label}
            value={c.value ?? '—'}
            tone={c.tone}
            warn={c.tone === 'warn' && Number(c.value) > 0}
            delta={c.value == null ? 'Not configured' : undefined}
            Icon={c.Icon}
            index={i}
            onClick={c.value == null ? undefined : () => openRiskDetail(c.label, c.match, c.value)}
          />
        ))}
      </div>
      {/* ------------------------------------------- Risk level summary cards */}
      <div key="risk-levels" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {levelBars.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <EmptyState>No risk-level summary in range.</EmptyState>
          </div>
        ) : (
          levelBars.map((b, i) => (
            <StatCard
              key={b.key ?? b.label}
              label={`${b.label} risks`}
              value={b.value}
              tone={bandTone(b.key)}
              warn={bandTone(b.key) === 'warn' && b.value > 0}
              Icon={ShieldIcon}
              index={i}
              onClick={() =>
                openRiskDetail(`${b.label} risks`, (r) => bandOf(r) === normalizeRiskBand(b.key), b.value)
              }
            />
          ))
        )}
      </div>

      {/* ---- Summary PIE cards — SAME look as the static dashboard
             (RiskSummaryCards), fed from the live API's count-item arrays. */}
      <SummaryPie key="pie:risk-ratings-status-overview"
        title="Risk ratings status overview"
        to="risk review"
        subtitle="Risks by residual rating band"
        items={riskLevelSummary}
        index={2.5}
        byBand
      />
      <SummaryPie key="pie:erm-risk-summary"
        title="ERM risk summary"
        to="risk identification" sliceTo={bySearch('risk identification')}
        subtitle="Distribution of risks across categories"
        items={riskByCategory}
        index={3}
      />
      <SummaryPie key="pie:risk-summary-by-source"
        title="Risk summary by source"
        to="risk identification" sliceTo={bySearch('risk identification')}
        subtitle="Where risks originate"
        items={riskBySource}
        index={4}
      />
      {registerTypeBars.length > 0 && (
        <SummaryPie key="pie:risk-register-type"
          title="Summary - Risk register types"
          to="risk identification" sliceTo={bySearch('risk identification')}
          subtitle="Entity, functional and location level risks"
          items={data.riskByRegisterType ?? data.riskRegisterTypeStatus ?? data.riskRegisterTypes ?? []}
          index={4.5}
        />
      )}

      <SummaryPie key="pie:risk-summary-priority-based"
        title="Risk summary: priority-based"
        to="risk assessment"
        subtitle="Risk categorization by priority band"
        items={riskSummaryPriorityBased}
        index={5}
        byBand
      />
      <SummaryPie key="pie:risk-summary-by-impact"
        title="Risk summary by impact"
        to="risk review"
        subtitle="Risk classification by potential impact"
        items={riskByImpact}
        index={7}
        byBand
      />
      {/* Risk Assessment group: how risks are analysed and how they are treated. */}
      <SummaryPie key="pie:qualitative-and-quantitative-risk-analysis"
        title="Qualitative and quantitative risk analysis"
        to="risk assessment" sliceTo={bySearch('risk assessment')}
        subtitle="Risk Assessment · Distribution of risk analysis methodologies"
        items={assessmentType}
        index={8}
      />
      <SummaryPie key="pie:risk-summary-by-treatment-strategy"
        title="Risk summary by treatment strategy"
        to="risk assessment" sliceTo={bySearch('risk assessment')}
        subtitle="Risk Assessment · Distribution of treatment approaches"
        items={treatmentStrategy}
        index={6}
      />

      <SummaryPie key="pie:risk-appetite-status"
        title="Risk appetite status"
        to="risk review" sliceTo={appetiteSlice}
        subtitle="Within appetite / breached / tolerance"
        items={riskAppetiteStatus}
        index={9}
        donut
      />

      <Panel key="panel:rating-wise-status-overview" title="Rating-wise status overview" hint="lifecycle status by band" index={10}>
        {ratingRows.length === 0 ? (
          <EmptyState>No rating-status data in range.</EmptyState>
        ) : (
          <ChartBox to="risk review" height={240}>
            <ChartBarSeries data={ratingRows} series={ratingStatusSeries(ratingWiseStatus)} />
          </ChartBox>
        )}
      </Panel>

      {/* ------------------------------------------------------- Heatmap */}
      <Panel key="panel:risk-heat-map"
        title="Risk heat map"
        hint={
          heatmapMatrix && heatmapMatrix.plottedRisks != null
            ? `${heatmapMatrix.plottedRisks} of ${heatmapMatrix.totalRisks ?? '—'} plotted · likelihood × impact`
            : 'likelihood × impact'
        }
        index={11}
      >
        {!heatmapMatrix ? (
          <EmptyState>No heatmap data in range.</EmptyState>
        ) : (
          <OverviewHeatmap
            matrix={heatmapMatrix}
            unplotted={unplottedRisks}
            onOpenAll={onNavigate ? () => openDataEntry('risk assessment') : undefined}
            onOpenRisk={onNavigate ? (title) => openDataEntry('risk review', null, title) : undefined}
          />
        )}
      </Panel>

      <VelocityHeatmapPanel key="panel:velocity-heatmap"
        points={data.velocityHeatmap}
        likelihoodAxis={data.likelihoodAxis ?? riskHeatmap?.likelihoodAxis}
        impactAxis={data.impactAxis ?? riskHeatmap?.impactAxis}
        summary={riskHeatmap}
        index={11.5}
        riskInfo={riskInfoById}
        unplotted={unplottedVelocity}
        onOpenRisk={onNavigate ? (title) => openDataEntry('risk assessment', null, title) : undefined}
      />
      {/* -------------------------------------------- Rating breakdown panels */}
      {breakdownPanels.map(({ title, rows, index, entity, joinBy }) => {
        const { data: bData, series } = toBreakdownChart(rows)
        return (
          <Panel key={title} title={title} hint={`${entity} from Risk Identification · rating from Risk Review`} index={index}>
            {bData.length === 0 ? (
              <EmptyState>No data in range.</EmptyState>
            ) : (
              <ChartBox to="risk review" sliceTo={entityBandSlice(joinBy)} height={Math.max(200, bData.length * 34)}>
                <ChartBarSeries
                  data={bData}
                  series={series}
                  horizontal
                  height={Math.max(200, bData.length * 34)}
                  categoryWidth={150}
                />
              </ChartBox>
            )}
          </Panel>
        )
      })}

      {/* ---------------------------------------- §17 extra graphs */}
      {EXTRA_GRAPHS.map((spec, i) => (
        <ExtraGraphPanel key={spec.key} spec={spec} rows={data[spec.key]} index={16.5 + i / 10} sliceTo={entityBandSlice(spec.joinBy, spec.swap)} />
      ))}
      {/* ---------------------------------------- Financial exposure */}
      <Panel key="panel:financial-exposure-by-risk" lazy title="Financial exposure by risk" hint="annual loss expectancy" index={17} bodyClassName="overflow-x-auto">
        {financialExposureByRisk.length === 0 ? (
          <EmptyState>No quantified exposure in range.</EmptyState>
        ) : (
          <>
          <ChartBox to="risk assessment" height={240}>
            <ChartBar
              data={financialExposureByRisk.map((r) => ({
                label: r.riskTitle ?? String(r.riskId ?? ''),
                value: Number(r.ale ?? r.annualLossExpectancy) || 0,
              }))}
              color="var(--color-accent)"
            />
          </ChartBox>
          <DataTable
            columns={[
              { key: 'riskTitle', label: 'Risk' },
              { key: 'ale', label: 'Annual loss expectancy' },
              { key: 'basis', label: 'Basis' },
            ]}
            rows={financialExposureByRisk}
            rowKey={(r) => r.riskId}
            caption="Annual loss expectancy per risk"
            cell={(row, column) => {
              if (column.key === 'riskTitle')
                return <span className="font-head font-semibold">{row.riskTitle}</span>
              if (column.key === 'ale')
                return (
                  <span className="font-head font-bold tabular-nums whitespace-nowrap">
                    {formatExposure(row)}
                  </span>
                )
              return row.basis ? <Badge tone={row.basis === 'RESIDUAL' ? 'info' : 'neutral'}>{row.basis}</Badge> : <span className="text-muted">—</span>
            }}
          />
          </>
        )}
      </Panel>

      {/* ---------------------- ERM maturity levels: entity-wise (stepper) */}
      <Panel key="panel:erm-maturity-levels-entity-wise" lazy title="ERM maturity levels: entity-wise" hint="current level & progress" index={17.5}>
        {maturityEntity == null ? (
          <EmptyState>No maturity assessment in range.</EmptyState>
        ) : (
          <MaturityStepper
            levels={MATURITY_BAND_LABELS}
            current={maturityEntity.level}
            score={maturityEntity.score5}
            max={MATURITY_BAND_LABELS.length}
          />
        )}
      </Panel>

      {/* ------------------------------------------------- ERM maturity cards */}
      <MaturityPanel key="panel:erm-maturity-function-wise" title="ERM maturity — function-wise" rows={ermMaturityFunctionWise} index={18} />
      <MaturityPanel key="panel:erm-maturity-company-wise" title="ERM maturity — company-wise" rows={ermMaturityCompanyWise} index={19} />

      {/* --------------------- ERM maturity framework scorecard (live) */}
      <Panel key="panel:erm-maturity-framework-scorecard" lazy title="ERM maturity — framework scorecard" hint="entity maturity — radar + scores" index={19.5}>
        {maturityAll.length === 0 ? (
          <EmptyState>No maturity assessment in range.</EmptyState>
        ) : (
          <>
            {maturityAudit != null && (
              <div className="mb-3 flex items-baseline justify-end gap-2">
                <span className="text-xs text-muted">Average maturity</span>
                <span className="font-head text-3xl font-bold text-accent-2">{maturityAudit}%</span>
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="font-head mb-1 text-center text-xs font-semibold">
                  Entity maturity (0–5 band)
                </p>
                <ChartBox to="erm maturity" height={300}>
                  <ChartRadar data={maturityRadar} max={5} />
                </ChartBox>
              </div>
              <div>
                <p className="font-head mb-1 text-center text-xs font-semibold">
                  Entity weighted score (%)
                </p>
                <ChartBox to="erm maturity" height={300}>
                  <ChartBar data={maturityBars} color="var(--color-accent-strong)" unit="%" />
                </ChartBox>
              </div>
            </div>
          </>
        )}
      </Panel>

      {/* --------------------- ERM maturity level criteria & definition */}
      <Panel key="panel:erm-maturity-level-criteria-definition" lazy title="ERM maturity level criteria & definition" index={19.6}>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {MATURITY_CRITERIA.map((b, i) => (
            <div key={b.label} className="rounded-2xl p-3 text-white" style={{ background: b.color }}>
              <div className="flex items-center justify-between">
                <span className="font-head text-sm font-bold">{b.label}</span>
                <span className="font-head text-lg font-bold">{i + 1}</span>
              </div>
              <p className="font-head text-2xs font-bold opacity-90">{b.range}</p>
              <p className="mt-1.5 text-[10px] leading-snug opacity-95">{b.blurb}</p>
            </div>
          ))}
        </div>
      </Panel>

      {/* --------------------------------------- KRI/KPI performance */}
      <Panel key="panel:target-vs-actual"
        title={performanceHeading(indicatorKind, selectedSeries).title}
        hint={performanceHeading(indicatorKind, selectedSeries).hint}
        index={20}
      >
        {performanceSeries.length === 0 && perfLine.length === 0 ? (
          <EmptyState>No indicator performance in range.</EmptyState>
        ) : (
          <>
            {performanceSeries.length > 1 && (
              <label className="mb-3 block">
                <span className="mb-1.5 block text-sm font-semibold">Indicator</span>
                <select
                  value={String(selectedSeries?.recordId ?? '')}
                  onChange={(e) => onSelectPerformanceRecord?.(e.target.value || null)}
                  className="w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none"
                >
                  {performanceSeries.map((s) => (
                    <option key={s.recordId} value={s.recordId}>
                      {performanceSeriesLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {selectedSeries && (
              <p className="mb-2 text-xs text-muted">
                {selectedSeries.indicator || `Record ${selectedSeries.recordId}`}
                {formatCurrencyUnit(selectedSeries) && ` · ${formatCurrencyUnit(selectedSeries)}`}
                {selectedSeries.measurementUnit && ` · ${selectedSeries.measurementUnit}`}
              </p>
            )}

            <PerformanceChart key={String(selectedSeries?.recordId ?? 'legacy')} points={perfPoints} to={indicatorKind === 'KPI' ? 'kra & kpi' : 'risk & kri'} />

            {performanceSeries.length > 0 && (
              <>
                <ul className="m-0 mt-4 grid list-none gap-1.5 p-0">
                  {performanceSeries.map((s) => {
                    const cu = formatCurrencyUnit(s)
                    const isSelected = String(selectedPerformanceRecordId ?? '') === String(s.recordId)
                    return (
                      <li
                        key={s.recordId}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                          isSelected ? 'border-accent bg-sheen' : 'border-line'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {s.indicator || `Record ${s.recordId}`}
                        </span>
                        {s.measurementUnit && (
                          <span className="text-2xs text-muted">{s.measurementUnit}</span>
                        )}
                        {cu && <span className="text-2xs text-muted">{cu}</span>}
                        <span className="text-2xs text-muted tabular-nums">
                          {s.points?.length ?? 0} period{(s.points?.length ?? 0) === 1 ? '' : 's'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                {performancePage && (
                  <Pager
                    page={performancePage.page ?? 0}
                    size={performancePage.size ?? 20}
                    totalElements={performancePage.totalElements}
                    hasNext={performancePage.hasNext}
                    onChange={(p) => onPerformancePage?.(p)}
                    label="indicators"
                  />
                )}
              </>
            )}
          </>
        )}
      </Panel>

      {/* With KPI selected the panel above already shows KPI, so this one is only
          the companion for the KRI view. */}
      {indicatorKind === 'KRI' && (
        <KpiPerformancePanel key="panel:kpi-performance" series={data.kpiPerformanceSeries} evaluationRows={kraKpiEvaluation} index={20.1} />
      )}
      {/* ------------------------------------------------- Risk register */}
      <Panel key="panel:risk-register" lazy
        title="Risk register"
        hint="underlying risks"
        index={21}
        bodyClassName="overflow-x-auto"
        action={<RiskRegisterExportButton query={query} />}
      >
        {registerRows.length === 0 ? (
          <EmptyState>No risks in range.</EmptyState>
        ) : (
          <>
            <DataTable
              columns={[
                { key: 'riskTitle', label: 'Risk' },
                { key: 'category', label: 'Category' },
                { key: 'owner', label: 'Owner' },
                { key: 'likelihood', label: 'Likelihood' },
                { key: 'impact', label: 'Impact' },
                { key: 'inherentScore', label: 'Inherent' },
                { key: 'residualScore', label: 'Residual' },
                { key: 'rating', label: 'Rating' },
                { key: 'status', label: 'Status' },
              ]}
              rows={registerRows}
              rowKey={(r) => r.riskId}
              caption="Risk register"
              cell={(row, column) => {
                if (column.key === 'riskTitle')
                  return <span className="font-head font-semibold whitespace-nowrap">{row.riskTitle}</span>
                if (column.key === 'rating')
                  return row.rating ? <Badge tone={bandTone(row.rating)}>{row.rating}</Badge> : <span className="text-muted">—</span>
                if (column.key === 'status')
                  return row.status ? (
                    <Badge tone="neutral">{prettyStatus(row.status)}</Badge>
                  ) : (
                    <span className="text-muted">—</span>
                  )
                if (['likelihood', 'impact', 'inherentScore', 'residualScore'].includes(column.key))
                  return <span className="tabular-nums">{num(row[column.key])}</span>
                return <span className="text-xs whitespace-nowrap">{row[column.key] ?? '—'}</span>
              }}
            />
            {riskRegisterPage && (
              <Pager
                page={riskRegisterPage.page ?? 0}
                size={riskRegisterPage.size ?? 20}
                totalElements={riskRegisterPage.totalElements}
                hasNext={riskRegisterPage.hasNext}
                onChange={(p) => onRegisterPage?.(p)}
                label="risks"
              />
            )}
          </>
        )}
      </Panel>

      {/* ------------------------------------------- Risk trend (§18) */}
      <Panel key="panel:risk-trend" title="Risk trend" hint="cumulative risk creation by month" index={21.1}>
        {trendLine.length < 2 ? (
          <EmptyState>Not enough months to chart a trend.</EmptyState>
        ) : (
          <ChartBox to="risk identification" height={240}>
            <ChartLine data={trendLine} series={[{ key: 'Risks', label: 'Cumulative risks', color: 'var(--color-accent)' }]} />
          </ChartBox>
        )}
      </Panel>

      {/* -------------------------------- Status / department / frequency (§19,§20) */}
      <Panel key="panel:risk-by-status" title="Risk by status" hint="lifecycle" index={21.2}>
        {statusBars.length === 0 ? (
          <EmptyState>No status data in range.</EmptyState>
        ) : (
          <ChartBox to="risk identification" height={240}>
            <ChartBar data={statusBars} />
          </ChartBox>
        )}
      </Panel>
      <Panel key="panel:reporting-frequency" title="Reporting frequency" hint="distribution" index={21.3}>
        {freqBars.length === 0 ? (
          <EmptyState>No frequency data in range.</EmptyState>
        ) : (
          <ChartBox to="risk identification" height={240}>
            <ChartBar data={freqBars} color="var(--color-info)" />
          </ChartBox>
        )}
      </Panel>

      {/* Shown only when the API actually returns the section. */}
      {deptBars.length > 0 && (
        <Panel key="panel:risk-by-department" title="Risk by department" hint="count per department" index={21.4}>
          <ChartBox to="risk identification" sliceTo={bySearch('risk identification')} height={Math.max(200, deptBars.length * 34)}>
            <ChartBar data={deptBars} height={Math.max(200, deptBars.length * 34)} color="var(--color-accent-2)" />
          </ChartBox>
        </Panel>
      )}
      {/* ------------------------------------------- Treatment plan status (§23) */}
      <Panel key="panel:treatment-plan-status" title="Treatment plan status" hint="plans by state" index={21.5}>
        {treatmentBars.length === 0 ? (
          <EmptyState>No treatment plans in range.</EmptyState>
        ) : (
          <ChartBox to="risk response" sliceTo={bySearch('risk response')} height={Math.max(200, treatmentBars.length * 34)}>
            <ChartBar data={treatmentBars} height={Math.max(200, treatmentBars.length * 34)} color="var(--color-accent-strong)" />
          </ChartBox>
        )}
      </Panel>

      {/* ------------------------------------------- Risk Response & Treatment (Data entry API) */}
      <RiskResponseTreatmentPanel key="panel:risk-response-treatment"
        index={21.55}
        onOpen={onNavigate ? (id, title) => openDataEntry('risk response', id, title) : undefined}
      />

      {/* ------------------------------------------- Function compliance (§36) */}
      <Panel key="panel:function-wise-treatment-compliance" title="Function-wise treatment compliance" hint="timely / pending / late" index={21.6}>
        {complianceRows.length === 0 ? (
          <EmptyState>No compliance data in range.</EmptyState>
        ) : (
          <ChartBox to="risk response" height={Math.max(200, complianceRows.length * 40)}>
            <ChartBarSeries
              data={complianceRows}
              series={COMPLIANCE_SERIES.map((s) => ({ key: s.label, label: s.label, color: s.color }))}
              horizontal
              height={Math.max(200, complianceRows.length * 40)}
              categoryWidth={150}
            />
          </ChartBox>
        )}
      </Panel>

      {/* ------------------------------------------- Top risks (§21) */}
      <Panel key="panel:top-risks" lazy title="Top risks" hint="highest residual / risk score" index={21.7}>
        {topRisks.length === 0 ? (
          <EmptyState>No risks in range.</EmptyState>
        ) : (
          <ReportTable
            headerBg="var(--color-accent-strong)"
            rowKey={(r) => r.riskId}
            caption="Top risks by score"
            onRowClick={(r) => openDataEntry('risk identification', r.riskId, r.riskTitle)}
            rows={topRisks}
            columns={[
              { key: 'code', label: 'Code', render: (r) => <span className="text-xs text-muted tabular-nums">{r.code}</span> },
              { key: 'riskTitle', label: 'Risk', render: (r) => <span className="font-head block max-w-56 truncate font-semibold">{r.riskTitle}</span> },
              { key: 'owner', label: 'Owner', render: (r) => <span className="text-xs text-muted">{r.owner}</span> },
              { key: 'score', label: 'Score', render: (r) => <span className="text-xs font-semibold tabular-nums">{num(r.score)}</span> },
              { key: 'band', label: 'Band', render: (r) => <RatingPill label={r.band} /> },
              { key: 'treatmentStatus', label: 'Treatment', render: (r) => <span className="text-xs">{r.treatmentStatus ?? '—'}</span> },
            ]}
          />
        )}
      </Panel>

      {/* ------------------------------------------- KRI evaluation (§30/§31) */}
      <Panel key="panel:kri-evaluation" lazy title="KRI evaluation" hint="green / amber / red thresholds · current vs previous" index={21.8} action={<RatingLegend />}>
        {kriRows.length === 0 ? (
          <EmptyState>No KRI data in range.</EmptyState>
        ) : (
          <ReportTable
            headerBg="var(--color-accent-strong)"
            rowKey={(r) => r.id}
            caption="KRI evaluation"
            onRowClick={(r) => openDataEntry('risk & kri', r.id, r.indicator)}
            rows={kriRows}
            columns={[
              { key: 'indicator', label: 'Indicator', render: (r) => <span className="font-head block max-w-44 truncate font-semibold">{r.indicator}</span> },
              { key: 'source', label: 'Source', render: (r) => <span className="text-xs text-muted">{r.source}</span> },
              { key: 'uom', label: 'UOM', render: (r) => <span className="text-xs">{r.uom ?? '—'}</span> },
              { key: 'green', label: 'Green', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.green)}</span> },
              { key: 'amber', label: 'Amber', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.amber)}</span> },
              { key: 'red', label: 'Red', render: (r) => <span className="text-xs tabular-nums">≥ {num(r.red)}</span> },
              { key: 'previous', label: 'Previous', render: (r) => <span className="text-xs tabular-nums text-muted">{num(r.previous)}</span> },
              { key: 'current', label: 'Current', render: (r) => <span className="text-xs font-semibold tabular-nums">{num(r.current)}</span> },
              { key: 'toleranceStatus', label: 'Tolerance', render: (r) => <RatingPill label={r.toleranceStatus} /> },
            ]}
          />
        )}
      </Panel>

      {/* ------------------------------------------- KRA/KPI periodical (§33) */}
      <Panel key="panel:risk-kpi-evaluation-periodical" lazy title="Risk & KPI evaluation — periodical" hint="Q1–Q4 KPI readings" index={21.85} action={<KpiRatingLegend />}>
        {kpiRows.length === 0 ? (
          <EmptyState>No KPI data in range.</EmptyState>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line-strong">
            <div className="bg-accent-2 px-4 py-2">
              <p className="font-head text-sm font-bold text-white">Performance measurement — periodical KPI</p>
            </div>
            <ReportTable
              bare
              headerBg="var(--color-info)"
              rowKey={(r) => r.id}
              caption="KRA & KPI periodical evaluation"
              onRowClick={(r) => openDataEntry('kra & kpi', r.id, r.indicator)}
              rows={kpiRows}
              columns={[
                { key: 'indicator', label: 'Indicator', render: (r) => <span className="font-head block max-w-44 truncate font-semibold">{r.indicator}</span> },
                { key: 'source', label: 'Source', render: (r) => <span className="text-xs text-muted">{r.source}</span> },
                { key: 'uom', label: 'UOM', render: (r) => <span className="text-xs">{r.uom ?? '—'}</span> },
                { key: 'q1', label: 'Q1', render: (r) => <span className="text-xs tabular-nums bg-accent-soft/30">{num(r.q1)}</span> },
                { key: 'q2', label: 'Q2', render: (r) => <span className="text-xs tabular-nums">{num(r.q2)}</span> },
                { key: 'q3', label: 'Q3', render: (r) => <span className="text-xs tabular-nums">{num(r.q3)}</span> },
                { key: 'q4', label: 'Q4', render: (r) => <span className="text-xs tabular-nums">{num(r.q4)}</span> },
                { key: 'status', label: 'Rating', render: (r) => (r.status ? <span className="font-head inline-block rounded px-2 py-1 text-2xs font-bold text-white" style={{ background: 'var(--color-accent)' }}>{r.status}</span> : <span className="text-muted">—</span>) },
              ]}
            />
          </div>
        )}
      </Panel>

      {/* ------------------------------------------- Rating & appetite (§34) */}
      <Panel key="panel:risk-monitoring-reporting-rating-appetite" lazy title="Risk monitoring & reporting — rating & appetite" hint="inherent, residual, appetite & acceptance" index={21.9} action={<RatingLegend />}>
        {riskRatingAppetite.length === 0 ? (
          <EmptyState>No rating/appetite data in range.</EmptyState>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line-strong">
            <div className="px-4 py-2" style={{ background: '#d4b106' }}>
              <p className="font-head text-sm font-bold text-white">Risk movement summary — risk rating &amp; appetite</p>
            </div>
            <ReportTable
            bare
            headerBg="var(--color-accent-strong)"
            rowKey={(r) => r.riskId}
            caption="Risk rating and appetite"
            onRowClick={(r) => openDataEntry('risk review', null, titleOfRisk(r.riskId))}
            rows={appetiteRows}
            columns={[
              { key: 'riskId', label: 'Risk ID', render: (r) => <span className="text-xs text-muted tabular-nums">{r.riskId}</span> },
              { key: 'inherent', label: 'Inherent rating', render: (r) => <RatingPill label={r.inherent} /> },
              { key: 'residual', label: 'Residual rating', render: (r) => <RatingPill label={r.residual} /> },
              { key: 'appetite', label: 'Appetite level', render: (r) => <span className="text-xs">{r.appetite ? prettyStatus(r.appetite) : '—'}</span> },
              { key: 'toleranceStatus', label: 'Tolerance status', render: (r) => <span className="text-xs">{r.toleranceStatus ?? '—'}</span> },
              { key: 'acceptanceStatus', label: 'Acceptance status', render: (r) => <span className="text-xs">{r.acceptanceStatus ? prettyStatus(r.acceptanceStatus) : '—'}</span> },
            ]}
            />
          </div>
        )}
      </Panel>

      {/* ------------------------------------------- Dynamic categories (§37) */}
      <Panel key="panel:dynamic-category-records" lazy title="Dynamic category records" hint="Super-Admin-configured categories" index={21.95}>
        {dynCats.length === 0 ? (
          <EmptyState>No categories configured.</EmptyState>
        ) : (
          <>
            {dynCatReason && (
              <p className="mb-3 text-2xs text-muted">{dynCatReason}</p>
            )}
            <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2">
              {dynCats.map((c) => (
                <li key={c.categoryId} className="flex items-center justify-between gap-2.5 rounded-xl border border-line px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.displayLabel}</span>
                  <Badge tone="neutral">{c.count == null ? 'count n/a' : num(c.count)}</Badge>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {/* ------------------------------------------- Rating cuts (§17 extra) */}
      {ratingCutPanels.map(({ title, rows, entity, joinBy }, i) => {
        const { data: bData, series } = toBreakdownChart(rows)
        return (
          <Panel key={title} title={title} hint={`${entity} from Risk Identification · rating from Risk Review`} index={21.96 + i / 100}>
            {bData.length === 0 ? (
              <EmptyState>No data in range.</EmptyState>
            ) : (
              <ChartBox to="risk review" sliceTo={entityBandSlice(joinBy)} height={Math.max(200, bData.length * 34)}>
                <ChartBarSeries
                  data={bData}
                  series={series}
                  horizontal
                  height={Math.max(200, bData.length * 34)}
                  categoryWidth={150}
                />
              </ChartBox>
            )}
          </Panel>
        )
      })}
      {/* ------------------------------------------- Control effectiveness (§24) */}
      <Panel key="panel:control-effectiveness" title="Control effectiveness" hint="average score & distribution by rating" index={21.99}>
        {controlByRating.length === 0 ? (
          <EmptyState>
            No control assessments in range
            {controlEffectiveness?.assessmentCount != null && ` (${controlEffectiveness.assessmentCount} assessed)`}.
          </EmptyState>
        ) : (
          <>
            {controlEffectiveness?.averageScore != null && (
              <div className="mb-3 flex items-baseline justify-end gap-2">
                <span className="text-xs text-muted">Average score</span>
                <span className="font-head text-3xl font-bold text-accent">{controlEffectiveness.averageScore}</span>
              </div>
            )}
            <ChartBox to="control identification" height={240}>
              <ChartBar data={controlByRating} color="var(--color-info)" />
            </ChartBox>
          </>
        )}
      </Panel>

      {/* ------------------------------------------- KRI status overview (§22) */}
      <Panel key="panel:kri-monitoring" lazy title="KRI monitoring" hint="current reading vs thresholds" index={22.1}>
        {kriOverviewRows.length === 0 ? (
          <EmptyState>No KRIs in range.</EmptyState>
        ) : (
          <ReportTable
            headerBg="var(--color-accent-strong)"
            rowKey={(r) => r.id}
            caption="KRI status overview"
            onRowClick={(r) => openDataEntry('risk & kri', r.id, r.indicator)}
            rows={kriOverviewRows}
            columns={[
              { key: 'indicator', label: 'Indicator', render: (r) => <span className="font-head block max-w-44 truncate font-semibold">{r.indicator}</span> },
              { key: 'source', label: 'Source', render: (r) => <span className="text-xs text-muted">{r.source}</span> },
              { key: 'green', label: 'Green', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.green)}</span> },
              { key: 'amber', label: 'Amber', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.amber)}</span> },
              { key: 'red', label: 'Red', render: (r) => <span className="text-xs tabular-nums">≥ {num(r.red)}</span> },
              { key: 'current', label: 'Current', render: (r) => <span className="text-xs font-semibold tabular-nums">{num(r.current)}</span> },
              { key: 'toleranceStatus', label: 'Tolerance', render: (r) => <RatingPill label={r.toleranceStatus} /> },
              { key: 'status', label: 'Status', render: (r) => (r.status ? <Badge tone="neutral">{r.status}</Badge> : <span className="text-muted">—</span>) },
            ]}
          />
        )}
      </Panel>

      {/* ------------------------------------------- KRI & appetite evaluation (§31) */}
      <Panel key="panel:kri-risk-appetite-evaluation" lazy title="KRI & risk appetite evaluation" hint="appetite bands and tolerance status" index={22.2} action={<RatingLegend />}>
        {kriAppetiteRows.length === 0 ? (
          <EmptyState>No KRI appetite data in range.</EmptyState>
        ) : (
          <ReportTable
            headerBg="var(--color-accent-2)"
            rowKey={(r) => r.id}
            caption="KRI and appetite evaluation"
            onRowClick={(r) => openDataEntry('risk & kri', r.id, r.indicator)}
            rows={kriAppetiteRows}
            columns={[
              { key: 'indicator', label: 'Indicator', render: (r) => <span className="font-head block max-w-44 truncate font-semibold">{r.indicator}</span> },
              { key: 'source', label: 'Source', render: (r) => <span className="text-xs text-muted">{r.source}</span> },
              { key: 'green', label: 'Green', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.green)}</span> },
              { key: 'amber', label: 'Amber', render: (r) => <span className="text-xs tabular-nums">≤ {num(r.amber)}</span> },
              { key: 'red', label: 'Red', render: (r) => <span className="text-xs tabular-nums">≥ {num(r.red)}</span> },
              { key: 'current', label: 'Actual', render: (r) => <span className="text-xs font-semibold tabular-nums">{num(r.current)}</span> },
              { key: 'toleranceStatus', label: 'Tolerance status', render: (r) => <RatingPill label={r.toleranceStatus} /> },
            ]}
          />
        )}
      </Panel>

      {/* ------------------------------------------- KRA & KPI evaluation (§32) */}
      <Panel key="panel:kra-kpi-evaluation" lazy title="KRA & KPI evaluation" hint="KPI ratings vs threshold" index={22.3} action={<KpiRatingLegend />}>
        {kraKpiRows.length === 0 ? (
          <EmptyState>No KRA/KPI data in range.</EmptyState>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line-strong">
            <div className="bg-accent-2 px-4 py-2">
              <p className="font-head text-sm font-bold text-white">Performance measurement — KPI rating</p>
            </div>
            <ReportTable
              bare
              headerBg="var(--color-info)"
              rowKey={(r) => r.id}
              caption="KRA and KPI evaluation"
              onRowClick={(r) => openDataEntry('kra & kpi', r.id, r.indicator)}
              rows={kraKpiRows}
              columns={[
                { key: 'indicator', label: 'Indicator', render: (r) => <span className="font-head block max-w-44 truncate font-semibold">{r.indicator}</span> },
                { key: 'source', label: 'Source', render: (r) => <span className="text-xs text-muted">{r.source}</span> },
                { key: 'uom', label: 'UOM', render: (r) => <span className="text-xs">{r.uom ?? '—'}</span> },
                { key: 'q1', label: 'Q1', render: (r) => <span className="text-xs tabular-nums">{num(r.q1)}</span> },
                { key: 'q2', label: 'Q2', render: (r) => <span className="text-xs tabular-nums">{num(r.q2)}</span> },
                { key: 'q3', label: 'Q3', render: (r) => <span className="text-xs tabular-nums">{num(r.q3)}</span> },
                { key: 'q4', label: 'Q4', render: (r) => <span className="text-xs tabular-nums">{num(r.q4)}</span> },
                { key: 'status', label: 'KRA rating', render: (r) => (r.status ? <span className="font-head inline-block rounded px-2 py-1 text-2xs font-bold text-white" style={{ background: 'var(--color-accent)' }}>{r.status}</span> : <span className="text-muted">—</span>) },
              ]}
            />
          </div>
        )}
      </Panel>

      {/* ------------------------------------------- Approvals & actions (§23/§26) */}
      <Panel key="panel:approval-queue" lazy title="Approval queue" hint="pending approvals assigned to you" index={22.4}>
        {approvalQueue.length === 0 ? (
          <EmptyState>Nothing awaiting your approval.</EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {approvalQueue.map((a) => (
              <li key={a.key ?? a.displayLabel} className="flex items-center justify-between gap-2.5 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{a.displayLabel ?? a.key}</span>
                <span className="flex gap-1.5">
                  <Badge tone="info">{num(a.count)}</Badge>
                  {a.overdue > 0 && <Badge tone="warn">{num(a.overdue)} overdue</Badge>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel key="panel:my-action-items" lazy title="My action items" hint="assigned to you" index={22.5}>
        {myActionItems.length === 0 ? (
          <EmptyState>No action items assigned.</EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {myActionItems.map((m) => (
              <li key={m.id} className="rounded-xl border border-line px-3 py-2">
                <div className="flex items-center justify-between gap-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.displayLabel}</span>
                  {m.priority && <Badge tone={bandTone(m.priority)}>{m.priority}</Badge>}
                </div>
                <span className="text-2xs text-muted">
                  {m.due ? `Due ${m.due}` : 'No due date'}
                  {m.progress != null && ` · ${m.progress}%`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* ------------------------------------------- Overdue items (§26) */}
      <Panel key="panel:overdue-items" lazy title="Overdue items" hint="past due & incomplete" index={22.6}>
        {overdueItems.length === 0 ? (
          <EmptyState>Nothing overdue in range.</EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {overdueItems.map((o) => (
              <li key={`${o.type}-${o.id}`} className="flex items-center justify-between gap-2.5 rounded-xl border border-line px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{o.displayLabel}</span>
                  <span className="block text-2xs text-muted">{o.type}{o.due ? ` · due ${o.due}` : ''}</span>
                </span>
                <Badge tone="warn">Overdue</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* ------------------------------------------- Quick stats */}
      {Array.isArray(data.quickStats) && data.quickStats.length > 0 && (
        <Panel key="panel:quick-stats" title="Quick stats" hint="at a glance" index={22.7}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {data.quickStats.map((s) => (
              <HeatmapStat key={s.key} label={s.displayLabel ?? s.key} value={num(s.value)} />
            ))}
          </div>
        </Panel>
      )}

      {/* ------------------------------------------- ERM maturity (overall + dimensions) */}
      {data.ermMaturity && (
        <Panel key="panel:erm-maturity-overall" title="ERM maturity — overall" hint="score and dimension breakdown" index={22.75}>
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-head text-3xl font-bold text-accent-2">
              {data.ermMaturity.overallScore == null ? '—' : `${Number(data.ermMaturity.overallScore)}%`}
            </span>
            {data.ermMaturity.overallLevel && <Badge tone="info">{data.ermMaturity.overallLevel}</Badge>}
            {data.ermMaturity.targetLevel == null && (
              <span className="text-2xs text-muted">Target level not configured</span>
            )}
          </div>
          {(data.ermMaturity.dimensions ?? []).length === 0 ? (
            <EmptyState>No maturity dimensions in range.</EmptyState>
          ) : (
            <ChartBox to="erm maturity" height={240}>
              <ChartBar
                data={data.ermMaturity.dimensions.map((d) => ({
                  label: d.displayLabel ?? d.key,
                  value: Number(d.score) || 0,
                }))}
                color="var(--color-accent-strong)"
                unit="%"
              />
            </ChartBox>
          )}
        </Panel>
      )}

      {/* ------------------------------------------- Risk movement summary (§29) */}
      {Array.isArray(data.riskMovementSummary?.rows) && (
        <Panel key="panel:risk-movement-summary" lazy title="Risk movement summary" hint={data.riskMovementSummary.year ? `year ${data.riskMovementSummary.year}` : 'latest rating per risk'} index={22.8} action={<RatingLegend />}>
          {riskMovementSummaryRows.length === 0 ? (
            <EmptyState>No risks in range.</EmptyState>
          ) : (
            <ReportTable
              headerBg="var(--color-accent-strong)"
              rowKey={(r) => r.riskId}
              caption="Risk movement summary"
              onRowClick={(r) => openDataEntry('risk review', null, r.riskTitle)}
              rows={riskMovementSummaryRows}
              columns={[
                { key: 'riskTitle', label: 'Risk', render: (r) => <span className="font-head block max-w-56 truncate font-semibold">{r.riskTitle}</span> },
                { key: 'riskSubTitle', label: 'Department', render: (r) => <span className="text-xs text-muted">{r.riskSubTitle ?? '—'}</span> },
                { key: 'rating', label: 'Rating', render: (r) => <RatingPill label={r.rating} /> },
              ]}
            />
          )}
        </Panel>
      )}

      {/* ------------------------------------------- Risk escalation matrix (§28) */}
      {Array.isArray(data.riskEscalationMatrix) && (
        <Panel key="panel:risk-escalation-matrix" lazy title="Risk escalation matrix" hint="priority bands, escalation and definitions" index={22.9}>
          {data.riskEscalationMatrix.length === 0 ? (
            <EmptyState>No escalated risks in range.</EmptyState>
          ) : (
            <ReportTable
              headerBg="var(--color-accent-strong)"
              rowKey={(r, i) => `${r.key}-${i}`}
              caption="Risk escalation matrix"
              rows={data.riskEscalationMatrix}
              columns={[
                { key: 'priorityLabel', label: 'Priority', render: (r) => <RatingPill label={r.priorityLabel ?? r.key} /> },
                { key: 'keyIssue', label: 'Key issue', render: (r) => <span className="font-head block max-w-56 truncate font-semibold">{r.keyIssue ?? '—'}</span> },
                { key: 'escalationResponse', label: 'Escalation', render: (r) => <span className="text-xs">{r.escalationResponse ?? '—'}</span> },
                { key: 'primaryResponsible', label: 'Responsible', render: (r) => <span className="text-xs">{r.primaryResponsible ?? '—'}</span> },
                { key: 'actionPlan', label: 'Action plan', render: (r) => <span className="text-xs text-muted">{r.actionPlan ?? '—'}</span> },
                { key: 'targetDate', label: 'Target date', render: (r) => <span className="text-xs tabular-nums">{r.targetDate ?? '—'}</span> },
                { key: 'status', label: 'Status', render: (r) => (r.status ? <Badge tone="neutral">{r.status}</Badge> : <span className="text-muted">—</span>) },
              ]}
            />
          )}
          {Array.isArray(data.escalationDefinitions) && data.escalationDefinitions.length > 0 && (
            <div className="mt-4">
              <p className="font-head mb-2 text-xs font-semibold">Escalation definitions</p>
              <ReportTable
                headerBg="var(--color-accent-2)"
                rowKey={(r, i) => `${r.key}-${i}`}
                caption="Escalation definitions"
                rows={data.escalationDefinitions}
                columns={[
                  { key: 'level', label: 'Risk level', render: (r) => <RatingPill label={r.level ?? r.key} /> },
                  { key: 'consequence', label: 'Consequence', render: (r) => <span className="text-xs">{r.consequence ?? '—'}</span> },
                  { key: 'actions', label: 'Actions', render: (r) => <span className="text-xs text-muted">{[...new Set(r.actions ?? [])].join('; ') || '—'}</span> },
                ]}
              />
            </div>
          )}
        </Panel>
      )}

      {notes != null && (Array.isArray(notes) ? notes.length > 0 : true) && (
        <Panel key="panel:notes" title="Notes" hint="selection & availability rules" index={22}>
          {Array.isArray(notes) ? (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {notes.map((n, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-muted">
                  <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink-dim" />
                  {n}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">{notes}</p>
          )}
        </Panel>
      )}
    </SortableBoard>
    </DataEntryLinkContext.Provider>
  )
}

/* ------------------------------------------------------------- sub-views */

/**
 * A summary PIE card in the exact style of the static dashboard's
 * RiskSummaryCards: panel title, subtitle, "Total: N", a solid pie, and a
 * colour-matched legend beneath. Feeds on live COUNT ITEM[] so the live data
 * renders with the same look as the static seed cards.
 */
function SummaryPie({ title, subtitle, items = [], index, byBand = false, donut = false, to, sliceTo }) {
  const data = toPieData(items, { byBand })
  const total = data.reduce((s, d) => s + (Number(d.value) || 0), 0)
  return (
    <Panel title={title} index={index}>
      {subtitle && <p className="-mt-1 mb-1 text-xs text-muted">{subtitle}</p>}
      <p className="font-head mb-2 text-sm font-semibold text-accent">Total: {total}</p>
      {data.length === 0 ? (
        <EmptyState>No data in range.</EmptyState>
      ) : (
        <>
          <ChartBox height={200} to={to} sliceTo={sliceTo}>
            <ChartPie data={data} donut={donut} />
          </ChartBox>
          <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-x-3 gap-y-1 p-0">
            {data.map((d) => (
              <li key={d.key ?? d.label} className="flex items-center gap-1.5 text-2xs text-muted">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: d.color }} aria-hidden="true" />
                {d.label} ({d.value})
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}

/** Maturity bands — same model/colours as the static functional overview. */
const MATURITY_BANDS = [
  { label: 'Nascent', min: 0, color: 'var(--color-warn)' },
  { label: 'Emerging', min: 20, color: 'var(--color-accent-2)' },
  { label: 'Developed', min: 40, color: '#d4b106' },
  { label: 'Integrated', min: 60, color: 'var(--color-accent)' },
  { label: 'Advanced', min: 80, color: 'var(--color-accent-strong)' },
]

/** Colour for a maturity row: prefer the server level, else derive from score. */
function maturityColor(level, score) {
  const byLevel = MATURITY_BANDS.find(
    (b) => b.label.toLowerCase() === String(level ?? '').toLowerCase(),
  )
  if (byLevel) return byLevel.color
  const s = Number(score) || 0
  return ([...MATURITY_BANDS].reverse().find((b) => s >= b.min) ?? MATURITY_BANDS[0]).color
}

/** Up to five stars from a 0–100 score. */
function maturityStars(score) {
  return Math.max(1, Math.min(5, Math.round((Number(score) || 0) / 20)))
}

/**
 * ERM maturity — same CARD look as the static functional overview: per-entity
 * card with a 0–100 score, a level badge, a coloured progress bar and stars.
 * Fed from the live API (totalWeightageScore + overallMaturityLevel).
 */
function MaturityPanel({ title, rows = [], index }) {
  return (
    <Panel title={title} hint="score & level per entity" index={index}>
      {rows.length === 0 ? (
        <EmptyState>No maturity entries in range.</EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => {
            const score = Number(r.totalWeightageScore) || 0
            const color = maturityColor(r.overallMaturityLevel, score)
            return (
              <div
                key={r.ermMaturityId ?? r.id ?? r.displayLabel}
                className="rounded-2xl border border-line px-3.5 py-3"
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <span className="font-head max-w-32 truncate text-xs font-semibold">
                    {r.displayLabel}
                  </span>
                  {r.overallMaturityLevel && (
                    <span
                      className="font-head rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white"
                      style={{ background: color }}
                    >
                      {r.overallMaturityLevel}
                    </span>
                  )}
                </div>

                <p className="font-head text-2xl font-bold tabular-nums">
                  {r.totalWeightageScore == null ? '—' : score}
                  <span className="text-xs font-normal text-muted"> /100</span>
                </p>

                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-faint">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, score)}%`, background: color }}
                  />
                </div>

                <div aria-hidden="true" className="mt-1.5 text-xs" style={{ color }}>
                  {'★'.repeat(maturityStars(score))}
                  <span className="text-ink-dim">{'★'.repeat(5 - maturityStars(score))}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}
