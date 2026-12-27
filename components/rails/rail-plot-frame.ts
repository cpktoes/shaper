/**
 * The rail section plot's pure frame: where a plot's box, scale, grid, axis numbers and colours come from.
 *
 * Moved here UNCHANGED out of `rail-section-plot.tsx` (quick 261202-v6c, plan 03, P-08) so the live viewer and the printed
 * order form's page description read one copy: the same bounds, the same projection, the same grid, the same Metric label
 * thinning, the same colours. The viewer imports these back (and re-exports the names it always exported); nothing here
 * knows about React, a screen or a printer. The one new function is `chooseRailPlotGrid`, which is the viewer's own Metric
 * label decision lifted out of the component body word for word so the printed page can ask the same question.
 */

import { formatMarkBare } from "@/lib/geometry/measure-display";
import type { RailSectionOutput, RailSegmentKey } from "@/lib/geometry/rail-bands";
import { railBottomLowest } from "@/lib/geometry/rail-bottom";
import { inchesToMm, mm, type Mm, mmToInches, type UnitsSystem } from "@/lib/geometry/units";
import { CALLOUT_CHAR_PX, CALLOUT_PX } from "@/components/viewer/callout-sizes";

// px per inch, matches buildPlot's default scale for all output-card plots. Exported so a caller
// that needs the plot's TRUE physical size (the "View Full-Size" dialog, 08-04) can convert this
// component's own viewBox units back to real inches — `computeRailPlotBounds`'s returned
// width/height are expressed in this same unit, and multiplying that by a measured px-per-inch
// without knowing this constant would either invent a second, possibly-drifting copy of it or
// guess. `LEFT_PAD`/`AXIS_LABEL_PAD` stay module-private: they are chrome padding for the axis
// tick labels, already folded into the same unit space as SCALE, so scaling the whole viewBox
// (width and height together, as the dialog does) reproduces them at the correct physical size
// without a caller ever needing their individual values.
export const SCALE = 56;
export const LEFT_PAD = 22;
export const AXIS_LABEL_PAD = 20; // room for the x-axis tick labels below the plot

// Where a left-axis (y) tick's label text begins, back from the axis line at `px(minX)` — the
// component's own `lx: px(minX) - Y_TICK_LABEL_GAP` (outside placement) and
// `lx: px(minX) + 4 + Y_TICK_LABEL_GAP` (inside placement, clearing the tick's own inboard arm)
// both read from this one value (08-08, gap G-08-9).
export const Y_TICK_LABEL_GAP = 8;

// Room reserved to the right of the apex column for the mark names that read rightward from it
// (D-17), so the widest of them (Domed Taper) sits inside the box instead of being clipped by the
// SVG's own overflow. 96 viewBox units comes from a real measurement, not a guess: on the
// INSTRUCTIONS card the widest right-hand name ended 79 units past the box's 486.8-unit right
// edge, so 96 clears that worst measured case with about 17 units to spare — in the same range as
// the prototype's own comparable allowance (120px of label extent budgeted to the right of the
// apex column when centring the scroll view, Rails.dc.html line 1141).
//
// The caveat worth keeping in mind: the callout font is pinned to a screen-pixel size
// (`pinnedCalloutSizes`), so it grows in viewBox units as the drawing's own fit scale shrinks. 96
// units covers the widest name down to a fit scale of roughly 0.78; the INSTRUCTIONS card sits at
// about 0.89 today.
//
// Exported — unlike its two neighbours above, which stay module-private — so a test can assert
// the exact difference asking for the room makes, instead of restating 96 in a second place. The
// View Full-Size dialog's true-physical-size math is unaffected: that dialog draws no callouts,
// so it never asks for this room (see `computeRailPlotBounds`'s `calloutRoom` option below).
export const CALLOUT_RIGHT_PAD = 96;

// Room reserved BELOW the x-axis tick-label band for the mark names that read below the axis
// (Bottom Tuck 1 and Bottom Tuck 3, D-17), so they sit inside the box instead of being clipped by
// the SVG's own overflow. The arithmetic: two label rows one RAIL_CALLOUT_MIN_GAP (17) apart,
// beneath the existing AXIS_LABEL_PAD (20) band of axis numbers — a first row centred at
// `py(0) + 28` and a second at `py(0) + 45`. The plain box already extends `0.15 * SCALE + 20` ≈
// 28.4 units past the axis, so 34 more puts the box floor at about `py(0) + 62`, leaving the lower
// of the two rows about 11 units of clearance below its own text.
//
// Exported, unlike LEFT_PAD and AXIS_LABEL_PAD, for the same stated reason CALLOUT_RIGHT_PAD is
// exported: so a test can assert the exact difference asking for the room makes, instead of
// restating 34 in a second place.
export const CALLOUT_BOTTOM_PAD = 34;

