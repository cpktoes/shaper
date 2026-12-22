"use client";

/**
 * The premium CAD files, made ahead of the tap (Phase 20, D-19): as soon as a premium 3D page has its board's surface,
 * a module worker (`cad-files.worker.ts`) writes both files in the background — the STEP solid and the 3D .dxf, in one
 * message — and the page holds the bytes so each button's tap only hands its file to the one shared download —
 * synchronous, instant, inside the gesture Safari needs. A 12'0" board's two files are about 20 MB and 24 MB and take
 * about a second and a half on a computer, longer on a phone; while they are made both buttons read `Preparing…`.
 *
 * Keyed on the surface and the board's name: when either changes the old worker is ended and a new one started, and an
 * answer that comes back for an older board is dropped by its id. Only where a worker cannot be made at all does the
 * same work run on the page, after a frame has painted `Preparing…`, with the writers fetched by a dynamic import and
 * kept. A worker that starts and then fails (an error, a reply that cannot be read, both files failed) reads as failed,
 * and the shaper's next tap tries again with a fresh worker: the page's own thread never rebuilds both 40 MB files
 * unasked (the Phase 20 code review, WR-04).
 *
 * A free page's file (D-15): it names the writers only as types and through `import()`, and it starts nothing unless
 * `enabled` — the tier's answer for both CAD files (`useEntitlements().has("step-export")` and `"dxf-export"`, the
 * server's hand-off) — is true, so a free page never loads them
 * (`lib/export/pro-files-source.test.ts`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CadDxfFile, CadMade, CadStepFile } from "@/lib/export/cad-files";
import type { BoardSurface } from "@/lib/geometry/board-surface";
import type { CadFilesReply, CadFilesRequest } from "./cad-files.worker";

/**
 * Where the files stand: not wanted (a free page, or no board), being made, answered, or failed as a whole (the worker
 * itself broke). An answered build carries each file's own outcome — one can be ready to save while the other failed
 * (quick 261210-iuj, WR-01).
 */
export type CadFilesState =
  | { kind: "off" }
  | { kind: "preparing" }
  | { kind: "ready"; step: CadMade<CadStepFile>; dxf: CadMade<CadDxfFile> }
  | { kind: "failed" };

/** The writers' module, as the page's fallback fetches it. */
type CadFilesModule = typeof import("@/lib/export/cad-files");

/** Resolves once the browser has painted (two frames), or after a quarter second where frames don't run (a hidden tab). */
function afterPaint(): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, 250);
    window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => {
        window.clearTimeout(timer);
        resolve();
      }),
    );
  });
}

/** One build: the surface and name it is for, and which try this is (a retry is a new build of the same board). */
interface CadBuild {
  surface: BoardSurface;
  boardName: string;
  attempt: number;
}

export function useCadFiles(
  surface: BoardSurface | null,
  boardName: string,
  enabled: boolean,
): { state: CadFilesState; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const build = useMemo<CadBuild | null>(
    () => (enabled && surface ? { surface, boardName, attempt } : null),
    [enabled, surface, boardName, attempt],
  );
  // The last answer, and the build it answers: an answer for any other build reads as still being made.
  const [answer, setAnswer] = useState<{ build: CadBuild; state: CadFilesState } | null>(null);
  const idRef = useRef(0);
  const moduleRef = useRef<CadFilesModule | null>(null);

  useEffect(() => {
    if (!build) return;
    const id = ++idRef.current;
    const current = () => id === idRef.current;
    const finish = (state: CadFilesState) => {
      if (current()) setAnswer({ build, state });
    };

    /** The same work on the page itself: only where no worker can be made at all. */
    const onPage = async () => {
      await afterPaint();
      if (!current()) return;
      try {
        const writers = moduleRef.current ?? (await import("@/lib/export/cad-files"));
        moduleRef.current = writers;
        if (!current()) return;
        const { step, dxf } = writers.cadFiles(build.surface, build.boardName);
        if (!step.ok && !dxf.ok) finish({ kind: "failed" });
        else finish({ kind: "ready", step, dxf });
      } catch (error) {
        console.error("The CAD files could not be made:", error);
        finish({ kind: "failed" });
      }
    };

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL("./cad-files.worker.ts", import.meta.url), { type: "module" });
    } catch {
      worker = null;
    }
    if (!worker) {
      void onPage();
      return () => {
        idRef.current += 1;
      };
    }
    const release = () => {
      worker?.terminate();
      worker = null;
    };
    worker.onmessage = (event: MessageEvent<CadFilesReply>) => {
      if (event.data.id !== id) return;
      release();
      const { result } = event.data;
      if (!result.step.ok && !result.dxf.ok) {
        console.error("The CAD files could not be made in the background worker.");
        finish({ kind: "failed" });
      } else finish({ kind: "ready", step: result.step, dxf: result.dxf });
    };
    // A worker that fails once it is running reads as failed — the existing failed line, and the next tap retries.
    worker.onerror = (event) => {
      event.preventDefault();
      release();
      console.error("The CAD files could not be made: the background worker failed.");
      finish({ kind: "failed" });
    };
    // A reply that cannot be read is the same, so the page is never left waiting.
    worker.onmessageerror = () => {
      release();
      console.error("The CAD files could not be made: the background worker's reply could not be read.");
      finish({ kind: "failed" });
    };
    try {
      const request: CadFilesRequest = { id, surface: build.surface, boardName: build.boardName };
      worker.postMessage(request);
    } catch {
      release();
      console.error("The CAD files could not be made: the board could not be sent to the background worker.");
      finish({ kind: "failed" });
    }
    return () => {
      idRef.current += 1;
      release();
    };
  }, [build]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const state: CadFilesState = !build ? { kind: "off" } : answer?.build === build ? answer.state : { kind: "preparing" };
  return { state, retry };
}
