/**
 * Fetches the four Inter TrueType files the PDF carries — in the browser, only when a PDF is about to be built (never on
 * page load), once. They are same-site files under `/fonts/sheet/`; after the first fetch the browser's own cache and this
 * module's remembered promise make every later print instant.
 */
import { SHEET_FONT_WEIGHTS, sheetFontFileName, type SheetFontFiles } from "./sheet-pdf";
import type { SheetWeight } from "./sheet-page";

let cached: Promise<SheetFontFiles> | null = null;

/** Bytes to base64 in slices, so a 400 KB font never overruns the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const slice = 0x8000;
  for (let i = 0; i < bytes.length; i += slice) {
    binary += String.fromCharCode(...bytes.subarray(i, i + slice));
  }
  return btoa(binary);
}

async function fetchWeight(weight: SheetWeight): Promise<string> {
  const response = await fetch(`/fonts/sheet/${sheetFontFileName(weight)}`);
  if (!response.ok) throw new Error(`font ${weight} answered ${response.status}`);
  return toBase64(new Uint8Array(await response.arrayBuffer()));
}

/** The four fonts as base64, fetched once. A failure says so in plain English (and is forgotten, so the next print tries again). */
export function loadSheetFonts(): Promise<SheetFontFiles> {
  if (cached) return cached;
  const attempt = (async () => {
    try {
      const files = await Promise.all(SHEET_FONT_WEIGHTS.map(fetchWeight));
      const fonts = {} as SheetFontFiles;
      SHEET_FONT_WEIGHTS.forEach((weight, i) => {
        fonts[weight] = files[i];
      });
      return fonts;
    } catch {
      cached = null;
      throw new Error("The order form's printing fonts could not be loaded. Check your connection and try again.");
    }
  })();
  cached = attempt;
  return attempt;
}
