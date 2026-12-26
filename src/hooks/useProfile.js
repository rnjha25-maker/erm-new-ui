import { useEffect, useMemo, useState } from "react";
import { getCurrentUser, getToken, onSessionChange } from "../api";
import { useErm } from "../context/ErmContext";
import { normalizeProfile, profileFromSession } from "../lib/profile";

/**
 * The signed-in account, as it should be displayed.
 *
 * Prefers the backend's `currentUser` (the REAL logged-in identity captured at
 * sign-in) so the name/role match the actual account — falling back to the
 * seed session only in demo mode where no live identity exists. The sidebar
 * card, header chip and profile screen all read this, so they agree.
 *
 * Display only. Authorization stays with the server, which re-checks rights
 * on every request.
 */
export function useProfile() {
  const { session } = useErm();

  // Re-read whenever the stored session changes (new sign-in, sign-out), so a
  // new user's name/role appear immediately rather than after an unrelated
  // render. `tick` just forces the memo below to recompute.
  const [tick, setTick] = useState(0);
  useEffect(() => onSessionChange(() => setTick((n) => n + 1)), []);

  return useMemo(() => {
    const token = getToken();

    // Signed in against the live backend → always show the LIVE identity,
    // even if the cached user is thin. Falling back to the seed session here
    // was the bug that showed a stale demo name ("Rohan Verma") for a real
    // account whose backend profile had a null first/last name.
    if (token) {
      return normalizeProfile(getCurrentUser() ?? {}, token);
    }

    // No live token (demo mode / signed out) → the seed session profile.
    return profileFromSession(session);
  }, [session, tick]);
}
