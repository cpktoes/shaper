/**
 * The hard time limit on making a Pro file (Phase 26, code review CR-01): a build runs away from the main program, in a
 * worker of its own, and is stopped when it has run for the limit (`PRO_FILE_BUILD_LIMIT_MS`, 15 seconds).
 *
 * Why. A writer is one unbroken calculation. Run inside the server's main program, a board whose numbers make a writer
 * run for minutes would hold up every other request on that copy of the server until Vercel cut the request off. In a
 * worker, the main program only waits: it keeps answering other shapers, and it can stop the worker, which nothing can
 * do to a calculation running in the main program itself.
 *
 * What a caller gets:
 *
 * - the made file, exactly as the builder returned it (its bytes cross from the worker untouched);
 * - `ProFileBuildStopped` when the limit passed and the worker was stopped;
 * - `ProFileBuildFailed` when the builder threw, or the worker could not start or ended without an answer.
 *
 * Either error carries a short reason made of fixed words or an error's class name, never a board's numbers or name.
 *
 * Pure of the bundler: the worker is handed in as a function that starts one, so this file is tested with small workers
 * written in the test (`build-limit.test.ts`). The real one is started in `lib/pro-files/build-in-worker.ts`.
 */

import type { ProFile, ProFileKind } from "./protocol";
import type { ProFileBuildInput } from "./serve";

/** What the worker is sent: which file, and what to make it from. Plain data, so it can cross to a worker. */
export interface ProFileBuildJob {
  kind: ProFileKind;
  input: ProFileBuildInput;
}

/** What the worker sends back: the file, or the class name of what the builder threw. */
export type ProFileBuildAnswer = { ok: true; file: ProFile } | { ok: false; reason: string };

/** As much of a worker as the limit needs (`Worker` of `node:worker_threads` is one). */
export interface ProFileBuildWorker {
  postMessage(job: ProFileBuildJob): void;
  once(event: "message", listener: (answer: unknown) => void): unknown;
  once(event: "error", listener: (error: unknown) => void): unknown;
  once(event: "exit", listener: (code: number) => void): unknown;
  terminate(): Promise<unknown>;
}

/** The build ran for the whole limit and was stopped. Nothing was made. */
export class ProFileBuildStopped extends Error {
  constructor() {
    super("a Pro file's build was stopped at the time limit");
    this.name = "ProFileBuildStopped";
  }
}

/** The build ended without a file: the builder threw, or the worker could not run. `reason` is safe to log. */
export class ProFileBuildFailed extends Error {
  readonly reason: string;
  constructor(reason: string) {
    super("a Pro file could not be built");
    this.name = "ProFileBuildFailed";
    this.reason = reason;
  }
}

/** A reason as it may be logged: an error's class name and nothing else of it. Letters and digits, at most 40. */
export function buildFailureReason(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  return /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(name) ? name : "unknown";
}

/** True when what the worker sent has a file's four parts, each of its own kind. */
function isProFile(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const file = value as Partial<ProFile>;
  return (
    typeof file.fileName === "string" &&
    typeof file.mime === "string" &&
    file.bytes instanceof Uint8Array &&
    Array.isArray(file.counts) &&
    file.counts.every((count) => typeof count === "number")
  );
}

/**
 * Makes one file in a worker started by `start`, and stops the worker when `limitMs` has passed. The worker is always
 * ended before this returns or throws: a finished one is not kept, and a stopped one cannot go on running.
 */
export function buildWithinLimit(input: {
  start: () => ProFileBuildWorker;
  job: ProFileBuildJob;
  limitMs: number;
}): Promise<ProFile> {
  return new Promise<ProFile>((resolve, reject) => {
    let worker: ProFileBuildWorker;
    try {
      worker = input.start();
    } catch (error) {
      reject(new ProFileBuildFailed(`worker did not start, ${buildFailureReason(error)}`));
      return;
    }

    let settled = false;
    const end = (settle: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Stopping a worker that has already ended is harmless; a failure to stop one is not the caller's to hear.
      void worker.terminate().catch(() => undefined);
      settle();
    };

    const timer = setTimeout(() => end(() => reject(new ProFileBuildStopped())), input.limitMs);

    worker.once("message", (answer) => {
      const read = typeof answer === "object" && answer !== null ? (answer as Partial<{ ok: boolean; file: ProFile; reason: string }>) : null;
      if (read?.ok === true && isProFile(read.file)) {
        const file = read.file as ProFile;
        end(() => resolve(file));
      } else if (read?.ok === false && typeof read.reason === "string") {
        const reason = read.reason;
        end(() => reject(new ProFileBuildFailed(reason)));
      } else {
        end(() => reject(new ProFileBuildFailed("worker sent no file")));
      }
    });
    worker.once("error", (error) => end(() => reject(new ProFileBuildFailed(`worker failed, ${buildFailureReason(error)}`))));
    worker.once("exit", () => end(() => reject(new ProFileBuildFailed("worker ended early"))));

    try {
      worker.postMessage(input.job);
    } catch (error) {
      end(() => reject(new ProFileBuildFailed(`board could not be sent, ${buildFailureReason(error)}`)));
    }
  });
}
