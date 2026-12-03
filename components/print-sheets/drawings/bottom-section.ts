/**
 * A cut's cross-section at its deepest station, with its gauge readings, as page-description items placed in a box on the paper —
 * the Bottom Contours page's second part.
 *
 * It draws what today's page draws (`bottom-contours-sheet.tsx`'s `SectionFigure`), from the very same pure answers
 * (`bottomSection` and `sectionGauges` in `lib/geometry/bottom-draw.ts`, the words and where each value stands in
 * `components/summary/bottom-sheet-draw.ts`): the planed slab drawn hollow with square rails, the height written in the corner
 * (`HEIGHT ×4`), the break line where the slab would not fit, the stringer, the straightedge laid rail to rail with `PLANED BOTTOM`
 * under it in a wide box, and each gauge — extension lines, a dimension line with a tick at each end, and its value where it stands
 * clear. The litres' own section sets where the foam ends (`bottomSectionAt`, D-40), exactly as the screen's drawing does.
 *
 * The picture is worked out in its own dots (650 across for one cut alone, 322 for two side by side); the box takes it at one
 * millimetres-per-dot, so every width, dash and size scales with it. Widths, dashes and type sizes are
 * `ORDER_FORM_LAYOUT.bottomPages.section`'s.
 *
 * Pure: no React, no browser.
 */
import { BOTTOM_COPY } from "@/components/bottom/bottom-copy";
import { bottomSectionLabels, type BottomSectionLabels } from "@/components/summary/bottom-sheet-draw";
import { BOTTOM_SECTION_BOX } from "@/components/summary/bottom-sheet-fit";
import type { BottomBoard, ResolvedBottom } from "@/lib/geometry/bottom";
import { bottomSection, sectionGauges, sectionHeightLabel, SECTION_WORDS_MIN_BOX, type Gauge, type SectionDrawing } from "@/lib/geometry/bottom-draw";
import type { BottomPrintCut } from "@/lib/geometry/bottom-print";
import type { Mm, UnitsSystem } from "@/lib/geometry/units";
import type { BoardSection } from "@/lib/geometry/volume";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { ruleItem, textItem, type SheetItem } from "../sheet-page";
import { parsePath } from "../sheet-path";
import { mmToPoints, textWidthMm } from "../sheet-text";

const L = ORDER_FORM_LAYOUT;
const S = L.bottomPages.section;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A cross-section worked out, in the picture's own dots, before it is placed on a page. */
export interface BottomSectionPlan {
  cut: BottomPrintCut;
  /** The picture's width in dots (650 for one cut alone, 322 for two across). */
  widthDots: number;
  /** The picture's height in dots: how tall the section's picture stands for its width. */
  heightDots: number;
  drawing: SectionDrawing;
  gauges: Gauge[];
  labels: BottomSectionLabels;
}

/**
 * The section at a cut's deepest station and its gauges, worked out for the page: the box is `bottom-sheet-fit.ts`'s own
 * (one cut alone takes the page's width, two or more sit two across), and the foam ends where the litres' own section ends it.
 */
export function planBottomSection(input: {
  cut: BottomPrintCut;
  lone: boolean;
  resolved: ResolvedBottom;
  board: BottomBoard;
  system: UnitsSystem;
  /** The litres' own section at a station (`builtSectionAt`), the knife edge of a lift that met the deck (D-40). */
  bottomSectionAt: (station: Mm) => Pick<BoardSection, "railEdgeAt"> | null;
}): BottomSectionPlan {
  const { cut, lone, resolved, board, system } = input;
  const box = lone ? BOTTOM_SECTION_BOX.lone : BOTTOM_SECTION_BOX.pair;
  const seam = input.bottomSectionAt(cut.deepest);
  const drawing = bottomSection(resolved, board, cut.deepest, 4, box, { live: null, seam });
  const gauges = sectionGauges(drawing, resolved, board, system);
  const labels = bottomSectionLabels({ cut, lone, drawing, gauges, resolved, board, system });
  return { cut, widthDots: box.width, heightDots: drawing.height / drawing.px, drawing, gauges, labels };
}

/** The picture's height in millimetres for a width. */
export function sectionHeightMm(plan: Pick<BottomSectionPlan, "widthDots" | "heightDots">, widthMm: number): number {
  return (widthMm * plan.heightDots) / plan.widthDots;
}

/** One gauge value or label, placed by its anchor: the run starts that far left of its anchor given its width. */
function anchoredLeft(x: number, width: number, anchor: "start" | "middle" | "end"): number {
  return anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
}

/**
 * The section in `box` (millimetres on the paper): the picture is scaled to the box's width. Returns one group clipped to the box,
 * as the viewer's own svg clips to its view box.
 */
