/**
 * The Bottom Contours pages of the order form — one to three loose sheets — as page descriptions.
 *
 * A board whose bottom has a cut gets a page after the shaper's reference: the bottom seen from above, a cross-section at each
 * cut's deepest station, the two tables from BOTTOM's DATA tab (the depths under a straightedge, the layout marks off the
 * stringer) and a How to shape note for each cut. A flat board gets none. How many sheets, and what goes on which, is decided by
 * `bottomSheetLayout` (`components/summary/bottom-sheet-fit.ts`) exactly as today's sheet is: the tables stay on the page, or take a
 * sheet of their own (rows tight where their notes need the room), or on a board too long for both to share one the depths take a
 * sheet and the layout marks the next, or the tables' notes take a sheet after the tables; and the picture of the bottom is drawn a
 * few dots smaller where the page would otherwise be full. Every row from Tail to Nose tip is always kept.
 *
 * Every size is read from `ORDER_FORM_LAYOUT` (`page1.box`/`caption`/`type`/`pageMark` for the boxes and page mark, `bottomPages` for
 * what is new); the words and numbers are the ones today's sheet prints (`bottom-sheet-draw.ts`, `bottom-copy.ts`, the GUIDE's own
 * notes). The drawings are `drawings/bottom-top-view.ts` and `drawings/bottom-section.ts`.
 *
 * Pure: no React, no browser.
 */
import { BOTTOM_COPY, wingWords } from "@/components/bottom/bottom-copy";
import {
  BOTTOM_SHEET_COPY,
  bottomDepthsTableText,
  bottomMarksTableText,
  bottomTopViewPlan,
} from "@/components/summary/bottom-sheet-draw";
import { bottomSheetLayout, type BottomSheetLayout } from "@/components/summary/bottom-sheet-fit";
import { bottomHasCut } from "@/lib/geometry/bottom";
import { formatLength } from "@/lib/geometry/measure-display";
import { placedWings } from "@/lib/geometry/wings";
import { drawBottomSection, planBottomSection, sectionHeightMm, type BottomSectionPlan } from "./drawings/bottom-section";
import { drawBottomTopView, topViewHeightMm } from "./drawings/bottom-top-view";
import { tableFrame, tableItems, type TableOptions } from "./order-form-bottom-tables";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import {
  formBoxItems,
  identificationStripItems,
  pageMarkHeightMm,
  pageMarkItems,
  sheetBorderItem,
  sheetContentBox,
  stripHeightMm,
  type BoxLook,
  type FrameBox,
  type PageMarkLook,
  type StripLook,
} from "./order-form-page-2";
import { pageMarkCreditOf, pageOfText } from "./order-form-words";
import { textItem, type SheetItem, type SheetPage } from "./sheet-page";
import { fitWithEllipsis, wrapAtSpaces, wrapStyledRuns } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const P1 = L.page1;
const B = L.bottomPages;

/** The Bottom Contours pages are set in page 1's smaller type: its boxes, captions and page mark, and a shorter strip. */
const BOX_LOOK: BoxLook = { box: P1.box, caption: P1.caption, captionPt: P1.type.captionPt, microPt: P1.type.microPt };
const STRIP_LOOK: StripLook = { rowHeightMm: B.strip.rowHeightMm, baselineFromTopMm: B.strip.baselineFromTopMm, valuePt: B.strip.valuePt };
const MARK_LOOK: PageMarkLook = { mark: P1.pageMark, microPt: P1.type.microPt };

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A part of a sheet, worked out: how tall it is and what it draws. */
interface Block {
  heightMm: number;
  items: SheetItem[];
}

/** Whether the board's front pair of fins exists (the tables' third note names `front fins`, or a single `fin`). */
function hasFrontPair(input: OrderFormSheetInput): boolean {
  return input.finPlacement.marks.some((mark) => mark.role === "front");
}

/** The Bottom Contours layout for a board, or null for a flat bottom, which has no such page. */
export function bottomLayoutOf(input: OrderFormSheetInput): BottomSheetLayout | null {
  if (!bottomHasCut(input.bottom)) return null;
  return bottomSheetLayout(input.resolvedBottom, input.bottomBoard, input.system, hasFrontPair(input));
}

/** What each sheet carries. */
export type BottomSheetKind = "main" | "tables" | "notes" | "depths" | "marks";

