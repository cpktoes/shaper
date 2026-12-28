/**
 * The pure parts of the rack's speed measurement (Phase 28, D-19; `scripts/measure-rack.ts` runs it): the pretend phone,
 * the middle of three runs, the pass or fail, and the one change made to the script's own scratch copy of the app.
 *
 * What it protects: the largest plan saves a hundred boards, and a shaper who holds a hundred must still see the Board
 * Rack open on a phone without a long wait. Two numbers say so. A rack of a hundred is drawn no more than two seconds
 * after a rack of three would be, and the page never stands still for as long as a second. The first is a difference and
 * not a time of its own, so a slow computer or a slow connection moves both racks and the answer still means something.
 *
 * Pure: no React, browser, disk or database import.
 */

/** D-19: the most later, in milliseconds, a rack of a hundred boards may be drawn than a rack of three. */
export const RACK_SPEED_MAX_LATER_MS = 2000;

/** D-19: the page must never stand still for this long, in milliseconds. A freeze of exactly this long is a fail. */
export const RACK_SPEED_MAX_FREEZE_MS = 1000;

/** The pretend phone and the visits it makes, the same as the planning research's, so the figures can be compared. */
export const MEASURE_PROFILE = {
  /** Playwright's own name for the phone: its screen, its touch and how it introduces itself. */
  device: "Pixel 7",
  /** The phone's processor, as a share of this computer's: this many times slower. */
  cpuSlowdown: 4,
  /** The phone's connection: how fast a page comes down, and how long each request waits before anything comes back. */
  downloadMbps: 1.6,
  latencyMs: 150,
  /** How many times each rack is opened. The middle one is used, so one unlucky run decides nothing. */
  runs: 3,
  /** The port the scratch copy is served on. */
  port: 3201,
  /** The two racks compared. The second is the most boards any plan saves. */
  fewBoards: 3,
  manyBoards: 100,
} as const;

/** The middle value, or the midpoint of the two middle ones when the count is even. Throws on an empty list. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error("There is no middle of an empty list: nothing was measured.");
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** What was measured, in milliseconds. */
export interface RackSpeedFigures {
  /** When every board of the small rack was drawn, from the moment the page was asked for. */
  fewDrawnMs: number;
  /** The same for the rack of a hundred. */
  manyDrawnMs: number;
  /** The longest the page stood still while the rack of a hundred opened. */
  longestFreezeMs: number;
}

/** Pass or fail, and one plain line for each of D-19's two numbers. */
export interface RackSpeedVerdict {
  pass: boolean;
  lines: readonly [string, string];
}

/** Milliseconds read as seconds to `decimals` places. */
const seconds = (ms: number, decimals: number): string => `${(ms / 1000).toFixed(decimals)} s`;

/**
 * D-19's judgment. "No more than 2.0 s later" lets exactly two seconds pass; "under 1.0 s" does not let exactly one second
 * pass. Each line quotes the whole milliseconds beside the rounded seconds, so a near miss never reads like a pass.
 * Throws when a figure isn't a real number: a measurement that didn't happen must never read as a fast one.
 */
export function rackSpeedVerdict(figures: RackSpeedFigures): RackSpeedVerdict {
  for (const [name, value] of Object.entries(figures)) {
    if (!Number.isFinite(value)) throw new Error(`The rack's speed can't be judged: ${name} was not measured.`);
  }
  const laterMs = figures.manyDrawnMs - figures.fewDrawnMs;
  const laterPasses = laterMs <= RACK_SPEED_MAX_LATER_MS;
  const freezePasses = figures.longestFreezeMs < RACK_SPEED_MAX_FREEZE_MS;
  const word = (passes: boolean) => (passes ? "pass" : "FAIL");
  const { fewBoards, manyBoards } = MEASURE_PROFILE;
  return {
    pass: laterPasses && freezePasses,
    lines: [
      `${manyBoards} boards are drawn ${seconds(laterMs, 1)} later than ${fewBoards} (${Math.round(laterMs)} ms; ` +
        `no more than ${seconds(RACK_SPEED_MAX_LATER_MS, 1)} allowed): ${word(laterPasses)}`,
      `the longest freeze with ${manyBoards} boards is ${seconds(figures.longestFreezeMs, 2)} ` +
        `(${Math.round(figures.longestFreezeMs)} ms; under ${seconds(RACK_SPEED_MAX_FREEZE_MS, 1)} allowed): ${word(freezePasses)}`,
    ],
  };
}

/** The practice rack's switch as `lib/models/rack-stand-in.ts` writes it: never on in a production build. */
const STAND_IN_GUARD = 'return input.nodeEnv !== "production" && input.flag === "1";';

/** The same switch with the build kind left out, for the scratch copy only. */
const STAND_IN_GUARD_ANY_BUILD = 'return input.flag === "1";';

/**
 * The text of `lib/models/rack-stand-in.ts` with its switch no longer asking what kind of build it is in, so a scratch
 * copy of the app can show the practice rack in a production build and be measured there. Only ever applied to that copy:
 * the real file keeps its switch, and `e2e/prod/test-rack.spec.ts` proves the real build has no practice rack.
 *
 * Changes exactly one place. If the switch isn't there exactly once the file has been rewritten, and this throws and says
 * what it looked for rather than guess.
 */
export function flipStandInGuard(source: string): string {
  const pieces = source.split(STAND_IN_GUARD);
  if (pieces.length !== 2) {
    throw new Error(
      `The practice rack's switch was found ${pieces.length - 1} times, not once, so nothing was changed. ` +
        `Looked for: ${STAND_IN_GUARD}`,
    );
  }
  return pieces.join(STAND_IN_GUARD_ANY_BUILD);
}
