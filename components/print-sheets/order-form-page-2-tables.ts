/**
 * What goes inside page 2's four boxes: the Rail Bands table, the PLANING table, the Fin Placement panel and the Shaper Use
 * Only fields.
 *
 * Each piece takes the rectangle its box leaves under the caption row and returns the items to draw in it, and there is a
 * function for how tall its content is (a box is never shorter than what it holds). Every size, pitch, rule and gap is read
 * from `ORDER_FORM_LAYOUT.page2`; the numbers on the paper are the very ones today's sheet prints, worded by the same
 * functions (`order-form-words.ts`, `lib/geometry/*`) — no table is recomputed here.
 *
 * Pure: no React, no browser.
 */
import { columnUnitSuffix } from "@/lib/geometry/measure-display";
import { planingTable } from "@/lib/geometry/planing";
import { mergeRailDataTable } from "@/lib/geometry/rail-bands";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import type { OrderFormSheetInput } from "./order-form-input";
import {
  BOARD_NAME_PLACEHOLDER,
  RAIL_SECTION_KEYS,
  RAIL_SECTION_TITLES,
  blankLineText,
  finNotesText,
  formatFinValue,
  railCellText,
} from "./order-form-words";
import { ruleItem, textItem, type SheetItem } from "./sheet-page";
import { fitWithEllipsis, pointsToMm, textWidthMm, wrapAtSpaces } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const T = L.page2Type;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rule drawn across `x1`..`x2` whose weight sits inside the edge at `edgeY` (the way a CSS border sits inside its box). */
function ruleAcross(x1: number, x2: number, edgeY: number, weightMm: number, color: string, part: string, edge: "top" | "bottom"): SheetItem {
  const y = edge === "bottom" ? edgeY - weightMm / 2 : edgeY + weightMm / 2;
  return ruleItem({ x1, y1: y, x2, y2: y, widthMm: weightMm, color, part });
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
  items.push(ruleAcross(columns.left, columns.right, top + t.headerHeightMm, t.headerRuleMm, L.palette.ruleFaint, "rail-bands-header-rule", "bottom"));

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
      items.push(ruleAcross(columns.left, columns.right, y + t.rowMm, t.rowRuleMm, L.palette.ruleFaint, "rail-bands-row-rule", "bottom"));
      y += t.rowMm;
    }
  });
  return items;
}

/* --------------------------------------------------------------------------------------------------- PLANING table */

/** The PLANING words for the board: what the table prints, from the same function today's sheet reads. */
export function planingWords(input: OrderFormSheetInput) {
  return planingTable(input.sideProfile, input.planerMaxDepth, input.system);
}

/**
 * How wide the PLANING table's own columns are, from what they hold: a number column is as wide as its widest cell or header
 * (and the air at its left), and the label column is only as wide as its widest label — the table's label column takes whatever
 * else the box gives it.
 */
function planingColumnWidths(input: OrderFormSheetInput): { deck: number; bottom: number; labelMin: number } {
  const table = planingWords(input);
  const widest = (header: string, cells: string[]) =>
    Math.max(textWidthMm(header, T.captionPt, 800), ...cells.map((cell) => textWidthMm(cell, T.rowPt, 700)));
  return {
    deck: L.page2.planing.columnPadMm + widest(table.headers.deck, table.rows.map((r) => r.deck)),
    bottom: L.page2.planing.columnPadMm + widest(table.headers.bottom, table.rows.map((r) => r.bottom)),
    labelMin: Math.max(...table.rows.map((r) => textWidthMm(r.label, T.rowPt, 400))),
  };
}

/** The narrowest the PLANING box can be and still show every number whole: its table's own minimum, with its air and outline. */
export function planingMinBoxWidthMm(input: OrderFormSheetInput): number {
  const { deck, bottom, labelMin } = planingColumnWidths(input);
  return 2 * L.page2.box.borderMm + 2 * L.page2.planing.padXMm + labelMin + deck + bottom;
}

