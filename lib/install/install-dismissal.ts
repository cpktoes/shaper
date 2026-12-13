/**
 * The install note's Got it, remembered in this browser (quick 261212-w3q) — `lib/models/toolbar-tip.ts` in shape: a
 * stable key, one sentinel value, and every read, write and clear guarded so a blocked store never interrupts a tap.
 *
 * Got it folds App Default Settings' INSTALL AS AN APP group down to its heading and Show how to install, and leaves the
 * note out of the Pick a display name box; Show how to install clears it. `localStorage`, the browser's permanent store,
 * because the advice is read once and acted on once. A browser that blocks storage simply keeps showing the words: the
 * note is a settings group, not a nag, so "not dismissed" is the safe answer.
 */

export const INSTALL_NOTE_DISMISSAL_KEY = "shaper-install-note-dismissed";

const DISMISSED_VALUE = "true";

/** True once Got it was tapped in this browser; false with nothing stored, a blocked store or any other value. */
export function readInstallNoteDismissal(): boolean {
  try {
    return localStorage.getItem(INSTALL_NOTE_DISMISSAL_KEY) === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

/** Remembers Got it in this browser. */
export function writeInstallNoteDismissal(): void {
  try {
    localStorage.setItem(INSTALL_NOTE_DISMISSAL_KEY, DISMISSED_VALUE);
  } catch {
    // Storage blocked: the fold still applies until the page reloads.
  }
}

/** Forgets Got it (Show how to install). */
export function clearInstallNoteDismissal(): void {
  try {
    localStorage.removeItem(INSTALL_NOTE_DISMISSAL_KEY);
  } catch {
    // Storage blocked: nothing was remembered, so nothing to forget.
  }
}
