/**
 * The order form's dimension-cell step-down rule (D-09).
 *
 * The seven dimension cells on the printed order form (`components/print-sheets/order-form-page-1.ts`) once truncated an
 * overrunning value with CSS `text-overflow: ellipsis`. A shaper cuts foam to these numbers, so an ellipsis
 * that silently drops a digit is a correctness bug, not a cosmetic one (threat T-07-09). This
 * module replaces truncation with a step-down: a value that would overrun its cell at the sheet's
 * normal dimension type size prints one size down instead, and a value long enough to overrun
 * that steps down once more — never below the sheet's own 12px print-legibility floor.
 *
 * A pure function of the string's own length, deliberately: this module has no React, no browser
 * API and no units-system parameter (CLAUDE.md Rule 1), so it is testable under a runner that only
 * collects `.test.ts` files and — just as importantly — so the units system a value happened to be
 * formatted in can never leak into which class it receives. A metric string and an imperial string
 * of the same length must fit identically, because they sit in the identical CSS box.
 *
 * The three thresholds below are derived from the app's own board-dimension ranges
 * (`BOARD_LENGTH_RANGE_IN`, `WIDEPOINT_WIDTH_RANGE_IN` in `lib/geometry/board.ts`) and the rail
 * band thickness bounds (`components/rails/rail-controls.tsx`'s `NT_THICKNESS_BOUNDS`/
 * `CENTER_THICKNESS_BOUNDS`), run through the display boundary's own formatters
 * (`lib/geometry/measure-display.ts`) across every sixteenth of an inch in range — never
 * hand-typed. `dimension-fit.test.ts` is where that derivation lives and is re-run on every
 * change; the character-length ceilings recorded here are its answer:
 *
 * - Every Metric dimension-cell string this app can produce is 8 characters or fewer
 *   (`"365.8 cm"`, the longest board, 12'0", at its own length range's maximum) — the base size.
 * - The longest Imperial Nose/Widepoint/Tail/Offset strings run 9-10 characters
 *   (`"30 15/16""`, `"-11 15/16""`) — the first step down.
 * - The longest string of all is the Length cell in Imperial, at 12 characters
 *   (`"11'11 15/16""`, a hair under 12'0") — the second step down.
 *
 * The printed page reads the step through `dimensionValueFitStep` and sets each step's type size in its own layout
 * (`order-form-layout.ts`), floored at the same 12px print-legibility minimum.
 */

/** One step of the fit rule: every string of `maxLength` characters or fewer that has not already
 * matched an earlier (smaller) step in `DIMENSION_FIT_STEPS` takes this step. `minPx` is the step's type-size floor,
 * recorded here so a test can pin the legibility guarantee without a DOM. */
export interface DimensionFitStep {
  maxLength: number;
  minPx: number;
}

/**
 * Ordered smallest-overrun-first. `dimensionValueFitStep` returns the first step whose
 * `maxLength` the value's length does not exceed, so a string exactly at a step's ceiling gets
 * that step's class rather than stepping down further (D-09's "adjacency" edge case).
 */
export const DIMENSION_FIT_STEPS: readonly DimensionFitStep[] = [
  { maxLength: 8, minPx: 14 },
  { maxLength: 10, minPx: 12 },
  { maxLength: Infinity, minPx: 12 },
];

/**
 * Which step of the fit rule a dimension cell's value takes: 0 is the base size, 1 one size down, 2 two sizes down. A pure
 * function of the string alone — it never receives, and must never need, the units system: the same string takes the same
 * step whichever system produced it, because it sits in the identical box either way.
 */
export function dimensionValueFitStep(value: string): number {
  // DIMENSION_FIT_STEPS's last entry has an Infinity ceiling, so this always finds a match.
  return DIMENSION_FIT_STEPS.findIndex((candidate) => value.length <= candidate.maxLength);
}
