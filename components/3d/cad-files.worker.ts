/**
 * The background worker that makes a premium shaper's CAD files ahead of the tap (Phase 20, D-19): the 3D page posts
 * `{ id, surface, boardName }` as soon as it has the board's surface, and gets `{ id, result }` back, where `result`
 * carries both files — the STEP solid and the 3D .dxf (`cadFiles`, `lib/export/cad-files.ts`) — in the one message, with
 * their bytes handed over rather than copied. Each file has its own outcome: one that could not be made reads as failed
 * and the other is still delivered (quick 261210-iuj, WR-01). A 12'0" board's two files take about a second and a half on a computer and
 * more on a phone, so the page stays live and each tap only saves bytes already made. It runs only the app's own code on the surface it is given and touches nothing else: no
 * React, no document, nothing leaves the browser. Any throw is answered as a failure of both, so the page is never left waiting.
 *
 * The one component file allowed to import the CAD writers by name (`lib/export/pro-files-source.test.ts`): a free page
 * never creates this worker, so it never loads them (D-15).
 */
import { cadFiles, type CadFiles } from "@/lib/export/cad-files";
import type { BoardSurface } from "@/lib/geometry/board-surface";

/** What the page posts: which build this is, the drawn surface, and the board's name. */
export interface CadFilesRequest {
  id: number;
  surface: BoardSurface;
  boardName: string;
}

/** What the worker answers: the build's id and each file's own outcome — one can fail while the other is made. */
export interface CadFilesReply {
  id: number;
  result: CadFiles;
}

/** The worker's own side of the channel, typed by hand (the project's TypeScript is set for the page, not a worker). */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<CadFilesRequest>) => void) | null;
  postMessage: (message: CadFilesReply, transfer?: Transferable[]) => void;
};

scope.onmessage = (event) => {
  const { id, surface, boardName } = event.data;
  let files: CadFiles;
  try {
    files = cadFiles(surface, boardName);
  } catch (error) {
    console.error("The CAD files could not be made:", error);
    scope.postMessage({ id, result: { step: { ok: false }, dxf: { ok: false } } });
    return;
  }
  const { step, dxf } = files;
  const transfer = [...(step.ok ? [step.file.data.buffer as ArrayBuffer] : []), ...(dxf.ok ? [dxf.file.data.buffer as ArrayBuffer] : [])];
  scope.postMessage({ id, result: files }, transfer);
};
