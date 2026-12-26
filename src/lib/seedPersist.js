/**
 * Persist a record into src/db/seed.json via the dev-only `/__save-seed`
 * endpoint (see vite.config.js seedWriterPlugin).
 *
 * Browsers can't write to disk, so this POSTs to the Vite dev middleware which
 * merges the record into the seed file and bumps meta.version. It is a no-op in
 * a production build (the endpoint doesn't exist there) and never throws into
 * the UI — a failed save just logs a warning.
 *
 * Returns a promise resolving to the server result, or null on failure.
 */
export async function persistToSeed(collection, record) {
  if (!collection || !record) return null;
  // Only attempt in dev. import.meta.env.DEV is true under `npm run dev`.
  if (!import.meta.env?.DEV) return null;

  try {
    const res = await fetch("/__save-seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection, record }),
    });
    if (!res.ok) {
      console.warn("[seedPersist] save failed:", res.status);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn("[seedPersist] save error:", err);
    return null;
  }
}
