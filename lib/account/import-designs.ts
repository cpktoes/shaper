/**
 * Import my designs (quick 261103-k8o, plan 02, 2026-11-03). The founder: "I can download my board data
 * from the site, but I need a way to upload it." The Your data page in Clerk's account panel takes back a
 * whole Export my designs file and puts its boards on the account (R1b). A file, never a web link, and no
 * database change of any kind (R2): every board goes in as a new saved board, exactly as Duplicate makes
 * one.
 *
 * Preview first, then one choice (R3). Before anything is written the page says how many boards will be
 * added (by name), how many are already on the account (matched by board id) and will be left exactly as
 * they are, and how many couldn't be read. One tick box, off by default, also adds the file's versions of
 * the already-there boards as copies, named the way Duplicate names a copy. Nothing on the account is ever
 * overwritten, a locked board included, and the file's settings are never read.
 *
 * Why a board's id is kept (PC15): "already on your account" is matched by board id, so if every imported
 * board took a fresh id, importing the same file twice — or again after a failure part-way — would add
 * every board again. A board keeps its file id when that id is free; a clash can only be another account's
 * board, which is never touched, and the board then goes in with a fresh id. Only an id in the database's
 * own form is ever kept; a copy always takes a fresh one.
 *
 * Why batches (PC16): a Server Action takes at most 1 MB a call, and a whole file can be far bigger, so
 * the page sends a few boards at a time and the server refuses a call with more.
 *
 * The page and the server read a board by ONE rule (`readEntry` below, built on plan 01's
 * `readBoardEntry`: the save reader plus the rack's drawing check), and decide by one rule (`planImport`),
 * so the preview says exactly what the import does.
 *
 * Nothing is converted (CLAUDE.md Rule 2): a file is the stored data, every length in millimetres.
 *
 * Phase 28 (D-09, D-10, D-21): with a saved-board limit in force an import can no longer add more boards than the plan
 * saves, or a private board the plan has no room for. `importFit` below is the one rule for which of a file's new
 * boards fit and why the others do not. The page's tick list and the practice answer both read it; the server's own
 * guarded write, row by row, is still what decides.
 *
 * Pure: no React, browser, database or Clerk import.
 */
import { z } from "zod";
import type { BoardRoom } from "@/lib/entitlements/board-limits";
import { readBoardEntry, readBoardFileContents, UNTITLED_BOARD_NAME } from "@/lib/models/board-file";
import type { DesignSnapshotFields, ParseSnapshotOptions } from "@/lib/models/design-snapshot";
import { orderWithNewBoardFirst, RACK_ORDER_MAX_IDS, type SavedRackEntry } from "@/lib/models/rack-order";

/** The most boards one file can bring in: the rack order's own cap. */
export const IMPORT_MAX_BOARDS = RACK_ORDER_MAX_IDS;

/** The most boards the page sends in one call, and the most the server takes (PC16). */
export const IMPORT_BATCH_MAX_BOARDS = 25;

/** The most design text the page puts in one call, in characters, well inside a Server Action's 1 MB. */
export const IMPORT_BATCH_MAX_CHARS = 600_000;

/** The most design text one board can carry, in characters. A real board is 4,000 to 7,500. */
export const IMPORT_BOARD_MAX_CHARS = 64_000;

/** One board as the page sends it to the server. */
export type ImportEntry = { id: string | null; name: string; design: unknown };

/** One board from a file, read: its place in the file (from 1), its id when one can be kept, the name its
 * row takes, the file's design as it came, and the design as the save reader reads it. */
export interface ImportBoard {
  position: number;
  id: string | null;
  name: string;
  design: unknown;
  fields: DesignSnapshotFields;
}

/** What the page makes of a whole file before anything is shown. */
export type DesignsFileReadResult =
  | { ok: true; boards: ImportBoard[]; unreadable: string[] }
  | { ok: false; problem: "too-big" | "not-ours" | "no-boards" | "too-many-boards" };

