/**
 * The sign-in banner's visibility rule (D-02).
 *
 * `shouldShowSignInBanner` is the one place the question "should this shaper see the offer to
 * sign in right now?" is answered — pure and tested, the same separation
 * `lib/models/autosave.ts`'s `decideAutosave` draws for the autosave timer. A component that
 * inlined this check itself risks getting one of the four signed-in/dismissed combinations
 * wrong; one tested function cannot drift out of sync with itself.
 *
 * Dismissal is stored in `sessionStorage`, not `localStorage`: D-02 asks for a nudge dismissed
 * "for the rest of the visit", and a shaper coming back next week should see the offer again —
 * quietly, once. The two storage helpers below are the only things in this module that touch a
 * browser API; they guard every access behind a `try`/`catch` so they are safe to call from a
 * node test (no `sessionStorage` global at all) and from a server render (same reason), mirroring
 * `components/theme-provider.tsx`'s `getStoredPreference`/`setPreference` guards.
 */

/** Stable storage key, named once here rather than typed again at every call site. */
export const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";

const DISMISSED_VALUE = "true";

export interface ShouldShowSignInBannerInput {
  /** Whether the shaper is currently signed in — read from Clerk. */
  signedIn: boolean;
  /** Whether this banner has already been dismissed this visit. */
  dismissed: boolean;
}

/**
 * Signed out and not dismissed: show it. Every other combination — signed in (with or without
 * a dismissal already recorded) or already dismissed this visit — hides it. A shaper who
 * already has an account is never offered one, and a dismissal holds for the rest of the visit
 * regardless of which screen they land on next.
 */
export function shouldShowSignInBanner({ signedIn, dismissed }: ShouldShowSignInBannerInput): boolean {
  return !signedIn && !dismissed;
}

/**
 * Reads whether this visit's banner has been dismissed. Returns `false` — "not dismissed, so
 * show it" — rather than throwing whenever `sessionStorage` is unavailable (no browser, a
 * server render) or blocked (Safari private mode, cookies disabled) or holds anything other
 * than the exact value `writeBannerDismissal` writes. A browser with storage blocked should
 * still be able to shape a board; it just sees the banner every time instead of once.
 */
