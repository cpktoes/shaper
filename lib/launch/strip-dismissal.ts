/**
 * The launch note, put away for good on this device (Phase 31, plan 31-07; D-12). The strip that says when plans start is
 * read once, so its own close holds across visits: the mark is in `localStorage`, the browser's lasting storage, where the
 * other strips' marks last one visit (`lib/models/banner-dismissal.ts`).
 *
 * The mark holds the launch day it was closed for, as `YYYY-MM-DD`. If the day moves, the mark is for another day and the
 * strip is back, because what it says has changed.
 *
 * Every read and write is guarded, as the other strips' are: with storage missing (the server) or blocked (Safari with
 * cookies off), or holding anything but exactly that day, the strip is not closed, and no error reaches the page.
 */

export const LAUNCH_NOTE_CLOSED_KEY = "shaper-launch-note-closed";

/** True only when this device put the note away for exactly this launch day. */
export function launchNoteClosed(day: string): boolean {
  try {
    return localStorage.getItem(LAUNCH_NOTE_CLOSED_KEY) === day;
  } catch {
    return false;
  }
}

/** Puts the note away on this device for this launch day. */
export function closeLaunchNote(day: string): void {
  try {
    localStorage.setItem(LAUNCH_NOTE_CLOSED_KEY, day);
  } catch {
    // Storage blocked: the strip comes back on the next page, which is the right way to fail.
  }
}
