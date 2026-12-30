/**
 * The launch note, put away for good on this device (Phase 31, plan 31-07; D-12). The strip that says when plans start is
 * read once, so its own close holds across visits: the mark is in `localStorage`, the browser's lasting storage, where the
 * other strips' marks last one visit (`lib/models/banner-dismissal.ts`).
 *
 * The mark holds what the strip said when it was closed: the notice's kind and its launch day (`dated:2027-01-12`). If the
 * day moves, or passes with plans still off, the mark is for another notice and the strip is back, because what it says has
 * changed.
 *
 * Every read and write is guarded, as the other strips' are: with storage missing (the server) or blocked (Safari with
 * cookies off), or holding anything but exactly that mark, the strip is not closed, and no error reaches the page.
 */

export const LAUNCH_NOTE_CLOSED_KEY = "shaper-launch-note-closed";

/** The notice a strip is drawn from, as far as its mark needs it. */
export interface MarkedNotice {
  readonly kind: "dated" | "soon";
  readonly day: string;
}

/** What is kept when the strip is put away: the notice's kind and its launch day. */
export const launchNoteMark = ({ kind, day }: MarkedNotice): string => `${kind}:${day}`;

/** True only when this device put the note away for exactly this notice. */
export function launchNoteClosed(notice: MarkedNotice): boolean {
  try {
    return localStorage.getItem(LAUNCH_NOTE_CLOSED_KEY) === launchNoteMark(notice);
  } catch {
    return false;
  }
}

/** Puts the note away on this device for this notice. */
export function closeLaunchNote(notice: MarkedNotice): void {
  try {
    localStorage.setItem(LAUNCH_NOTE_CLOSED_KEY, launchNoteMark(notice));
  } catch {
    // Storage blocked: the strip comes back on the next page, which is the right way to fail.
  }
}