export function readBannerDismissal(): boolean {
  try {
    return sessionStorage.getItem(BANNER_DISMISSAL_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

/**
 * Records that this visit's banner has been dismissed. Swallows a storage failure the same way
 * `readBannerDismissal` does — the dismissal still applies to the rest of this render (the
 * caller's own state update), it just will not survive a reload in a browser that blocks
 * storage, which is the correct degradation rather than a thrown error interrupting the click.
 */
export function writeBannerDismissal(): void {
  try {
    sessionStorage.setItem(BANNER_DISMISSAL_KEY, DISMISSED_VALUE);
  } catch {
    // Storage blocked — nothing more to do; see doc comment above.
  }
}

/**
 * The full-rack strip's visibility rule and its own dismissal (Phase 28, D-01): the thin strip on the design pages that
 * says a new board can't be saved because the rack is full. It keeps the sign-in banner's habits, one dismissal per visit
 * in the same storage behind the same guards, under a key of its own, so putting one away never puts the other away.
 */
export const RACK_FULL_STRIP_DISMISSAL_KEY = "shaper-rack-full-strip-dismissed";

export interface ShouldShowRackFullStripInput {
  /** Whether the plan's saved-board number applies to this shaper (never with the plans off, at interim or unread). */
  limited: boolean;
  /** Whether the shaper is signed in, as the server says. A visitor has no rack to be full. */
  signedIn: boolean;
  /** Whether the board on screen has never been saved. Saving over a saved board still works, so it needs no strip. */
  neverSaved: boolean;
  /** Whether the page knows a count, and that count is at or over what the plan saves. */
  full: boolean;
  /** Whether this strip has already been dismissed this visit. */
  dismissed: boolean;
}

/** Shown only when every one of these holds; any other combination hides it. */
export function shouldShowRackFullStrip({ limited, signedIn, neverSaved, full, dismissed }: ShouldShowRackFullStripInput): boolean {
  return limited && signedIn && neverSaved && full && !dismissed;
}

/** Reads whether this visit's full-rack strip has been dismissed; `false` whenever storage is missing or blocked. */
export function readRackFullStripDismissal(): boolean {
  try {
    return sessionStorage.getItem(RACK_FULL_STRIP_DISMISSAL_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

/** Records that this visit's full-rack strip has been dismissed, swallowing a storage failure as the banner's does. */
export function writeRackFullStripDismissal(): void {
  try {
    sessionStorage.setItem(RACK_FULL_STRIP_DISMISSAL_KEY, DISMISSED_VALUE);
  } catch {
    // Storage blocked: the strip comes back on the next page, which is the right way to fail.
  }
}

/**
 * The failed-card strip's visibility rule and its own dismissal (Phase 29, D-06): the thin strip on the design pages and
 * above the rack that says a card failed and by which day to fix it. It keeps the same habits again, one dismissal per
 * visit under a key of its own: put away it stays away for the visit, and on the next visit, while the card is still
 * failed, it is back. Whether there is anything to say is the server's answer (`lib/billing/card-failed-server.ts`).
 */
export const CARD_FAILED_STRIP_DISMISSAL_KEY = "shaper-card-failed-strip-dismissed";

export interface ShouldShowCardFailedStripInput {
  /** Whether the server handed the page a failed card to tell the shaper about. */
  failed: boolean;
  /** Whether this strip has already been dismissed this visit. */
  dismissed: boolean;
}

/** Shown only with something to say, and only until it is put away. */
export function shouldShowCardFailedStrip({ failed, dismissed }: ShouldShowCardFailedStripInput): boolean {
  return failed && !dismissed;
}

/** Reads whether this visit's failed-card strip has been dismissed; `false` whenever storage is missing or blocked. */
export function readCardFailedStripDismissal(): boolean {
  try {
    return sessionStorage.getItem(CARD_FAILED_STRIP_DISMISSAL_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

/** Records that this visit's failed-card strip has been dismissed, swallowing a storage failure as the banner's does. */
export function writeCardFailedStripDismissal(): void {
  try {
    sessionStorage.setItem(CARD_FAILED_STRIP_DISMISSAL_KEY, DISMISSED_VALUE);
  } catch {
    // Storage blocked: the strip comes back on the next page, which is the right way to fail.
  }
}

/**
 * The early user's strip and its own dismissal (Phase 30, plan 30-07): the thin strip on the design pages and above the
 * rack in the last week of a free month. The same habits once more, one dismissal per visit under a key of its own.
 * Whether there is anything to say is the server's answer (`resolveEarlyStripNotice` in `lib/early-user-server.ts`).
 */
export const EARLY_USER_STRIP_DISMISSAL_KEY = "shaper-early-user-strip-dismissed";

export interface ShouldShowEarlyStripInput {
  /** What the server handed the page to say, or null for nothing. Only whether there is one is looked at here. */
  notice: object | null;
  /** Whether this strip has already been dismissed this visit. */
  dismissed: boolean;
}

/** Shown only with something to say, and only until it is put away. */
export function shouldShowEarlyStrip({ notice, dismissed }: ShouldShowEarlyStripInput): boolean {
  return notice !== null && !dismissed;
}

/** Reads whether this visit's early user's strip has been dismissed; `false` whenever storage is missing or blocked. */
export function readEarlyStripDismissal(): boolean {
  try {
    return sessionStorage.getItem(EARLY_USER_STRIP_DISMISSAL_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

/** Records that this visit's early user's strip has been dismissed, swallowing a storage failure as the banner's does. */
export function writeEarlyStripDismissal(): void {
  try {
    sessionStorage.setItem(EARLY_USER_STRIP_DISMISSAL_KEY, DISMISSED_VALUE);
  } catch {
    // Storage blocked: the strip comes back on the next page, which is the right way to fail.
  }
}
