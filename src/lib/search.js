/** Case-insensitive substring match across the given fields. */
export function filterByText(items, query, keys = ['name']) {
  const needle = query.trim().toLowerCase()
  if (!needle) return items

  return items.filter((item) =>
    keys.some((key) => String(item[key] ?? '').toLowerCase().includes(needle)),
  )
}
