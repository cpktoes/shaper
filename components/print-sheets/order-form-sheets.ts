/**
 * The whole order form as one printable description: `buildOrderFormSheets(board)` is the single function both the PDF and
 * the Summary screen's pages are drawn from.
 *
 * One module per page builds each page (`order-form-page-2.ts` and, as the later pages are built, their siblings); this
 * file assembles them in order, numbers them with the real sheet count and names the PDF. It is pure: the same board
 * always gives the same description.
 */
import { bottomSheetLayout } from "@/components/summary/bottom-sheet-fit";
import { bottomHasCut } from "@/lib/geometry/bottom";
import type { OrderFormSheetInput } from "./order-form-input";
import { buildPage1 } from "./order-form-page-1";
import { buildPage2 } from "./order-form-page-2";
import { orderFormFileName, orderFormSheetCount } from "./order-form-words";
import type { SheetDoc } from "./sheet-page";

/** How many sheets the bottom's own pages take: none for a flat bottom, else one to three as `bottomSheetLayout` decides. */
export function bottomSheetCount(input: OrderFormSheetInput): number {
  if (!bottomHasCut(input.bottom)) return 0;
  return bottomSheetLayout(
    input.resolvedBottom,
    input.bottomBoard,
    input.system,
    input.finPlacement.marks.some((mark) => mark.role === "front"),
  ).sheets;
}

/**
 * The printout for a board. Until the other pages are built it holds page 1 (the order form) and page 2 (the shaper's
 * reference), each numbered with the real sheet count.
 */
export function buildOrderFormSheets(input: OrderFormSheetInput): SheetDoc {
  const count = orderFormSheetCount(bottomSheetCount(input), input.printRailInstructions);
  return {
    title: `${input.boardName.trim() || "Board"} order form`,
    fileName: orderFormFileName(input.boardName),
    pages: [buildPage1(input, 1, count), buildPage2(input, 2, count)],
  };
}
