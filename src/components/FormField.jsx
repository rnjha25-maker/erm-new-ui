/**
 * One labelled control.
 *
 * Covers every input type the module schemas use, so ModuleForm can render a
 * whole form by mapping over a schema's `fields` array. The BRD's "Field
 * Type" column is the vocabulary here:
 *
 *   Text Input          text / email / number
 *   Text Area           textarea
 *   Rich Text           richtext      — toolbar is cosmetic; stores plain text
 *   Dropdown            select  (via `options`)
 *   Multi-select        multiselect   — checkbox chips, stores an array
 *   Date Picker         date
 *   Date Range Picker   daterange     — stores "from|to"
 *   Currency Input      currency      — prefixed, numeric
 *   Numeric Input       number / percent
 *   Numeric Slider      slider        — with live value and optional band name
 *   Tag Input           tags          — stores an array
 *   File Upload         file          — names only; this demo has no backend
 *   Toggle              toggle        — stores a boolean
 *   Auto-generated      auto          — read-only, system-managed
 *
 * `options` turns a field into a <select> (or a chip group when the type is
 * multiselect); each option is `{ value, label }`.
 */

const CONTROL =
  'w-full rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-sm text-ink hover:border-accent/40 focus:border-accent focus:outline-none disabled:cursor-default disabled:bg-ink-faint disabled:font-bold disabled:text-ink disabled:opacity-100 disabled:[-webkit-text-fill-color:currentColor]'

/**
 * Extra classes for a band-coloured control (risk rating / score). Calculated
 * fields are disabled, and the default disabled fade would wash out the band
 * colour, so keep them at full opacity with bold text for high contrast.
 */
const BAND_CONTROL = 'font-bold disabled:cursor-default'

/** Types that render as a plain <input>, mapped to their DOM input type. */
const INPUT_TYPE = {
  text: 'text',
  email: 'email',
  date: 'date',
  number: 'number',
  currency: 'number',
  percent: 'number',
}

