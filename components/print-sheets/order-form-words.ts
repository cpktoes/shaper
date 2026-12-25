/**
 * The sentences and labels the order form composes out of a board — said once, here.
 *
 * The printed pages and SUMMARY's own screen (`components/summary/order-form-pages.tsx`, for the line under the buttons) both
 * import these, so the two cannot disagree about what a line says. Nothing here draws anything: it only decides the words.
 *
 * Every board number goes through the one boundary formatters (`lib/geometry/measure-display.ts`), in the shaper's own
 * system: dims in centimetres to one decimal, marks in whole millimetres, litres the same in both.
 *
 * Pure: no React, no browser.
 */
import type { BoardBlank } from "@/lib/geometry/blank";
import { formatPlacement } from "@/lib/geometry/blank-reasons";
import type { BoardSideProfile } from "@/lib/geometry/board-profile";
import { blankDisplayName, rockerSpecOf } from "@/lib/geometry/custom-rocker";
import { FIN_SETUPS, finRoundingNote, type FinSetup } from "@/lib/geometry/fins";
import {
  formatDim,
  formatDimBare,
  formatLength,
  formatMark,
  formatMarkBare,
  formatSignedDim,
  type MeasureFamily,
} from "@/lib/geometry/measure-display";
import type { RailDataValue, RailSectionKey } from "@/lib/geometry/rail-bands";
import { formatLitres, type Litres, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT, SITE_ADDRESS } from "./order-form-layout";
import type { PageMarkLook } from "./order-form-page-2";
import { textWidthMm } from "./sheet-text";

/**
 * The identification strip's own length figure: a bare centimetre number in Metric (the strip carries its unit once, at the
 * end, on the thickness figure), the feet-and-inches form in Imperial.
 */
export function identificationLengthText(length: Mm, system: UnitsSystem): string {
  return system === "metric" ? formatDimBare(length, system) : formatLength(length, system);
}

/** What the strip prints for a board with no name. */
export const UNNAMED_BOARD = "Unnamed board";

/** The litres figure as the sheet prints it: one decimal and a trailing ` L`, the same in both systems. */
export function volumeLitresText(volume: Litres): string {
  return formatLitres(volume);
}

export interface IdentificationStripInput {
  boardName: string;
  length: Mm;
  widePointWidth: Mm;
  /** The planed headline thickness. */
  thickness: Mm;
  volume: Litres;
  system: UnitsSystem;
}

/**
 * The identification strip across the top of the loose pages: the board's name on the left, and on the right the four
 * figures that identify a board, joined with ` · ` — length, widest width, thickness (carrying the one unit in Metric) and
 * litres.
 */
export function identificationStrip(input: IdentificationStripInput): { name: string; figures: string } {
  const { system } = input;
  return {
    name: input.boardName || UNNAMED_BOARD,
    figures: [
      identificationLengthText(input.length, system),
      formatDimBare(input.widePointWidth, system),
      formatDim(input.thickness, system),
      volumeLitresText(input.volume),
    ].join(" · "),
  };
}

/** The page marks' titles (printed in capitals, tracked wide). */
export const PAGE_TITLES = {
  orderForm: "Custom Surfboard Order",
  reference: "Shaper Reference",
  railInstructions: "Rail Band Reference",
} as const;

/** The site address printed (as a link) to the left of every page number. */
export const PAGE_MARK_SITE = SITE_ADDRESS;

/**
 * The credit before the site address on a branded sheet (Phase 19, D-22): the page mark then reads
 * `Made with www.ShaperAssistant.com · Page N of M`, so a shop's sheet does not read the address as the shop's own. A free
 * shaper's sheet never prints it.
 */
export const PAGE_MARK_CREDIT = "Made with";

/**
 * The line before the site address on a free sheet once charging has started (Phase 27, D-10): the page mark then reads
 * `Designed with Shaper Assistant · www.ShaperAssistant.com · Page N of M`. It prints for a visitor and for a shaper on the
 * free tier. A sheet that carries the shaper's own logo never prints it (it reads `Made with`), and neither does a paid
 * shaper's sheet, nor any sheet before charging starts.
 */
export const PAGE_MARK_DESIGNED = "Designed with Shaper Assistant ·";

/** What stands before the site address at a sheet's foot: `Made with`, the `Designed with` line, or nothing. Never two at once. */
export type PageMarkCredit = "made" | "designed" | null;

/** Which of the three a sheet's foot carries: a brand's `Made with` first, then the `Designed with` line when it is asked for. */
export function pageMarkCreditOf(input: Pick<OrderFormSheetInput, "brand" | "designedWith">): PageMarkCredit {
  if (input.brand !== null) return "made";
  return input.designedWith === true ? "designed" : null;
}

/** `Page 2 of 3`. */
export function pageOfText(page: number, of: number): string {
  return `Page ${page} of ${of}`;
}

