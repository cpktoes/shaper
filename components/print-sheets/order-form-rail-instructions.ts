/**
 * The Rail Band Instructions page of the order form — the last sheet, printed when "Include Rail Band Instructions in Print" is
 * ticked — as a page description.
 *
 * It is a reference page at the back of the stack. Under its heading and the line `Example rail with mark definitions` (the
 * example's own thickness at the right, in the shaper's system) one column holds two drawings: the Flat example rail, which is
 * always the same rail whatever the board (D-08), and the plan and side figure, which draws only the lines the shaper left
 * ticked. The two share the column's height as today's sheet shares it: the figure takes at most the smaller of its own natural
 * height and 85% of the column, and the example rail keeps the rest, each centred.
 *
 * Every size is read from `ORDER_FORM_LAYOUT.instructionsPage`; the words are `RAIL_INSTRUCTIONS_WORDS` and the page mark is
 * page 2's. The example rail is `drawings/rail-section.ts` (the same drawing page 1's three plots are), worked out by
 * `components/rails/example-rail.ts`, the very rail the RAILS screen's INSTRUCTIONS tab draws.
 *
 * Pure: no React, no browser.
 */
import { exampleRailCallouts, exampleRailOutput, exampleRailThickness } from "@/components/rails/example-rail";
import { formatMark } from "@/lib/geometry/measure-display";
import { drawRailPlanSide } from "./drawings/rail-plan-side";
import { drawRailSection } from "./drawings/rail-section";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { PAGE2_MARK_LOOK, pageMarkHeightMm, pageMarkItems, sheetBorderItem, sheetContentBox } from "./order-form-page-2";
import { PAGE_TITLES, RAIL_INSTRUCTIONS_WORDS, pageMarkCreditOf, pageOfText } from "./order-form-words";
import { textItem, type SheetItem, type SheetPage } from "./sheet-page";

const L = ORDER_FORM_LAYOUT;
const I = L.instructionsPage;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the parts of the page stand: the two lines of the heading block, the column the drawings share, and the drawings' own boxes. */
export interface RailInstructionsFrame {
  /** Where the heading's line starts (its top) and the subline's. */
  headingTop: number;
  sublineTop: number;
  /** The column the two drawings share, under the heading block. */
  column: Rect;
  /** The Flat example rail's band: the column less the figure and the gap between. */
  example: Rect;
  /** The plan and side figure's card (its outer edge), at the foot of the column. */
  figureCard: Rect;
}

/**
 * How tall the plan and side figure's card is in a column `columnHeightMm` tall: its own natural height (the prototype's drawing in
 * a card with its border and padding), or at most 85% of the column, whichever is smaller. The example rail keeps the rest.
 */
export function figureCardHeightMm(columnHeightMm: number): number {
  const chrome = 2 * (I.figure.cardBorderMm + I.figure.cardPaddingMm);
  return Math.min(I.figure.drawingHeightMm + chrome, I.figure.maxColumnShare * columnHeightMm);
}

/** The page's frame: from the sheet's content, the heading block, then the column split between the example rail and the figure. */
export function railInstructionsFrame(): RailInstructionsFrame {
  const content = sheetContentBox();
  const headingTop = content.y;
  const sublineTop = headingTop + I.heading.lineMm + I.subline.gapAboveMm;
  const columnTop = sublineTop + I.subline.lineMm + I.gapMm;
  // The body stops one band gap above the page mark, as every sheet's does.
  const limit = content.y + content.h - pageMarkHeightMm() - L.bandGapMm;
  const column = { x: content.x, y: columnTop, w: content.w, h: limit - columnTop };

  const cardHeight = figureCardHeightMm(column.h);
  const figureCard = { x: column.x, y: column.y + column.h - cardHeight, w: column.w, h: cardHeight };
  const example = { x: column.x, y: column.y, w: column.w, h: Math.max(0, column.h - I.gapMm - cardHeight) };
  return { headingTop, sublineTop, column, example, figureCard };
}

/** The heading block: the heading in tracked capitals, and under it the line with the example's thickness at the right. */
function headingItems(input: OrderFormSheetInput, frame: RailInstructionsFrame): SheetItem[] {
  const content = sheetContentBox();
  return [
    textItem({
      x: content.x,
      y: frame.headingTop + I.heading.baselineMm,
      text: RAIL_INSTRUCTIONS_WORDS.heading.toUpperCase(),
      sizePt: I.heading.sizePt,
      weight: 800,
      color: L.palette.ink,
      letterSpacingEm: L.captionTrackingEm,
      part: "instructions-heading",
    }),
    textItem({
      x: content.x,
      y: frame.sublineTop + I.subline.baselineMm,
      text: RAIL_INSTRUCTIONS_WORDS.subline,
      sizePt: I.subline.sizePt,
      weight: 400,
      color: L.palette.inkMuted,
      part: "instructions-subline",
    }),
    textItem({
      x: content.x + content.w,
      y: frame.sublineTop + I.subline.baselineMm,
      // The Flat example's own thickness (D-08), in the shaper's system: the same number the drawing below is built from.
      text: formatMark(exampleRailThickness(false), input.system),
      sizePt: I.subline.sizePt,
      weight: 400,
      color: L.palette.inkMuted,
      align: "right",
      part: "instructions-thickness",
    }),
  ];
}

/** The Rail Band Instructions sheet, numbered `page` of `of`. */
export function buildRailInstructionsPage(input: OrderFormSheetInput, page: number, of: number): SheetPage {
  const frame = railInstructionsFrame();
  // Hard-set to the Flat rail (D-08), never the RAILS tab's own Flat/Domed toggle, so ticking the box always prints the same rail.
  const output = exampleRailOutput(false);
  // Every mark's name, never a value, pushed apart so no two overlap — as the RAILS screen's INSTRUCTIONS tab shows them.
  const example = drawRailSection(output, output.bounds.xAxisMin, input.system, frame.example, {
    part: "example-rail",
    callouts: exampleRailCallouts(output),
  });
  // Only the lines the shaper left ticked (shared with RAILS -> INSTRUCTIONS), with the key naming them in the legend's order.
  const figure = drawRailPlanSide(frame.figureCard, input.railLegendVisible, input.system);
  return {
    widthMm: L.paper.widthMm,
    heightMm: L.paper.heightMm,
    sheet: { ...L.sheet },
    label: `${pageOfText(page, of)} — ${PAGE_TITLES.railInstructions}`,
    items: [
      sheetBorderItem(),
      ...headingItems(input, frame),
      ...example.items,
      ...figure.items,
      ...pageMarkItems(PAGE_TITLES.railInstructions, page, of, PAGE2_MARK_LOOK, pageMarkCreditOf(input)),
    ],
  };
}
