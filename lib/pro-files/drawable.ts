/**
 * Is this board one the file writers can draw? (Phase 26 code review, CR-01.)
 *
 * The route reads a board "exactly as a save reads it", and a save puts no upper limit on a few numbers: the Width at
 * the widest point and the four hand-set rocker heights. A board with a Width of 1e20, sent by anyone with a one-line
 * request, made the .brd writer run for minutes without finishing. So before any writer runs, the route asks this: are
 * the board's numbers ones the app itself can draw?
 *
 * It lives here, at the route, and not in the shared save check (`lib/models/design-snapshot.ts`), on purpose: a saved
 * board must never be refused when it is reopened, whatever it holds. This only decides whether the SERVER will spend
 * time making a file from the board it was just handed.
 *
 * The limits are the app's own where it has them (the Width range for the board's length, 4'0" to 12'0" long and up
 * to 31" wide from 7'0", plus an inch of slack) and a generous backstop where it has none (no number of a board, in
 * millimetres, degrees or a percent, is ever 100,000). Generous means a real board is never refused: the tests hold it
 * to every preset and every fixture board. Pure, with no React, browser or database in it.
 */

import { widePointWidthRangeIn } from "@/lib/geometry/board-size";
import { inchesToMm } from "@/lib/geometry/units";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/** No number a board holds is ever this large, in any unit it is stored in. A backstop behind the named ranges. */
export const ANY_VALUE_MAX = 100_000;

/** How far past the app's widest Width for the board's length a board may be, in inches: slack, never a rule. */
const WIDTH_SLACK_IN = 1;

/** How far a hand-set rocker height may be from the stringer's flat line, in inches. A real one is under 6". */
const ROCKER_HEIGHT_MAX_IN = 24;

/** True for a number that is finite and no bigger than the backstop; any other value is looked inside, never judged. */
function everyNumberSane(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && Math.abs(value) <= ANY_VALUE_MAX;
  if (Array.isArray(value)) return value.every(everyNumberSane);
  if (value && typeof value === "object") return Object.values(value).every(everyNumberSane);
  return true;
}

/** True when the board's numbers are ones the builders can draw from. Generous: the app never sends a board outside it. */
export function isDrawableBoard(fields: DesignSnapshotFields): boolean {
  if (!everyNumberSane(fields)) return false;
  const { outline, rocker } = fields;
  const widthMax = inchesToMm(widePointWidthRangeIn(outline.length).max + WIDTH_SLACK_IN);
  const widthMin = inchesToMm(widePointWidthRangeIn(outline.length).min / 2);
  const rockerMax = inchesToMm(ROCKER_HEIGHT_MAX_IN);
  const width = outline.widePointWidth;
  if (!(width >= widthMin && width <= widthMax)) return false;
  return [rocker.noseTip, rocker.nose12, rocker.tail12, rocker.tailTip].every((lift) => Math.abs(lift) <= rockerMax);
}
