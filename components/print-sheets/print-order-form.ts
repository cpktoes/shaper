/**
 * Prints the order form: loads the fonts (once), draws the description into a PDF and hands it to the app's one print path
 * (`components/template/print-pdf.ts`) — an invisible frame on a computer, a new tab on an iPhone, a download on Android.
 *
 * `tab` is the one `openPrintTab` opened for a finger inside the tap itself; it is `null` on a mouse.
 */
import { printPdf } from "@/components/template/print-pdf";
import type { SheetDoc } from "./sheet-page";
import { loadSheetFonts } from "./sheet-fonts";
import { renderSheetDoc } from "./sheet-pdf";

export async function printOrderFormPdf(doc: SheetDoc, tab: Window | null): Promise<void> {
  const fonts = await loadSheetFonts();
  printPdf(renderSheetDoc(doc, fonts), doc.fileName, tab);
}
