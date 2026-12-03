/**
 * The picture files a printout names, read from `public/` for tests (node only — the browser fetches them instead, see
 * `sheet-images.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sheetImageSources, type SheetDoc } from "../sheet-page";
import type { SheetImageFiles } from "../sheet-pdf";

export function sheetImagesFromDisk(doc: SheetDoc): SheetImageFiles {
  const images: SheetImageFiles = {};
  for (const src of sheetImageSources(doc)) {
    images[src] = readFileSync(join(process.cwd(), "public", src)).toString("base64");
  }
  return images;
}
