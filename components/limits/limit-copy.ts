/**
 * Every saved-board limit word, in one file (Phase 28). What a shaper reads when their plan has no room for another
 * board: the windows a refused save, copy or private board opens, their buttons, the strip over a board that can't be
 * saved yet, the Board Rack's count, the line in the name box, the two boxes that ask before a press, and the name a
 * board kept as a file is given. The founder marks up this one file; the screens only read it and add no word of
 * their own.
 *
 * A tier's name and a plan's number are never typed here. The name is `TIER_NAMES[tier]` and the number is the plan's
 * own limit, read from the tier table or from the numbers the server answered, so renaming a plan or changing what it
 * saves moves every sentence at once. In a sentence a plan is always "the {name} plan", never the bare name (D-23), and
 * `thePlan` is the one place that builds it.
 *
 * One rule runs through every sentence (D-20): a count above its limit is never written as "12 of 3". Over the number
 * a sentence says what the plan saves and how many the shaper has, as two plain facts.
 *
 * It imports the tier table and the limit rule, and nothing from the board, a photo or the server.
 */

import { nextTierOf, type BoardRefusal, type BoardRoom } from "@/lib/entitlements/board-limits";
import { LIMITS, TIER_NAMES, type TierId } from "@/lib/entitlements/tier-table";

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
  /** The last sentence of the private window: the board is as it was. */
  nothingChanges: "Nothing changes on this board.",
  /** The words inside the rack's over line that become the link to the plans page. */
  seePlansInLine: "see plans",
  /** What a board with no name is called inside a sentence. */
  thisBoard: "this board",
  /** The strip's close button, as a screen reader says it. */
  dismiss: "Dismiss",
  makePublic: "Make Public",
  duplicate: "Duplicate",
  cancel: "Cancel",
});

/** A window's words: its title and the sentences under it. */
export interface LimitWindowWords {
  title: string;
  body: string;
}

/** "1 board", "3 boards". */
function boards(count: number): string {
  return count === 1 ? "1 board" : `${count} boards`;
}

/** "the {name} plan", as a sentence names one (D-23). `The` starts a sentence, `the` stands inside one. */
function thePlan(tier: TierId, the: "The" | "the"): string {
  return `${the} ${TIER_NAMES[tier]} plan`;
}

/** "The {name} plan saves N boards": the first fact of every sentence about a full rack. */
function planSaves(room: BoardRoom): string {
  return `${thePlan(room.tier, "The")} saves ${boards(room.savedLimit)}`;
}

/** The board's name inside a sentence, or "this board" when it has none. */
function named(boardName: string): string {
  const trimmed = boardName.trim();
  return trimmed === "" ? LIMIT_COPY.thisBoard : trimmed;
}

/** ", or the next plan up saves N", or nothing for the top plan. */
function nextPlanSaves(room: BoardRoom): string {
  const next = nextTierOf(room.tier);
  return next === null ? "" : `, or ${thePlan(next, "the")} saves ${LIMITS[next].savedBoards}`;
}

/**
 * The window a refused first save opens (D-02): what the plan saves, how many the shaper has, the two ways to make
 * room (delete a board, or the next plan up and its number) and that the board on screen stays open. Over the number
 * it says how far to come down instead. The top plan has no plan above it, so its sentence names none.
 */