/** The footnote's lines and, with a blank picked, the thinning line's, each wrapped to the table's width. */
function planingNotes(input: OrderFormSheetInput, tableWidth: number): { footnote: string[]; thinning: string[] } {
  const table = planingWords(input);
  return {
    footnote: wrapAtSpaces(table.footnote, tableWidth, T.microPt, 400),
    thinning: table.thinning === null ? [] : wrapAtSpaces(table.thinning, tableWidth, T.microPt, 400),
  };
}

/** How tall the PLANING box must be to hold its table and notes, when the box is `boxWidthMm` wide. */
export function planingContentMm(input: OrderFormSheetInput, boxWidthMm: number): number {
  const p = L.page2.planing;
  const tableWidth = boxWidthMm - 2 * L.page2.box.borderMm - 2 * p.padXMm;
  const notes = planingNotes(input, tableWidth);
  const tableHeight = p.headerHeightMm + p.firstRowHeightMm + p.rowHeightMm;
  const footnote = p.footnoteGapMm + notes.footnote.length * p.noteLineMm;
  const thinning = notes.thinning.length > 0 ? p.thinningGapMm + notes.thinning.length * p.noteLineMm : 0;
  return 2 * L.page2.box.borderMm + L.page2.caption.rowWithNoteMm + p.padTopMm + tableHeight + footnote + thinning + p.padBottomMm;
}

/**
 * The PLANING table in its box's body: `Deck` and `Bottom` over a rule, then the Foam Off and Passes rows (a muted label, two
 * bold numbers, a faint rule under each), then the footnote and, with a blank picked, the line saying where each tip's thinning
 * starts. With no blank every cell prints a dash and the footnote says to pick one.
 */
export function planingItems(input: OrderFormSheetInput, body: Rect): SheetItem[] {
  const p = L.page2.planing;
  const table = planingWords(input);
  const widths = planingColumnWidths(input);
  const left = body.x + p.padXMm;
  const right = body.x + body.w - p.padXMm;
  const bottomRight = right;
  const deckRight = right - widths.bottom;
  const top = body.y + p.padTopMm;
  const items: SheetItem[] = [];

  items.push(
    textItem({ x: deckRight, y: top + p.headerBaselineMm, text: table.headers.deck, sizePt: T.captionPt, weight: 800, color: L.palette.ink, align: "right", part: "planing-header" }),
    textItem({ x: bottomRight, y: top + p.headerBaselineMm, text: table.headers.bottom, sizePt: T.captionPt, weight: 800, color: L.palette.ink, align: "right", part: "planing-header" }),
    ruleAcross(left, right, top + p.headerHeightMm, p.headerRuleMm, L.palette.ruleFaint, "planing-header-rule", "bottom"),
  );

  let y = top + p.headerHeightMm;
  table.rows.forEach((row, index) => {
    const height = index === 0 ? p.firstRowHeightMm : p.rowHeightMm;
    const baseline = y + (index === 0 ? p.firstRowBaselineMm : p.rowBaselineMm);
    items.push(
      textItem({ x: left, y: baseline, text: row.label, sizePt: T.rowPt, weight: 400, color: L.palette.inkMuted, part: "planing-label" }),
      textItem({ x: deckRight, y: baseline, text: row.deck, sizePt: T.rowPt, weight: 700, color: L.palette.ink, align: "right", part: "planing-cell" }),
      textItem({ x: bottomRight, y: baseline, text: row.bottom, sizePt: T.rowPt, weight: 700, color: L.palette.ink, align: "right", part: "planing-cell" }),
      ruleAcross(left, right, y + height, p.rowRuleMm, L.palette.ruleFaint, "planing-row-rule", "bottom"),
    );
    y += height;
  });

  const notes = planingNotes(input, right - left);
  let noteTop = y + p.footnoteGapMm;
  for (const line of notes.footnote) {
    items.push(textItem({ x: left, y: noteTop + p.noteBaselineMm, text: line, sizePt: T.microPt, weight: 400, color: L.palette.inkMuted, part: "planing-footnote" }));
    noteTop += p.noteLineMm;
  }
  if (notes.thinning.length > 0) {
    noteTop += p.thinningGapMm;
    for (const line of notes.thinning) {
      items.push(textItem({ x: left, y: noteTop + p.noteBaselineMm, text: line, sizePt: T.microPt, weight: 400, color: L.palette.inkMuted, part: "planing-thinning" }));
      noteTop += p.noteLineMm;
    }
  }
  return items;
}