/**
 * Categorical colours for the rail-band plot. These are signal/data colours held
 * deliberately outside the brand palette — a band's colour identifies *which band it is*,
 * so it must not drift toward meaning "selected" or "warning". The five data hues below stay
 * hardcoded for that reason, and all five clear the 3:1 graphical bar on both the light and
 * the dark ground (lowest is tuck1 at 3.44:1 in dark). The Corner Cut's hue went with the Corner
 * Cut itself: the founder's Chris Rails v2 sheets have none (quick 261102-gec, 2026-11-02).
 *
 * The four structural keys are the exception, and are not categorical at all: hardEdge and
 * the three `*Conn` connectors draw the board's own edge, which is an *ink* role, not a data
 * hue. They were `#1c1b19`, which is 17.21:1 on white but **1.07:1** on the dark ground —
 * the board outline simply vanished when the dark theme landed. Pointing them at the ink
 * token fixes that and is imperceptible in light (17.21:1 → 18.88:1, both near-black).
 */
export const RAIL_SEGMENT_COLORS: Record<RailSegmentKey, string> = {
  domedBand: "#6b8e4e",
  band1: "var(--color-surf-accent-ink)",
  band2: "#b5563a",
  hardEdge: "var(--color-surf-ink)",
  tuck1: "#7d5ba6",
  tuck2: "#3a6ea5",
  boardConn: "var(--color-surf-ink)",
  bottomConn: "var(--color-surf-ink)",
  railConn: "var(--color-surf-ink)",
};

/** The apex centre's own dot and key colour — exported so the RAILS picture in the phone menu draws
 * it the same. */
export const RAIL_APEX_CENTER_COLOR = "#a8425f";

/** The finished rail's ink (quick 261102-gec plan 02, PC22): the board's own edge colour, like the hard
 * edge and the connectors — it is the board's shape, not a band, so it takes no data hue.
 * (Moved here unchanged from `rail-section-plot.tsx`, quick 261202-v6c plan 09, so the printed full-size rail reads the same copy.) */
export const FINISHED_RAIL_COLOR = "var(--color-surf-ink)";

/** How faint the cut bands, their connectors and their mark dots draw under the VIEWER's Ghost Bands
 * switch (fast task, 2026-11-02 — the founder: "ghosts the bands so that the finished rail is clearly
 * seen"): one group opacity over the lot, so where two bands meet the join does not darken. Exported so
 * the browser test can check the drawn value against it. (Moved here unchanged, plan 09.) */
export const GHOST_BANDS_OPACITY = 0.3;

/** The two connector bands the key never names. */
const LEGEND_HIDDEN_KEYS = new Set<RailSegmentKey>(["bottomConn", "railConn"]);

export interface RailLegendEntry {
  label: string;
  color: string;
  /** How the key draws this entry's swatch: a 9px dot (left out — every mark and band) or a short
   * heavy line, for the one entry that names a curve rather than a mark, the finished rail (fast task
   * 187, 2026-11-02 — the founder, after plan 02: its dot and Board Thickness's were the same ink dot). */
  swatch?: "line";
}

/** Apex Center, then each segment's label except the two hidden connectors, then Tapered Rail
 * Thickness when the section is domed — built from whichever section's output is passed in. With
 * `finishedRail` (the VIEWER's Finished Rail switch on, quick 261102-gec plan 02), "Finished Rail" joins
 * the key last, in ink. (Moved here unchanged from `rail-section-plot.tsx`, plan 09.) */
export function buildRailLegend(output: RailSectionOutput, options?: { finishedRail?: boolean }): RailLegendEntry[] {
  const legend: RailLegendEntry[] = [{ label: "Apex Center", color: RAIL_APEX_CENTER_COLOR }];
  for (const seg of output.segments) {
    if (LEGEND_HIDDEN_KEYS.has(seg.key)) continue;
    legend.push({ label: seg.label, color: RAIL_SEGMENT_COLORS[seg.key] });
  }
  if (output.domed) legend.push({ label: "Tapered Rail Thickness", color: "#6b8e4e" });
  if (options?.finishedRail) legend.push({ label: "Finished Rail", color: FINISHED_RAIL_COLOR, swatch: "line" });
  return legend;
}