export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  options,
  required = false,
  hint,
  error,
  disabled = false,
  placeholder,
  rows = 3,
  full = false,
  field = {},
  controlStyle = null,
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  const span = full ? 'sm:col-span-2' : ''

  /* A toggle puts its label beside the switch, so it skips the shared shell. */
  if (type === 'toggle') {
    const on = value === true || value === 'true'

    return (
      <div className={span}>
        <button
          type="button"
          id={id}
          role="switch"
          aria-checked={on}
          disabled={disabled}
          aria-describedby={describedBy}
          onClick={() => onChange(!on)}
          className="flex w-full items-center gap-3 rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5 text-left transition-colors duration-fast hover:border-accent/40"
        >
          <span
            aria-hidden="true"
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-fast ${
              on ? 'bg-accent' : 'bg-ink-dim'
            }`}
          >
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white transition-[left] duration-fast ease-swift ${
                on ? 'left-4.5' : 'left-0.5'
              }`}
            />
          </span>

          <span className="min-w-0 flex-1 text-sm font-semibold">{label}</span>
          <span className="text-2xs font-semibold text-muted">{on ? 'ON' : 'OFF'}</span>
        </button>

        <Note id={id} hint={hint} error={error} />
      </div>
    )
  }

  return (
    <div className={span}>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-1 text-sm font-semibold"
      >
        {label}
        {required && (
          <span className="text-warn" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {type === 'auto' ? (
        /* System-managed. Shown so the form matches the BRD field list, but
           never editable — the value is assigned on save. */
        <p
          id={id}
          aria-describedby={describedBy}
          className="flex items-center gap-2 rounded-xl border-[1.5px] border-dashed border-line bg-ink-faint px-3.5 py-2.5 text-sm text-muted"
        >
          <span className="font-head truncate">
            {value ? String(value) : 'Assigned automatically'}
          </span>
          <span className="ml-auto shrink-0 text-2xs font-semibold tracking-wide">
            SYSTEM
          </span>
        </p>
      ) : type === 'multiselect' ? (
        <ChipGroup
          id={id}
          options={options ?? []}
          value={toArray(value)}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === 'tags' ? (
        <TagInput
          id={id}
          value={toArray(value)}
          disabled={disabled}
          placeholder={placeholder ?? 'Type and press Enter'}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === 'slider' ? (
        <Slider
          id={id}
          value={value}
          field={field}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === 'daterange' ? (
        <DateRange
          id={id}
          value={value}
          required={required}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === 'color' ? (
        <ColorField
          id={id}
          value={value}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === 'file' ? (
        <FilePicker
          id={id}
          value={toArray(value)}
          multiple={field.multiple}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : options ? (
        <select
          id={id}
          value={value ?? ''}
          required={required}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`${CONTROL} ${controlStyle ? BAND_CONTROL : ''}`}
          style={controlStyle ?? undefined}
        >
          {options.map((option) => (
            <option key={String(option.value)} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : type === 'textarea' || type === 'richtext' ? (
        <div
          className={
            type === 'richtext'
              ? 'overflow-hidden rounded-xl border-[1.5px] border-line-strong bg-field focus-within:border-accent'
              : ''
          }
        >
          {type === 'richtext' && (
            /* Formatting affordance only. The demo stores plain text, so the
               buttons insert markers rather than pretending to be a real
               rich-text engine with hidden markup. */
            <div
              aria-hidden="true"
              className="flex items-center gap-1 border-b border-line bg-sheen px-2 py-1.5"
            >
              {['B', 'I', '•', '1.'].map((mark) => (
                <span
                  key={mark}
                  className="font-head grid size-6 place-items-center rounded-sm text-2xs font-bold text-muted"
                >
                  {mark}
                </span>
              ))}
              <span className="ml-auto pr-1 text-2xs text-muted">Rich text</span>
            </div>
          )}

          <textarea
            id={id}
            rows={type === 'richtext' ? Math.max(rows, 4) : rows}
            value={value ?? ''}
            required={required}
            disabled={disabled}
            placeholder={placeholder}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onChange(e.target.value)}
            className={
              type === 'richtext'
                ? 'w-full resize-y bg-transparent px-3.5 py-2.5 text-sm text-ink focus:outline-none'
                : `${CONTROL} resize-y`
            }
          />
        </div>
      ) : (
        <span className="relative flex items-center">
          {type === 'currency' && (
            <span className="font-head pointer-events-none absolute left-3.5 text-sm font-semibold text-muted">
              {field.currency ?? '¤'}
            </span>
          )}

          <input
            id={id}
            type={INPUT_TYPE[type] ?? 'text'}
            value={value ?? ''}
            required={required}
            disabled={disabled}
            placeholder={placeholder}
            maxLength={field.maxLength}
            min={type === 'percent' ? 0 : field.min === 'today' ? today() : field.min}
            max={type === 'percent' ? 100 : field.max === 'today' ? today() : field.max}
            step={type === 'currency' || type === 'number' ? 'any' : undefined}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onChange(e.target.value)}
            className={`${CONTROL} ${type === 'currency' ? 'pl-9' : ''} ${
              type === 'percent' ? 'pr-9' : ''
            } ${controlStyle ? BAND_CONTROL : ''}`}
            style={controlStyle ?? undefined}
          />

          {type === 'percent' && (
            <span className="font-head pointer-events-none absolute right-3.5 text-sm font-semibold text-muted">
              %
            </span>
          )}
        </span>
      )}

      <Note id={id} hint={hint} error={error} />
    </div>
  )
}

/* ------------------------------------------------------------------ pieces */

function Note({ id, hint, error }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="mt-1 text-xs font-semibold text-warn">
        {error}
      </p>
    )
  }

  if (hint) {
    return (
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
        {hint}
      </p>
    )
  }

  return null
}

/** BRD "Multi-select" — checkbox chips, because the lists are short. */
function ChipGroup({ id, options, value, disabled, describedBy, onChange }) {
  function toggle(option) {
    const next = value.includes(option)
      ? value.filter((v) => v !== option)
      : [...value, option]
    onChange(next)
  }

  if (options.length === 0) {
    return (
      <p className="rounded-xl border-[1.5px] border-dashed border-line px-3.5 py-2.5 text-sm text-muted">
        Nothing available to select yet.
      </p>
    )
  }

  return (
    <div
      id={id}
      role="group"
      aria-describedby={describedBy}
      className="flex flex-wrap gap-1.5 rounded-xl border-[1.5px] border-line-strong bg-field px-2.5 py-2.5"
    >
      {options.map((option) => {
        const on = value.includes(option.value)

        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => toggle(option.value)}
            className={`font-head rounded-lg border px-2.5 py-1.5 text-2xs font-semibold transition-colors duration-fast ${
              on
                ? 'border-accent bg-accent-tint text-accent'
                : 'border-line text-muted hover:border-accent/40 hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/** BRD "Tag Input" — freeform tokens for search and classification. */
function TagInput({ id, value, disabled, placeholder, describedBy, onChange }) {
  function add(event) {
    if (event.key !== 'Enter' && event.key !== ',') return
    event.preventDefault()

    const raw = event.target.value.trim().replace(/,$/, '')
    if (!raw || value.includes(raw)) return

    onChange([...value, raw])
    event.target.value = ''
  }

  return (
    <div className="rounded-xl border-[1.5px] border-line-strong bg-field px-2.5 py-2 focus-within:border-accent">
      {value.length > 0 && (
        <ul className="m-0 mb-1.5 flex list-none flex-wrap gap-1.5 p-0">
          {value.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(value.filter((t) => t !== tag))}
                aria-label={`Remove ${tag}`}
                className="font-head flex items-center gap-1.5 rounded-lg bg-accent-tint px-2 py-1 text-2xs font-semibold text-accent"
              >
                {tag}
                <span aria-hidden="true">x</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        id={id}
        type="text"
        disabled={disabled}
        placeholder={placeholder}
        aria-describedby={describedBy}
        onKeyDown={add}
        className="w-full bg-transparent px-1 py-1 text-sm text-ink focus:outline-none"
      />
    </div>
  )
}

/**
 * BRD "Numeric Slider" — §5.4 Progress (0–100) and the §5.7 maturity
 * dimensions (1–5). `scaleLabels` names the current step, which is what makes
 * a 1–5 maturity score readable as "Defined" rather than just "3".
 */
function Slider({ id, value, field, disabled, describedBy, onChange }) {
  const min = field.min ?? 0
  const max = field.max ?? 100
  const current = Number(value ?? field.default ?? min)
  const band = field.scaleLabels?.[current - 1]
  const pct = max === min ? 0 : ((current - min) / (max - min)) * 100

  return (
    <div className="rounded-xl border-[1.5px] border-line-strong bg-field px-3.5 py-2.5">
      <div className="mb-1.5 flex items-center gap-2">
        <span className="font-head text-base font-bold tabular-nums">{current}</span>
        {band && <span className="text-xs font-semibold text-accent">{band}</span>}
        {!band && max === 100 && <span className="text-xs text-muted">%</span>}
        <span className="ml-auto text-2xs text-muted tabular-nums">
          {min}–{max}
        </span>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={field.step ?? 1}
        value={current}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-valuetext={band ? `${current} — ${band}` : String(current)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full appearance-none rounded-full bg-ink-dim accent-accent"
        style={{
          background: `linear-gradient(to right, var(--color-accent) ${pct}%, var(--color-ink-dim) ${pct}%)`,
        }}
      />
    </div>
  )
}

/** BRD "Date Range Picker". Stored as "from|to" so it stays a flat value. */
function DateRange({ id, value, required, disabled, describedBy, onChange }) {
  const [from = '', to = ''] = String(value ?? '').split('|')

  return (
    <div className="flex items-center gap-2" id={id} aria-describedby={describedBy}>
      <input
        type="date"
        value={from}
        required={required}
        disabled={disabled}
        aria-label="From"
        max={to || undefined}
        onChange={(e) => onChange(`${e.target.value}|${to}`)}
        className={CONTROL}
      />
      <span className="shrink-0 text-xs text-muted">to</span>
      <input
        type="date"
        value={to}
        required={required}
        disabled={disabled}
        aria-label="To"
        min={from || undefined}
        onChange={(e) => onChange(`${from}|${e.target.value}`)}
        className={CONTROL}
      />
    </div>
  )
}

/**
 * BRD "File Upload".
 *
 * Records the selected file names only. This build has no backend and no
 * object storage, so nothing is uploaded — labelling it plainly is better
 * than a progress bar that implies a transfer happened.
 */
function FilePicker({ id, value, multiple, disabled, describedBy, onChange }) {
  function pick(event) {
    const names = [...event.target.files].map((f) => `${f.name} (${Math.ceil(f.size / 1024)} KB)`)
    onChange(multiple ? [...value, ...names] : names.slice(0, 1))
    event.target.value = ''
  }

  return (
    <div className="rounded-xl border-[1.5px] border-dashed border-line-strong bg-field px-3.5 py-2.5">
      <input
        id={id}
        type="file"
        multiple={multiple}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={pick}
        className="w-full text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent-tint file:px-2.5 file:py-1.5 file:text-2xs file:font-semibold file:text-accent"
      />

      {value.length > 0 && (
        <ul className="m-0 mt-2 list-none space-y-1 p-0">
          {value.map((name) => (
            <li key={name} className="flex items-center gap-2 text-xs">
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((n) => n !== name))}
                className="shrink-0 text-2xs font-semibold text-muted hover:text-warn"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-1.5 text-2xs text-muted">
        Names are recorded for the demo; no file leaves your browser.
      </p>
    </div>
  )
}

/**
 * Brand colour picker — the §3.2.1 colour alongside the logo.
 *
 * A native swatch for the pick, a text field for pasting an exact hex, and a
 * clear button so a company can fall back to inheriting its group's colour.
 * Empty is a valid value and means "inherit".
 */
function ColorField({ id, value, disabled, describedBy, onChange }) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(value ?? '') ? value : ''

  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="color"
        value={hex || '#0e8f6b'}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        className="size-10 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-field p-1"
      />
      <input
        type="text"
        value={value ?? ''}
        disabled={disabled}
        placeholder="#RRGGBB — empty inherits the group"
        aria-label="Brand colour hex"
        onChange={(e) => onChange(e.target.value)}
        className={CONTROL}
      />
      {value && !disabled && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="font-head shrink-0 rounded-lg border border-line-strong px-2.5 py-2 text-2xs font-semibold text-muted transition-colors duration-fast hover:bg-sheen hover:text-ink"
        >
          Clear
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ helpers */

function toArray(value) {
  if (Array.isArray(value)) return value
  if (value === '' || value === null || value === undefined) return []
  return [value]
}

function today() {
  return new Date().toISOString().slice(0, 10)
}
