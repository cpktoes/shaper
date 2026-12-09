/**
 * The background worker that makes a premium shaper's CAD files ahead of the tap (Phase 20, D-19): the 3D page posts
 * `{ id, surface, boardName }` as soon as it has the board's surface, and gets `{ id, result }` back, where `result`
 * carries the STEP file (`cadStep`, `lib/export/cad-files.ts`) with its bytes handed over rather than copied. A 12'0"
 * board's solid takes about half a second on a computer and more on a phone, so the page stays live and the tap only
 * saves bytes already made. It runs only the app's own code on the surface it is given and touches nothing else: no
 * React, no document, nothing leaves the browser. Any throw is answered as a failure, so the page is never left waiting.
 *
 * The one component file allowed to import the CAD writers by name (`lib/export/pro-files-source.test.ts`): a free page
 * never creates this worker, so it never loads them (D-15).
 */
import { cadStep, type CadStepFile } from "@/lib/export/cad-files";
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
  result: { ok: true; step: CadStepFile } | { ok: false };
}

/** The worker's own side of the channel, typed by hand (the project's TypeScript is set for the page, not a worker). */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<CadFilesRequest>) => void) | null;
  postMessage: (message: CadFilesReply, transfer?: Transferable[]) => void;
};

scope.onmessage = (event) => {
  const { id, surface, boardName } = event.data;
  let step: CadStepFile;
  try {
    step = cadStep(surface, boardName);
  } catch (error) {
    console.error("The CAD files could not be made:", error);
    scope.postMessage({ id, result: { ok: false } });
    return;
  }
  scope.postMessage({ id, result: { ok: true, step } }, [step.data.buffer as ArrayBuffer]);
};
