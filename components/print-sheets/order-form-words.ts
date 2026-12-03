/**
 * The sentences and labels the order form composes out of a board — said once, here.
 *
 * Today's HTML sheet (`components/summary/order-form.tsx`) and the new printed pages both import these, so the two cannot
 * disagree about what a line says while they live side by side. Nothing here draws anything: it only decides the words.
 *
 * Every board number goes through the one boundary formatters (`lib/geometry/measure-display.ts`), in the shaper's own
 * system: dims in centimetres to one decimal, marks in whole millimetres, litres the same in both.
 *
 * Pure: no React, no browser.
 */
import { FIN_SETUPS, type FinSetup } from "@/lib/geometry/fins";
import { formatDim, formatDimBare, formatLength, formatMarkBare } from "@/lib/geometry/measure-display";
import type { RailDataValue, RailSectionKey } from "@/lib/geometry/rail-bands";
import type { Litres, Mm, UnitsSystem } from "@/lib/geometry/units";
import { SITE_ADDRESS } from "./order-form-layout";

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
  return `${volume.toFixed(1)} L`;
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

/** `Page 2 of 3`. */
export function pageOfText(page: number, of: number): string {
  return `Page ${page} of ${of}`;
}

/**
 * How many sheets come off the printer: the order form and the shaper's reference, plus the bottom's own sheets (none for a
 * flat bottom), plus one for the Rail Band Instructions when the box is ticked.
 */
export function orderFormSheetCount(bottomSheets: number, printRailInstructions: boolean): number {
  return 2 + bottomSheets + (printRailInstructions ? 1 : 0);
}

/** The fin setup's own name as the FINS screen words it (`Thruster`, `2+1`), for the Fin Placement box. */
export function finSetupLabel(finSetup: FinSetup): string {
  return FIN_SETUPS.find((s) => s.value === finSetup)?.label ?? finSetup;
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