/* ------------------------------------------------------------------------------------------------ Fin Placement */

/** How the Fin Placement panel's columns sit: where the content starts, how wide it is and how wide each column is. */
export function finColumns(input: OrderFormSheetInput, body: Rect): { left: number; width: number; count: number; columnWidth: number } {
  const t = L.page2.finTable;
  const count = Math.max(1, Math.min(input.finPlacement.sections.length, t.maxColumns));
  const width = body.w - 2 * t.padMm;
  return { left: body.x + t.padMm, width, count, columnWidth: (width - (count - 1) * t.columnGapMm) / count };
}

/** How tall one fin section is: its heading, then each group's heading and rows (the Full Spread line is a row too). */
function finSectionHeightMm(section: OrderFormSheetInput["finPlacement"]["sections"][number]): number {
  const t = L.page2.finTable;
  const groups = section.groups.reduce(
    (sum, g) => sum + t.groupHeadingMm + (g.rows.length + (g.fullSpread !== null ? 1 : 0)) * t.rowMm,
    0,
  );
  return t.sectionHeadingMm + t.sectionHeadingGapMm + groups + Math.max(0, section.groups.length - 1) * t.groupGapMm;
}

/** The heights of the panel's rows of sections (columns share a row; a section is as tall as it is, plus the air under it). */
function finGridRowHeights(input: OrderFormSheetInput): number[] {
  const t = L.page2.finTable;
  const { sections } = input.finPlacement;
  const count = Math.max(1, Math.min(sections.length, t.maxColumns));
  const rows: number[] = [];
  sections.forEach((section, i) => {
    const row = Math.floor(i / count);
    const below = i < sections.length - 1 ? t.sectionGapBelowMm : 0;
    rows[row] = Math.max(rows[row] ?? 0, finSectionHeightMm(section) + below);
  });
  return rows;
}

/** The notes under the columns, every note wrapped to the panel's inner width. */
function finNoteLines(input: OrderFormSheetInput, innerWidth: number): string[] {
  return finNotesText(input.finPlacement.notes, input.system).flatMap((note) => wrapAtSpaces(note, innerWidth, T.microPt, 400));
}

function finNotesHeightMm(lines: number): number {
  const t = L.page2.finTable;
  return t.notesRuleMm + t.notesPadTopMm + lines * t.noteLineMm;
}

/** How tall the Fin Placement box must be to hold its columns and notes, when the box is `boxWidthMm` wide. */
export function finPlacementContentMm(input: OrderFormSheetInput, boxWidthMm: number): number {
  const t = L.page2.finTable;
  const inner = boxWidthMm - 2 * L.page2.box.borderMm - 2 * t.padMm;
  const grid = finGridRowHeights(input).reduce((sum, h) => sum + h, 0);
  return (
    2 * L.page2.box.borderMm +
    L.page2.caption.rowWithNoteMm +
    2 * t.padMm +
    grid +
    t.notesGapAboveMm +
    finNotesHeightMm(finNoteLines(input, inner).length)
  );
}

