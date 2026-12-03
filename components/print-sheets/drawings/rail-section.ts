/**
 * A rail section plot as page-description items, placed in a box on the paper.
 *
 * This is the drawing page 1 prints three times (Nose, Center, Tail), and the one page 3's example rail and the full-sized rail
 * print are built on. It draws exactly what the RAILS viewer's `RailSectionPlot` draws when it is fitted to its height
 * (`fit="height"`): the same box, the same projection, the same grid, the same axis numbers (with the viewer's own Metric
 * thinning, asked at the size the plot prints at), the two reference lines, the apex line, the dashed stringer where the plot
 * reaches it, and every band in its colour — moved onto the planed bottom the way the viewer moves them, the bottom itself drawn
 * through the planed line. All of that comes from `components/rails/rail-plot-frame.ts` and `lib/geometry`; nothing here is a
 * second copy of the plot's maths.
 *
 * With `callouts` (the Rail Band Instructions page's example rail) it also draws every mark's name, never a value, with its leader
 * line or tick, exactly as the viewer's INSTRUCTIONS tab draws them, at the same pinned size; the box then has the room the viewer
 * gives them.
 *
 * Two things the order form never shows but the full-sized rail does (RAILS' View Full Sized, plan 09): with `finishedRail` the
 * finished rail is drawn the way the viewer draws it (the closed shape filled with the board's colour under everything, and its ink
 * line over the bands), and with `ghostBands` the bands and their dots fade to the viewer's own strength so the finished rail reads
 * alone. And `fit: "trueScale"` places the plot at one inch to the inch, from a given corner, instead of fitting it to a box: a
 * plot unit is then exactly `inchesToMm(1 / SCALE)` millimetres on the paper, so a ruler on the printed page reads the board's own
 * inches.
 *
 * Pure: no React, no browser.
 */
