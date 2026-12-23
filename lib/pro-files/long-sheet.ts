/**
 * The One Long Sheet, made on the server (Phase 26, D-02, D-05, D-06): the same PDF TEMPLATE's Download PDF used to
 * draw in the browser, built from the board's settings alone.
 *
 * It draws with the very builder the browser used (`components/template/build-long-sheet-pdf.ts`, which stays where it
 * is: a plain module with no screen in it), and works the builder's inputs out from the board's settings the way the
 * print window worked them out from the open board:
 *
 * - the outline, the wings as placed, and every station mark, from the board's own outline;
 * - each wing's printed figures, measured from the fins as FINS places them;
 * - the name block's numbers, from the one summary every rack card and screen quotes (`summarizeDesign`), plus the
 *   outline's two 12-inch widths and its wide-point offset.
 *
 * The logo is handed in by the caller, who read it on the server from the shaper's own brand. Nothing the page sends can
 * put a logo on the sheet (D-06).
 *
 * `lib/pro-files/long-sheet.test.ts` holds this file to the browser's own sheet: for 151 boards the PDF made here
 * equals, byte for byte apart from its date and id, the one the browser's way made
 * (`scripts/extract-phase26-file-digests.ts`).
 *
 * Everything from `lib/geometry/` is read, never changed (D-15).
 */

import { PDF_MIME } from "@/components/download";
import { buildLongSheetPdf, longSheetFileName } from "@/components/template/build-long-sheet-pdf";
import type { BrandLogo } from "@/lib/brand-preference";
import { designFinPlacement, summarizeDesign } from "@/lib/geometry/design";
import { buildOutline } from "@/lib/geometry/outline";
import { computeTemplateMarks } from "@/lib/geometry/template";
import type { UnitsSystem } from "@/lib/geometry/units";
import { wingFigures } from "@/lib/geometry/wing-figures";
import { wingFinEdges } from "@/lib/geometry/wing-lock";
import { placedWings } from "@/lib/geometry/wings";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { ProFile } from "./protocol";

export type { ProFile } from "./protocol";

/**
 * The long sheet of a board, in the system the shaper is looking at, with their paper logo in the Shaper Assistant
 * mark's place when they have one (`null` prints our wordmark). Named `<board name>-long-sheet.pdf`; it has no counts.
 */
export function longSheetFile(fields: DesignSnapshotFields, system: UnitsSystem, brandLogo: BrandLogo | null): ProFile {
  const geometry = buildOutline(fields.outline);
  const placed = placedWings(fields.outline.wings ?? [], geometry);
  const marks = computeTemplateMarks(geometry, placed);
  const wings = wingFigures(placed, wingFinEdges(designFinPlacement(fields).marks), system);
  const summary = summarizeDesign(fields);

  const doc = buildLongSheetPdf({
    geometry,
    marks,
    boardName: fields.boardName,
    system,
    dims: {
      length: summary.length,
      widePointWidth: summary.widePointWidth,
      centerThickness: summary.centerThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: fields.outline.widePointOffset,
      volumeLitres: summary.volumeLitres,
      wings,
    },
    brandLogo,
  });
  const fileName = longSheetFileName(fields.boardName);
  // The PDF's own title is the file's name, as every printout's is.
  doc.setDocumentProperties({ title: fileName.replace(/\.pdf$/i, "") });
  return { fileName, mime: PDF_MIME, bytes: new Uint8Array(doc.output("arraybuffer")), counts: [] };
}