/**
 * The Fin Placement panel in its box's body: one column per fin section (three at most), each with its heading over an ink
 * rule, its groups (a bold muted heading, then a muted label and a bold number per row with a faint rule under it, and a Full
 * Spread row where the board has one), and under everything the notes beneath a faint rule, the last of them worded for the
 * shaper's system. A label too long for its row is cut with an ellipsis, as today's sheet cuts it.
 */
export function finPlacementItems(input: OrderFormSheetInput, body: Rect): SheetItem[] {
  const t = L.page2.finTable;
  const { system } = input;
  const columns = finColumns(input, body);
  const items: SheetItem[] = [];
  const rowHeights = finGridRowHeights(input);

  input.finPlacement.sections.forEach((section, index) => {
    const column = index % columns.count;
    const gridRow = Math.floor(index / columns.count);
    const left = columns.left + column * (columns.columnWidth + t.columnGapMm);
    const right = left + columns.columnWidth;
    let y = body.y + t.padMm + rowHeights.slice(0, gridRow).reduce((sum, h) => sum + h, 0);

    items.push(
      textItem({
        x: left,
        y: y + t.sectionHeadingBaselineMm,
        text: section.label.toUpperCase(),
        sizePt: T.groupPt,
        weight: 800,
        color: L.palette.ink,
        letterSpacingEm: L.captionTrackingEm,
        part: "fin-section",
      }),
      ruleAcross(left, right, y + t.sectionHeadingMm, t.sectionRuleMm, L.palette.ink, "fin-section-rule", "bottom"),
    );
    y += t.sectionHeadingMm + t.sectionHeadingGapMm;

    section.groups.forEach((group, groupIndex) => {
      if (groupIndex > 0) y += t.groupGapMm;
      items.push(
        textItem({
          x: left,
          y: y + t.groupHeadingBaselineMm,
          text: group.heading.toUpperCase(),
          sizePt: T.microPt,
          weight: 700,
          color: L.palette.inkMuted,
          part: "fin-group",
        }),
      );
      y += t.groupHeadingMm;
      const rows = group.rows.map((row) => ({ label: row.label, value: formatFinValue(row.value, row.family, system) }));
      // `fullSpreadFamily` is non-null exactly when `fullSpread` is (lib/geometry/fins.ts's own guarantee), so the fallback is never used.
      if (group.fullSpread !== null) {
        rows.push({ label: "Full Spread", value: formatFinValue(group.fullSpread, group.fullSpreadFamily ?? "mark", system) });
      }
      for (const row of rows) {
        const valueWidth = textWidthMm(row.value, T.rowPt, 700);
        items.push(
          textItem({
            x: left,
            y: y + t.rowBaselineMm,
            text: fitWithEllipsis(row.label, columns.columnWidth - valueWidth - t.labelGapMm, T.rowPt, 400),
            sizePt: T.rowPt,
            weight: 400,
            color: L.palette.inkMuted,
            part: "fin-label",
          }),
          textItem({
            x: right,
            y: y + t.rowBaselineMm,
            text: row.value,
            sizePt: T.rowPt,
            weight: 700,
            color: L.palette.ink,
            align: "right",
            part: "fin-value",
          }),
          ruleAcross(left, right, y + t.rowMm, t.rowRuleMm, L.palette.ruleFaint, "fin-row-rule", "bottom"),
        );
        y += t.rowMm;
      }
    });
  });

  // The notes sit at the foot of the panel, whatever room the columns leave above them.
  const lines = finNoteLines(input, columns.width);
  const notesTop = body.y + body.h - t.padMm - finNotesHeightMm(lines.length);
  items.push(ruleAcross(columns.left, columns.left + columns.width, notesTop, t.notesRuleMm, L.palette.ruleFaint, "fin-notes-rule", "top"));
  lines.forEach((line, i) => {
    items.push(
      textItem({
        x: columns.left,
        y: notesTop + t.notesRuleMm + t.notesPadTopMm + i * t.noteLineMm + t.noteBaselineMm,
        text: line,
        sizePt: T.microPt,
        weight: 400,
        color: L.palette.inkMuted,
        part: "fin-note",
      }),
    );
  });
  return items;
}

