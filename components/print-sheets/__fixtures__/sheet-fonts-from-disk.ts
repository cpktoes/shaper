/**
 * The four Inter TrueType files read from `public/fonts/sheet/`, for tests (node only — the browser fetches them instead,
 * see `sheet-fonts.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SHEET_FONT_WEIGHTS, sheetFontFileName, type SheetFontFiles } from "../sheet-pdf";

const FONT_DIR = join(process.cwd(), "public", "fonts", "sheet");

export function sheetFontsFromDisk(): SheetFontFiles {
  const fonts = {} as SheetFontFiles;
  for (const weight of SHEET_FONT_WEIGHTS) {
    fonts[weight] = readFileSync(join(FONT_DIR, sheetFontFileName(weight))).toString("base64");
  }
  return fonts;
}
