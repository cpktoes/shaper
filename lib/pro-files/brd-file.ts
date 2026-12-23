/**
 * The .brd export, made on the server (Phase 26, SRV-01, D-03, D-05): the AkuShaper board file the 3D page's Export
 * .brd File used to make in the browser, built from the board's settings alone.
 *
 * It is the file the page made, step for step:
 *
 * - The bottom the file is written from is the board's bottom before the channels are cut (`brdFileBottom`): every
 *   concave, vee and belly kept, the channels left out, because neither AkuShaper nor Shape3D draws a straight,
 *   sharp-walled channel well. A board with no channels is written from its own surface. A board with channels has its
 *   surface built a second time from that channel-less bottom, on the same outline, side profile and rails.
 * - The file's cross-sections stand where that bottom changes (`brdBottomStations`).
 * - The fins are FINS' own placement and the board's fin system (`brdFinFields`); a quad writes none yet.
 * - A swallow is written as a square tail at the width of its points, by the writer itself.
 *
 * The writer is the one the browser used (`brdFile` in `lib/export/brd.ts`, which stays as it is). The file is named
 * `<board name>.brd`, and its one count is the number of cross-sections it carries beside its two empty ends: the
 * figure the page quotes when the save is done.
 *
 * What is NOT made here: the Board file preview's drawing and the notes under the button. The page draws the preview
 * from these bytes and works the notes out from its own board (`lib/export/brd-notes.ts`).
 *
 * `lib/pro-files/bytes-identity.test.ts` holds this file to the browser's: for every recorded board it hashes to the
 * digest of the page's own export (`scripts/extract-phase26-file-digests.ts`).
 *
 * Server only: the route is its one caller. Everything from `lib/geometry/` is read, never changed (D-15).
 */

import { brdFile } from "@/lib/export/brd";
import { brdBottomStations, brdFileBottom } from "@/lib/export/brd-notes";
import { designSurface } from "@/lib/export/design-surface";
import { buildBoardSurface } from "@/lib/geometry/board-surface";
import { DEFAULT_BOTTOM, resolveBottom } from "@/lib/geometry/bottom";
import { brdFinFields } from "@/lib/geometry/brd-fins";
import { designCrossSectionInput } from "@/lib/geometry/design";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { ProFile } from "./protocol";

/** A board file's content type: plain bytes, as the page's own save named them. */
export const BRD_MIME = "application/octet-stream";

/** The board's .brd: channels left out, fins written, a swallow written square. */
export function brdProFile(fields: DesignSnapshotFields): ProFile {
  const built = designSurface(fields);
  const bottom = fields.bottom ?? DEFAULT_BOTTOM;

  // The bottom the file is written from. The very same object comes back for a board without channels.
  const fileBottom = brdFileBottom(bottom, built.board);
  let surface = built.surface;
  if (fileBottom !== bottom) {
    surface = buildBoardSurface({
      sections: designCrossSectionInput(built.geometry, built.profile, built.rails, fields.outline.length, {
        bottom: fileBottom,
        board: built.board,
      }),
      geometry: built.geometry,
      rockerAt: built.profile.rockerAt,
    });
  }

  const file = brdFile(surface, fields.boardName, {
    bottomStations: brdBottomStations(resolveBottom(fileBottom, built.board)),
    fins: brdFinFields(built.placement, fields.finSystem),
  });
  return { fileName: file.name, mime: BRD_MIME, bytes: file.data, counts: [file.sectionCount] };
}
