/**
 * How many boards the shaper has, out of the count route's answer (`app/api/private-boards/route.ts`, Phase 28).
 *
 * The route answers `{ "used": 0, "saved": 3 }`: every board they have saved, and how many of those are private. Both are
 * null when they can't be counted. The page uses the numbers for words alone, so anything that is not two whole numbers
 * of zero or more is "not known" (null) and the words that would have quoted them are left out.
 *
 * `looksFull` is the page's one reading of a full rack, shared by the strip on the design pages and by the check Save runs
 * before it asks for a name. It is the rule's own answer (`newBoardRefusal`) for a board that starts public, which only
 * the saved number can refuse.
 */

import { newBoardRefusal, type BoardCounts, type BoardLimits } from "@/lib/entitlements/board-limits";

/** A whole number of boards, or null. */
function wholeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function boardCountOf(json: unknown): BoardCounts | null {
  if (typeof json !== "object" || json === null) return null;
  const { used, saved } = json as { used?: unknown; saved?: unknown };
  const privates = wholeNumber(used);
  const all = wholeNumber(saved);
  return privates === null || all === null ? null : { saved: all, private: privates };
}

/** Does the rack look full? Never with no limit in force, and never on a count that isn't known. */
export function looksFull(limits: BoardLimits | null, counts: BoardCounts | null): boolean {
  return limits !== null && counts !== null && newBoardRefusal(limits, counts, true) !== null;
}