/**
 * The left edge a section's plot actually draws to (quick 261116-tqs, D-12, the founder, 2026-11-16: "stop the plot at the
 * stringer"): the shared axis minimum, held to the stringer when the section knows where it stands (`output.stringer`), so a plot
 * never runs past the stringer. A plot that stops short of the stringer keeps its span. A section that knows no board keeps
 * the shared minimum exactly.
 */
export function railPlotAxisMin(output: RailSectionOutput, sharedXAxisMin: Mm): Mm {
  return output.stringer !== undefined && output.stringer > 0 ? mm(Math.max(sharedXAxisMin, -output.stringer)) : sharedXAxisMin;
}

/**
 * The plot's viewBox bounds and pixel dimensions, computed from the same inputs the SVG render
 * uses. Exported so callers (rail-band-editor.tsx) can learn a section's natural height — driven
 * by its thickness, same as the rendered plot — without duplicating this geometry-free layout
 * math or reaching into `lib/` for it (this is diagram sizing, not shaping geometry).
 *
 * The optional `calloutRoom` flag exists for the one caller that draws mark names
 * (`RailSectionPlot`, when it has callouts to render): asking for it adds `CALLOUT_RIGHT_PAD` to
 * the returned `width` and `CALLOUT_BOTTOM_PAD` to the returned `height` — `minX`, `minY` and
 * `maxY` never move, so not one drawn coordinate shifts and `railPlotProjection` is untouched.
 * Every other caller (the VIEWER tab's `rail-band-editor.tsx`, the View Full-Size dialog) omits
 * the option and gets today's exact box, unchanged.
 *
 * A section standing on a vee or a belly (`output.bottom`, Phase 17, D-41) has its box taken down by
 * as far as the planed bottom falls below the rail's own bottom across the plot, so the fall is
 * drawn inside it; `maxY` never moves, so neither does any drawn coordinate. A concave only ever
 * hollows the bottom up, above the rail's own bottom (the founder, 2026-11-11: "Always draw it"), so
 * it never moves the box; nor does a cut on a Symmetrical rail, drawn up from the full board's flat bottom. Without a `bottom` the box is exactly today's.
 */
export function computeRailPlotBounds(output: RailSectionOutput, sharedXAxisMin: Mm, options?: { calloutRoom?: boolean }) {
  const xAxisMin = railPlotAxisMin(output, sharedXAxisMin);
  const xAxisMinIn = mmToInches(xAxisMin);
  const yAxisMaxIn = mmToInches(output.bounds.yAxisMax);
  const minX = xAxisMinIn - 0.15;
  const minY = output.bottom ? Math.min(-0.15, mmToInches(railBottomLowest(output.bottom, xAxisMin)) - 0.15) : -0.15;
  const maxY = yAxisMaxIn + 0.15;
  const width = (0.15 - minX) * SCALE + LEFT_PAD + (options?.calloutRoom ? CALLOUT_RIGHT_PAD : 0);
  const height = (maxY - minY) * SCALE + AXIS_LABEL_PAD + (options?.calloutRoom ? CALLOUT_BOTTOM_PAD : 0);
  return { minX, minY, maxY, width, height };
}

/**
 * The exact inches-to-pixel projection the component's own `px()`/`py()` closures use, exported
 * so a caller building callouts (`rail-instructions.tsx` via `buildRailCallouts`) computes anchor
 * positions in the SAME pixel space the plot itself draws in, rather than a second projection that
 * could drift from this one.
 */
export function railPlotProjection(output: RailSectionOutput, xAxisMin: Mm): { px: (xIn: number) => number; py: (yIn: number) => number } {
  const { minX, maxY } = computeRailPlotBounds(output, xAxisMin);
  return {
    px: (x: number) => (x - minX) * SCALE + LEFT_PAD,
    py: (y: number) => (maxY - y) * SCALE,
  };
}

/** A grid/axis tick, expressed in the same display domain (inches) the component's own `px()`/
 * `py()` pixel projection already works in — so the projection code stays completely local to the
 * component and unchanged by this function's Metric branch. */
export interface RailPlotTick {
  value: number;
  label: string;
}

