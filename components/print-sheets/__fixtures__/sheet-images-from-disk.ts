/**
 * The picture files a printout names, read from `public/` for tests (node only — the browser fetches them instead, see
 * `sheet-images.ts`). A shaper's logo is already inline as a data URL, so its base64 is read straight from the address.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sheetImageSources, type SheetDoc } from "../sheet-page";
import type { SheetImageFiles } from "../sheet-pdf";

export function sheetImagesFromDisk(doc: SheetDoc): SheetImageFiles {
  const images: SheetImageFiles = {};
  for (const src of sheetImageSources(doc)) {
    images[src] = src.startsWith("data:")
      ? src.slice(src.indexOf(",") + 1)
      : readFileSync(join(process.cwd(), "public", src)).toString("base64");
  }
  return images;
}