/** The sheets a layout prints, in order, each with its page mark's title: the page, then the tables' sheet (or the depths and the marks), then the notes. */
export function bottomSheetKinds(layout: BottomSheetLayout): { kind: BottomSheetKind; title: string }[] {
  const sheets: { kind: BottomSheetKind; title: string }[] = [{ kind: "main", title: BOTTOM_SHEET_COPY.pageTitle }];
  if (layout.tablesSplit) {
    sheets.push({ kind: "depths", title: BOTTOM_SHEET_COPY.depthsPageTitle }, { kind: "marks", title: BOTTOM_SHEET_COPY.marksPageTitle });
  } else if (layout.tablesOnOwnSheet) {
    sheets.push({ kind: "tables", title: BOTTOM_SHEET_COPY.tablesPageTitle });
  }
  if (layout.notesOnOwnSheet.length > 0) sheets.push({ kind: "notes", title: BOTTOM_SHEET_COPY.notesPageTitle });
  return sheets;
}

/* ------------------------------------------------------------------------------------------------------- boxes */

/** A captioned box at `y`, `contentMm` tall inside its padding. */
function boxAt(x: number, y: number, w: number, contentMm: number, withNote: boolean): { frame: FrameBox; heightMm: number; content: Rect } {
  const border = P1.box.borderMm;
  const row = withNote ? P1.caption.rowWithNoteMm : P1.caption.rowAloneMm;
  const heightMm = 2 * border + row + 2 * B.bodyPadYMm + contentMm;
  const box = { x, y, w, h: heightMm };
  const bodyTop = y + border + row;
  const frame: FrameBox = { box, body: { x: x + border, y: bodyTop, w: w - 2 * border, h: heightMm - 2 * border - row } };
  const content = { x: frame.body.x + B.bodyPadXMm, y: bodyTop + B.bodyPadYMm, w: frame.body.w - 2 * B.bodyPadXMm, h: contentMm };
  return { frame, heightMm, content };
}

/** A caption cut with an ellipsis if it would run past its box (today's box clips it; a drawn page never lets a word cross a border). */
function captionFor(caption: string, boxW: number): string {
  const room = boxW - 2 * P1.box.borderMm - 2 * P1.caption.padXMm;
  return fitWithEllipsis(caption.toUpperCase(), room, P1.type.captionPt, 800, L.captionTrackingEm);
}

/** Lines of 9 pt running text, each at the micro line pitch, the first line's top at `top`. */
function textLines(lines: readonly string[], x: number, top: number, weight: 400 | 700, color: string, part: string): SheetItem[] {
  return lines.map((line, i) =>
    textItem({ x, y: top + i * B.microLine.heightMm + B.microLine.baselineMm, text: line, sizePt: P1.type.microPt, weight, color, part }),
  );
}

/* --------------------------------------------------------------------------------------- the bottom from above */

function topViewBlock(input: OrderFormSheetInput, layout: BottomSheetLayout, y: number): Block {
  const content = sheetContentBox();
  const plan = bottomTopViewPlan({
    board: input.bottomBoard,
    resolved: input.resolvedBottom,
    outlineGeometry: input.outlineGeometry,
    finPlacement: input.finPlacement,
    system: input.system,
    layout,
  });
  const innerW = content.w - 2 * P1.box.borderMm - 2 * B.bodyPadXMm;
  const drawingH = topViewHeightMm(plan, innerW);
  const { frame, heightMm, content: inner } = boxAt(content.x, y, content.w, drawingH, true);
  const note = BOTTOM_COPY.topViewNoseLeft(
    formatLength(input.outline.length, input.system),
    wingWords(placedWings(input.outline.wings ?? [], input.outlineGeometry), input.system),
  );
  return {
    heightMm,
    items: [
      ...formBoxItems(frame, BOTTOM_SHEET_COPY.pageTitle, note, "bottom-top-box", undefined, BOX_LOOK),
      ...drawBottomTopView(plan, { x: inner.x, y: inner.y, w: innerW, h: drawingH }),
    ],
  };
}

/* --------------------------------------------------------------------------------------------- the sections */