const BOARD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A board id in the database's own form (8-4-4-4-12 hexadecimal), in small letters; anything else is no id. */
export function boardIdOf(value: unknown): string | null {
  return typeof value === "string" && BOARD_ID_PATTERN.test(value) ? value.toLowerCase() : null;
}

/** How a board is named when it is reported: its name, or "board 3" when it has none. */
export function boardLabel(name: string, position: number): string {
  const trimmed = name.trim();
  return trimmed === "" ? `board ${position}` : trimmed;
}

/** A copy's name — exactly the way Duplicate names one (PC18). */
export function boardCopyName(name: string): string {
  return `Copy of ${name}`;
}

/** How long a design is as text, or past the cap when it can't be written as text at all. */
function designTextLength(design: unknown): number {
  try {
    return JSON.stringify(design)?.length ?? 0;
  } catch {
    return IMPORT_BOARD_MAX_CHARS + 1;
  }
}

/** One entry's name as given, for reporting it when it can't be read. */
function rawName(entry: unknown): string {
  if (typeof entry !== "object" || entry === null) return "";
  const name = (entry as { name?: unknown }).name;
  return typeof name === "string" ? name : "";
}

/**
 * Reads every entry by one rule, for the page and the server alike: the design under the size cap, the
 * save reader and the rack's drawing check (`readBoardEntry`), an empty name made Untitled Board with the
 * design's own name set to it (a saved board always has a name), and an id kept only when it is in the
 * database's form and no earlier board in the list has it.
 */
function readEntries(
  entries: readonly unknown[],
  options: ParseSnapshotOptions,
): { boards: ImportBoard[]; unreadable: string[] } {
  const boards: ImportBoard[] = [];
  const unreadable: string[] = [];
  const seenIds = new Set<string>();
  entries.forEach((entry, i) => {
    const position = i + 1;
    const design = typeof entry === "object" && entry !== null ? (entry as { design?: unknown }).design : undefined;
    const read = designTextLength(design) > IMPORT_BOARD_MAX_CHARS ? null : readBoardEntry(entry, options);
    if (read === null) {
      unreadable.push(boardLabel(rawName(entry), position));
      return;
    }
    const name = read.name === "" ? UNTITLED_BOARD_NAME : read.name;
    let id = boardIdOf((entry as { id?: unknown }).id);
    if (id !== null && seenIds.has(id)) id = null;
    if (id !== null) seenIds.add(id);
    boards.push({ position, id, name, design, fields: { ...read.fields, boardName: name } });
  });
  return { boards, unreadable };
}

/**
 * A whole Export my designs file's text, read in the browser before anything is shown (PC20). A one-board
 * file (plan 01's) reads as one board with no id, so it is always added (PC19). The file's settings and
 * every other key are never read.
 */
export function readDesignsFileText(text: string, options: ParseSnapshotOptions): DesignsFileReadResult {
  const contents = readBoardFileContents(text);
  if (!contents.ok) return contents;
  if (contents.entries.length === 0) return { ok: false, problem: "no-boards" };
  if (contents.entries.length > IMPORT_MAX_BOARDS) return { ok: false, problem: "too-many-boards" };
  return { ok: true, ...readEntries(contents.entries, options) };
}

/** One write an import makes: a new board (keeping its file id when it can) or a copy (always a fresh id). */
export type ImportWrite<T> =
  | { kind: "new"; keepId: string | null; name: string; board: T }
  | { kind: "copy"; name: string; board: T };

/** What an import will do, worked out the same way in the preview and on the server. */
export interface ImportPlan<T> {
  add: T[];
  alreadyThere: T[];
  copies: T[];
  writes: ImportWrite<T>[];
}

/**
 * The one rule (R3): a board whose id is already on the account is left exactly as it is, and with the box
 * ticked its file version also goes in as a copy; every other board — one with no id included — is added.
 * Nothing is ever dropped, and `writes` stand in the file's order.
 */
