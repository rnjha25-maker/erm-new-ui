import { useErm } from '../context/ErmContext'
import { SCOPE_KEYS_BY_COLLECTION } from '../lib/modules'
import Button from './Button'
import { PlusIcon, TrashIcon } from './icons'

/**
 * The BRD's "Repeating Section" field type.
 *
 * Three places need it, and all three are a flat list of same-shaped rows:
 *   §5.4 Treatment Actions (1..n)   description, owner, target date, priority
 *   §5.7 Improvement Roadmap        initiative, owner, target date, priority
 *   §6.1 Approval Stages (1..n)     stage name, approver type, approver, SLA
 *
 * So the shape comes from the schema's `itemFields` rather than from three
 * bespoke components. Stages are ordered and the order is meaningful (stage 1
 * approves before stage 2), which is why rows show their index and can be
 * moved rather than only added and removed.
 */
export default function RepeatingSection({ id, field, rows, error, onChange }) {
  const { all, scoped } = useErm()

  const itemFields = field.itemFields ?? []

  function blank() {
    return Object.fromEntries(itemFields.map((f) => [f.key, f.default ?? '']))
  }

  function patch(index, key, value) {
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)))
  }

  function move(index, by) {
    const to = index + by
    if (to < 0 || to >= rows.length) return

    const next = [...rows]
    ;[next[index], next[to]] = [next[to], next[index]]
    onChange(next)
  }

  /** Options for an item field — fixed list or a scope-narrowed relation. */
  function optionsFor(itemField) {
    if (itemField.options) {
      return [
        { value: '', label: `— select ${itemField.label.toLowerCase()} —` },
        ...itemField.options.map((o) => ({ value: o, label: o })),
      ]
    }

    if (!itemField.relation) return null

    const collection = itemField.relation.collection
    const list = SCOPE_KEYS_BY_COLLECTION[collection]
      ? scoped(collection, SCOPE_KEYS_BY_COLLECTION[collection])
      : all(collection)

    return [
      { value: '', label: `— select ${itemField.label.toLowerCase()} —` },
      ...list.map((row) => ({ value: row.id, label: row.name ?? row.title ?? row.id })),
    ]
  }

  return (
    <div className="sm:col-span-2">
      <div className="mb-1.5 flex items-center gap-2">
        <span id={`${id}-label`} className="flex items-center gap-1 text-sm font-semibold">
          {field.label}
          {field.required && (
            <span className="text-warn" aria-hidden="true">
              *
            </span>
          )}
        </span>

        <span className="ml-auto text-2xs text-muted tabular-nums">
          {rows.length} {rows.length === 1 ? 'row' : 'rows'}
        </span>
      </div>

      <div
        role="group"
        aria-labelledby={`${id}-label`}
        className="rounded-2xl border-[1.5px] border-line-strong bg-field p-2.5"
      >
        {rows.length === 0 ? (
          <p className="px-1 py-2 text-xs text-muted">
            None yet. Add the first {field.label.toLowerCase().replace(/s$/, '')}.
          </p>
        ) : (
          <ol className="m-0 list-none space-y-2.5 p-0">
            {rows.map((row, index) => (
              <li
                key={index}
                className="rounded-xl border border-line bg-sheen px-3 py-2.5"
              >
                <div className="mb-2 flex items-center gap-1.5">
                  <span className="font-head grid size-5 shrink-0 place-items-center rounded-sm bg-accent-tint text-2xs font-bold text-accent tabular-nums">
                    {index + 1}
                  </span>

                  <span className="font-head text-2xs font-semibold tracking-wide text-muted uppercase">
                    {field.itemLabel ?? 'Row'}
                  </span>

                  <span className="ml-auto flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move row ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="grid size-6 place-items-center rounded-sm text-muted transition-colors duration-fast hover:bg-ink-faint hover:text-ink disabled:opacity-30"
                    >
                      <Chevron up />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move row ${index + 1} down`}
                      disabled={index === rows.length - 1}
                      onClick={() => move(index, 1)}
                      className="grid size-6 place-items-center rounded-sm text-muted transition-colors duration-fast hover:bg-ink-faint hover:text-ink disabled:opacity-30"
                    >
                      <Chevron />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove row ${index + 1}`}
                      onClick={() => onChange(rows.filter((_, i) => i !== index))}
                      className="grid size-6 place-items-center rounded-sm text-muted transition-colors duration-fast hover:bg-ink-faint hover:text-warn"
                    >
                      <TrashIcon className="size-3" />
                    </button>
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {itemFields.map((itemField) => {
                    const options = optionsFor(itemField)
                    const controlId = `${id}-${index}-${itemField.key}`

                    return (
                      <label key={itemField.key} className="block">
                        <span className="mb-1 block text-2xs font-semibold text-muted">
                          {itemField.label}
                          {itemField.required && (
                            <span className="text-warn" aria-hidden="true">
                              {' '}
                              *
                            </span>
                          )}
                        </span>

                        {options ? (
                          <select
                            id={controlId}
                            value={row[itemField.key] ?? ''}
                            onChange={(e) => patch(index, itemField.key, e.target.value)}
                            className={CONTROL}
                          >
                            {options.map((o) => (
                              <option key={String(o.value)} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id={controlId}
                            type={itemField.type === 'date' ? 'date' : itemField.type === 'number' ? 'number' : 'text'}
                            value={row[itemField.key] ?? ''}
                            maxLength={itemField.maxLength}
                            onChange={(e) => patch(index, itemField.key, e.target.value)}
                            className={CONTROL}
                          />
                        )}
                      </label>
                    )
                  })}
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-2.5">
          <Button
            variant="subtle"
            size="sm"
            Icon={PlusIcon}
            onClick={() => onChange([...rows, blank()])}
          >
            Add row
          </Button>
        </div>
      </div>

      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs font-semibold text-warn">
          {error}
        </p>
      ) : field.hint ? (
        <p className="mt-1 text-xs text-muted">{field.hint}</p>
      ) : null}
    </div>
  )
}

const CONTROL =
  'w-full rounded-lg border border-line-strong bg-field px-2.5 py-1.5 text-sm text-ink focus:border-accent focus:outline-none'

function Chevron({ up = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`size-3 ${up ? 'rotate-180' : ''}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}
