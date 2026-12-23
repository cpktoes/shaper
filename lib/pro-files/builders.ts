/**
 * The four Pro files' builders, by kind (Phase 26, SRV-01): the One Long Sheet, the STEP file, the 3D .dxf and the .brd,
 * each made by its own file under `lib/pro-files/` from a checked board.
 *
 * One list, so the thing that makes a file is the same wherever it runs. On the server it runs away from the main
 * program, in a build of its own that can be stopped (`lib/pro-files/build-worker.ts`); the tests call it directly.
 *
 * A STEP's header carries the time of the request that asked for it (`stepStamp`). Nothing else in any file depends on
 * when it was made.
 *
 * Server only. Everything from `lib/geometry/` is read, never changed (D-15).
 */

import { brdProFile } from "./brd-file";
import { dxfFile, stepFile, stepStamp } from "./cad-files";
import { longSheetFile } from "./long-sheet";
import type { ProFile, ProFileKind } from "./protocol";
import type { ProFileBuildInput } from "./serve";

/** Makes one kind of file from a checked board. Throws when the writer cannot draw the board. */
export function buildProFile(kind: ProFileKind, input: ProFileBuildInput): ProFile {
  switch (kind) {
    case "long-sheet":
      return longSheetFile(input.fields, input.system, input.brandLogo);
    case "step":
      return stepFile(input.fields, stepStamp(input.nowMs));
    case "dxf":
      return dxfFile(input.fields);
    case "brd":
      return brdProFile(input.fields);
  }
}
