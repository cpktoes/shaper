"use client";

/**
 * Live SVG cross-section plot for one rail section, ported from the prototype's `buildPlot`
 * pixel math (reference/project/Rails.dc.html lines 1027-1147) restricted to a single, always-
 * expanded plot: no `cropXMin`/actual-size handling. Colours and dot/legend visibility rules live
 * here, since lib/geometry/rail-bands.ts's segments are colour-free (see that module's port-header
 * deviation 4). Callouts (the INSTRUCTIONS tab's named marks, D-17) render through the optional
 * `callouts` prop below — the plot itself stays the single component every rail drawing shares.
 */

import { useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import type { Point2D } from "@/lib/geometry/board";
import { finishedRail, finishedRailPath } from "@/lib/geometry/finished-rail";
import { createPortal } from "react-dom";
import type { RailCallout } from "./rail-callouts";
import { CALLOUT_PX, DimensionTick, pinnedCalloutSizes, useSvgFitScale } from "@/components/viewer/callout-primitives";
import { useViewerZoom, ViewerZoomControl, ViewerZoomProvider } from "@/components/viewer/zoom-viewport";
import { ZoomGrid } from "@/components/viewer/zoom-grid";
import { cn } from "@/lib/utils";
import { useUnits } from "@/components/units-provider";
import { railPlotDots, type RailSectionKey, type RailSectionOutput, type RailSegmentKey } from "@/lib/geometry/rail-bands";
import { finishedRailOnBottom, railBottomLineToBand, railBottomLowest, railPointOnBottom } from "@/lib/geometry/rail-bottom";
import { mm, type Mm, mmToInches } from "@/lib/geometry/units";
import {
  CALLOUT_BOTTOM_PAD,
  CALLOUT_RIGHT_PAD,
  LEFT_PAD,
  RAIL_APEX_CENTER_COLOR,
  RAIL_SEGMENT_COLORS,
  SCALE,
  Y_TICK_LABEL_GAP,
  buildRailPlotGrid,
  chooseRailPlotGrid,
  computeRailPlotBounds,
  railPlotAxisMin,
  railPlotLeftLabelsFit,
  railPlotProjection,
  railPlotStackedLabelsFit,
  railPlotTicksFit,
  type RailPlotGrid,
  type RailPlotGridOptions,
  type RailPlotTick,
} from "./rail-plot-frame";

// The plot's pure frame — its pads, colours, bounds, projection, grid and Metric label rules — lives in `rail-plot-frame.ts`,
// where the printed order form reads the same copy (quick 261202-v6c, plan 03). Re-exported here so every import of these
// names from this file is unchanged.
export {
  CALLOUT_BOTTOM_PAD,
  CALLOUT_RIGHT_PAD,
  RAIL_APEX_CENTER_COLOR,
  RAIL_SEGMENT_COLORS,
  SCALE,
  buildRailPlotGrid,
  computeRailPlotBounds,
  railPlotAxisMin,
  railPlotLeftLabelsFit,
  railPlotProjection,
  railPlotStackedLabelsFit,
  railPlotTicksFit,
};
export type { RailPlotGrid, RailPlotGridOptions, RailPlotTick };

const LEGEND_HIDDEN_KEYS = new Set<RailSegmentKey>(["bottomConn", "railConn"]);

export interface RailLegendEntry {
  label: string;
  color: string;
  /** How the key draws this entry's swatch: a 9px dot (left out — every mark and band) or a short
   * heavy line, for the one entry that names a curve rather than a mark, the finished rail (fast task
   * 187, 2026-11-02 — the founder, after plan 02: its dot and Board Thickness's were the same ink dot). */
  swatch?: "line";
}

/** The key's swatch for one entry, drawn the same on the VIEWER tab and in View Full Sized: a round
 * dot in the entry's colour, or — `swatch: "line"` — a 14px line at the finished rail's own 3px
 * weight, so the key says "this one is the curve" rather than showing two identical ink dots. */
export function RailKeySwatch({ entry }: { entry: RailLegendEntry }) {
  return (
    <span
      className={cn("inline-block flex-shrink-0 rounded-full", entry.swatch === "line" ? "h-[3px] w-[14px]" : "h-[9px] w-[9px]")}
      style={{ background: entry.color }}
    />
  );
}

/** The finished rail's ink (quick 261102-gec plan 02, PC22): the board's own edge colour, like the hard
 * edge and the connectors — it is the board's shape, not a band, so it takes no data hue. */
export const FINISHED_RAIL_COLOR = "var(--color-surf-ink)";

/** How faint the cut bands, their connectors and their mark dots draw under the VIEWER's Ghost Bands
 * switch (fast task, 2026-11-02 — the founder: "ghosts the bands so that the finished rail is clearly
 * seen"): one group opacity over the lot, so where two bands meet the join does not darken. Exported so
 * the browser test can check the drawn value against it. */
export const GHOST_BANDS_OPACITY = 0.3;

/** Apex Center, then each segment's label except the two hidden connectors, then Tapered Rail
 * Thickness when the section is domed — built from whichever section's output is passed in. With
 * `finishedRail` (the VIEWER's Finished Rail switch on, quick 261102-gec plan 02), "Finished Rail" joins
 * the key last, in ink. */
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

interface RailSectionPlotProps {
  sectionKey: RailSectionKey;
  output: RailSectionOutput;
  /** The smallest xAxisMin across all open sections, so every plot shares one axis. */
  xAxisMin: Mm;
  /** "width" (default): the SVG sizes from the available width — today's exact, unchanged
   * behaviour. "height": sizes from the available height instead. The Summary dashboard's Rail
   * Plots row is the grid's 15fr row (roughly 100px tall) at a third of the screen's width each —
   * a width-driven plot there wants about twice that height and would overflow the row, so the
   * three compact plots there fit to height instead. */
  fit?: "width" | "height";
  /** Named mark labels (D-17), built by `buildRailCallouts`/`deOverlapCallouts` in
   * `./rail-callouts`. Absent (the default): the plot renders exactly as it always has — the
   * VIEWER tab's three plots are pixel-identical with no callouts. */
  callouts?: RailCallout[];
  /** Draw the finished rail (quick 261102-gec plan 02, R13, PC22): the shape the cuts leave, blended
   * halfway into each band. Only RAILS' VIEWER and the View Full Sized dialog pass it, under the VIEWER's
   * Finished Rail switch; left out (the default), the plot draws the cut bands exactly as before — the
   * printed order form, the INSTRUCTIONS example and the RAILS picture in the phone menu never show it
   * (the founder, 2026-11-02: a screen aid only). */
  finishedRail?: boolean;
  /** With `finishedRail`, fade the cut bands, their connectors and their mark dots to
   * `GHOST_BANDS_OPACITY` so the finished rail reads alone (the VIEWER's Ghost Bands switch, fast task,
   * 2026-11-02). The Apex Center dot keeps its strength — the finished rail is built to pass through it.
   * Without `finishedRail` it does nothing; left out (the default), the plot draws exactly as before. */
  ghostBands?: boolean;
}

/**
 * One RAILS cross-section's own zoom (quick 261007-fnz, plan 02, 2026-10-07; D9: each plot zooms on
 * its own). Wraps a plot box in its own `ViewerZoomProvider`, so zooming the NOSE plot leaves
 * CENTER and TAIL where they are, and gives that plot its own zoom row.
 *
 * Where the row goes:
 * - No `controlHost` (the phone's one plot): on the plot box's own top-right corner. On a touch
 *   screen it is drawn only once zoomed in (P3), so a phone's 1x screen is unchanged.
 * - A `controlHost` (the computer's plot row, R1): the row is handed to that element instead —
 *   a React portal, so it still reads this plot's own zoom. `rail-band-editor.tsx` puts that
 *   element at the right end of the plot's title line ("Nose", "Center", "Tail"), in a see-through
 *   copy of the plot row's own layout laid over it, rather than inside the row itself: everything
 *   inside the plot row is what the browser tests count as the drawing (`phone-rails.spec.ts`
 *   counts its pictures), and the zoom row's three icons are not drawings. Inside the plot itself
 *   the row would cover the deck by the apex on a plot as short as 132 px. `null` while the host
 *   element is still being mounted.
 *
 * Only `rail-band-editor.tsx`'s VIEWER tab uses this. The order form's plots, the View Full Sized
 * dialog and the INSTRUCTIONS card draw `RailSectionPlot` with no provider around it, so they are
 * at 1x for good, exactly as before (D9, D11).
 */
export function RailPlotZoom({
  controlHost,
  className,
  style,
  children,
}: {
  controlHost?: HTMLElement | null;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const control = <ViewerZoomControl placement="corner" />;
  return (
    <ViewerZoomProvider>
      <div className={cn("relative", className)} style={style}>
        {children}
        {controlHost === undefined ? control : controlHost ? createPortal(control, controlHost) : null}
      </div>
    </ViewerZoomProvider>
  );
}

export function RailSectionPlot({
  sectionKey,
  output,
  xAxisMin: sharedXAxisMin,
  fit = "width",
  callouts,
  finishedRail: showFinishedRail = false,
  ghostBands = false,
}: RailSectionPlotProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  // The plot stops at the stringer (D-12): every use of the left edge below is the held one.
  const xAxisMin = railPlotAxisMin(output, sharedXAxisMin);
  const { system } = useUnits();
  const { result, segments, domed, boardThickness, thicknessEff } = output;
  const blankThicknessIn = domed ? mmToInches(boardThickness) : mmToInches(thicknessEff);

  const { minX, minY, maxY, width, height } = computeRailPlotBounds(output, sharedXAxisMin, {
    calloutRoom: !!callouts && callouts.length > 0,
  });
  const px = (x: number) => (x - minX) * SCALE + LEFT_PAD;
  const py = (y: number) => (maxY - y) * SCALE;

  // Axis tick labels counter the plot's fit so they read at the same on-screen size as every
  // other callout in the app, rather than tracking however wide the plot happens to render. Moved
  // ahead of grid selection (08-08) so the Metric branch below can ask the fit tests about the SAME
  // render scale the labels will actually draw at.
  const fitScale = useSvgFitScale(svgRef, width, height);

  // Quick 261007-fnz, plan 02 (2026-10-07): the plot zooms like ROCKER's side view, through the one
  // shared zoom (D2) — inside a `RailPlotZoom` above; anywhere else `zoom` is 1 and `viewBox` is
  // the base string, untouched. `touch: "pan"`: at exactly 1x one finger stays the browser's, so a
  // thumb still scrolls RAILS's drawing column on a phone held sideways; once this plot is zoomed
  // in one finger drags the plot around instead, and its reset gives the finger back (D6).
  // `shownFit` is the fit times the zoom: what the pinned words below are sized against, so an
  // axis number or a mark name keeps its screen size at every zoom (D4). The seven line kinds
  // below already draw with `non-scaling-stroke` and stay exactly as they are (M10); everything
  // else drawn in raw units — a dot, a tick's length, a label's gap off its line — is multiplied
  // by `zoomUnit` (exactly 1 at 1x, so the 1x plot is the plot it always was).
  const baseViewBox = `0 0 ${width} ${height}`;
  const { zoom, zoomUnit, viewBox, view, svgProps } = useViewerZoom(svgRef, baseViewBox, { touch: "pan" });
  const shownFit = fitScale * zoom;

  // Metric-only (Imperial's single-digit labels have always fitted and must stay unable to
  // change, D-13): thin the bottom axis's numbers until they stop colliding, then drop the left
  // axis's own millimetre mark if the (possibly still-suffixed) numbers do not fit its strip, and
  // fall back to drawing the left-axis numbers just inside the plot when even the bare numbers
  // still do not — all at the plot's own measured render scale (gap G-08-9).
  const { grid, leftLabelsInside } = chooseRailPlotGrid({ minX, minY, maxY }, system, shownFit);

  const gridLines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const i of grid.xGridPositions) gridLines.push({ x1: px(i), y1: py(minY), x2: px(i), y2: py(maxY) });
  for (const j of grid.yGridPositions) gridLines.push({ x1: px(grid.xGridMin), y1: py(j), x2: px(0), y2: py(j) });

  const refLines = [
    { x1: px(minX), y1: py(0), x2: px(0.1), y2: py(0) },
    { x1: px(minX), y1: py(blankThicknessIn), x2: px(0.1), y2: py(blankThicknessIn) },
  ];
  const apexLine = { x1: px(0), y1: py(-0.35), x2: px(0), y2: py(blankThicknessIn + 0.35) };
  // The stringer (D-12): drawn at the plot's inboard edge, top to bottom, wherever the span reaches it, in the drafting grammar's
  // stringer dash and faint reference ink (TEMPLATE's own `--outline-stringer-dash` and `--outline-station-line`). A plot that
  // stops short of the stringer, or a section that knows no board, draws none.
  const stringerIn = output.stringer !== undefined && output.stringer > 0 ? mmToInches(output.stringer) : null;
  const stringerLine =
    stringerIn !== null && -stringerIn >= mmToInches(xAxisMin) - 1e-9 ? { x: px(-stringerIn), y1: py(maxY), y2: py(minY) } : null;

  // A rail standing on a vee or a belly (Phase 17, D-41 — the founder: "the real rail shape, post bottom
  // contouring"): every point of the drawing is moved onto the planed bottom by the one map in
  // lib/geometry/rail-bottom.ts, and the bottom inboard of the last bottom mark is drawn as the bottom
  // itself, falling away toward the stringer at the cut's own angle. Under a concave the same map lifts
  // a mark inside its reach up onto the hollow and leaves every other point where it was, and the
  // bottom is drawn hollowing up toward the stringer (the founder, 2026-11-11: "Always draw it"). A
  // flat section into which a channel is cut carries a flat bottom ("Show channels too"): `onBottom` is
  // then the identity and only the channels are cut into the bottom line and the finished rail. With no
  // `bottom` (a section whose bottom is flat there with no channels) `onBottom` is the identity and the
  // bottom is the straight connector it always was.
  const { bottom } = output;
  const onBottom = (p: Point2D): Point2D => (bottom ? railPointOnBottom(bottom, boardThickness, p) : p);
  // The tuck band that rises from the last bottom mark (Tuck 1 on a single tuck, Tuck 2 otherwise; none on a Hard
  // Edge): with channels, the planed bottom's line is carried on under it until the two meet (quick 261114-l2p, the
  // founder: "Carry the line under the tuck") instead of ending at a channel's floor above the band's foot.
  const bottomConn = segments.find((seg) => seg.key === "bottomConn");
  const bandFromLastMark = bottomConn
    ? segments.find((seg) => (seg.key === "tuck1" || seg.key === "tuck2") && seg.p2.x === bottomConn.p2.x && seg.p2.y === bottomConn.p2.y)
    : undefined;
  const segmentLines = segments.map((seg) => {
    const p1 = onBottom(seg.p1);
    const p2 = onBottom(seg.p2);
    return {
      key: seg.key,
      x1: px(mmToInches(p1.x)),
      y1: py(mmToInches(p1.y)),
      x2: px(mmToInches(p2.x)),
      y2: py(mmToInches(p2.y)),
      color: RAIL_SEGMENT_COLORS[seg.key],
      // The planed bottom under a lifted rail: a line through the bottom's own samples, not a straight connector.
      bottomPoints:
        bottom && seg.key === "bottomConn"
          ? railBottomLineToBand(
              bottom,
              seg.p1.x,
              seg.p2.x,
              p2,
              bandFromLastMark ? onBottom(bandFromLastMark.p1) : p2,
            )
              .map((p) => `${px(mmToInches(p.x))},${py(mmToInches(p.y))}`)
              .join(" ")
          : null,
    };
  });

  // The finished rail (quick 261102-gec plan 02, R13, PC22, 2026-11-02) — the founder's brief: "a 3px ink
  // line over the bands, filled with the app's board fill under the grid". Worked out from this plot's own
  // left edge (`xAxisMin`, R13 "pass the same") and drawn through the same px/py the band lines use, so it
  // lands exactly on them. Two paths: the closed shape, filled with the board's colour as the svg's FIRST
  // child, so the zoom grid, the grid lines and the reference dashes all sit over it; and the curve itself,
  // after the band lines and before the dots, so the mark dots stay on top.
  const finished = useMemo(() => {
    if (!showFinishedRail) return null;
    const rail = finishedRail(output, railPlotAxisMin(output, sharedXAxisMin));
    // On a lifted rail (D-41) the finished rail stands on the planed bottom, through the same map as the bands.
    return output.bottom ? finishedRailOnBottom(rail, output.bottom, output.boardThickness) : rail;
  }, [showFinishedRail, output, sharedXAxisMin]);
  const projectMm = (p: Point2D) => ({ x: px(mmToInches(p.x)), y: py(mmToInches(p.y)) });
  const finishedFill = finished ? finishedRailPath(finished, projectMm, { closed: true }) : null;
  const finishedCurve = finished ? finishedRailPath(finished, projectMm) : null;
  // The Ghost Bands switch only means something while the finished rail is drawn (see the prop's doc).
  const ghosted = showFinishedRail && ghostBands;

  // Which marks get a dot, and in what order, is `railPlotDots`' one rule (lib/geometry/rail-bands.ts)
  // — the same rule the RAILS picture in the phone menu reads (quick 261003-q2f).
  const dots: { cx: number; cy: number; color: string; apex: boolean }[] = railPlotDots(segments, result, domed).map((dot) => {
    const at = onBottom({ x: dot.x, y: dot.y });
    return {
      cx: px(mmToInches(at.x)),
      cy: py(mmToInches(at.y)),
      color: dot.key === "apexCenter" ? RAIL_APEX_CENTER_COLOR : RAIL_SEGMENT_COLORS[dot.key],
      apex: dot.key === "apexCenter",
    };
  });

  // A tick's own little mark (the short perpendicular line below/beside the axis, distinct from
  // the long `gridLines` spanning the whole plot) is drawn for every 10mm step regardless of
  // `labelEvery` — the grid is what a shaper counts squares on. Only the render below skips the
  // `<text>` for a tick whose `label` came back empty (thinned): the mark stays, only the number
  // that would have sat beside it is gone.
  // Under a lifted rail (D-41) the bottom can fall below the axis inboard; the numbers then read just
  // under its lowest point, so the falling bottom never runs through them. Flat: py(0), as always.
  const tickLabelBaseY = bottom ? py(Math.min(0, mmToInches(railBottomLowest(bottom, xAxisMin)))) : py(0);
  const xTicks: { x1: number; y1: number; x2: number; y2: number; label: string; lx: number; ly: number }[] =
    grid.xTicks.map((tick) => ({
      x1: px(tick.value),
      y1: py(0) - 4 * zoomUnit,
      x2: px(tick.value),
      y2: py(0) + 4 * zoomUnit,
      label: tick.label,
      lx: px(tick.value),
      ly: tickLabelBaseY + 16 * zoomUnit,
    }));
  // `leftLabelsInside` (Metric-only, set above): when even the bare numbers do not fit the
  // left-hand strip, a label reads from just inside the plot instead of outside it — anchored a
  // little right of the axis line, clear of the tick mark's own inboard arm, under the same
  // `textShadow` halo the mark-name callouts already wear so it reads over the faint grid. An
  // inside label also rides just ABOVE its own line rather than centred on it: centred, the
  // bottom-most number (the 0) sits on the board's own bottom line, which is drawn heavier than
  // the halo can cover and strikes the glyph through, and it crowds the bottom axis's first
  // number below it (measured on the INSTRUCTIONS card in Metric, 2026-09-08). The tick mark
  // itself (`x1`/`x2`) never moves either way — no drawn coordinate outside the label text
  // changes, so the plot's own box-and-projection math stays untouched (D-13).
  const yTicks: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    label: string;
    lx: number;
    ly: number;
    textAnchor: "start" | "end";
    halo: boolean;
  }[] = grid.yTicks.map((tick) => ({
    x1: px(minX) - 4 * zoomUnit,
    y1: py(tick.value),
    x2: px(minX) + 4 * zoomUnit,
    y2: py(tick.value),
    label: tick.label,
    lx: leftLabelsInside
      ? px(minX) + 4 * zoomUnit + Y_TICK_LABEL_GAP * zoomUnit
      : px(minX) - Y_TICK_LABEL_GAP * zoomUnit,
    ly: leftLabelsInside ? py(tick.value) - 3 * zoomUnit : py(tick.value) + 3 * zoomUnit,
    textAnchor: leftLabelsInside ? "start" : "end",
    halo: leftLabelsInside,
  }));

  const axisFontSize = shownFit > 0 ? CALLOUT_PX.name / shownFit : 10;
  // Mark-name callouts (D-17) pin to the same Label-role size the plot's own axis ticks already
  // use, via the shared primitive rather than a second ad-hoc ternary.
  const calloutFontSize = pinnedCalloutSizes(shownFit).name;
  const CALLOUT_TEXT_GAP = 4 * zoomUnit;

  // The finer grid (261007-fnz, D5): only above 1x, behind everything. RAILS keeps its own 1"
  // (10 mm) grid, ticks and numbers at every zoom; this adds only the finer lines between them —
  // the ladder starts at RAILS's own pitch (`majorIn`), the major lines are left to RAILS
  // (`omitMajor`, so no line is drawn twice), and the lines span the box RAILS's own grid already
  // spans: from its leftmost line to the apex across, from the bottom to its top line up.
  const gridTopIn = grid.yGridPositions.length > 0 ? Math.max(...grid.yGridPositions) : 0;
  const zoomGridBounds = {
    x: px(grid.xGridMin),
    y: py(gridTopIn),
    width: px(0) - px(grid.xGridMin),
    height: py(0) - py(gridTopIn),
  };

  return (
    <svg
      ref={svgRef}
      // A handle for the browser tests: which of the three section plots this is. Nothing styles it.
      data-rail-section-plot={sectionKey}
      viewBox={viewBox}
      {...svgProps}
      style={{
        ...(fit === "height"
          ? { height: "100%", width: "auto", maxWidth: "100%", aspectRatio: `${width} / ${height}` }
          : { width: "100%", aspectRatio: `${width} / ${height}` }),
        ...svgProps.style,
      }}
      className="block"
    >
      {finishedFill && <path d={finishedFill} fill="var(--color-surf-board-fill)" stroke="none" />}
      <ZoomGrid
        zoom={zoom}
        fitScale={fitScale}
        unitsPerInch={SCALE}
        anchor={{ x: px(0), y: py(0) }}
        bounds={zoomGridBounds}
        visible={view}
        system={system}
        majorIn={system === "metric" ? mmToInches(mm(10)) : 1}
        majorInk="color-mix(in srgb, var(--color-surf-ink-muted) 12%, transparent)"
        minorInk="color-mix(in srgb, var(--color-surf-ink-muted) 7%, transparent)"
        omitMajor
      />
      {gridLines.map((gl, i) => (
        <line key={`g${i}`} x1={gl.x1} y1={gl.y1} x2={gl.x2} y2={gl.y2} stroke="color-mix(in srgb, var(--color-surf-ink-muted) 12%, transparent)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {refLines.map((rl, i) => (
        <line key={`r${i}`} x1={rl.x1} y1={rl.y1} x2={rl.x2} y2={rl.y2} stroke="color-mix(in srgb, var(--color-surf-ink-muted) 30%, transparent)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      ))}
      <line x1={apexLine.x1} y1={apexLine.y1} x2={apexLine.x2} y2={apexLine.y2} stroke="color-mix(in srgb, var(--color-surf-ink-muted) 30%, transparent)" strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      {stringerLine && (
        <line
          data-rail-stringer={sectionKey}
          x1={stringerLine.x}
          y1={stringerLine.y1}
          x2={stringerLine.x}
          y2={stringerLine.y2}
          stroke="var(--outline-station-line)"
          strokeWidth={1}
          strokeDasharray="var(--outline-stringer-dash)"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {/* The cut bands and their connectors, as one group so Ghost Bands can fade the lot at once. With
          no opacity attribute (the usual case) the group paints exactly the pixels the bare lines always
          did; `data-rail-bands` is a hook for the browser tests, nothing styles it. */}
      <g data-rail-bands={ghosted ? "ghosted" : "full"} opacity={ghosted ? GHOST_BANDS_OPACITY : undefined}>
        {segmentLines.map((sg) =>
          sg.bottomPoints ? (
            <polyline
              key={sg.key}
              data-rail-planed-bottom
              points={sg.bottomPoints}
              fill="none"
              stroke={sg.color}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ) : (
            <line key={sg.key} x1={sg.x1} y1={sg.y1} x2={sg.x2} y2={sg.y2} stroke={sg.color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ),
        )}
      </g>
      {finishedCurve && (
        <path
          data-finished-rail
          d={finishedCurve}
          fill="none"
          stroke={FINISHED_RAIL_COLOR}
          strokeWidth={3}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {dots.map((dt, i) => (
        // Dots fade one by one rather than as a group so their draw order — and so which dot sits on top
        // where two nearly meet — stays exactly as it always was; the Apex Center dot never fades.
        <circle
          key={`d${i}`}
          cx={dt.cx}
          cy={dt.cy}
          r={2.75 * zoomUnit}
          fill={dt.color}
          opacity={ghosted && !dt.apex ? GHOST_BANDS_OPACITY : undefined}
        />
      ))}
      {xTicks.map((tk, i) => (
        <g key={`xt${i}`}>
          <line x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke="var(--color-surf-ink-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {tk.label && (
            <text x={tk.lx} y={tk.ly} fontSize={axisFontSize} fill="var(--color-surf-ink-muted)" textAnchor="middle">
              {tk.label}
            </text>
          )}
        </g>
      ))}
      {yTicks.map((tk, i) => (
        <g key={`yt${i}`}>
          <line x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke="var(--color-surf-ink-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {tk.label && (
            <text
              x={tk.lx}
              y={tk.ly}
              fontSize={axisFontSize}
              fill="var(--color-surf-ink-muted)"
              textAnchor={tk.textAnchor}
              style={
                tk.halo
                  ? {
                      textShadow:
                        "0 0 3px var(--outline-page-bg), 0 0 3px var(--outline-page-bg), 0 0 5px var(--outline-page-bg)",
                    }
                  : undefined
              }
            >
              {tk.label}
            </text>
          )}
        </g>
      ))}
      {callouts?.map((c) => {
        // side 1 (Apex, Domed Taper, Rail Mark 1, Tuck 1) sits near the apex (x=0, the
        // drawing's rightmost structure) and reads rightward from its own point; side -1 (every
        // deck/bottom-tuck-2 mark, further left) reads leftward, back toward the plot's own left
        // margin; side 0 (Bottom Tuck 1, Bottom Tuck 3) reads centred BELOW the x-axis, joined to
        // its own mark by a thin leader line rather than the drafting-tick either side draws.
        const isBelow = c.side === 0;
        const textAnchor = isBelow ? "middle" : c.side > 0 ? "start" : "end";
        const textX = isBelow ? c.x : c.side > 0 ? c.x + CALLOUT_TEXT_GAP : c.x - CALLOUT_TEXT_GAP;
        // The start gap clears the mark's own coloured dot; the end gap clears the cap height of a
        // name whose `y` is its vertical middle. The `?? c.x`/`?? c.y` fallbacks let this render
        // compile and pass on its own, before `buildRailCallouts` (Task 2) starts populating
        // `anchorX`/`anchorY` — they are never exercised once that task lands.
        const CALLOUT_LEADER_START_GAP = 2 * zoomUnit;
        const CALLOUT_LEADER_END_GAP = 7 * zoomUnit;
        return (
          <g key={c.key}>
            {isBelow ? (
              <line
                x1={c.anchorX ?? c.x}
                y1={(c.anchorY ?? c.y) + CALLOUT_LEADER_START_GAP}
                x2={c.x}
                y2={c.y - CALLOUT_LEADER_END_GAP}
                stroke={c.color}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ) : (
              <DimensionTick x={c.x} y={c.y} color={c.color} />
            )}
            <text
              x={textX}
              y={c.y}
              textAnchor={textAnchor}
              dominantBaseline="middle"
              fill={c.color}
              style={{
                fontSize: calloutFontSize,
                fontWeight: 700,
                fontFamily: "var(--font-body)",
                letterSpacing: "0.02em",
                textShadow:
                  "0 0 3px var(--outline-page-bg), 0 0 3px var(--outline-page-bg), 0 0 5px var(--outline-page-bg)",
              }}
            >
              {c.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
