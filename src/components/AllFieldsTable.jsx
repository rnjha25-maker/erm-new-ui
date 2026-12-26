import { categoryToModule } from '../lib/dynamicModule'

/**
 * A complete, every-field view of a category's records.
 *
 * Renders one column per category field (resolving relation ids such as
 * owner / department / location to names, and joining array fields like Sub
 * Risk), plus a leading row-number column. Used on the dashboard beneath the
 * purpose-built report tables so the full captured record set is always
 * visible, in real time, from the Data entry records.
 *
 * Props:
 *   category  the fieldCategories entry (gives the field schema)
 *   records   the scope-filtered raw records for that category (db['catrec-…'])
 *   label     (collection, id) => name resolver from ErmContext
 *   title     optional dark-header title
 *   accent    optional header background CSS colour (defaults to --color-ink)
 */
export default function AllFieldsTable({
  category,
  records,
  label = null,
  title = null,
  accent = 'var(--color-ink)',
}) {
  if (!category) return null
  const module = categoryToModule(category)
  const fieldCols = module.fields

  if (!records || records.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No records captured yet.</p>
  }

  const resolve = (field, value) => {
    const rel = field?.relation?.collection
    const toText = (x) => (rel && label ? label(rel, x) : String(x))
    if (Array.isArray(value)) return value.length ? value.map(toText).join(', ') : '—'
    if (value == null || value === '') return '—'
    return toText(value)
  }

  const th =
    'font-head px-3 py-2 text-2xs font-semibold tracking-wide text-white/90 uppercase whitespace-nowrap'

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong">
      <div className="px-4 py-2.5 text-white" style={{ background: accent }}>
        <p className="font-head text-sm font-bold">{title ?? `${category.categoryName} — all fields`}</p>
        <p className="text-2xs text-white/70">
          {records.length} record{records.length === 1 ? '' : 's'} · {fieldCols.length} fields
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-ink-faint text-left" style={{ background: accent }}>
              <th className={th}>#</th>
              {fieldCols.map((f) => (
                <th key={f.key} className={th}>
                  {f.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((rec, i) => (
              <tr key={rec.id ?? i} className="border-t border-line transition-colors duration-fast hover:bg-sheen">
                <td className="px-3 py-2.5 text-xs text-muted tabular-nums">{i + 1}</td>
                {fieldCols.map((f, ci) => (
                  <td key={f.key} className="px-3 py-2.5">
                    <span
                      className={
                        ci === 0
                          ? 'font-head block max-w-56 truncate font-semibold'
                          : 'block max-w-48 truncate text-xs whitespace-nowrap text-muted'
                      }
                    >
                      {resolve(f, rec[f.key])}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
