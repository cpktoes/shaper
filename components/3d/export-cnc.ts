import type { BrdFileWithPreview } from "@/lib/export/brd-preview";
import { download } from "@/components/download";

/**
 * The Board file preview's Save tap (quick 261112-dbi): saves the very bytes the preview was drawn from, inside that
 * tap with nothing awaited — Safari's rule. `sliceCount` is the number of cross-sections the file carries beside the two
 * empty ends.
 *
 * Since Phase 26 (D-03) the file itself is made by the server: Export .brd File asks the route for it, the page unlocks
 * and reads those bytes for the preview (`lib/export/brd-preview.ts`, `lib/export/brd-read-client.ts`), and this saves
 * them. So this file carries no code that writes a board file, and its one import from the preview is a type, which is
 * erased from the page. `lib/export/pro-files-source.test.ts` walks the page's whole import graph and holds it to that.
 *
 * Two page functions that lived here are gone (Phase 26, plan 26-07). `makeBrdExport` made the .brd in the browser; the
 * server's `brdProFile` (`lib/pro-files/brd-file.ts`) makes it now. `exportForCnc` zipped the old DXF, STL and text set;
 * no button had called it since 2026-11-10, and while it stayed the browser carried those writers. The writers
 * themselves and their tests stay in `lib/export/`; if the zip comes back, the server makes it like the rest.
 */
export function saveBrdExport(file: BrdFileWithPreview): { fileName: string; sliceCount: number } {
  download(file.name, file.data, "application/octet-stream");
  return { fileName: file.name, sliceCount: file.sectionCount };
}