export interface RailPlotGrid {
  /** Vertical grid-line x positions (inches domain), from the apex (0) outward to the leftmost
   * line — descending, matching the order the component's own loop drew them in before this
   * extraction. */
  xGridPositions: number[];
  /** Horizontal grid-line y positions (inches domain), from the bottom (0) upward — ascending. */
  yGridPositions: number[];
  /** The leftmost vertical grid-line position — horizontal grid lines span from here to the apex
   * (x=0), exactly as the component's own render loop already spans them. */
  xGridMin: number;
  xTicks: RailPlotTick[];
  yTicks: RailPlotTick[];
}

// Sanity ceiling only (today's inline `40`/`-40` literals) — stops the grid running away on an
// extreme section; never a binding constraint in practice.
const MAX_GRID_EXTENT_IN = 40;

/**
 * Metric-only label options for `buildRailPlotGrid` (08-08, gap G-08-9). Both fields default to
 * today's exact behaviour, and the Imperial branch reads neither — an Imperial label is a single
 * digit that has always fitted, and an Imperial plot must be unable to change.
 */
export interface RailPlotGridOptions {
  /** How many 10 mm-pitch ticks apart a NUMBER appears: 1 (default) is today's exact behaviour —
   * a number every 10 mm; 2 is a number every 20 mm; 5 is every 50 mm. Every tick still gets its
   * own grid line and small tick mark regardless of this value — the grid is what a shaper counts
   * squares on — only the printed number thins. The millimetre-mark suffix always lands on the
   * first LABELLED non-zero tick outward from the origin on each axis, so an axis still says what
   * unit it is in exactly once even when most of its numbers are gone. */
  labelEvery?: 1 | 2 | 5 | 10;
  /** Whether the left (y) axis's first labelled non-zero tick carries the `" mm"` suffix. Defaults
   * to true — today's exact behaviour. The bottom (x) axis's own suffix is untouched by this field:
   * a plot always names its unit at least once, on the bottom axis, per CLAUDE.md's "carried once"
   * rule, even when the left axis's own copy is turned off because it does not fit. */
  leftAxisUnit?: boolean;
}

/**
 * The rail plot's grid pitch and tick labels (D-11) — the one place in this phase where Metric is
 * a real algorithm change, not a formatter swap. Extracted so it is callable from a test without
 * rendering React; works entirely in the DISPLAY domain (inches) `px()`/`py()` already expect, so
 * the caller's pixel projection is completely unchanged — only the positions and labels handed
 * back differ per system.
 *
 * Imperial reproduces today's exact loop and clamp: one grid line and tick per whole inch inside
 * the same `[-40, 40]` sanity ceiling, labelled with today's bare absolute number, no unit shown.
 * `options` is read nowhere in this branch.
 *
 * Metric iterates on a 10mm pitch across the SAME physical bounds — converted with
 * `mmToInches`/`inchesToMm` rather than restating a factor (CLAUDE.md Rule 2), never touching the
 * bounds themselves — labelling each tick with its absolute millimetre value through
 * `formatMarkBare` (a tick's position is a real physical length, the same "mark" family every rail
 * band mark reads in, so it flows through the same display boundary rather than a hand-rolled
 * `String(v)`), and appending `" mm"` to the first labelled non-zero tick outward from the origin
 * on each axis (the UI-SPEC's own assumption for where a shaper's eye starts reading outward from
 * the board's corner) — unless `leftAxisUnit` turns the left axis's own copy off.
 */
