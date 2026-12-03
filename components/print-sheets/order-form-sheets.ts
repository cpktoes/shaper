/**
 * The whole order form as one printable description: `buildOrderFormSheets(board)` is the single function both the PDF and
 * the Summary screen's pages are drawn from.
 *
 * One module per page builds each page (`order-form-page-2.ts` and, as the later pages are built, their siblings); this
 * file assembles them in order, numbers them with the real sheet count and names the PDF. It is pure: the same board
 * always gives the same description.
 */
import type { OrderFormSheetInput } from "./order-form-input";
import { bottomLayoutOf, buildBottomPages } from "./order-form-bottom-pages";
import { buildPage1 } from "./order-form-page-1";
import { buildPage2 } from "./order-form-page-2";
import { buildRailInstructionsPage } from "./order-form-rail-instructions";
import { orderFormFileName, orderFormSheetCount } from "./order-form-words";
import type { SheetDoc } from "./sheet-page";

/** How many sheets the bottom's own pages take: none for a flat bottom, else one to three as `bottomSheetLayout` decides. */
export function bottomSheetCount(input: OrderFormSheetInput): number {
  return bottomLayoutOf(input)?.sheets ?? 0;
}

/**
 * The printout for a board: page 1 (the order form), page 2 (the shaper's reference), the Bottom Contours sheets for a board
 * whose bottom has a cut (page 3 on) and, when "Include Rail Band Instructions in Print" is ticked, the Rail Band Instructions
 * as the last sheet — every sheet numbered with the real sheet count.
 */
export function buildOrderFormSheets(input: OrderFormSheetInput): SheetDoc {
  const count = orderFormSheetCount(bottomSheetCount(input), input.printRailInstructions);
  const pages = [buildPage1(input, 1, count), buildPage2(input, 2, count), ...buildBottomPages(input, 3, count)];
  if (input.printRailInstructions) pages.push(buildRailInstructionsPage(input, pages.length + 1, count));
  return {
    title: `${input.boardName.trim() || "Board"} order form`,
    fileName: orderFormFileName(input.boardName),
    pages,
  };
}
