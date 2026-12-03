/**
 * The INSTRUCTIONS tab's example rail, worked out — the numbers and the mark names, with no drawing in them.
 *
 * Moved here UNCHANGED out of `rail-instructions.tsx` (quick 261202-v6c, plan 06, P-08) so the RAILS screen and the printed Rail
 * Band Instructions page draw one and the same rail: `rail-instructions.tsx` imports these back, and the printed page's drawing
 * builder reads them directly. Nothing here knows about React, a screen or a printer.
 *
 * The example runs the same geometry chain every other rail section runs (`computeRailSection` ->
 * `buildRailSegments`/`buildRailProfile`/`railPlotBounds`) against the prototype's own fixed literal inputs (D-20), never against
 * the board the shaper is designing.
 */

import {
  ZERO_RAIL_NUDGES,
  buildRailDataGroups,
  buildRailProfile,
  buildRailSegments,
  computeRailSection,
  railPlotBounds,
  type RailSectionOutput,
} from "@/lib/geometry/rail-bands";
import { inchesToMm, type Mm } from "@/lib/geometry/units";
import { buildRailCallouts, deOverlapCallouts, RAIL_CALLOUT_AXIS_CLEARANCE, RAIL_CALLOUT_MIN_GAP, type RailCallout } from "./rail-callouts";
import { railPlotProjection } from "./rail-plot-frame";

// D-20: the prototype's own "Understanding Rail Markings" example (Rails.dc.html lines 1358-1362)
// — a fixed literal input, never derived from the board the shaper is designing. The prototype's
// `halveDeckMark1` call-site flag is deliberately not passed: `computeSection`'s own parameter
// list (line 704) has no such key, so it is inert in the reference and porting it would invent
// behaviour the prototype never executed (D-20, REQUIREMENTS.md Out of Scope).
const EXAMPLE_RAIL_BOARD_THICKNESS_IN = 3.5;
const EXAMPLE_RAIL_RAIL_THICKNESS_IN = 3;
// The old 6" Domed Deck Band constant is gone: on the founder's Chris Rails v2 sheets the band is
// 2.4 x the board thickness (quick 261102-gec, 2026-11-02), worked out by the rules themselves.

/** The example rail's own thickness for the given state (D-19's "stated example thickness") —
 * board thickness (3 1/2") when Flat, rail thickness (3") when Domed. Read through `formatMark`
 * wherever it is shown; never composed as a raw string. */
export function exampleRailThickness(domed: boolean): Mm {
  return inchesToMm(domed ? EXAMPLE_RAIL_RAIL_THICKNESS_IN : EXAMPLE_RAIL_BOARD_THICKNESS_IN);
}

/** Runs the example rail's geometry chain for one state (Flat when `domed` is false, Domed when true). */
export function exampleRailOutput(domed: boolean): RailSectionOutput {
  // t is the rail-side thickness (3" on the domed example, the 3 1/2" board on the flat one); T is
  // always the 3 1/2" board. The centre's rules: scale 1, every nudge 0 (quick 261102-gec).
  const thickness = exampleRailThickness(domed);
  const boardThickness = inchesToMm(EXAMPLE_RAIL_BOARD_THICKNESS_IN);
  const result = computeRailSection({
    thickness,
    boardThickness,
    ratioTopPercent: 60,
    family: 3,
    scale: 1,
    nudges: ZERO_RAIL_NUDGES,
    singleTuck: false,
    sharpBottomTuck: false,
    symmetrical: false,
    hardEdge: false,
  });
  return {
    domed,
    boardThickness,
    railThicknessClamped: inchesToMm(EXAMPLE_RAIL_RAIL_THICKNESS_IN),
    thicknessEff: thickness,
    result,
    profile: buildRailProfile(result),
    segments: buildRailSegments(result),
    bounds: railPlotBounds(result),
    dataGroups: buildRailDataGroups(result, { domed }),
  };
}

/** The example rail's mark names, never a value (D-19) — built from the rail's own output, in the same pixel space the plot draws
 * in, then pushed apart so no two labels overlap. */
export function exampleRailCallouts(output: RailSectionOutput): RailCallout[] {
  const projection = railPlotProjection(output, output.bounds.xAxisMin);
  const raw = buildRailCallouts(output, output.thicknessEff, projection);
  return deOverlapCallouts(raw, RAIL_CALLOUT_MIN_GAP, projection.py(0) - RAIL_CALLOUT_AXIS_CLEARANCE);
}