/* ------------------------------------------------------------------------------------------------ Shaper Use Only */

/** An ALL-CAPS field label with its colon, as the sheet prints it, and how wide it draws (the tracking counts after the colon too). */
function fieldLabel(label: string): { text: string; width: number } {
  const text = `${label.toUpperCase()}:`;
  return { text, width: textWidthMm(text, T.captionPt, 800, L.captionTrackingEm) + pointsToMm(T.captionPt * L.captionTrackingEm) };
}

/**
 * The Shaper Use Only box's three lines: Board Name (the board's name, or the grey prompt when it has none), Blank on a line of
 * its own (the blank the board was designed on and where it sits on it, or a ruled line to write on), then Board # and Price
 * (with its `$`) side by side, ruled for the shop to fill in. A name or blank line too long for its field ends in an ellipsis.
 */
export function shaperUseItems(input: OrderFormSheetInput, body: Rect): SheetItem[] {
  const f = L.page2.shaperUse;
  const left = body.x + f.bodyPadMm;
  const right = body.x + body.w - f.bodyPadMm;
  const items: SheetItem[] = [];
  const fieldTop = (index: number) => body.y + f.bodyPadMm + index * (f.fieldHeightMm + f.fieldGapMm);

  /** One field: its label, an optional `$`, and the rule the value stands on, between `from` and `to`. Returns the value's start and end. */
  function field(label: string, from: number, to: number, index: number, part: string, prefix?: string): { start: number; end: number; baseline: number } {
    const top = fieldTop(index);
    const baseline = top + f.baselineFromFieldTopMm;
    const caption = fieldLabel(label);
    items.push(textItem({ x: from, y: baseline, text: caption.text, sizePt: T.captionPt, weight: 800, color: L.palette.ink, letterSpacingEm: L.captionTrackingEm, part: `${part}-label` }));
    let start = from + caption.width + f.labelGapMm;
    if (prefix) {
      items.push(textItem({ x: start, y: baseline, text: prefix, sizePt: T.valuePt, weight: 700, color: L.palette.ink, part: `${part}-prefix` }));
      start += textWidthMm(prefix, T.valuePt, 700) + f.labelGapMm;
    }
    items.push(ruleAcross(start, to, top + f.fieldHeightMm, f.ruleMm, L.palette.ink, `${part}-rule`, "bottom"));
    return { start, end: to, baseline };
  }

  // Board Name: the name in ink, or what the box prompts with, faint.
  const name = field("Board Name", left, right, 0, "shaper-name");
  const typed = input.boardName;
  items.push(
    textItem({
      x: name.start,
      y: name.baseline,
      text: fitWithEllipsis(typed || BOARD_NAME_PLACEHOLDER, name.end - name.start, T.valuePt, typed ? 700 : 400),
      sizePt: T.valuePt,
      weight: typed ? 700 : 400,
      color: typed ? L.palette.ink : L.palette.placeholder,
      part: typed ? "shaper-name" : "shaper-name-placeholder",
    }),
  );

  // Blank: its own full-width line.
  const blank = field("Blank", left, right, 1, "shaper-blank");
  const blankText = blankLineText(input.blank, input.sideProfile.blank, input.system);
  if (blankText) {
    items.push(
      textItem({
        x: blank.start,
        y: blank.baseline,
        text: fitWithEllipsis(blankText, blank.end - blank.start, T.valuePt, 700),
        sizePt: T.valuePt,
        weight: 700,
        color: L.palette.ink,
        part: "shaper-blank",
      }),
    );
  }

  // Board # and Price, side by side, each half the line.
  const half = (right - left - f.pairGapMm) / 2;
  field("Board #", left, left + half, 2, "shaper-board-number");
  field("Price", right - half, right, 2, "shaper-price", "$");
  return items;
}