/** One section's box: its caption, the picture, the stations in words and the readings in words. */
function sectionBox(plan: BottomSectionPlan, x: number, y: number, w: number, minHeightMm: number): Block {
  const innerW = w - 2 * P1.box.borderMm - 2 * B.bodyPadXMm;
  const pictureH = sectionHeightMm(plan, innerW);
  const stations = wrapAtSpaces(plan.labels.stationsLine, innerW, P1.type.microPt, 700);
  const readings = wrapAtSpaces(`${BOTTOM_SHEET_COPY.atTheDeepest} ${plan.labels.readings.join(" · ")}`.trimEnd(), innerW, P1.type.microPt, 400);
  const wordsH = B.stationsGapMm + (stations.length + readings.length) * B.microLine.heightMm;
  const { frame, heightMm, content } = boxAt(x, y, w, pictureH + wordsH, false);
  // A box in a row of two stands as tall as the taller of the two (a grid row's boxes stretch).
  const stretched = Math.max(heightMm, minHeightMm);
  const box = { ...frame.box, h: stretched };
  const stretchedFrame: FrameBox = { box, body: { ...frame.body, h: frame.body.h + (stretched - heightMm) } };
  const part = `bottom-section-box-${plan.cut.key}`;
  const textTop = content.y + pictureH + B.stationsGapMm;
  return {
    heightMm: stretched,
    items: [
      ...formBoxItems(stretchedFrame, captionFor(plan.cut.head, w), null, part, undefined, BOX_LOOK),
      ...drawBottomSection(plan, { x: content.x, y: content.y, w: innerW, h: pictureH }),
      ...textLines(stations, content.x, textTop, 700, L.palette.ink, `bottom-section-stations-${plan.cut.key}`),
      ...textLines(readings, content.x, textTop + stations.length * B.microLine.heightMm, 400, L.palette.inkMuted, `bottom-section-readings-${plan.cut.key}`),
    ],
  };
}

/** The height a section's box needs at its width, so a row of two can stand as tall as the taller. */
function sectionNaturalHeight(plan: BottomSectionPlan, w: number): number {
  const innerW = w - 2 * P1.box.borderMm - 2 * B.bodyPadXMm;
  const stations = wrapAtSpaces(plan.labels.stationsLine, innerW, P1.type.microPt, 700);
  const readings = wrapAtSpaces(`${BOTTOM_SHEET_COPY.atTheDeepest} ${plan.labels.readings.join(" · ")}`.trimEnd(), innerW, P1.type.microPt, 400);
  return boxAt(0, 0, w, sectionHeightMm(plan, innerW) + B.stationsGapMm + (stations.length + readings.length) * B.microLine.heightMm, false).heightMm;
}

/** The cuts' cross-sections: one cut alone takes the page's width, two or more sit two across, each row as tall as its taller box. */
function sectionsBlock(input: OrderFormSheetInput, layout: BottomSheetLayout, y: number): Block {
  const content = sheetContentBox();
  const lone = layout.cuts.length === 1;
  const plans = layout.cuts.map((cut) =>
    planBottomSection({ cut, lone, resolved: input.resolvedBottom, board: input.bottomBoard, system: input.system, bottomSectionAt: input.bottomSectionAt }),
  );
  const colW = lone ? content.w : (content.w - B.gapMm) / 2;
  const items: SheetItem[] = [];
  let top = y;
  for (let i = 0; i < plans.length; i += lone ? 1 : 2) {
    const row = plans.slice(i, i + (lone ? 1 : 2));
    const rowH = Math.max(...row.map((plan) => sectionNaturalHeight(plan, colW)));
    row.forEach((plan, c) => {
      const block = sectionBox(plan, content.x + c * (colW + B.gapMm), top, colW, rowH);
      items.push(...block.items);
    });
    top += rowH + (i + (lone ? 1 : 2) < plans.length ? B.gapMm : 0);
  }
  return { heightMm: top - y, items };
}

/* ------------------------------------------------------------------------------------------------- the tables */