import type { RailCallout } from "@/components/rails/rail-callouts";
import {
  GHOST_BANDS_OPACITY,
  LEFT_PAD,
  RAIL_APEX_CENTER_COLOR,
  RAIL_SEGMENT_COLORS,
  SCALE,
  chooseRailPlotGrid,
  computeRailPlotBounds,
  railPlotAxisMin,
} from "@/components/rails/rail-plot-frame";
import { CALLOUT_PX, CALLOUT_TICK_SIZE, MIN_PINNED_FIT_SCALE } from "@/components/viewer/callout-sizes";
import { finishedRail as buildFinishedRail, finishedRailPath } from "@/lib/geometry/finished-rail";
import { railPlotDots, type RailSectionOutput } from "@/lib/geometry/rail-bands";
import { finishedRailOnBottom, railBottomLineToBand, railBottomLowest, railPointOnBottom } from "@/lib/geometry/rail-bottom";
import type { Point2D } from "@/lib/geometry/board";
import { inchesToMm, mmToInches, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { DOT_MM, ORDER_FORM_LAYOUT } from "../order-form-layout";
import { boxItem, ruleItem, textItem, type SheetItem, type SheetPathCommand } from "../sheet-page";
import { circlePath, parsePath } from "../sheet-path";
import { capHeightMm, mmToPoints, pointsToMm, textWidthMm } from "../sheet-text";

const L = ORDER_FORM_LAYOUT;
const P = L.page1.railPlot;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RailSectionDrawing {
  /** Everything the plot draws, in the order it draws, inside one group clipped to the box. */
  items: SheetItem[];
  /** The axis numbers in the order they are drawn: the bottom axis first, then the left axis (blank ones left out). */
  axisLabels: string[];
  /** Millimetres on the paper per view-box unit of the plot. */
  mmPerUnit: number;
  /** The part of the box the plot's own drawing fills (the box less any room the fit leaves round it). */
  drawn: Rect;
}

/** The colour a plot's stroke prints in: the viewer's theme tokens become the print ink, the data hues stay as they are. The full-sized rail's key reads it too. */
export function printColor(css: string): string {
  switch (css) {
    case "var(--color-surf-ink)":
      return L.palette.ink;
    case "var(--color-surf-accent-ink)":
      return L.palette.accentInk;
    default:
      return css;
  }
}

export interface RailSectionOptions {
  /**
   * `"height"` (the default): the whole drawing fitted into the box as large as the box allows, centred in it, the way the viewer
   * fits it to its height. `"trueScale"`: one inch of the board is one inch on the paper — the drawing is placed with its top-left
   * corner at the box's `x` and `y` (the box's width and height are ignored: the plot is the size it is) and is never shrunk.
   */
  fit?: "height" | "trueScale";
  part?: string;
  callouts?: readonly RailCallout[];
  /** Draw the finished rail, as the viewer's Finished Rail switch does. */
  finishedRail?: boolean;
  /** With `finishedRail`, fade the bands and their dots (the Apex Center dot keeps its strength), as the viewer's Ghost Bands switch does. */
  ghostBands?: boolean;
}

/**
 * One rail section plot, fitted into `box` (millimetres on the paper) the way the viewer fits it to its height: the whole
 * drawing as large as the box allows, centred in it — or, with `fit: "trueScale"`, placed at true size from the box's top-left
 * corner. `sharedXAxisMin` is the smallest axis minimum across the three sections, so the three plots on a sheet share one axis.
 */
export function drawRailSection(
  output: RailSectionOutput,
  sharedXAxisMin: Mm,
  system: UnitsSystem,
  box: Rect,
  options: RailSectionOptions = {},
): RailSectionDrawing {
  const part = options.part ?? "rail-plot";
  const xAxisMin = railPlotAxisMin(output, sharedXAxisMin);
  const { result, segments, domed, boardThickness, thicknessEff } = output;
  const blankThicknessIn = domed ? mmToInches(boardThickness) : mmToInches(thicknessEff);
  const callouts = options.callouts ?? [];
  const { minX, minY, maxY, width, height } = computeRailPlotBounds(output, sharedXAxisMin, { calloutRoom: callouts.length > 0 });

  // The viewer's own fit: the whole view box scaled to sit inside the box, centred. At true scale a view-box unit is 1/SCALE of
  // an inch on the paper, and the drawing starts at the box's corner.
  const trueScale = options.fit === "trueScale";
  const k = trueScale ? inchesToMm(1 / SCALE) : Math.min(box.w / width, box.h / height);
  const drawn = trueScale
    ? { x: box.x, y: box.y, w: width * k, h: height * k }
    : { x: box.x + (box.w - width * k) / 2, y: box.y + (box.h - height * k) / 2, w: width * k, h: height * k };
  const px = (xIn: number) => (xIn - minX) * SCALE + LEFT_PAD;
  const py = (yIn: number) => (maxY - yIn) * SCALE;
  const X = (u: number) => drawn.x + u * k;
  const Y = (u: number) => drawn.y + u * k;

  // The axis numbers thin themselves (in Metric) against the size the plot prints at: drawn dots per view-box unit.
  const { grid, leftLabelsInside } = chooseRailPlotGrid({ minX, minY, maxY }, system, k / DOT_MM);

  const items: SheetItem[] = [];

  // The finished rail (the viewer's Finished Rail switch): the shape the cuts leave, worked out from this plot's own left edge and
  // moved onto the planed bottom the way the bands are. Its closed shape is filled with the board's colour first, so the grid, the
  // reference lines and the bands all draw over it; its ink line comes after the bands.
  const finished = options.finishedRail
    ? (() => {
        const rail = buildFinishedRail(output, xAxisMin);
        return output.bottom ? finishedRailOnBottom(rail, output.bottom, output.boardThickness) : rail;
      })()
    : null;
  const projectMm = (p: Point2D) => ({ x: X(px(mmToInches(p.x))), y: Y(py(mmToInches(p.y))) });
  if (finished) {
    items.push({
      kind: "path",
      d: parsePath(finishedRailPath(finished, projectMm, { closed: true })),
      fill: L.palette.boardFill,
      part: `${part}-finished-fill`,
    });
  }
  // The Ghost Bands switch only means something while the finished rail is drawn.
  const ghosted = !!finished && !!options.ghostBands;

  // The faint grid: a vertical line at every whole inch (10 mm), and a horizontal line at every one.
  for (const i of grid.xGridPositions) {
    items.push(ruleItem({ x1: X(px(i)), y1: Y(py(minY)), x2: X(px(i)), y2: Y(py(maxY)), widthMm: P.hairMm, color: L.palette.plotGrid, part: `${part}-grid` }));
  }
  for (const j of grid.yGridPositions) {
    items.push(ruleItem({ x1: X(px(grid.xGridMin)), y1: Y(py(j)), x2: X(px(0)), y2: Y(py(j)), widthMm: P.hairMm, color: L.palette.plotGrid, part: `${part}-grid` }));
  }

  // The two dashed reference lines (the bottom, and the rail's blank thickness) and the dashed apex line.
  const dash = (dots: readonly number[]) => dots.map((d) => d * DOT_MM);
  for (const y of [0, blankThicknessIn]) {
    items.push(
      ruleItem({
        x1: X(px(minX)),
        y1: Y(py(y)),
        x2: X(px(0.1)),
        y2: Y(py(y)),
        widthMm: P.hairMm,
        color: L.palette.plotReference,
        dash: dash(P.refDashDots),
        part: `${part}-reference`,
      }),
    );
  }
  items.push(
    ruleItem({
      x1: X(px(0)),
      y1: Y(py(-0.35)),
      x2: X(px(0)),
      y2: Y(py(blankThicknessIn + 0.35)),
      widthMm: P.hairMm,
      color: L.palette.plotReference,
      dash: dash(P.apexDashDots),
      part: `${part}-apex`,
    }),
  );

  // The stringer, top to bottom, wherever the plot reaches it (a plot that stops short of it draws none).
  const stringerIn = output.stringer !== undefined && output.stringer > 0 ? mmToInches(output.stringer) : null;
  if (stringerIn !== null && -stringerIn >= mmToInches(xAxisMin) - 1e-9) {
    items.push(
      ruleItem({
        x1: X(px(-stringerIn)),
        y1: Y(py(maxY)),
        x2: X(px(-stringerIn)),
        y2: Y(py(minY)),
        widthMm: P.hairMm,
        color: L.palette.plotStringer,
        dash: dash(P.stringerDashDots),
        part: `${part}-stringer`,
      }),
    );
  }

  // Every band, moved onto the planed bottom the way the viewer moves it, the bottom itself drawn through the planed line.
  const { bottom } = output;
  const onBottom = (p: Point2D): Point2D => (bottom ? railPointOnBottom(bottom, boardThickness, p) : p);
  const bottomConn = segments.find((seg) => seg.key === "bottomConn");
  const bandFromLastMark = bottomConn
    ? segments.find((seg) => (seg.key === "tuck1" || seg.key === "tuck2") && seg.p2.x === bottomConn.p2.x && seg.p2.y === bottomConn.p2.y)
    : undefined;
  const bandItems: SheetItem[] = [];
  for (const seg of segments) {
    const p1 = onBottom(seg.p1);
    const p2 = onBottom(seg.p2);
    const color = printColor(RAIL_SEGMENT_COLORS[seg.key]);
    if (bottom && seg.key === "bottomConn") {
      const line = railBottomLineToBand(bottom, seg.p1.x, seg.p2.x, p2, bandFromLastMark ? onBottom(bandFromLastMark.p1) : p2);
      bandItems.push({
        kind: "path",
        d: line.map((p, i): SheetPathCommand => ({
          op: i === 0 ? "M" : "L",
          x: X(px(mmToInches(p.x))),
          y: Y(py(mmToInches(p.y))),
        })),
        stroke: color,
        strokeMm: P.bandMm,
        join: "round",
        part: `${part}-band`,
      });
    } else {
      bandItems.push(
        ruleItem({
          x1: X(px(mmToInches(p1.x))),
          y1: Y(py(mmToInches(p1.y))),
          x2: X(px(mmToInches(p2.x))),
          y2: Y(py(mmToInches(p2.y))),
          widthMm: P.bandMm,
          color,
          part: `${part}-band`,
        }),
      );
    }
  }
  // Under Ghost Bands the whole set of bands fades as one group, so where two bands meet the join does not darken.
  if (ghosted) items.push({ kind: "group", items: bandItems, opacity: GHOST_BANDS_OPACITY, part: `${part}-bands-ghosted` });
  else items.push(...bandItems);

  // The finished rail's own line, over the bands and under the dots.
  if (finished) {
    items.push({
      kind: "path",
      d: parsePath(finishedRailPath(finished, projectMm)),
      stroke: L.palette.ink,
      strokeMm: P.finishedMm,
      join: "round",
      part: `${part}-finished`,
    });
  }

  // A dot on every mark, and on the apex centre. Under Ghost Bands each fades on its own (so which dot lies on top where two nearly
  // meet never changes), except the Apex Center, which the finished rail is built to pass through.
  for (const dot of railPlotDots(segments, result, domed)) {
    const at = onBottom({ x: dot.x, y: dot.y });
    const dotItem: SheetItem = {
      kind: "path",
      d: circlePath(X(px(mmToInches(at.x))), Y(py(mmToInches(at.y))), P.dotRadiusUnits * k),
      fill: dot.key === "apexCenter" ? RAIL_APEX_CENTER_COLOR : printColor(RAIL_SEGMENT_COLORS[dot.key]),
      part: `${part}-dot`,
    };
    if (ghosted && dot.key !== "apexCenter") items.push({ kind: "group", items: [dotItem], opacity: GHOST_BANDS_OPACITY, part: `${part}-dot-ghosted` });
    else items.push(dotItem);
  }

  // The axis: a short tick at every step, and a number where the step is labelled. Under a lifted rail the numbers read just
  // under the bottom's lowest point, so the falling bottom never runs through them.
  const axisLabels: string[] = [];
  const tickLabelBaseY = bottom ? py(Math.min(0, mmToInches(railBottomLowest(bottom, xAxisMin)))) : py(0);
  const axisPt = L.page1.type.axisPt;
  for (const tick of grid.xTicks) {
    items.push(
      ruleItem({
        x1: X(px(tick.value)),
        y1: Y(py(0) - P.tickHalfUnits),
        x2: X(px(tick.value)),
        y2: Y(py(0) + P.tickHalfUnits),
        widthMm: P.hairMm,
        color: L.palette.inkMuted,
        part: `${part}-tick`,
      }),
    );
    if (tick.label) {
      axisLabels.push(tick.label);
      items.push(
        textItem({
          x: X(px(tick.value)),
          y: Y(tickLabelBaseY + P.xLabelDropUnits),
          text: tick.label,
          sizePt: axisPt,
          weight: 400,
          color: L.palette.inkMuted,
          align: "center",
          part: `${part}-label`,
        }),
      );
    }
  }
  for (const tick of grid.yTicks) {
    items.push(
      ruleItem({
        x1: X(px(minX) - P.tickHalfUnits),
        y1: Y(py(tick.value)),
        x2: X(px(minX) + P.tickHalfUnits),
        y2: Y(py(tick.value)),
        widthMm: P.hairMm,
        color: L.palette.inkMuted,
        part: `${part}-tick`,
      }),
    );
    if (tick.label) {
      axisLabels.push(tick.label);
      const x = leftLabelsInside ? X(px(minX) + P.tickHalfUnits + P.yLabelGapUnits) : X(px(minX) - P.yLabelGapUnits);
      const y = leftLabelsInside ? Y(py(tick.value) - P.yLabelDropUnits) : Y(py(tick.value) + P.yLabelDropUnits);
      const align = leftLabelsInside ? "left" : "right";
      if (leftLabelsInside) {
        // A number read inside the plot sits on clear paper, so the grid line it stands on does not run through it.
        const w = textWidthMm(tick.label, axisPt, 400);
        const high = capHeightMm(axisPt, 400);
        items.push(
          boxItem({ x: x - P.haloMm, y: y - high - P.haloMm, w: w + 2 * P.haloMm, h: high + 2 * P.haloMm, fill: L.palette.paper, part: `${part}-label-halo` }),
        );
      }
      items.push(
        textItem({ x, y, text: tick.label, sizePt: axisPt, weight: 400, color: L.palette.inkMuted, align, part: `${part}-label` }),
      );
    }
  }

  // The mark names (D-17), pinned to the same on-paper size at any fit, each with the leader or tick the viewer draws.
  if (callouts.length > 0) {
    const C = P.callout;
    const fit = k / DOT_MM;
    const namePt = mmToPoints((CALLOUT_PX.name / Math.max(fit, MIN_PINNED_FIT_SCALE)) * k);
    for (const c of callouts) {
      const color = printColor(c.color);
      const below = c.side === 0;
      if (below) {
        // A name below the axis hangs from its own mark by a thin leader line.
        items.push(
          ruleItem({
            x1: X(c.anchorX ?? c.x),
            y1: Y((c.anchorY ?? c.y) + C.leaderStartGapUnits),
            x2: X(c.x),
            y2: Y(c.y - C.leaderEndGapUnits),
            widthMm: P.hairMm,
            color,
            part: `${part}-callout-leader`,
          }),
        );
      } else {
        // Any other name has a 45-degree drafting tick at its own point.
        items.push(
          ruleItem({
            x1: X(c.x - CALLOUT_TICK_SIZE),
            y1: Y(c.y + CALLOUT_TICK_SIZE),
            x2: X(c.x + CALLOUT_TICK_SIZE),
            y2: Y(c.y - CALLOUT_TICK_SIZE),
            widthMm: C.tickStrokeUnits * k,
            color,
            part: `${part}-callout-tick`,
          }),
        );
      }
      const align = below ? "center" : c.side > 0 ? "left" : "right";
      const x = below ? X(c.x) : c.side > 0 ? X(c.x + C.textGapUnits) : X(c.x - C.textGapUnits);
      // The name is centred on its point's height (the viewer's `dominant-baseline: middle`), so its baseline stands a little under it.
      const baseline = Y(c.y) + C.baselineBelowMiddleEm * pointsToMm(namePt);
      // No clear paper under a name: today's print lets a band run on under its label, and so does this.
      items.push(textItem({ x, y: baseline, text: c.name, sizePt: namePt, weight: 700, color, align, letterSpacingEm: C.trackingEm, part: `${part}-callout` }));
    }
  }

  return {
    items: [{ kind: "group", items, clip: trueScale ? { ...drawn } : { ...box }, part }],
    axisLabels,
    mmPerUnit: k,
    drawn,
  };
}
