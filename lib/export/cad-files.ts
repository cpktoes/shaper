/**
 * The CAD files for one board (Phase 20, R3; D-01, D-17, D-19): what a premium shaper saves from the 3D page for a CAD
 * program, made from the drawn surface (`buildBoardSurface`) — the very board the screen shows, the notch, the wings
 * and every BOTTOM cut included, never the `.brd`'s square-tail, no-channels stand-in.
 *
 * - `{stem}.step` — the board as one closed, smooth STEP solid of the bare foam, in millimetres (`writeStep`).
 *
 * Every file is named from the board's name through `boardFileStem`, the stem Save board as file… and the `.brd` use,
 * plus a fixed suffix, so no file can name a folder or climb out of one (T-16-10). The count each file carries comes back
 * with its bytes, so the 3D page's done line quotes the writer's own figure, never a typed one.
 *
 * Who calls it (D-19): the 3D page's build-ahead Worker (`components/3d/cad-files.worker.ts`), as soon as a premium
 * page has its surface — or the page itself, through a dynamic import, when a Worker can't be made. The file's content
 * type is the page's business and lives with the one shared download (`components/download.ts`).
 *
 * Pure: no React, browser or database import; nothing here converts a number (D-17).
 */
import type { BoardSurface } from "../geometry/board-surface";
import { boardFileStem } from "../models/board-file";
import { writeStep } from "./step";

/** The STEP file: its name, its bytes, and how many cross-sections the solid passes through. */
export interface CadStepFile {
  name: string;
  data: Uint8Array;
  sectionCount: number;
}

/** The board as its STEP file, `{stem}.step`. `stamp` is the header's time (fixed by default: the same board, the same bytes). */
export function cadStep(surface: BoardSurface, boardName: string, stamp?: string): CadStepFile {
  const step = writeStep(surface, boardName, stamp);
  return {
    name: `${boardFileStem(boardName)}.step`,
    data: new TextEncoder().encode(step.text),
    sectionCount: step.sectionCount,
  };
}
