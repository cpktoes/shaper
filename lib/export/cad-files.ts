/**
 * The CAD files for one board (Phase 20, R3; D-01, D-17, D-19): what a premium shaper saves from the 3D page for a CAD
 * program, made from the drawn surface (`buildBoardSurface`) — the very board the screen shows, the notch, the wings
 * and every BOTTOM cut included, never the `.brd`'s square-tail, no-channels stand-in.
 *
 * - `{stem}.step` — the board as one closed, smooth STEP solid of the bare foam, in millimetres (`writeStep`).
 * - `{stem}-3d.dxf` — the 3D .dxf (D-05, D-06): Phase 16's wireframe exactly as the CNC zip writes it (the outline, the
 *   stringer's deck and bottom lines, every slice — `wireframePolylines`), then every triangle the screen draws as a face on
 *   the `MESH` layer, in millimetres (`writeDxf`). Every triangle, no coarser option (D-20). `-3d` because a bare `.dxf` is
 *   the flat kind a CAD user receives all day, and it keeps the zip's `{stem}-3d.zip` naming.
 *
 * Every file is named from the board's name through `boardFileStem`, the stem Save board as file… and the `.brd` use,
 * plus a fixed suffix, so no file can name a folder or climb out of one (T-16-10). The count each file carries comes back
 * with its bytes, so the 3D page's done line quotes the writer's own figure, never a typed one.
 *
 * Who calls it: the server, and no page. Since Phase 26 (D-01, D-05) `lib/pro-files/cad-files.ts` calls both writers
 * when a shaper presses Export STEP File or Export 3D .dxf File, and the route sends the file back. Until then the 3D
 * page built both ahead in a background Worker (D-19); that Worker and its hook are gone, and
 * `lib/export/pro-files-source.test.ts` holds every file a browser loads away from this one.
 *
 * Pure: no React, browser or database import; nothing here converts a number (D-17).
 */
import { boardSlices, type BoardSurface, type Vec3 } from "../geometry/board-surface";
import { boardFileStem } from "../models/board-file";
import { CNC_LAYERS, wireframePolylines } from "./cnc-files";
import { writeDxf, type DxfFace } from "./dxf";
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

/** The 3D .dxf: its name, its bytes, how many slices its wireframe carries and how many faces its mesh has. */
export interface CadDxfFile {
  name: string;
  data: Uint8Array;
  sliceCount: number;
  faceCount: number;
}

/** The board as its 3D .dxf, `{stem}-3d.dxf`: the wireframe, then one face per triangle of the drawn surface on `MESH`. */
export function cadDxf(surface: BoardSurface, boardName: string): CadDxfFile {
  const p = surface.positions;
  const at = (v: number): Vec3 => [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
  const indices = surface.indices;
  const faces: DxfFace[] = [];
  for (let t = 0; t < indices.length; t += 3)
    faces.push({ layer: CNC_LAYERS.mesh, corners: [at(indices[t]), at(indices[t + 1]), at(indices[t + 2])] });
  return {
    name: `${boardFileStem(boardName)}-3d.dxf`,
    data: new TextEncoder().encode(writeDxf(wireframePolylines(surface), faces)),
    sliceCount: boardSlices(surface).length,
    faceCount: faces.length,
  };
}

/** One of the two files, made or not: a file that could not be made is `{ ok: false }` and never takes the other with it. */
export type CadMade<T> = { ok: true; file: T } | { ok: false };

/** Both CAD files for one board: what the 3D page's Worker makes in one message (D-19), each file with its own outcome. */
export interface CadFiles {
  step: CadMade<CadStepFile>;
  dxf: CadMade<CadDxfFile>;
}

/** Makes one file, answering a throw as `{ ok: false }` (logged, so the console says why). */
function attempt<T>(label: string, make: () => T): CadMade<T> {
  try {
    return { ok: true, file: make() };
  } catch (error) {
    console.error(`The ${label} could not be made:`, error);
    return { ok: false };
  }
}

/**
 * The board's STEP file and its 3D .dxf, built independently (quick 261210-iuj, WR-01): the STEP writer refuses a board
 * whose solid it cannot close, and that refusal must not take away the .dxf, which has nothing to do with it — nor the
 * other way round. `stamp` is the STEP header's time, as `cadStep` takes it.
 */
export function cadFiles(surface: BoardSurface, boardName: string, stamp?: string): CadFiles {
  return {
    step: attempt("STEP file", () => cadStep(surface, boardName, stamp)),
    dxf: attempt("3D .dxf", () => cadDxf(surface, boardName)),
  };
}