/** One table in its own captioned box, `widthMm` wide with its left edge at `x`. */
function tableBox(
  kind: "depths" | "marks",
  layout: BottomSheetLayout,
  input: OrderFormSheetInput,
  x: number,
  y: number,
  widthMm: number,
  options: TableOptions,
): Block {
  const marks = kind === "marks" ? bottomMarksTableText(layout, input.system) : null;
  const text = marks ?? bottomDepthsTableText(layout, input.system);
  const innerW = widthMm - 2 * P1.box.borderMm - 2 * B.bodyPadXMm;
  const innerX = x + P1.box.borderMm + B.bodyPadXMm;
  const frame = tableFrame(text, innerX, innerW, options);
  // Beside the marks table the depths box carries the same second span in its caption row, empty (a non-breaking space): the
  // marks' caption has words there in a taller line, and without it the two tables' rows would sit three dots out of step.
  const note = marks ? marks.captionRight : options.beside ? " " : null;
  const caption = marks ? marks.caption : BOTTOM_COPY.depthsHeading;
  const { frame: boxFrame, heightMm, content } = boxAt(x, y, widthMm, frame.heightMm, note !== null);
  return {
    heightMm,
    items: [
      ...formBoxItems(boxFrame, caption, note, `bottom-${kind}-box`, undefined, BOX_LOOK),
      ...tableItems(text, frame, content.y, options, `bottom-${kind}`),
    ],
  };
}

/** Notes in running type under or beside a table: each wrapped to the page's width less their air, a small gap between. */
function notesText(notes: readonly string[], x: number, top: number, w: number, part: string): Block {
  const items: SheetItem[] = [];
  let y = top;
  notes.forEach((note, n) => {
    const lines = wrapAtSpaces(note, w, P1.type.microPt, 400);
    items.push(...textLines(lines, x, y, 400, L.palette.inkMuted, part));
    y += lines.length * B.microLine.heightMm + (n < notes.length - 1 ? B.noteGapMm : 0);
  });
  return { heightMm: y - top, items };
}

/** The two tables for the page itself (side by side when the marks table is narrow, else one above the other) or for the tables' own sheet. */
function tablesBlock(input: OrderFormSheetInput, layout: BottomSheetLayout, y: number, tight: boolean, beside: boolean): Block {
  const content = sheetContentBox();
  const columns = layout.marks.columns.length;
  if (columns === 0) return tableBox("depths", layout, input, content.x, y, content.w, { beside: false, tight });
  if (!beside) {
    const depths = tableBox("depths", layout, input, content.x, y, content.w, { beside: false, tight });
    const marks = tableBox("marks", layout, input, content.x, y + depths.heightMm + B.gapMm, content.w, { beside: false, tight });
    return { heightMm: depths.heightMm + B.gapMm + marks.heightMm, items: [...depths.items, ...marks.items] };
  }
  // Each table takes the width its columns ask for: five for the depths, the station and a column a mark.
  const room = content.w - B.gapMm;
  const share = B.tablesBeside.depths + columns + B.tablesBeside.marksExtra;
  const depthsW = (room * B.tablesBeside.depths) / share;
  const depths = tableBox("depths", layout, input, content.x, y, depthsW, { beside: true, tight: false });
  const marks = tableBox("marks", layout, input, content.x + depthsW + B.gapMm, y, room - depthsW, { beside: true, tight: false });
  return { heightMm: Math.max(depths.heightMm, marks.heightMm), items: [...depths.items, ...marks.items] };
}

/* --------------------------------------------------------------------------------------------------- the notes */

/** The How to shape box: the GUIDE's own note for each cut, its head in bold ink run into its words in muted ink. */
function howToShapeBlock(layout: BottomSheetLayout, y: number): Block {
  const content = sheetContentBox();
  const innerW = content.w - 2 * P1.box.borderMm - 2 * B.bodyPadXMm;
  const paragraphs = layout.notes.map((note) =>
    wrapStyledRuns(
      [
        { text: `${note.head}.`, weight: 700 },
        { text: note.how, weight: 400 },
      ],
      innerW,
      P1.type.microPt,
    ),
  );
  const contentH = paragraphs.reduce((sum, lines, n) => sum + lines.length * B.microLine.heightMm + (n < paragraphs.length - 1 ? B.noteGapMm : 0), 0);
  const { frame, heightMm, content: inner } = boxAt(content.x, y, content.w, contentH, false);
  const items = formBoxItems(frame, BOTTOM_SHEET_COPY.howToShape, null, "bottom-notes-box", undefined, BOX_LOOK);
  let top = inner.y;
  paragraphs.forEach((lines, n) => {
    lines.forEach((line, i) => {
      for (const segment of line.segments) {
        items.push(
          textItem({
            x: inner.x + segment.offsetMm,
            y: top + i * B.microLine.heightMm + B.microLine.baselineMm,
            text: segment.text,
            sizePt: P1.type.microPt,
            weight: segment.weight,
            color: segment.weight === 700 ? L.palette.ink : L.palette.inkMuted,
            part: segment.weight === 700 ? "bottom-note-head" : "bottom-note",
          }),
        );
      }
    });
    top += lines.length * B.microLine.heightMm + (n < paragraphs.length - 1 ? B.noteGapMm : 0);
  });
  return { heightMm, items };
}

