import { Worker } from "node:worker_threads";
import { describe, expect, it } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import type { Mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import {
  buildFailureReason,
  buildWithinLimit,
  ProFileBuildFailed,
  ProFileBuildStopped,
  type ProFileBuildJob,
  type ProFileBuildWorker,
} from "./build-limit";
import { buildProFile } from "./builders";
import { isDrawableBoard } from "./drawable";
import { PRO_FILE_BUILD_LIMIT_MS, PRO_FILE_TIMEOUT_MS } from "./protocol";

/**
 * The hard time limit on a build (Phase 26, code review CR-01, step 2). Two kinds of worker are used:
 *
 * - small ones written here as a line of JavaScript, to show each way a build can end (a file, a thrown error, a worker
 *   that fails or ends early, one that never finishes) and that the main program is free while one runs;
 * - the real one (`lib/pro-files/build-worker.ts`, loaded through `tsx` because a test has no bundler), handed the
 *   reviewer's own board: a Width of 1e20, which the .brd writer runs on for minutes. It is stopped at the limit.
 */

/** A real board, as the page sends it. */
function board(name = "Shortboard"): DesignSnapshotFields {
  return {
    ...presetDesignFields(BOARD_PRESETS[0]),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: name,
    finSystem: "fcs2",
  };
}

const job = (fields: DesignSnapshotFields = board()): ProFileBuildJob => ({
  kind: "brd",
  input: { fields, system: "imperial", brandLogo: null, nowMs: Date.UTC(2026, 11, 23, 10, 9, 34) },
});

/** A worker made of one line of JavaScript. `port` is the worker's own line to the main program. */
const lineWorker = (body: string) => () =>
  new Worker(`const port = require("node:worker_threads").parentPort; ${body}`, { eval: true });

/** The real worker's file, run as TypeScript the way the repository's scripts are. */
const realWorker = () => new Worker(new URL("./build-worker.ts", import.meta.url), { execArgv: ["--import", "tsx"] });

describe("the limit's own number", () => {
  it("is 15 seconds, and well inside the page's own wait, so the page always hears the answer", () => {
    expect(PRO_FILE_BUILD_LIMIT_MS).toBe(15_000);
    expect(PRO_FILE_BUILD_LIMIT_MS).toBeLessThan(PRO_FILE_TIMEOUT_MS / 2);
  });
});

describe("a build in a worker, with a small worker written here", () => {
  it("hands back the file the worker sent, byte for byte", async () => {
    const start = lineWorker(
      `port.once("message", (job) => port.postMessage({ ok: true, file: { fileName: job.kind + ".bin", mime: "application/octet-stream", bytes: Uint8Array.from([0, 1, 2, 253, 254, 255]), counts: [3] } }));`,
    );
    const file = await buildWithinLimit({ start, job: job(), limitMs: 5_000 });
    expect(file.fileName).toBe("brd.bin");
    expect(file.bytes).toBeInstanceOf(Uint8Array);
    expect([...file.bytes]).toEqual([0, 1, 2, 253, 254, 255]);
    expect(file.counts).toEqual([3]);
  });

  it("a build that never finishes is stopped at the limit, and the main program stayed free the whole time", async () => {
    let ended = false;
    const start = () => {
      const worker = lineWorker(`port.once("message", () => { for (;;) {} });`)();
      worker.once("exit", () => {
        ended = true;
      });
      return worker;
    };
    // The main program's own clock, ticking while the worker spins: it could not tick if the build ran in this thread.
    let ticks = 0;
    const ticking = setInterval(() => ticks++, 10);
    const began = Date.now();
    const outcome = await buildWithinLimit({ start, job: job(), limitMs: 400 }).then(
      () => "made",
      (error: unknown) => error,
    );
    const took = Date.now() - began;
    clearInterval(ticking);

    expect(outcome).toBeInstanceOf(ProFileBuildStopped);
    expect(took).toBeGreaterThanOrEqual(390);
    expect(took).toBeLessThan(5_000);
    // About 40 ticks in 400 ms on a quiet machine; a main program held by the build would tick once at most.
    expect(ticks).toBeGreaterThanOrEqual(5);
    // The worker itself is gone, not left spinning.
    await expect.poll(() => ended, { timeout: 5_000 }).toBe(true);
  });

  it("a builder that threw is a failure that carries the error's class name and nothing else", async () => {
    const start = lineWorker(`port.once("message", () => port.postMessage({ ok: false, reason: "RangeError" }));`);
    const outcome = await buildWithinLimit({ start, job: job(), limitMs: 5_000 }).catch((error: unknown) => error);
    expect(outcome).toBeInstanceOf(ProFileBuildFailed);
    expect((outcome as ProFileBuildFailed).reason).toBe("RangeError");
  });

  it("a worker that fails on its own, ends early, or sends something that is no file is a failure, never a file", async () => {
    const threw = await buildWithinLimit({ start: lineWorker(`throw new TypeError("no");`), job: job(), limitMs: 5_000 }).catch((e: unknown) => e);
    expect(threw).toBeInstanceOf(ProFileBuildFailed);
    expect((threw as ProFileBuildFailed).reason).toBe("worker failed, TypeError");

    const left = await buildWithinLimit({ start: lineWorker(`port.once("message", () => process.exit(0));`), job: job(), limitMs: 5_000 }).catch((e: unknown) => e);
    expect(left).toBeInstanceOf(ProFileBuildFailed);
    expect((left as ProFileBuildFailed).reason).toBe("worker ended early");

    for (const sent of [`null`, `"ok"`, `{ ok: true }`, `{ ok: true, file: { fileName: "x", mime: "y", bytes: [1, 2], counts: [] } }`]) {
      const start = lineWorker(`port.once("message", () => port.postMessage(${sent}));`);
      const outcome = await buildWithinLimit({ start, job: job(), limitMs: 5_000 }).catch((e: unknown) => e);
      expect(outcome, sent).toBeInstanceOf(ProFileBuildFailed);
      expect((outcome as ProFileBuildFailed).reason, sent).toBe("worker sent no file");
    }
  });

  it("a worker that cannot be started is a failure too", async () => {
    const start = (): ProFileBuildWorker => {
      throw new Error("no worker");
    };
    const outcome = await buildWithinLimit({ start, job: job(), limitMs: 5_000 }).catch((e: unknown) => e);
    expect(outcome).toBeInstanceOf(ProFileBuildFailed);
    expect((outcome as ProFileBuildFailed).reason).toBe("worker did not start, Error");
  });

  it("a reason is an error's class name only: no message, and nothing that is not a plain name", () => {
    expect(buildFailureReason(new RangeError("Width 1e20 of board Secret Fish"))).toBe("RangeError");
    expect(buildFailureReason("a string")).toBe("unknown");
    const odd = new Error("x");
    odd.name = "user_123 <script>";
    expect(buildFailureReason(odd)).toBe("unknown");
  });
});

describe("the real worker, with the real writers", () => {
  it("makes a real board's .brd with the very bytes the builder makes in this thread", async () => {
    const own = buildProFile("brd", job().input);
    const file = await buildWithinLimit({ start: realWorker, job: job(), limitMs: 30_000 });
    expect(file.fileName).toBe(own.fileName);
    expect(file.mime).toBe(own.mime);
    expect(file.counts).toEqual(own.counts);
    expect(file.bytes.byteLength).toBe(own.bytes.byteLength);
    expect(Buffer.from(file.bytes).equals(Buffer.from(own.bytes))).toBe(true);
  }, 40_000);

  it("the reviewer's board (a Width of 1e20, which the .brd writer runs on for minutes) is stopped at the limit", async () => {
    const fields = board();
    const endless: DesignSnapshotFields = { ...fields, outline: { ...fields.outline, widePointWidth: 1e20 as Mm } };
    // The route refuses this board before any build (`drawable.ts`); it is handed straight to the worker here.
    expect(isDrawableBoard(endless)).toBe(false);

    let ticks = 0;
    const ticking = setInterval(() => ticks++, 25);
    const began = Date.now();
    const outcome = await buildWithinLimit({ start: realWorker, job: job(endless), limitMs: 5_000 }).then(
      () => "made",
      (error: unknown) => error,
    );
    const took = Date.now() - began;
    clearInterval(ticking);

    expect(outcome).toBeInstanceOf(ProFileBuildStopped);
    expect(took).toBeGreaterThanOrEqual(4_990);
    expect(took).toBeLessThan(12_000);
    // About 200 ticks in five seconds on a quiet machine; a main program held by the build would tick once at most.
    expect(ticks).toBeGreaterThan(40);
  }, 30_000);
});