/** The least air kept between a foot's title and the `Designed with` line, in millimetres of paper. */
export const PAGE_MARK_MIN_GAP_MM = 6;

/** What parts a title's lead from the rest of it: `Bottom Contours · Layout Marks`. */
const TITLE_PART = " · ";

/**
 * The title as a sheet's foot prints it (Phase 27, D-17). Beside the `Designed with` line two titles are too long to stand
 * clear of it, so a title that would end less than `PAGE_MARK_MIN_GAP_MM` before the line drops its lead and prints the rest
 * alone (`Layout Marks`, `Reading the Tables`). Every other title prints whole, and without that line every title does. The
 * title is measured as it prints: in capitals, tracked, at the mark's own weight and size.
 */
export function pageMarkTitle(title: string, credit: PageMarkCredit, page: number, of: number, look: PageMarkLook): string {
  const at = title.indexOf(TITLE_PART);
  if (credit !== "designed" || at < 0) return title;
  const layout = ORDER_FORM_LAYOUT;
  const roomMm = layout.sheet.w - 2 * (layout.sheetBorderMm + layout.sheetPaddingMm);
  const titleMm = textWidthMm(title.toUpperCase(), look.microPt, 800, layout.captionTrackingEm);
  const lineMm = textWidthMm(`${PAGE_MARK_DESIGNED} ${PAGE_MARK_SITE.text} · ${pageOfText(page, of)}`, look.microPt, 400);
  return roomMm - titleMm - lineMm < PAGE_MARK_MIN_GAP_MM ? title.slice(at + TITLE_PART.length) : title;
}

/**
 * How many sheets come off the printer: the order form and the shaper's reference, plus the bottom's own sheets (none for a
 * flat bottom), plus one for the Rail Band Instructions when the box is ticked.
 */
export function orderFormSheetCount(bottomSheets: number, printRailInstructions: boolean): number {
  return 2 + bottomSheets + (printRailInstructions ? 1 : 0);
}

/**
 * What comes off the printer, said under SUMMARY's print buttons. A flat bottom's two sentences are the form's own, word for
 * word; a bottom with a cut adds its page (or two, when its tables take a sheet of their own, or three, when each table does).
 * `bottomSheets` is how many Bottom Contours sheets the board prints (0 for a flat bottom).
 */
export function printHint(railInstructions: boolean, bottomSheets: number): string {
  if (bottomSheets === 0) {
    return railInstructions
      ? "Two portrait pages, printed double-sided — plus a single-sided Rail Band Instructions page."
      : "Two portrait pages — print double-sided for a front-and-back form.";
  }
  const bottomPages = bottomSheets === 1 ? "a Bottom Contours page" : bottomSheets === 2 ? "two Bottom Contours pages" : "three Bottom Contours pages";
  return railInstructions
    ? `Two portrait pages, printed double-sided — plus ${bottomPages} and a Rail Band Instructions page.`
    : `Two portrait pages, printed double-sided — plus ${bottomPages}.`;
}

/** The fin setup's own name as the FINS screen words it (`Thruster`, `2+1`), for the Fin Placement box. */
export function finSetupLabel(finSetup: FinSetup): string {
  return FIN_SETUPS.find((s) => s.value === finSetup)?.label ?? finSetup;
}

/**
 * A fin placement row's number, through the formatter its own `family` field names rather than a choice made here — so a later
 * reclassification of a row (as already happened once, UAT gaps G-06-12 / G-06-15) follows automatically instead of printing
 * in the wrong unit. Every row is the `mark` family today.
 */
export function formatFinValue(value: Mm, family: MeasureFamily, system: UnitsSystem): string {
  return family === "mark" ? formatMark(value, system) : formatDim(value, system);
}

/** The notes under the Fin Placement columns: the fin model's own notes, then the closing line worded for the shaper's system. */
export function finNotesText(notes: readonly string[], system: UnitsSystem): string[] {
  return [...notes, finRoundingNote(system)];
}

/** What the Shaper Use Only box's Board Name line prompts with when no name has been typed (printed in faint grey). */
export const BOARD_NAME_PLACEHOLDER = "Name this board";

/**
 * The Shaper Use Only box's Blank line: the blank the board was designed on, named the way ROCKER names it — vendor, the blank's
 * own name, then its rocker (`Natural`, or the note as ordered from the maker) — and where the board's centre sits on it, in
 * ROCKER's own words, so the shop can lay the board on the blank from the sheet alone (`US Blanks 9'4"B Natural — centered`,
 * `— center 1/4" toward nose`). The name is read from the board's own copy of the blank, so the shop's record names the blank the
 * numbers were cut from even if the catalogue is corrected later. A board with no blank has no text: the field then prints as a
 * ruled line to write on. The rocker note is always in inches, in Metric too — it is the maker's order code.
 */