export function planImport<T extends { id: string | null; name: string }>(
  boards: readonly T[],
  accountIds: ReadonlySet<string>,
  includeCopies: boolean,
): ImportPlan<T> {
  const plan: ImportPlan<T> = { add: [], alreadyThere: [], copies: [], writes: [] };
  for (const board of boards) {
    if (board.id !== null && accountIds.has(board.id)) {
      plan.alreadyThere.push(board);
      if (includeCopies) {
        plan.copies.push(board);
        plan.writes.push({ kind: "copy", name: boardCopyName(board.name), board });
      }
    } else {
      plan.add.push(board);
      plan.writes.push({ kind: "new", keepId: board.id, name: board.name, board });
    }
  }
  return plan;
}

/**
 * The boards in calls the server takes (PC16): at most `IMPORT_BATCH_MAX_BOARDS` a call, and fewer when
 * their design text would pass `IMPORT_BATCH_MAX_CHARS`. Every board goes exactly once, in order.
 */
export function importBatches(boards: readonly ImportBoard[]): ImportEntry[][] {
  const batches: ImportEntry[][] = [];
  let batch: ImportEntry[] = [];
  let chars = 0;
  for (const board of boards) {
    const length = designTextLength(board.design);
    if (batch.length > 0 && (batch.length >= IMPORT_BATCH_MAX_BOARDS || chars + length > IMPORT_BATCH_MAX_CHARS)) {
      batches.push(batch);
      batch = [];
      chars = 0;
    }
    batch.push({ id: board.id, name: board.name, design: board.design });
    chars += length;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

const importRequestSchema = z.object({
  entries: z
    .array(z.object({ id: z.string().nullable(), name: z.string(), design: z.unknown() }))
    .min(1)
    .max(IMPORT_BATCH_MAX_BOARDS),
  includeCopies: z.boolean(),
});

/** One call's request, untrusted: a list of 1 to 25 boards and a real yes-or-no for copies, or null. */
export function parseImportRequest(
  boards: unknown,
  includeCopies: unknown,
): { entries: ImportEntry[]; includeCopies: boolean } | null {
  const parsed = importRequestSchema.safeParse({ entries: boards, includeCopies });
  return parsed.success ? (parsed.data as { entries: ImportEntry[]; includeCopies: boolean }) : null;
}

/** The server reads every board of a call again, by the page's own rule; one that fails is named. */
export function readImportEntries(
  entries: readonly ImportEntry[],
  options: ParseSnapshotOptions,
): { boards: ImportBoard[]; failed: string[] } {
  const { boards, unreadable } = readEntries(entries, options);
  return { boards, failed: unreadable };
}

/**
 * The order an arranged rack stores after an import (PC17, the founder's ruling): everything the import
 * added, copies included, at the front, the last added first — `orderWithNewBoardFirst` folded over the
 * added ids in the order they were written, so every other board stands where a save would leave it.
 */
export function orderWithImportedBoardsFirst(
  savedEntries: readonly SavedRackEntry[],
  stored: readonly string[],
  addedIds: readonly string[],
): string[] {
  return addedIds.reduce<string[]>((order, id) => orderWithNewBoardFirst(savedEntries, order, id), [...stored]);
}

/**
 * The room an import has (Phase 28): the plan's numbers and what the shaper has, as the server read them, with the two
 * facts that decide whether a new board would be in the Shop. `named` is false for an account with no display name
 * yet; `startsPrivate` is true on a plan whose new boards all start private.
 */
export interface ImportRoom extends BoardRoom {
  named: boolean;
  startsPrivate: boolean;
}

/**
 * A board an import left out, and the one reason to tell the shaper: `room` (the plan saves no more boards), `name`
 * (the Shop can't show its name, and the plan has no private board left to keep it as), or `private-room` (the account
 * has no display name, so the board would be private, and no private board is left).
 */
export interface ImportLeftOut {
  name: string;
  reason: "room" | "name" | "private-room";
}

/** One board an import would add, as the fit rule reads it. `unshowable` is the server's answer for its name. */
export interface ImportCandidate {
  key: string;
  name: string;
  unshowable: boolean;
}

/** The fit rule's answer for one candidate. `reason` is null exactly when it fits. */
export interface ImportFitRow {
  key: string;
  name: string;
  fits: boolean;
  reason: ImportLeftOut["reason"] | null;
  /** Whether the board would be in the Shop. Decided before room is looked at, and never changed to make it fit. */
  isPublic: boolean;
}

/** The fit rule's answer for a whole list of candidates. */
export interface ImportFit {
  rows: ImportFitRow[];
  /** The most candidates that can be ticked at once. */
  maxTicked: number;
  /** True when no candidate is left out for any reason. */
  allFit: boolean;
  /** True when a board is left out only because the account has no display name: giving one would let it in. */
  needsDisplayName: boolean;
}

/** The places left as a list is walked: saved boards, and private boards among them. Never below none. */
interface PlacesLeft {
  saved: number;
  private: number;
}

function placesLeft(room: ImportRoom): PlacesLeft {
  return { saved: Math.max(0, room.savedLimit - room.saved), private: Math.max(0, room.privateLimit - room.private) };
}

/**
 * Would this board be in the Shop? Only on a plan whose boards start there, from an account with a display name, under
 * a name the Shop can show: the rule a save follows. Everything else would be a private board.
 */
function wouldBePublic(candidate: ImportCandidate, room: ImportRoom): boolean {
  return !room.startsPrivate && room.named && !candidate.unshowable;
}

/**
 * Why a board does not fit the places left, or null when it does. A public board needs one saved place; a private one
 * needs a saved place and a private place.
 *
 * When more than one thing keeps a board out, the reason is the one more room would not cure. A board that would be
 * private for its name, with no private place left, is told `name` (a new name lets it in). One that would be private
 * for want of a display name is told `private-room` (a display name lets it in). Both are said whether or not the
 * saved places are used up too. Only then `room`. On a plan whose boards all start private neither a name nor a
 * display name is why, so a board with no saved place left is told `room`.
 */
function reasonLeftOut(candidate: ImportCandidate, room: ImportRoom, left: PlacesLeft): ImportLeftOut["reason"] | null {
  if (wouldBePublic(candidate, room)) return left.saved > 0 ? null : "room";
  if (left.private <= 0) {
    if (!room.startsPrivate) return candidate.unshowable ? "name" : "private-room";
    return left.saved > 0 ? "private-room" : "room";
  }
  return left.saved > 0 ? null : "room";
}

/** The places a board that fits takes: one saved place, and one private place when it is private. */
function spend(left: PlacesLeft, isPublic: boolean): void {
  left.saved -= 1;
  if (!isPublic) left.private -= 1;
}

/**
 * Which of these boards fit (D-09, D-10): the candidates are walked in the order given (a file's new boards, then its
 * copies), and each one that fits takes its places, so the first ones that fit are the ones chosen. Whether a board
 * would be public or private is decided first and never changed to make it fit: a private board with no private place
 * left is left out, and named with its reason.
 */
export function importFit(candidates: readonly ImportCandidate[], room: ImportRoom): ImportFit {
  const left = placesLeft(room);
  const rows = candidates.map((candidate): ImportFitRow => {
    const isPublic = wouldBePublic(candidate, room);
    const reason = reasonLeftOut(candidate, room, left);
    if (reason === null) spend(left, isPublic);
    return { key: candidate.key, name: candidate.name, fits: reason === null, reason, isPublic };
  });
  return {
    rows,
    // Walking in order already chooses as many as can be chosen: every board costs one saved place, and a private
    // board is passed over only when no private place is left for any of them.
    maxTicked: rows.filter((row) => row.fits).length,
    allFit: rows.every((row) => row.fits),
    needsDisplayName: !room.named && !room.startsPrivate && rows.some((row) => row.reason === "private-room"),
  };
}

/**
 * The candidates that could still be ticked as the ticks stand: the ticked ones take their places first, in the order
 * given, and every other candidate is asked whether it would fit what is left. Worked out in one pass, for a list of
 * any length. A board the fit rule leaves out for its name is never among them while no private place is left.
 */
export function tickableKeys(candidates: readonly ImportCandidate[], ticked: ReadonlySet<string>, room: ImportRoom): Set<string> {
  const left = placesLeft(room);
  for (const candidate of candidates) {
    if (ticked.has(candidate.key) && reasonLeftOut(candidate, room, left) === null) spend(left, wouldBePublic(candidate, room));
  }
  const keys = new Set<string>();
  for (const candidate of candidates) {
    if (!ticked.has(candidate.key) && reasonLeftOut(candidate, room, left) === null) keys.add(candidate.key);
  }
  return keys;
}

/** May one more board be ticked as the ticks stand? True when any candidate not yet ticked would still fit. */
export function canTickMore(candidates: readonly ImportCandidate[], ticked: ReadonlySet<string>, room: ImportRoom): boolean {
  return tickableKeys(candidates, ticked, room).size > 0;
}

/**
 * Must the shaper give a display name before anything is imported (D-10)? True when every board would be left out for
 * want of one: the account has none, the plan's boards start in the Shop, and no private board is left to keep one as.
 */
export function displayNameNeeded(room: ImportRoom): boolean {
  return !room.named && !room.startsPrivate && room.private >= room.privateLimit;
}

/** The most names the preview's read checks against the Shop's rule in one call: a file's own cap. */
export const IMPORT_NAMES_MAX = IMPORT_MAX_BOARDS;

/** The longest name the preview's read checks, in characters: a board's own longest name. */
export const IMPORT_NAME_MAX_CHARS = 200;

/**
 * The preview's names, untrusted: a list of at most `IMPORT_NAMES_MAX` strings of at most `IMPORT_NAME_MAX_CHARS`
 * characters. Anything else counts as no names at all, so a huge or malformed list costs nothing.
 */
export function parseImportNames(names: unknown): string[] {
  if (!Array.isArray(names) || names.length > IMPORT_NAMES_MAX) return [];
  if (!names.every((name) => typeof name === "string" && name.length <= IMPORT_NAME_MAX_CHARS)) return [];
  return names as string[];
}

/**
 * What listMyBoardIds answers: the signed-in shaper's own board ids, for the preview.
 *
 * Since Phase 28, with a saved-board limit in force it also answers `room` (the plan's numbers and what the shaper has,
 * as the server read them) and `unshowable` (for each name it was handed, in order, whether the Shop can't show it).
 * With no limit in force (the new plans off or at interim, or a plan that couldn't be read) neither is there and the
 * answer is exactly what it always was: read them as `answer.room ?? null` and `answer.unshowable ?? []`.
 */
export type ListMyBoardIdsResult =
  | { signedIn: true; ids: string[]; room?: ImportRoom; unshowable?: boolean[] }
  | { signedIn: false };

/**
 * What importMyDesigns answers for one call. `leftOut` is there whenever a saved-board limit is in force (empty when
 * every board came in) and never otherwise. `no-display-name` (Phase 28, D-10): nothing was written, because every
 * board would have been left out for want of a display name.
 */
export type ImportMyDesignsResult =
  | { imported: true; added: number; alreadyThere: number; copies: number; failed: string[]; leftOut?: ImportLeftOut[] }
  | { imported: false; reason: "signed-out" | "invalid" | "no-display-name" };

/** An import's running totals, summed over its calls. */
export interface ImportTotals {
  added: number;
  alreadyThere: number;
  copies: number;
  failed: string[];
  /** The boards a limit left out, in the order they were refused (Phase 28). Missing means none. */
  leftOut?: ImportLeftOut[];
}

/** No boards yet. */
export const NO_IMPORT_TOTALS: ImportTotals = Object.freeze({
  added: 0,
  alreadyThere: 0,
  copies: 0,
  failed: [],
  leftOut: [],
}) as ImportTotals;

/** Two totals added together. A call that left nothing out says nothing about it, and that counts as none. */
export function addImportTotals(a: ImportTotals, b: ImportTotals): ImportTotals {
  return {
    added: a.added + b.added,
    alreadyThere: a.alreadyThere + b.alreadyThere,
    copies: a.copies + b.copies,
    failed: [...a.failed, ...b.failed],
    leftOut: [...(a.leftOut ?? []), ...(b.leftOut ?? [])],
  };
}
