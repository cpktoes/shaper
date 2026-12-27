/**
 * `scripts/check-saved-boards.ts --belly-rail-report` (quick 261226-skr, D-04; the 14 D-18 report rule): the founder's
 * read-only check, before the new rule goes live, of which real saved boards' litres it moves. The founder (2026-12-26)
 * ruled that a belly, a vee, the Tri-Plane or a nose concave's Rail Roll under a Symmetrical (50/50) rail takes its foam
 * off once, where it used to come off with the rail's own roll cut on top (`lib/geometry/rail-lift.ts`).
 *
 * "Before" is the board read by the rule as it stood (`LIFTS_ADDED_FADE`), "after" as the site reads it with the change.
 * Only a board with both a lifting cut and a Symmetrical rail can move, and each of those is listed, whether it moves or
 * not: a cut that sits wholly inside the rail's roll takes nothing, and he should see which boards that is true of. Every
 * other board is worked out both ways as well, and the last line says whether the run can be trusted: it reads clean only
 * when no board outside that group moved and every saved board was checked. Anything left out makes it a STOP, and so
 * does a run that read no boards at all.
 *
 * What the "moved but should not have" count proves, and what it does not. Before and after are both worked out by this
 * code, with one setting between them, so a board with no lift or no Symmetrical rail takes the same path both times. The
 * count therefore proves only that the report's own reading of a board (which cuts lift, which rails are Symmetrical)
 * agrees with the maths' reading of it. It cannot show that a saved board reads differently from what the live site shows.
 * That the other boards are unchanged from before is proved by `lib/geometry/symmetrical-lift.test.ts`, which holds them
 * to `symmetrical-lift-before.json`, the record of 937 boards written before the maths changed: test boards, not the
 * shapers' own.
 *
 * It prints the first eight characters of a board's id, its cuts, its Symmetrical rails and its litres only — never a
 * board's name, an account, a snapshot or a connection string. A board that could not be checked is counted, and listed
 * by its eight characters only where one rule gave it litres and the other did not.
 * Pure: no React, browser API or database import; the script does the one read-only select and hands the boards in.
 */

import { BOTTOM_SECTIONS, cutKind, railRollInUse, type BoardBottom } from "@/lib/geometry/bottom";
import { LIVE_DESIGN_RULES, summarizeDesign, summarizeDesignWith, type DesignSummaryFields } from "@/lib/geometry/design";
import { formatBottomDepth } from "@/lib/geometry/measure-display";
import { liftsCountOnce } from "@/lib/geometry/rail-lift";
import { LIFTS_ADDED_FADE } from "@/lib/geometry/volume";

/** A saved board as the report reads it: its row id, and its opened fields — null when it did not open. */
export interface BellyRailReportRow {
  id: string;
  fields: DesignSummaryFields | null;
}

/** A board's litres as it read before the rule, and as it reads with it. */
export interface BellyRailReportLitres {
  before: (fields: DesignSummaryFields) => number;
  after: (fields: DesignSummaryFields) => number;
}

/** The litres the report is run with. Only a test hands in others, to make a STOP happen. */
export const BELLY_RAIL_LITRES: BellyRailReportLitres = {
  before: (fields) => summarizeDesignWith(fields, { ...LIVE_DESIGN_RULES, hardEdge: LIFTS_ADDED_FADE }).volumeLitres,
  after: (fields) => summarizeDesign(fields).volumeLitres,
};

/**
 * The bottom's cuts that lift the rail, in BOTTOM's own names and depths, in Imperial: `Rolled Vee, Depth 1/8" (tail)`. A
 * Spiral Vee lifts by its Vee Lift and a nose concave by its Rail Roll, so those are what is named. A concave, a double and
 * the channels lift nothing and are left out.
 */
export function liftingCutNames(bottom: BoardBottom | undefined): string[] {
  if (!bottom) return [];
  const names: string[] = [];
  for (const section of BOTTOM_SECTIONS) {
    const cut = bottom[section];
    if (!(cut.depth > 0)) continue;
    const kind = cutKind(cut.name);
    const depth = (control: string, value: typeof cut.depth) =>
      names.push(`${cut.name}, ${control} ${formatBottomDepth(value, "imperial")} (${section})`);
    if (kind === "vee" || kind === "belly") depth("Depth", cut.depth);
    else if (cut.name === "Spiral Vee" && cut.veeLift > 0) depth("Vee Lift", cut.veeLift);
    else if (railRollInUse(section, cut) > 0) depth("Rail Roll", railRollInUse(section, cut));
  }
  return names;
}

/** The sections cut as a Symmetrical rail, nose to tail; a tail with its Hard Edge on is not one, whatever its tick says. */
export function symmetricalRailNames(rails: DesignSummaryFields["rails"]): string[] {
  return (["nose", "center", "tail"] as const).filter((key) =>
    liftsCountOnce(rails[key].symmetrical, key === "tail" && rails.tailHardEdge),
  );
}