export function blankLineText(blank: BoardBlank | null, view: BoardSideProfile["blank"], system: UnitsSystem): string | undefined {
  if (!blank || !view) return undefined;
  const placement = formatPlacement(view.placement, system);
  return `${blankDisplayName(blank.copy, rockerSpecOf(view.onBlank.prepared), { vendor: true })} — ${
    placement === "centered" ? "centered" : `center ${placement}`
  }`;
}

/** The Rail Bands table's three column titles, nose to tail. */
export const RAIL_SECTION_KEYS: readonly RailSectionKey[] = ["nose", "center", "tail"];
export const RAIL_SECTION_TITLES: Record<RailSectionKey, string> = { nose: "Nose", center: "Center", tail: "Tail" };

/**
 * One cell of the Rail Bands table as it prints: a real mark as a bare mark (whole millimetres in Metric, inches with their
 * fraction in Imperial), `—` for a mark that is not there, and `Hard Edge` for the one cell where the bottom tuck is a hard
 * edge. Today's table (`components/rails/rail-data-table.tsx`) reads this same function.
 */
export function railCellText(value: RailDataValue, system: UnitsSystem): string {
  if (value === "hard-edge") return "Hard Edge";
  if (value === null) return "—";
  return formatMarkBare(value, system);
}

/** The PDF's file name: the board's name as letters, digits and dashes, then `-order-form.pdf`; `board-order-form.pdf` with no name. */
export function orderFormFileName(boardName: string): string {
  const slug = boardName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? `${slug}-order-form.pdf` : "board-order-form.pdf";
}

/**
 * The captions, field names and option names on page 1 of the order form, said once, for the printed page to read.
 */
export const ORDER_FORM_WORDS = {
  riderInfo: "Rider Info",
  surfboardShape: "Surfboard Shape and Design",
  glassing: "Glassing",
  /** The four write-in lines in the header band. */
  fields: { name: "Name", phone: "Ph #", height: "Height", weight: "Weight" },
  /** The captions over the dimensions row's seven values. */
  dims: { length: "Length", nose: "Nose", widepoint: "Widepoint", offset: "Offset", tail: "Tail", thickness: "Thickness", volume: "Volume" },
  railSections: { caption: "Rail Sections", note: "overleaf" },
  rocker: { caption: "Rocker", note: "Thickness above, rocker below" },
  colorDesign: { caption: "Color Design & Logos", note: "dimensions above", deck: "Deck", bottom: "Bottom" },
  laminating: { caption: "Laminating", deck: "Deck", bottom: "Bottom" },
  finSystem: { caption: "Fin System" },
  leash: { caption: "Leash", cup: "Leash Cup", drillHole: "Drill Hole" },
  finish: { caption: "Finish", sanded: "Sanded", glossAndPolish: "Gloss & Polish" },
} as const;

/**
 * The Rail Band Instructions page's heading and the line under it, said once, for the printed page to read. (The example's thickness at the right of that line is the shaper's own system, through
 * `formatMark`; it is not a fixed word.)
 */
export const RAIL_INSTRUCTIONS_WORDS = {
  heading: "Rail Band Instructions",
  subline: "Example rail with mark definitions",
} as const;

/** The Fin System box's muted line: which fin setup the FINS screen chose (`Thruster · from the fins screen`). */
export function finSystemNote(finSetup: FinSetup): string {
  return `${finSetupLabel(finSetup)} · from the fins screen`;
}

export interface DimensionsRowInput {
  outline: { length: Mm; widePointWidth: Mm; widePointOffset: Mm };
  outlineGeometry: { noseWidthAt12in: Mm; tailWidthAt12in: Mm };
  /** The planed headline thickness. */
  thickness: Mm;
  volume: Litres;
  system: UnitsSystem;
}

/**
 * The dimensions row's seven cells, in print order: the caption over each value, the value as the row prints it — the board's
 * length as feet and inches (Imperial) or centimetres, the nose and tail widths at 12 inches in from each tip, the widest width,
 * the signed offset of the widest point, the thickness (all dims), and the litres to one decimal in both systems.
 */
export function dimensionsRow(input: DimensionsRowInput): { label: string; value: string }[] {
  const { system } = input;
  const label = ORDER_FORM_WORDS.dims;
  return [
    { label: label.length, value: formatLength(input.outline.length, system) },
    { label: label.nose, value: formatDim(input.outlineGeometry.noseWidthAt12in, system) },
    { label: label.widepoint, value: formatDim(input.outline.widePointWidth, system) },
    { label: label.offset, value: formatSignedDim(input.outline.widePointOffset, system) },
    { label: label.tail, value: formatDim(input.outlineGeometry.tailWidthAt12in, system) },
    { label: label.thickness, value: formatDim(input.thickness, system) },
    { label: label.volume, value: volumeLitresText(input.volume) },
  ];
}
