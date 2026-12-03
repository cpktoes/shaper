/**
 * The Bottom Contours pages' two tables — the depths under a straightedge and the layout marks off the stringer — as page
 * description items.
 *
 * Today's tables are HTML tables, so their columns are as wide as their words ask and the spare width is shared out by those
 * widths, and a heading that does not fit its column wraps at its spaces. `autoColumnWidths` does the same sum from the same
 * letter widths the page is measured with, so a column starts where today's does (to a fraction of a millimetre). Every size
 * (row pitch, heading height, rules, type) is read from `ORDER_FORM_LAYOUT.bottomPages.table`; the words and numbers are
 * `bottom-sheet-draw.ts`'s, the very ones today's page prints.
 *
 * Pure: no React, no browser.
 */
import type { BottomTableText } from "@/components/summary/bottom-sheet-draw";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { ruleItem, textItem, type SheetItem } from "./sheet-page";
import { tabularTextWidthMm, textWidthMm, wrapAtSpaces } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const B = L.bottomPages;
const T = B.table;

export interface TableRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What one column's words ask for: the least it can be (its widest word) and the most (its words on one line), padding included. */
export interface ColumnAsk {
  minMm: number;
  maxMm: number;
}

/**
 * How wide each column of an automatically laid-out table is in `availableMm`: the most each asks for when there is room for
 * them all, the spare shared by those figures; the least each asks for when there is not even that; between the two, each takes
 * its least plus the same share of what it could still grow by.
 */
export function autoColumnWidths(columns: readonly ColumnAsk[], availableMm: number): number[] {
  const sumMax = columns.reduce((sum, c) => sum + c.maxMm, 0);
  const sumMin = columns.reduce((sum, c) => sum + c.minMm, 0);
  if (sumMax <= availableMm) return columns.map((c) => c.maxMm + (sumMax > 0 ? ((availableMm - sumMax) * c.maxMm) / sumMax : 0));
  if (sumMin >= availableMm) return columns.map((c) => c.minMm);
  const t = (availableMm - sumMin) / (sumMax - sumMin);
  return columns.map((c) => c.minMm + (c.maxMm - c.minMm) * t);
}

/** The widest word in a heading. */
function widestWordMm(text: string, sizePt: number, weight: 800): number {
  return Math.max(...text.split(" ").map((word) => textWidthMm(word, sizePt, weight)));
}

export interface TableOptions {
  /** Side by side with the other table: every heading stands two lines tall whether or not its words wrap. */
  beside: boolean;
  /** The rows' own dot of padding taken off (the tables' own sheet, when its notes need the room). */
  tight: boolean;
}

/** A table worked out: where each column stands, how its headings wrap, how tall the heading row is, and the table's height. */
export interface TableFrame {
  /** Each column's left edge and width, across the page. */
  columns: { x: number; w: number }[];
  /** Each heading as its wrapped lines. */
  headLines: string[][];
  headMm: number;
  /** Each row's height, the first a hair taller. */
  rowsMm: number[];
  heightMm: number;
}