export function saveWindowWords(room: BoardRoom): LimitWindowWords {
  const plan = planSaves(room);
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

/**
 * The window a refused copy opens (D-02, D-17): the save window's two facts, worded for the board being copied. No
 * sentence about the board staying open, because a copy is asked for from the rack and nothing is on screen to lose.
 */
export function copyWindowWords(room: BoardRoom, boardName: string): LimitWindowWords {
  const plan = planSaves(room);
  if (room.saved < room.savedLimit) {
    return {
      title: LIMIT_COPY.rackFullTitle,
      body: `${plan} and your rack was full a moment ago. Press ${LIMIT_COPY.duplicate} to try again.`,
    };
  }
  const way = room.saved > room.savedLimit ? `get under ${room.savedLimit}` : "delete a board";
  return {
    title: LIMIT_COPY.rackFullTitle,
    body: `${plan} and you have ${room.saved}. To copy ${named(boardName)}, ${way}${nextPlanSaves(room)}.`,
  };
}

/** "the next plan up keeps every board private" (or keeps N), or nothing for the top plan. */
function nextPlanKeeps(room: BoardRoom, the: "The" | "the"): string {
  const next = nextTierOf(room.tier);
  if (next === null) return "";
  const { savedBoards, privateBoards } = LIMITS[next];
  const keeps = privateBoards >= savedBoards ? "every board" : boards(privateBoards);
  return `${thePlan(next, the)} keeps ${keeps} private`;
}

/**
 * The window a board refused private opens (D-07): every private board the plan keeps is used. At the number the
 * title says all of them are used; above it the title says what the plan keeps and how many the shaper has, as two
 * plain facts, and the body gives the number to get under, since freeing one board would not be enough there. The
 * board is as it was, and the window says so.
 */
export function privateWindowWords(room: BoardRoom): LimitWindowWords {
  const plan = thePlan(room.tier, "The");
  if (room.privateLimit <= 0) {
    const next = nextPlanKeeps(room, "The");
    // A plan with no private boards. Its own lock answers first on the page; this is the server's answer in words.
    return {
      title: `${plan} keeps no boards private`,
      body: next === "" ? LIMIT_COPY.nothingChanges : `${next}. ${LIMIT_COPY.nothingChanges}`,
    };
  }
  const keeps = `${plan} keeps ${boards(room.privateLimit)} private`;
  if (room.private < room.privateLimit) {
    // They were all used when the change was asked for, and one was free again by the time they were counted.
    return { title: keeps, body: `Your private boards were all used a moment ago. Try again. ${LIMIT_COPY.nothingChanges}` };
  }
  const title =
    room.private > room.privateLimit
      ? `${keeps} and you have ${room.private}`
      : room.privateLimit === 1
        ? "Your 1 private board is used"
        : `All ${room.privateLimit} private boards are used`;
  const next = nextPlanKeeps(room, "the");
  const way =
    room.private > room.privateLimit
      ? `To make this one private, get under ${room.privateLimit} private ${room.privateLimit === 1 ? "board" : "boards"}`
      : "Make another board public or delete one";
  return {
    title,
    body: `${way}${next === "" ? "" : `, or ${next}`}. ${LIMIT_COPY.nothingChanges}`,
  };
}

/** What the one limit window was opened for: a new board's save, a copy, or a board going private. */
export interface LimitWindowAsk {
  kind: "save" | "copy" | "private";
  /** Which number refused it. Left out by a caller that only knows the private boards are used up. */
  reason?: BoardRefusal;
  room: BoardRoom;
  /** The board's name: the one typed for a save, the original's for a copy. */
  name?: string;
}

/**
 * The words of the one limit window, for what was refused. Whatever was asked for, a refusal for the private boards
 * reads as the private window, so a window never says the rack is full when it is the private boards that are used.
 */
export function limitWindowWords(ask: LimitWindowAsk): LimitWindowWords {
  if (ask.kind === "private" || ask.reason === "private-limit") return privateWindowWords(ask.room);
  return ask.kind === "copy" ? copyWindowWords(ask.room, ask.name ?? "") : saveWindowWords(ask.room);
}

/** The strip's words: its one sentence, and its close button's spoken label. */
export interface StripWords {
  text: string;
  dismissLabel: string;
}

/**
 * The strip over a never-saved board when the rack has no room for it (D-01). At the number it counts against the
 * plan; above it, it says what the plan saves and how many the shaper has. The page adds See Plans as a link.
 */
export function stripWords(room: BoardRoom): StripWords {
  const counted = `${room.saved} of ${boards(room.savedLimit)} saved.`;
  const text =
    room.saved > room.savedLimit
      ? // Without "Your rack is full:" in front, which took it to three lines on a small phone.
        `${planSaves(room)} and you have ${room.saved}.`
      : room.saved === room.savedLimit
        ? `${LIMIT_COPY.rackFullTitle}: ${counted}`
        : counted;
  return { text, dismissLabel: LIMIT_COPY.dismiss };
}

/**
 * The Board Rack's count against the plan's number: "2 of 3 boards" (D-05). Over the number it is the plain count,
 * "12 boards", and the over line beside it says the rest.
 */
export function headingCountWords(saved: number, limit: number): string {
  return saved > limit ? boards(saved) : `${saved} of ${boards(limit)}`;
}

/** The rack's over line: its sentence, and the words inside it that become the link to the plans page (or none). */
export interface OverLineWords {
  text: string;
  linkWords: string | null;
}

/**
 * The one line under the rack's heading for a shaper with more boards than their plan saves (D-11, D-15): what the
 * plan saves, that every board is kept and works as before, and how to save a new one. The top plan has no plan to
 * point at, so its line has no link.
 */
export function overLineWords(room: BoardRoom): OverLineWords {
  const kept = `${planSaves(room)}. You keep all ${room.saved}, and they open, edit and save as before.`;
  if (room.saved <= room.savedLimit) return { text: kept, linkWords: null };
  if (nextTierOf(room.tier) === null) {
    return { text: `${kept} To save a new one, get under ${room.savedLimit}.`, linkWords: null };
  }
  return {
    text: `${kept} To save a new one, get under ${room.savedLimit} or ${LIMIT_COPY.seePlansInLine}.`,
    linkWords: LIMIT_COPY.seePlansInLine,
  };
}

/**
 * The line in the name box before a first save (D-06): which board the new one will be. Null whenever the new board
 * would not fit, or the count is no count, so the box never says "board 4 of 3".
 */
export function nameBoxLineWords(saved: number, limit: number): string | null {
  if (!Number.isInteger(saved) || saved < 0 || saved >= limit) return null;
  return `This will be board ${saved + 1} of ${limit}.`;
}

/** A box that asks before a press: its title, its sentence and its two buttons. */
export interface AskWords {
  title: string;
  body: string;
  confirm: string;
  cancel: string;
}

/**
 * The box before a board is made public by a shaper with more private boards than their plan keeps (D-08): it could
 * not be made private again until they are under the number, and the box says so before anything changes.
 */
export function publicAskWords(privates: number, limit: number, tier: TierId, boardName: string): AskWords {
  const trimmed = boardName.trim();
  return {
    title: trimmed === "" ? "Make this board public?" : `Make "${trimmed}" public?`,
    body: `You have ${privates} private ${privates === 1 ? "board" : "boards"} and ${thePlan(tier, "the")} keeps ${limit}. You won't be able to make this one private again until you're under ${limit}.`,
    confirm: LIMIT_COPY.makePublic,
    cancel: LIMIT_COPY.cancel,
  };
}

/** The box before a private board is duplicated on a plan whose new boards start public (D-13). */
export function copyAskWords(): AskWords {
  return {
    title: "Duplicate this board?",
    body: "This board is private. The copy will be in the Shop.",
    confirm: LIMIT_COPY.duplicate,
    cancel: LIMIT_COPY.cancel,
  };
}
