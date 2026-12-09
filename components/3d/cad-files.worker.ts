/**
 * The background worker that makes a premium shaper's CAD files ahead of the tap (Phase 20, D-19): the 3D page posts
 * `{ id, surface, boardName }` as soon as it has the board's surface, and gets `{ id, result }` back, where `result`
 * carries both files — the STEP solid and the 3D .dxf (`cadFiles`, `lib/export/cad-files.ts`) — in the one message, with
 * their bytes handed over rather than copied. A 12'0" board's two files take about a second and a half on a computer and
 * more on a phone, so the page stays live and each tap only saves bytes already made. It runs only the app's own code on the surface it is given and touches nothing else: no
 * React, no document, nothing leaves the browser. Any throw is answered as a failure, so the page is never left waiting.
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

/** What the worker answers: the build's id and its files, or that it could not make them. */
export interface CadFilesReply {
  id: number;
  result: ({ ok: true } & CadFiles) | { ok: false };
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
    scope.postMessage({ id, result: { ok: false } });
    return;
  }
  const { step, dxf } = files;
  scope.postMessage({ id, result: { ok: true, step, dxf } }, [step.data.buffer as ArrayBuffer, dxf.data.buffer as ArrayBuffer]);
};