export function buildRailPlotGrid(
  bounds: { minX: number; minY: number; maxY: number },
  system: UnitsSystem,
  options?: RailPlotGridOptions,
): RailPlotGrid {
  const xAxisMinIn = bounds.minX + 0.15;
  const yAxisMaxIn = bounds.maxY - 0.15;

  // A tick mark and its number are drawn only where the axis itself runs. `xGridMin` is the whole
  // inch (or 10 mm) at or BEYOND the axis's left end, so the horizontal grid lines always reach the
  // box's edge — but a tick at that position can sit past the end of the board's own bottom line,
  // outside the axis, where its number is cut in half by the box's edge (first seen on a dome nudged
  // to +2": the axis starts at -9 1/2" and a "10" showed as a fragment — fast task, 2026-11-02). The
  // vertical grid line there still draws (it lands in the label margin or off the box, as it always
  // has); only the tick and its number are left off. The small tolerance forgives a position that is
  // the axis end itself up to floating-point noise, so a board whose axis starts exactly on a whole
  // inch keeps that inch's tick, as every plot drawn today does.
  const onTheAxis = (positionIn: number) => positionIn >= xAxisMinIn - 1e-9;

  if (system === "imperial") {
    const xGridMin = Math.max(-MAX_GRID_EXTENT_IN, Number.isFinite(Math.floor(xAxisMinIn)) ? Math.floor(xAxisMinIn) : 0);
    const yGridMax = Math.min(MAX_GRID_EXTENT_IN, Number.isFinite(Math.floor(yAxisMaxIn)) ? Math.floor(yAxisMaxIn) : 0);
    const xGridPositions: number[] = [];
    for (let i = 0; i >= xGridMin; i--) xGridPositions.push(i);
    const yGridPositions: number[] = [];
    for (let j = 0; j <= yGridMax; j++) yGridPositions.push(j);
    return {
      xGridPositions,
      yGridPositions,
      xGridMin,
      xTicks: xGridPositions.filter(onTheAxis).map((i) => ({ value: i, label: `${Math.abs(i)}` })),
      yTicks: yGridPositions.map((j) => ({ value: j, label: `${j}` })),
    };
  }

  const labelEvery = options?.labelEvery ?? 1;
  const leftAxisUnit = options?.leftAxisUnit ?? true;

  const xAxisMinMm = inchesToMm(xAxisMinIn);
  const yAxisMaxMm = inchesToMm(yAxisMaxIn);
  const maxExtentMm = inchesToMm(MAX_GRID_EXTENT_IN);
  const xGridMinMm = Number.isFinite(xAxisMinMm)
    ? Math.max(-maxExtentMm, Math.floor(xAxisMinMm / 10) * 10)
    : 0;
  const yGridMaxMm = Number.isFinite(yAxisMaxMm)
    ? Math.min(maxExtentMm, Math.floor(yAxisMaxMm / 10) * 10)
    : 0;

  const xPositionsMm: number[] = [];
  for (let i = 0; i >= xGridMinMm; i -= 10) xPositionsMm.push(i);
  const yPositionsMm: number[] = [];
  for (let j = 0; j <= yGridMaxMm; j += 10) yPositionsMm.push(j);

  // Each array is built one 10mm step at a time from the origin outward, so an element's own index
  // doubles as "how many 10mm steps from the origin" — `labelEvery` keeps a NUMBER only on the
  // steps whose index divides evenly by it (index 0, the origin, always divides evenly, so "0" is
  // always labelled). The grid line and tick mark for every step are unaffected — see
  // `xGridPositions`/`yGridPositions` below, built from the full array regardless of this.
  const isLabelledStep = (indexFromOrigin: number) => indexFromOrigin % labelEvery === 0;

  // The first LABELLED non-zero tick outward from the origin on each axis — [ASSUMPTION] per the
  // UI-SPEC, chosen because it's the tick nearest where a shaper's eye starts reading outward from
  // the board's corner. Both arrays are ordered from 0 outward, so this is simply the first
  // non-zero, labelled element.
  const firstNonZeroX = xPositionsMm.find((v, idx) => v !== 0 && isLabelledStep(idx));
  const firstNonZeroY = yPositionsMm.find((v, idx) => v !== 0 && isLabelledStep(idx));

  // Bare mm labels route through the display boundary's own `formatMarkBare` — a tick's absolute
  // position is a real physical length on the board, the same "mark" family every rail band mark
  // reads in — rather than a hand-rolled `String(v)` that would drift out of step with how every
  // other mm-family bare number in the app is produced.
  return {
    xGridPositions: xPositionsMm.map((v) => mmToInches(mm(v))),
    yGridPositions: yPositionsMm.map((v) => mmToInches(mm(v))),
    xGridMin: mmToInches(mm(xGridMinMm)),
    // Labelled by index from the origin first (so `labelEvery` and the " mm" suffix count every
    // step), then any tick past the axis's own end is left off — see `onTheAxis` above.
    xTicks: xPositionsMm
      .map((v, idx) => {
        if (!isLabelledStep(idx)) return { value: mmToInches(mm(v)), label: "" };
        const bare = formatMarkBare(mm(Math.abs(v)), "metric");
        return { value: mmToInches(mm(v)), label: v === firstNonZeroX ? `${bare} mm` : bare };
      })
      .filter((tick) => onTheAxis(tick.value)),
    yTicks: yPositionsMm.map((v, idx) => {
      if (!isLabelledStep(idx)) return { value: mmToInches(mm(v)), label: "" };
      const bare = formatMarkBare(mm(Math.abs(v)), "metric");
      const suffixed = v === firstNonZeroY ? `${bare} mm` : bare;
      return { value: mmToInches(mm(v)), label: leftAxisUnit ? suffixed : bare };
    }),
  };
}

