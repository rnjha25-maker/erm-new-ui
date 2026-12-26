/**
 * Ordering rules for the drag-and-drop dashboard board. Pure functions, so the
 * behaviour can be tested without a browser.
 */

/**
 * The order to render in: the user's saved order first, then anything new.
 *
 * - Saved ids that no longer exist (a panel hidden because the API sent no data)
 *   are skipped, not dropped from storage by this function.
 * - An id that is not in the saved order (a new panel, or one that was absent
 *   when the layout was saved) is inserted after the item that precedes it in
 *   the default order, so it stays near where the code put it.
 */
export function applyOrder(defaultIds, saved = []) {
  const present = new Set(defaultIds)
  const result = (saved ?? []).filter((id, i, a) => present.has(id) && a.indexOf(id) === i)
  const placed = new Set(result)
  defaultIds.forEach((id, i) => {
    if (placed.has(id)) return
    // Nearest earlier default item that is already in the result.
    let at = 0
    for (let k = i - 1; k >= 0; k -= 1) {
      const pos = result.indexOf(defaultIds[k])
      if (pos >= 0) {
        at = pos + 1
        break
      }
    }
    result.splice(at, 0, id)
    placed.add(id)
  })
  return result
}

/** Move `id` next to `targetId`: before it, or after it when `after` is true. */
export function moveNextTo(order, id, targetId, after = false) {
  if (id === targetId) return order
  const without = order.filter((x) => x !== id)
  const at = without.indexOf(targetId)
  if (at < 0 || !order.includes(id)) return order
  without.splice(after ? at + 1 : at, 0, id)
  return without
}

/** Swap `id` one place up (-1) or down (+1). */
export function stepOrder(order, id, direction) {
  const i = order.indexOf(id)
  const j = i + direction
  if (i < 0 || j < 0 || j >= order.length) return order
  const next = [...order]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/** True when the order differs from the default (so "Reset layout" is useful). */
export function isCustom(defaultIds, order) {
  return order.length !== defaultIds.length || order.some((id, i) => id !== defaultIds[i])
}

/**
 * Where a drop lands relative to the block under the pointer.
 *
 * A half-width block sits beside another one, so the pointer's LEFT/RIGHT half
 * decides (left = before, right = after). A full-width block fills its row, so
 * the TOP/BOTTOM half decides.
 *
 * @returns {boolean} true when the dragged block goes AFTER the target
 */
export function dropAfter(rect, clientX, clientY, targetIsHalf) {
  return targetIsHalf
    ? clientX > rect.left + rect.width / 2
    : clientY > rect.top + rect.height / 2
}

/** Add `id` to the half-width list, or remove it when it is already there. */
export function toggleId(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}

/**
 * Record a width choice as an OVERRIDE of the default. Choosing the default
 * width again removes the override, so a layout that matches the default is not
 * reported as customised.
 */
export function setWidth(overrides, id, width, defaultWidth) {
  const next = { ...overrides }
  if (width === defaultWidth) delete next[id]
  else next[id] = width
  return next
}

/** True when the layout differs from the default: moved blocks or changed widths. */
export function isCustomLayout(defaultIds, order, overrides = {}) {
  const present = new Set(defaultIds)
  return isCustom(defaultIds, order) || Object.keys(overrides).some((id) => present.has(id))
}