export function drawBottomSection(plan: BottomSectionPlan, box: Rect, options: { part?: string } = {}): SheetItem[] {
  const part = options.part ?? `bottom-section-${plan.cut.key}`;
  const { drawing, gauges, labels } = plan;
  const k = box.w / plan.widthDots;
  // The drawing is worked out in the screen's units (1000 across); one dot is `px` of them.
  const dot = 1 / drawing.px;
  const place = { scaleX: dot * k, scaleY: dot * k, offsetX: box.x, offsetY: box.y };
  const X = (units: number) => box.x + units * dot * k;
  const Y = (units: number) => box.y + units * dot * k;
  const dash = (dots: readonly number[]) => dots.map((d) => d * k);
  const labelPt = mmToPoints(S.labelDots * k);
  const valuePt = mmToPoints(S.valueDots * k);
  const items: SheetItem[] = [];

  // How much taller than life the cut is drawn, in the picture's top-left corner.
  items.push(
    textItem({
      x: box.x,
      y: box.y + S.heightBaselineDots * k,
      text: sectionHeightLabel(drawing),
      sizePt: labelPt,
      weight: 700,
      color: L.palette.inkMuted,
      letterSpacingEm: S.labelTrackingEm,
      part: `${part}-height`,
    }),
  );

  // The slab, hollow: one closed line, or a swallow's two.
  for (const d of drawing.pieces) {
    items.push({ kind: "path", d: parsePath(d, place), stroke: L.palette.ink, strokeMm: S.pieceStrokeDots * k, join: "miter", part: `${part}-slab` });
  }
  // The break line where the slab would not fit: a white wash over the slab's top edge, then the zig-zag in ink.
  if (drawing.breakPath) {
    items.push(
      { kind: "path", d: parsePath(drawing.breakPath, place), stroke: L.palette.paper, strokeMm: S.breakWashDots * k, part: `${part}-break-wash` },
      { kind: "path", d: parsePath(drawing.breakPath, place), stroke: L.palette.ink, strokeMm: S.breakInkDots * k, part: `${part}-break` },
    );
  }
  if (drawing.stringer) {
    items.push(
      ruleItem({
        x1: X(drawing.stringer.x),
        y1: Y(drawing.stringer.y1),
        x2: X(drawing.stringer.x),
        y2: Y(drawing.stringer.y2),
        widthMm: S.hairDots * k,
        color: L.palette.stationLine,
        dash: dash(S.stringerDashDots),
        part: `${part}-stringer`,
      }),
    );
  }
  // The straightedge: the planed bottom, laid rail to rail.
  items.push(
    ruleItem({
      x1: X(drawing.straightedge.x1),
      y1: Y(drawing.straightedge.y),
      x2: X(drawing.straightedge.x2),
      y2: Y(drawing.straightedge.y),
      widthMm: S.hairDots * k,
      color: L.palette.ink,
      dash: dash(S.straightedgeDashDots),
      part: `${part}-straightedge`,
    }),
  );
  if (plan.widthDots >= SECTION_WORDS_MIN_BOX) {
    items.push(
      textItem({
        x: X(drawing.straightedge.x1),
        y: Y(drawing.y0) + S.plannedBottomBelowDots * k,
        text: BOTTOM_COPY.planedBottom,
        sizePt: labelPt,
        weight: 700,
        color: L.palette.inkMuted,
        letterSpacingEm: S.labelTrackingEm,
        part: `${part}-planed-bottom`,
      }),
    );
  }

  // The gauges: extension lines out from the drawing, then each dimension line with a 45-degree tick at both ends.
  gauges.forEach((gauge) => {
    const gaugePart = `${part}-gauge-${gauge.kind}`;
    const group: SheetItem[] = [];
    for (const e of gauge.extensions) {
      group.push(ruleItem({ x1: X(e.x1), y1: Y(e.y1), x2: X(e.x2), y2: Y(e.y2), widthMm: S.hairDots * k, color: L.palette.stationLine, part: `${gaugePart}-extension` }));
    }
    const tick = S.tickHalfDots * k;
    for (const line of gauge.lines) {
      const x = X(line.x);
      group.push(ruleItem({ x1: x, y1: Y(line.y1), x2: x, y2: Y(line.y2), widthMm: S.dimensionDots * k, color: L.palette.ink, part: `${gaugePart}-line` }));
      for (const y of [Y(line.y1), Y(line.y2)]) {
        group.push(ruleItem({ x1: x - tick, y1: y + tick, x2: x + tick, y2: y - tick, widthMm: S.tickStrokeDots * k, color: L.palette.ink, part: `${gaugePart}-tick` }));
      }
    }
    items.push({ kind: "group", items: group, part: gaugePart });
  });

  // Each value where it stands clear (a gauge with no clear place reads in the words under the picture alone).
  for (const value of labels.values) {
    if (!value) continue;
    const width = textWidthMm(value.text, valuePt, 500);
    items.push(
      textItem({
        x: anchoredLeft(box.x + value.x * k, width, value.anchor),
        y: box.y + value.y * k,
        text: value.text,
        sizePt: valuePt,
        weight: 500,
        color: L.palette.ink,
        part: `${part}-gauge-value`,
      }),
    );
  }

  return [{ kind: "group", clip: { ...box }, items, part }];
}
