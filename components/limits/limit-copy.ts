/**
 * Every saved-board limit word, in one file (Phase 28). What a shaper reads when their plan has no room for another
 * board: the window a refused save opens, its buttons, and the name it gives a board kept as a file. The founder marks
 * up this one file; the screens only read it and add no word of their own.
 *
 * A tier's name and a plan's number are never typed here. The name is `TIER_NAMES[tier]` and the number is the plan's
 * own limit, read from the tier table or from the numbers the server answered, so renaming a plan or changing what it
 * saves moves every sentence at once.
 *
 * One rule runs through every sentence (D-20): a count above its limit is never written as "12 of 3". Over the number
 * a sentence says what the plan saves and how many the shaper has, as two plain facts.
 *
 * It imports the tier table and the limit rule, and nothing from the board, a photo or the server.
 */

import { nextTierOf, type BoardRoom } from "@/lib/entitlements/board-limits";
import { LIMITS, TIER_NAMES } from "@/lib/entitlements/tier-table";

/** The fixed words: the window's buttons, its title, and the name of a file made from a board with no name. */
export const LIMIT_COPY = Object.freeze({
  seePlans: "See Plans",
  myBoards: "Go to My Boards",
  saveFile: "Save as a File",
  notNow: "Not Now",
  /** The file's name when the board has no name yet. */
  untitledFile: "Untitled Board",
  rackFullTitle: "Your rack is full",
  /** The last sentence of the save window: nothing on screen is lost. */
  staysOpen: "This board stays open here.",
  /** Said in the window once Save as a File has made the file, with the file's own name. */
  savedAsFile: (fileName: string) => `Saved as ${fileName}.`,
  /** Said in the window when the browser would not make the file. */
  saveFileFailed: "Couldn't save this board as a file. Try again.",
});

/** A window's words: its title and the sentences under it. */
export interface LimitWindowWords {
  title: string;
  body: string;
}

/** ", or the next plan up saves N", or nothing for the top plan. */
function nextPlanSaves(room: BoardRoom): string {
  const next = nextTierOf(room.tier);
  return next === null ? "" : `, or ${TIER_NAMES[next]} saves ${LIMITS[next].savedBoards}`;
}

/**
 * The window a refused first save opens (D-02): what the plan saves, how many the shaper has, the two ways to make
 * room (delete a board, or the next plan up and its number) and that the board on screen stays open. Over the number
 * it says how far to come down instead. The top plan has no plan above it, so its sentence names none.
 */
export function saveWindowWords(room: BoardRoom): LimitWindowWords {
  const plan = `${TIER_NAMES[room.tier]} saves ${room.savedLimit} boards`;
  if (room.saved < room.savedLimit) {
    // The rack was full when the board was written and had room again by the time it was counted.
    return {
      title: LIMIT_COPY.rackFullTitle,
      body: `${plan} and your rack was full a moment ago. Press Save to try again. ${LIMIT_COPY.staysOpen}`,
    };
  }
  const way = room.saved > room.savedLimit ? `To save a new one, get under ${room.savedLimit}` : "To save this one, delete a board";
  return {
    title: LIMIT_COPY.rackFullTitle,
    body: `${plan} and you have ${room.saved}. ${way}${nextPlanSaves(room)}. ${LIMIT_COPY.staysOpen}`,
  };
}

/** The name Save as a File gives the file: the name that was typed, trimmed, or Untitled Board when there is none. */
export function saveFileName(name: string): string {
  const trimmed = name.trim();
  return trimmed === "" ? LIMIT_COPY.untitledFile : trimmed;
}