/** Slack folded into the two fit tests below, to cover the fact that `CALLOUT_CHAR_PX` is an
 * estimate, not a measured width — a gap that merely touches the labels' combined extent within
 * this margin is treated as not fitting. This is the same slack, for the same reason,
 * `RAIL_CALLOUT_OVERLAP_MARGIN` folds into the mark-name overlap test in `rail-callouts.ts`. */
const AXIS_LABEL_FIT_MARGIN_PX = 2;

/**
 * True when every pair of adjacent LABELLED ticks in `ticks` (an empty-label tick, already thinned
 * by `labelEvery`, has no text to collide with and is skipped) would draw without their text
 * overlapping at the given render scale — the plot's own measured fit scale (`useSvgFitScale`),
 * not the fixed `SCALE` (viewBox px per inch) constant.
 *
 * Two neighbours are measured on-screen apart (their spacing in inches, times `SCALE`, times
 * `renderScale`) against the on-screen width their two labels would draw at (character count times
 * `CALLOUT_CHAR_PX`, which does not change with render scale — the label face is pinned in screen
 * pixels, so a wider or narrower render never changes how many screen pixels a character occupies).
 * They fit when the gap is at least the mean of the two widths plus `AXIS_LABEL_FIT_MARGIN_PX` —
 * the same pair-wise text-extent idiom `calloutTextExtent`/`calloutsCompete` in `rail-callouts.ts`
 * already use for the mark names, not a bucket or a threshold on the render scale itself.
 */
export function railPlotTicksFit(ticks: RailPlotTick[], renderScale: number): boolean {
  const labelled = ticks.filter((t) => t.label.length > 0);
  for (let i = 1; i < labelled.length; i++) {
    const prev = labelled[i - 1];
    const cur = labelled[i];
    const spacingIn = Math.abs(cur.value - prev.value);
    const gapPx = spacingIn * SCALE * renderScale;
    const prevWidthPx = prev.label.length * CALLOUT_CHAR_PX;
    const curWidthPx = cur.label.length * CALLOUT_CHAR_PX;
    const meanWidthPx = (prevWidthPx + curWidthPx) / 2;
    if (gapPx < meanWidthPx + AXIS_LABEL_FIT_MARGIN_PX) return false;
  }
  return true;
}

/**
 * True when every pair of adjacent LABELLED ticks in `ticks` (an empty-label tick, already thinned
 * by `labelEvery`, has no text to collide with and is skipped) would draw without their text
 * overlapping VERTICALLY at the given render scale — the left (y) axis's own twin of
 * `railPlotTicksFit` above, for labels that stack one above the other instead of reading side by
 * side along the bottom axis.
 *
 * Left-axis labels stack vertically, so the extent that matters is the label FACE height
 * (`CALLOUT_PX.name`, the same pinned screen-pixel size the render's own `axisFontSize =
 * CALLOUT_PX.name / fitScale` draws at in viewBox units), not the character count
 * `railPlotTicksFit` measures for the horizontally-read bottom axis. The gap between two
 * neighbours' values, converted to on-screen pixels the same way `railPlotTicksFit` converts
 * spacing (times `SCALE`, times `renderScale`), must be at least the face height plus
 * `AXIS_LABEL_FIT_MARGIN_PX`.
 *
 * Today this never thins the axis further than the bottom axis's own check already does — a
 * 10 mm step at the smallest measured render scale (0.785, the INSTRUCTIONS card) is about
 * 17.3 screen px against a 13px threshold — but that held by the coincidence that a label's text
 * WIDTH (what the bottom axis's check measures) exceeds its own text HEIGHT for the mm ranges this
 * plot draws, not by construction. This function exists so the left axis's own vertical spacing is
 * checked directly, alongside the bottom axis's check, in `chooseMetricLabelEvery` below, so that
 * relationship holds because it is verified rather than because it happens to today.
 */
