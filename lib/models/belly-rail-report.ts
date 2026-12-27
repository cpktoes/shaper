/**
 * `scripts/check-saved-boards.ts --belly-rail-report` (quick 261226-skr, D-04; the 14 D-18 report rule): the founder's
 * read-only check, before the new rule goes live, of which real saved boards' litres it moves. The founder (2026-12-26)
 * ruled that a belly, a vee, the Tri-Plane or a nose concave's Rail Roll under a Symmetrical (50/50) rail takes its foam
 * off once, where it used to come off with the rail's own roll cut on top (`lib/geometry/rail-lift.ts`).
 *
 * "Before" is the board read by the rule as it stood (`LIFTS_ADDED_FADE`), "after" as the site reads it with the change.
 * Only a board with both a lifting cut and a Symmetrical rail can move, and each of those is listed, whether it moves or
 * not: a cut that sits wholly inside the rail's roll takes nothing, and he should see which boards that is true of. Every
 * other board is worked out both ways as well, and the last line counts any that moved, which must be 0.
 *
 * It prints the first eight characters of a board's id, its cuts, its Symmetrical rails and its litres only — never a
 * board's name, an account, a snapshot or a connection string — and a board that did not open is counted, never printed.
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
 *   belly-rail report: N saved boards; k open[, d did not open]; b with a cut that lifts a Symmetrical rail; m whose litres move
 *   <short id>: <cuts> · Symmetrical: <rails> — <before> → <after> L (<move>)      one per board with both, the largest move
 *                                                                                  first; `(no change)` where none moves
 *   largest move: <short id>, <move> L                                             (or: largest move: none)
 *   boards with no lift or no Symmetrical rail that moved: 0                       worked out over every other open board
 * Litres to two places as every screen shows them, the move to four. "Move" is the exact figure, not the rounded one. A
 * board whose litres cannot be worked out is counted as not opening.
 */
export function bellyRailReportLines(rows: readonly BellyRailReportRow[]): string[] {
  let open = 0;
  let movedButShouldNot = 0;
  const listed: { id: string; what: string; before: number; after: number }[] = [];
  for (const { id, fields } of rows) {
    if (!fields) continue;
    try {
      const before: number = summarizeDesignWith(fields, { ...LIVE_DESIGN_RULES, hardEdge: LIFTS_ADDED_FADE }).volumeLitres;
      const after: number = summarizeDesign(fields).volumeLitres;
      if (!Number.isFinite(before) || !Number.isFinite(after)) continue;
      const cuts = liftingCutNames(fields.bottom);
      const rails = symmetricalRailNames(fields.rails);
      open++;
      if (cuts.length > 0 && rails.length > 0) {
        listed.push({ id: shortId(id), what: `${cuts.join(" + ")} · Symmetrical: ${rails.join(", ")}`, before, after });
      } else if (before !== after) movedButShouldNot++;
    } catch {
      continue;
    }
  }
  const notOpen = rows.length - open;
  const size = (m: { before: number; after: number }) => Math.abs(m.after - m.before);
  // Largest move first; equal moves keep the order the boards were read in.
  const sorted = listed
    .map((m, index) => ({ m, index }))
    .sort((a, b) => size(b.m) - size(a.m) || a.index - b.index)
    .map(({ m }) => m);
  const moved = sorted.filter((m) => m.before !== m.after);
  const largest = moved[0];

  return [
    `belly-rail report: ${rows.length} saved boards; ${open} open${notOpen > 0 ? `, ${notOpen} did not open` : ""}; ` +
      `${listed.length} with a cut that lifts a Symmetrical rail; ${moved.length} whose litres move`,
    ...sorted.map(
      (m) =>
        `${m.id}: ${m.what} — ${m.before.toFixed(2)} → ${m.after.toFixed(2)} L ` +
        `(${m.before === m.after ? "no change" : signedLitres(m.after - m.before)})`,
    ),
    largest ? `largest move: ${largest.id}, ${signedLitres(largest.after - largest.before)} L` : "largest move: none",
    `boards with no lift or no Symmetrical rail that moved: ${movedButShouldNot}`,
  ];
}
