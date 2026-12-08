/**
 * Fetches the picture files a printout draws (an `image` item names one by its address) — in the browser, only when a PDF is about
 * to be built, once each. They are same-site files from `public/`; after the first fetch the browser's own cache and this module's
 * remembered promises make every later print instant. The Rail Band Instructions page draws one (the plan view's outline,
 * `/rail-bands-plan-bg.png`), and a premium shaper's page 1 draws their logo, which is already inline as a PNG data URL: it
 * is read straight from its address, never fetched and never remembered here (so a replaced logo is not kept for the tab's
 * life).
 */
import { toBase64 } from "./sheet-fonts";
import { sheetImageSources, type SheetDoc } from "./sheet-page";
import { SHEET_PICTURES_FAILED, type SheetImageFiles } from "./sheet-pdf";

const cached = new Map<string, Promise<string>>();

function fetchImage(src: string): Promise<string> {
  if (src.startsWith("data:")) {
    const comma = src.indexOf(",");
    return comma < 0 ? Promise.reject(new Error(SHEET_PICTURES_FAILED)) : Promise.resolve(src.slice(comma + 1));
  }
  const found = cached.get(src);
  if (found) return found;
  const attempt = (async () => {
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`picture ${src} answered ${response.status}`);
      return toBase64(new Uint8Array(await response.arrayBuffer()));
    } catch {
      cached.delete(src);
      throw new Error(SHEET_PICTURES_FAILED);
    }
  })();
  cached.set(src, attempt);
  return attempt;
}

/** The picture files the printout needs, as base64 by address, fetched once. A failure says so in plain English (and is forgotten, so the next print tries again). */
export async function loadSheetImages(doc: SheetDoc): Promise<SheetImageFiles> {
  const sources = sheetImageSources(doc);
  const files = await Promise.all(sources.map(fetchImage));
  const images: SheetImageFiles = {};
  sources.forEach((src, i) => {
    images[src] = files[i];
  });
  return images;
}