export function railPlotStackedLabelsFit(ticks: RailPlotTick[], renderScale: number): boolean {
  const labelled = ticks.filter((t) => t.label.length > 0);
  for (let i = 1; i < labelled.length; i++) {
    const prev = labelled[i - 1];
    const cur = labelled[i];
    const spacingIn = Math.abs(cur.value - prev.value);
    const gapPx = spacingIn * SCALE * renderScale;
    if (gapPx < CALLOUT_PX.name + AXIS_LABEL_FIT_MARGIN_PX) return false;
  }
  return true;
}

/**
 * True when the WIDEST labelled tick in `ticks` (an empty-label tick, already thinned by
 * `labelEvery`, has no text to fit and is skipped) would fit inside the left-hand strip reserved
 * for it: `LEFT_PAD` less the gap between the axis line and where a left-axis label's text begins
 * (`Y_TICK_LABEL_GAP`, the same offset `RailSectionPlot`'s own y-tick render uses), in viewBox
 * units — converted to on-screen pixels by the render scale, the same way the strip itself grows
 * or shrinks on screen as the plot renders larger or smaller.
 *
 * The label's own on-screen width, exactly as `railPlotTicksFit` computes it, does not change with
 * render scale for the same reason: the face is pinned in screen pixels.
 */
export function railPlotLeftLabelsFit(ticks: RailPlotTick[], renderScale: number): boolean {
  const widestChars = ticks.reduce((max, t) => Math.max(max, t.label.length), 0);
  if (widestChars === 0) return true;
  const widthPx = widestChars * CALLOUT_CHAR_PX;
  const stripPx = (LEFT_PAD - Y_TICK_LABEL_GAP) * renderScale;
  return widthPx + AXIS_LABEL_FIT_MARGIN_PX <= stripPx;
}

// The bottom-axis label spacings tried, widest (thinnest labels) last, per Task 1's "try 1, then
// 2, then 5, then 10 labelled ticks' worth of spacing and take the first the fit test accepts".
const METRIC_LABEL_EVERY_CANDIDATES = [1, 2, 5, 10] as const;

/** Picks the least-thinned label spacing both axes' fit tests accept at the given render scale —
 * `railPlotTicksFit` for the bottom axis's horizontal spacing, `railPlotStackedLabelsFit` for the
 * left axis's own vertical spacing — defaulting to the most-thinned candidate if none of them do.
 * Only a Metric plot calls this; Imperial never does (see `chooseRailPlotGrid`). */
export function chooseMetricLabelEvery(
  bounds: { minX: number; minY: number; maxY: number },
  renderScale: number,
): (typeof METRIC_LABEL_EVERY_CANDIDATES)[number] {
  for (const labelEvery of METRIC_LABEL_EVERY_CANDIDATES) {
    const candidate = buildRailPlotGrid(bounds, "metric", { labelEvery });
    if (railPlotTicksFit(candidate.xTicks, renderScale) && railPlotStackedLabelsFit(candidate.yTicks, renderScale)) {
      return labelEvery;
    }
  }
  return METRIC_LABEL_EVERY_CANDIDATES[METRIC_LABEL_EVERY_CANDIDATES.length - 1];
}

/**
 * Which grid, and where the left-axis numbers stand, for a plot drawn at `renderScale` (the plot's own fit: drawn dots per
 * view-box unit). Imperial is the plain whole-inch grid and never changes. Metric thins the bottom axis's numbers until they
 * stop colliding, drops the left axis's own millimetre mark if the (possibly still-suffixed) numbers do not fit its strip,
 * and reads the left-axis numbers just inside the plot when even the bare numbers do not fit it (gap G-08-9). This is the
 * body of `RailSectionPlot`'s own branch, moved here unchanged so the page that prints the plot decides the same way.
 */
export function chooseRailPlotGrid(
  bounds: { minX: number; minY: number; maxY: number },
  system: UnitsSystem,
  renderScale: number,
): { grid: RailPlotGrid; leftLabelsInside: boolean } {
  if (system !== "metric") return { grid: buildRailPlotGrid(bounds, system), leftLabelsInside: false };
  const labelEvery = chooseMetricLabelEvery(bounds, renderScale);
  const suffixedGrid = buildRailPlotGrid(bounds, "metric", { labelEvery });
  if (railPlotLeftLabelsFit(suffixedGrid.yTicks, renderScale)) return { grid: suffixedGrid, leftLabelsInside: false };
  const bareGrid = buildRailPlotGrid(bounds, "metric", { labelEvery, leftAxisUnit: false });
  return { grid: bareGrid, leftLabelsInside: !railPlotLeftLabelsFit(bareGrid.yTicks, renderScale) };
}
