/**
 * Prints RAILS' full-sized rail: builds the open section's page at true size, loads the fonts, draws the PDF and hands it to the
 * app's one print path (`components/template/print-pdf.ts`) — an invisible frame on a computer, a new tab on an iPhone, a download
 * on Android. Nothing here calls the browser's own print, which a Home Screen web app silently ignores (quick 261202-v6c, D-06).
 *
 * `tab` is the one `openPrintTab` opened for a finger inside the tap itself; it is `null` on a mouse.
 */
import { printOrderFormPdf } from "./print-order-form";
import { buildRailFullSizeSheet, type RailFullSizeInput } from "./rail-full-size-sheet";

export async function printRailFullSize(input: RailFullSizeInput, tab: Window | null): Promise<void> {
  await printOrderFormPdf(buildRailFullSizeSheet(input), tab);
}
