/**
 * A tiny cross-view handoff for "open Data Entry at a specific category".
 *
 * The dashboard tables let a user click a row to jump to the Data Entry
 * listing for the matching ERM category (Risk Identification, KRI, KPI, …).
 * Navigation itself is done via onNavigate('data-entry'); this module just
 * carries WHICH category to preselect, since the two views don't share props.
 *
 * Stored in sessionStorage so it survives the view switch but dies with the
 * tab. ErmApiRecordsView reads it once on load, then clears it.
 */

const KEY = "erm:data-entry:target";

/**
 * Remember the category name (and optional record id and search text) to open
 * next. `search` pre-fills the list's search box, e.g. a risk title.
 */
export function setDataEntryTarget(categoryName, recordId = null, search = "") {
  try {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({
        categoryName: categoryName ?? null,
        recordId: recordId ?? null,
        search: search ? String(search) : "",
      }),
    );
  } catch {
    /* storage blocked — the deep-link just won't preselect */
  }
}

/** Read the pending target without clearing it. */
export function peekDataEntryTarget() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Read and clear the pending target (call once on Data Entry load). */
export function takeDataEntryTarget() {
  const target = peekDataEntryTarget();
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return target;
}
