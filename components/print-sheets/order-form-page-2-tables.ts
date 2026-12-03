/**
 * What goes inside page 2's four boxes: the Rail Bands table, the PLANING table, the Fin Placement panel and the Shaper Use
 * Only fields.
 *
 * Each piece takes the rectangle its box leaves under the caption row and returns the items to draw in it, plus how tall its
 * content is (a box is never shorter than what it holds). Every size, pitch, rule and gap is read from
 * `ORDER_FORM_LAYOUT.page2`; the numbers on the paper are the very ones today's sheet prints, worded by the same functions
 * (`order-form-words.ts`, `lib/geometry/*`) — no table is recomputed here.
 *
 * Pure: no React, no browser.
 */
import { columnUnitSuffix } from "@/lib/geometry/measure-display";
import { mergeRailDataTable } from "@/lib/geometry/rail-bands";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import type { OrderFormSheetInput } from "./order-form-input";
import { RAIL_SECTION_KEYS, RAIL_SECTION_TITLES, railCellText } from "./order-form-words";
import { ruleItem, textItem, type SheetItem } from "./sheet-page";

const L = ORDER_FORM_LAYOUT;
const T = L.page2Type;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/* ------------------------------------------------------------------------------------------------ Rail Bands table */

/** The merged rail table: three groups of rows, one number per section in each row (the very table today's sheet draws). */
export function railTableGroups(input: OrderFormSheetInput) {
  return mergeRailDataTable(RAIL_SECTION_KEYS.map((key) => ({ key, dataGroups: input.railBandsOnBottom[key].dataGroups })));
}

/** Where the rail table's columns sit inside its box's body: the label column's left edge and each number column's right edge. */
export function railColumns(body: Rect): { left: number; right: number; labelWidth: number; numberWidth: number; numberRights: number[] } {
  const t = L.page2.railTable;
  const left = body.x + t.padMm;
  const width = body.w - 2 * t.padMm;
  const columns = RAIL_SECTION_KEYS.length;
  const share = (width - columns * t.columnGapMm) / (t.labelShare + columns);
  const labelWidth = share * t.labelShare;
  const numberRights = RAIL_SECTION_KEYS.map((_, i) => left + labelWidth + t.columnGapMm + (i + 1) * share + i * t.columnGapMm);
  return { left, right: left + width, labelWidth, numberWidth: share, numberRights };
}

/** How tall the rail table is: its header, then each group's heading and rows, with the air between. */
export function railTableHeightMm(input: OrderFormSheetInput): number {
  const t = L.page2.railTable;
  const groups = railTableGroups(input);
  const rows = groups.reduce((sum, g) => sum + g.rows.length, 0);
  return (
    t.headerHeightMm +
    t.headerGapMm +
    groups.length * (t.groupHeadingMm + t.groupHeadingGapMm) +
    rows * t.rowMm +
    (groups.length - 1) * t.groupGapMm
  );
}

/** How tall the Rail Bands box must be to hold its table: its outline, caption row, air and table. */
export function railBandsContentMm(input: OrderFormSheetInput): number {
  const { box, caption } = L.page2;
  return 2 * box.borderMm + caption.rowWithNoteMm + 2 * L.page2.railTable.padMm + railTableHeightMm(input);
}

/**
 * The Rail Bands table in its box's body: the header (an empty label column, then Nose, Center and Tail right-aligned with the
 * unit the shaper's system gives them), then each group's heading and its rows — a muted label and three bold numbers, a faint
 * rule under every row. Every number is the table's own, worded by `railCellText`.
 */
export function railTableItems(input: OrderFormSheetInput, body: Rect): SheetItem[] {
  const t = L.page2.railTable;
  const { system } = input;
  const columns = railColumns(body);
  const top = body.y + t.padMm;
  const items: SheetItem[] = [];

  RAIL_SECTION_KEYS.forEach((key, i) => {
    items.push(
      textItem({
        x: columns.numberRights[i],
        y: top + t.headerBaselineMm,
        text: `${RAIL_SECTION_TITLES[key]}${columnUnitSuffix("mark", system)}`,
        sizePt: T.captionPt,
        weight: 800,
        color: L.palette.ink,
        align: "right",
        part: "rail-bands-header",
      }),
    );
  });
  items.push(
    ruleItem({
      x1: columns.left,
      y1: top + t.headerHeightMm - t.headerRuleMm / 2,
      x2: columns.right,
      y2: top + t.headerHeightMm - t.headerRuleMm / 2,
      widthMm: t.headerRuleMm,
      color: L.palette.ruleFaint,
      part: "rail-bands-header-rule",
    }),
  );

  let y = top + t.headerHeightMm + t.headerGapMm;
  railTableGroups(input).forEach((group, index) => {
    if (index > 0) y += t.groupGapMm;
    items.push(
      textItem({
        x: columns.left,
        y: y + t.groupHeadingBaselineMm,
        text: group.heading.toUpperCase(),
        sizePt: T.groupPt,
        weight: 800,
        color: L.palette.ink,
        letterSpacingEm: L.captionTrackingEm,
        part: "rail-bands-group",
      }),
    );
    y += t.groupHeadingMm + t.groupHeadingGapMm;
    for (const row of group.rows) {
      items.push(
        textItem({
          x: columns.left,
          y: y + t.rowBaselineMm,
          text: row.label,
          sizePt: T.rowPt,
          weight: 400,
          color: L.palette.inkMuted,
          part: "rail-bands-label",
        }),
      );
      row.cells.forEach((cell, i) => {
        items.push(
          textItem({
            x: columns.numberRights[i],
            y: y + t.rowBaselineMm,
            text: railCellText(cell, system),
            sizePt: T.rowPt,
            weight: 700,
            color: L.palette.ink,
            align: "right",
            part: "rail-bands-cell",
          }),
        );
      });
      items.push(
        ruleItem({
          x1: columns.left,
          y1: y + t.rowMm - t.rowRuleMm / 2,
          x2: columns.right,
          y2: y + t.rowMm - t.rowRuleMm / 2,
          widthMm: t.rowRuleMm,
          color: L.palette.ruleFaint,
          part: "rail-bands-row-rule",
        }),
      );
      y += t.rowMm;
    }
  });
  return items;
}