/** A move in litres to four places, with its sign: `-0.0219`, `+0.0066`. */
function signedLitres(difference: number): string {
  return `${difference > 0 ? "+" : ""}${difference.toFixed(4)}`;
}

/** The start of a row id, enough to find the board by and no more. */
const shortId = (id: string) => id.slice(0, 8);

/**
 * The report's lines, in order:
 *   belly-rail report: N saved boards; k open[, d could not be checked]; b with a cut that lifts a Symmetrical rail; m whose litres move
 *   <short id>: <cuts> · Symmetrical: <rails> — <before> → <after> L (<move>)      one per board with both, the largest move
 *                                                                                  first; `(no change)` where none moves
 *   largest move: <short id>, <move> L                                             (or: largest move: none)
 *   <short id>: moved but should not have — <before> → <after> L (<move>)          one per other board that moved
 *   <short id>: could not be checked, litres under one rule only — <before> → <after> L
 *   and last, one of:
 *     boards that moved but should not have: 0 — every saved board was checked
 *     STOP — boards that moved but should not have: X; boards that could not be checked: Y
 *     STOP — no saved boards were read
 * Litres to two places as every screen shows them, the move to four. "Move" is the exact figure, not the rounded one.
 * A board could not be checked when it did not open, when its litres are not a finite number under either rule, or when
 * working them out throws.
 */
export function bellyRailReportLines(
  rows: readonly BellyRailReportRow[],
  litres: BellyRailReportLitres = BELLY_RAIL_LITRES,
): string[] {
  let open = 0;
  const listed: { id: string; what: string; before: number; after: number }[] = [];
  const movedButShouldNot: { id: string; before: number; after: number }[] = [];
  const underOneRuleOnly: { id: string; before: number; after: number }[] = [];
  for (const { id, fields } of rows) {
    if (!fields) continue;
    try {
      const before = litres.before(fields);
      const after = litres.after(fields);
      if (!Number.isFinite(before) || !Number.isFinite(after)) {
        if (Number.isFinite(before) !== Number.isFinite(after)) underOneRuleOnly.push({ id: shortId(id), before, after });
        continue;
      }
      const cuts = liftingCutNames(fields.bottom);
      const rails = symmetricalRailNames(fields.rails);
      if (cuts.length > 0 && rails.length > 0) {
        listed.push({ id: shortId(id), what: `${cuts.join(" + ")} · Symmetrical: ${rails.join(", ")}`, before, after });
      } else if (before !== after) movedButShouldNot.push({ id: shortId(id), before, after });
      open++;
    } catch {
      continue;
    }
  }
  const unchecked = rows.length - open;
  const size = (m: { before: number; after: number }) => Math.abs(m.after - m.before);
  // Largest move first; equal moves keep the order the boards were read in.
  const sorted = listed
    .map((m, index) => ({ m, index }))
    .sort((a, b) => size(b.m) - size(a.m) || a.index - b.index)
    .map(({ m }) => m);
  const moved = sorted.filter((m) => m.before !== m.after);
  const largest = moved[0];
  const change = (m: { before: number; after: number }) =>
    `${m.before.toFixed(2)} → ${m.after.toFixed(2)} L ` +
    `(${m.before === m.after ? "no change" : signedLitres(m.after - m.before)})`;

  return [
    `belly-rail report: ${rows.length} saved boards; ${open} open${unchecked > 0 ? `, ${unchecked} could not be checked` : ""}; ` +
      `${listed.length} with a cut that lifts a Symmetrical rail; ${moved.length} whose litres move`,
    ...sorted.map((m) => `${m.id}: ${m.what} — ${change(m)}`),
    largest ? `largest move: ${largest.id}, ${signedLitres(largest.after - largest.before)} L` : "largest move: none",
    ...movedButShouldNot.map((m) => `${m.id}: moved but should not have — ${change(m)}`),
    ...underOneRuleOnly.map(
      (m) => `${m.id}: could not be checked, litres under one rule only — ${m.before.toFixed(2)} → ${m.after.toFixed(2)} L`,
    ),
    verdict(rows.length, movedButShouldNot.length, unchecked),
  ];
}

/** The last line, the one the go-live is decided on: clean only when every saved board was read and none moved wrongly. */
function verdict(saved: number, movedButShouldNot: number, unchecked: number): string {
  if (saved === 0) return "STOP — no saved boards were read";
  if (movedButShouldNot === 0 && unchecked === 0) {
    return "boards that moved but should not have: 0 — every saved board was checked";
  }
  return `STOP — boards that moved but should not have: ${movedButShouldNot}; boards that could not be checked: ${unchecked}`;
}

/** Whether the report ends on a STOP, so the script that printed it can exit with an error. */
export function bellyRailReportStops(lines: readonly string[]): boolean {
  return !lines.at(-1)?.startsWith("boards that moved but should not have: 0 ");
}