/** Lays a table out in `widthMm` (the content width inside the box's padding), its left edge at `x`. */
export function tableFrame(text: BottomTableText, x: number, widthMm: number, options: TableOptions): TableFrame {
  const headPt = B.type.headPt;
  const rowPt = B.type.rowPt;
  const pad = T.cellPadMm;
  // A cell keeps `pad` of air on one side (a number column at its left, the station column at its right). So does a heading —
  // except the station column's, which has none — so a station heading's words alone set how wide the column asks to be.
  const asks: ColumnAsk[] = text.head.map((head, c) => {
    const cells = text.rows.map((row) => tabularTextWidthMm(row.cells[c], rowPt, c === 0 || row.reference ? 700 : 400));
    const widest = Math.max(0, ...cells) + pad;
    const headPad = c === 0 ? 0 : pad;
    return {
      minMm: Math.max(widest, widestWordMm(head, headPt, 800) + headPad),
      maxMm: Math.max(widest, textWidthMm(head, headPt, 800) + headPad),
    };
  });
  const widths = autoColumnWidths(asks, widthMm);
  let left = x;
  const columns = widths.map((w) => {
    const column = { x: left, w };
    left += w;
    return column;
  });
  const headLines = text.head.map((head, c) => wrapAtSpaces(head, columns[c].w - (c === 0 ? 0 : pad), headPt, 800));
  const mostLines = Math.max(1, ...headLines.map((lines) => lines.length));
  const headMm = options.beside ? Math.max(T.headBesideMm, T.headOneLineMm + (mostLines - 1) * T.headLineStepMm) : T.headOneLineMm + (mostLines - 1) * T.headLineStepMm;
  const rowMm = options.tight ? T.rowTightMm : T.rowMm;
  const rowsMm = text.rows.map((_, r) => rowMm + (r === 0 ? T.firstRowExtraMm : 0));
  return { columns, headLines, headMm, rowsMm, heightMm: headMm + rowsMm.reduce((sum, h) => sum + h, 0) };
}

/**
 * The table's items with its heading row's top at `top`: each heading's words (bottom-aligned in the heading row, the station
 * column at the left and every other column's right-aligned), the heavy rule under them, then every row's cells with a faint
 * rule under each. A row a shaper measures from prints in full ink and bold; the others are muted. `part` names the pieces
 * (`<part>-head`, `<part>-cell`, `<part>-station`, `<part>-head-rule`, `<part>-row-rule`).
 */
export function tableItems(text: BottomTableText, frame: TableFrame, top: number, options: TableOptions, part: string): SheetItem[] {
  const items: SheetItem[] = [];
  const headPt = B.type.headPt;
  const rowPt = B.type.rowPt;
  const left = frame.columns[0].x;
  const right = frame.columns[frame.columns.length - 1].x + frame.columns[frame.columns.length - 1].w;

  // Headings: the last line stands at the foot of the heading row; an earlier line one step up.
  text.head.forEach((_, c) => {
    const lines = frame.headLines[c];
    const column = frame.columns[c];
    lines.forEach((line, i) => {
      const fromLast = lines.length - 1 - i;
      items.push(
        textItem({
          x: c === 0 ? column.x : column.x + column.w,
          y: top + frame.headMm - T.headBaselineAboveFootMm - fromLast * T.headLineStepMm,
          text: line,
          sizePt: headPt,
          weight: 800,
          color: L.palette.ink,
          align: c === 0 ? "left" : "right",
          part: `${part}-head`,
        }),
      );
    });
  });
  items.push(
    ruleItem({
      x1: left,
      y1: top + frame.headMm - T.headRuleMm / 2,
      x2: right,
      y2: top + frame.headMm - T.headRuleMm / 2,
      widthMm: T.headRuleMm,
      color: L.palette.ruleFaint,
      part: `${part}-head-rule`,
    }),
  );

  let y = top + frame.headMm;
  text.rows.forEach((row, r) => {
    const height = frame.rowsMm[r];
    const baseline = y + (options.tight ? T.rowTightBaselineMm : T.rowBaselineMm) + (r === 0 ? T.firstRowExtraMm : 0);
    row.cells.forEach((cell, c) => {
      const column = frame.columns[c];
      const strong = c === 0 || row.reference;
      items.push(
        textItem({
          x: c === 0 ? column.x : column.x + column.w,
          y: baseline,
          text: cell,
          sizePt: rowPt,
          weight: strong ? 700 : 400,
          color: strong ? L.palette.ink : L.palette.inkMuted,
          align: c === 0 ? "left" : "right",
          part: c === 0 ? `${part}-station` : `${part}-cell`,
        }),
      );
    });
    items.push(
      ruleItem({
        x1: left,
        y1: y + height - T.rowRuleMm / 2,
        x2: right,
        y2: y + height - T.rowRuleMm / 2,
        widthMm: T.rowRuleMm,
        color: L.palette.ruleFaint,
        part: `${part}-row-rule`,
      }),
    );
    y += height;
  });
  return items;
}
