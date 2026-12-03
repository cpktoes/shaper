/**
 * Fetches the picture files a printout draws (an `image` item names one by its address) — in the browser, only when a PDF is about
 * to be built, once each. They are same-site files from `public/`; after the first fetch the browser's own cache and this module's
 * remembered promises make every later print instant. Today only the Rail Band Instructions page draws one (the plan view's
 * outline, `/rail-bands-plan-bg.png`).
 */
import { toBase64 } from "./sheet-fonts";
import { sheetImageSources, type SheetDoc } from "./sheet-page";
import type { SheetImageFiles } from "./sheet-pdf";

const cached = new Map<string, Promise<string>>();

function fetchImage(src: string): Promise<string> {
  const found = cached.get(src);
  if (found) return found;
  const attempt = (async () => {
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`picture ${src} answered ${response.status}`);
      return toBase64(new Uint8Array(await response.arrayBuffer()));
    } catch {
      cached.delete(src);
      throw new Error("The order form's pictures could not be loaded. Check your connection and try again.");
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