/* ----------------------------------------------------------------------------------------------- the sheets */

/** One sheet, numbered `page` of `of`: the border, the strip, the body and the page mark. */
function sheet(input: OrderFormSheetInput, title: string, page: number, of: number, body: SheetItem[]): SheetPage {
  return {
    widthMm: L.paper.widthMm,
    heightMm: L.paper.heightMm,
    sheet: { ...L.sheet },
    label: `${pageOfText(page, of)} — ${title}`,
    items: [sheetBorderItem(), ...identificationStripItems(input, STRIP_LOOK), ...body, ...pageMarkItems(title, page, of, MARK_LOOK, pageMarkCreditOf(input))],
  };
}

/** Where a sheet's body starts: under the strip, one band gap below it. */
export function bottomBodyTopMm(): number {
  return sheetContentBox().y + stripHeightMm(STRIP_LOOK) + L.bandGapMm;
}

/** The lowest a sheet's body may reach: one band gap above the page mark. */
export function bottomBodyLimitMm(): number {
  const content = sheetContentBox();
  return content.y + content.h - pageMarkHeightMm(MARK_LOOK) - L.bandGapMm;
}

/** A table sheet's notes, set under the tables (a small gap and the notes' own air above them). */
function notesUnder(notes: readonly string[], tablesBottom: number, part: string): Block {
  if (notes.length === 0) return { heightMm: 0, items: [] };
  const content = sheetContentBox();
  const x = content.x + B.tableNotes.padXMm;
  const top = tablesBottom + B.gapMm + B.tableNotes.padTopMm;
  const block = notesText(notes, x, top, content.w - 2 * B.tableNotes.padXMm, part);
  return { heightMm: top + block.heightMm - tablesBottom, items: block.items };
}

/**
 * The Bottom Contours sheets for a board whose bottom has a cut, numbered from `firstPage` of `of` (page 3 on); none for a flat
 * bottom. The same decisions as today's sheet, from the same layout.
 */
export function buildBottomPages(input: OrderFormSheetInput, firstPage: number, of: number): SheetPage[] {
  const layout = bottomLayoutOf(input);
  if (!layout) return [];
  const y0 = bottomBodyTopMm();
  return bottomSheetKinds(layout).map(({ kind, title }, index) => {
    const body: SheetItem[] = [];
    switch (kind) {
      case "main": {
        const top = topViewBlock(input, layout, y0);
        const sections = sectionsBlock(input, layout, y0 + top.heightMm + B.gapMm);
        let bottom = y0 + top.heightMm + B.gapMm + sections.heightMm;
        body.push(...top.items, ...sections.items);
        if (!layout.tablesOnOwnSheet) {
          const tables = tablesBlock(input, layout, bottom + B.gapMm, false, layout.tablesBeside);
          body.push(...tables.items);
          bottom += B.gapMm + tables.heightMm;
        }
        body.push(...howToShapeBlock(layout, bottom + B.gapMm).items);
        break;
      }
      case "tables": {
        const tables = tablesBlock(input, layout, y0, layout.tablesTight, false);
        body.push(...tables.items, ...notesUnder(layout.tableNotes, y0 + tables.heightMm, "bottom-table-note").items);
        break;
      }
      case "depths":
      case "marks": {
        const content = sheetContentBox();
        const table = tableBox(kind, layout, input, content.x, y0, content.w, { beside: false, tight: false });
        body.push(...table.items, ...notesUnder(layout.splitNotes[kind], y0 + table.heightMm, "bottom-table-note").items);
        break;
      }
      case "notes": {
        const content = sheetContentBox();
        const top = y0 + B.tableNotes.padTopMm;
        body.push(...notesText(layout.notesOnOwnSheet, content.x + B.tableNotes.padXMm, top, content.w - 2 * B.tableNotes.padXMm, "bottom-table-note").items);
        break;
      }
    }
    return sheet(input, title, firstPage + index, of, body);
  });
}
