/**
 * The route's builders (Phase 26, code review CR-01): each of the four Pro files, made in a worker of its own and
 * stopped at the time limit.
 *
 * This file is the one place the worker is started. Everything about the limit itself (the timer, stopping the worker,
 * what a caller hears) is in `lib/pro-files/build-limit.ts`, where it is tested; the builders the worker runs are in
 * `lib/pro-files/builders.ts`.
 *
 * The worker's file is named by its own address beside this one, written out in full where the worker is made. That is
 * the form the app's bundler reads: it builds the worker's file, and everything it imports, into the server's own
 * output, on the dev server and in a production build alike, and lists it among the files Vercel ships with the route
 * (`.next/server/app/api/pro-files/route.js.nft.json` names the worker's built file and every piece it loads).
 *
 * The browser suite's dev server is built by webpack, not by the bundler the site ships with, and webpack looks for the
 * worker's built file in the wrong folder unless told where it is: `next.config.ts` holds that one setting, for webpack
 * alone. `e2e/pro-file-route.spec.ts` (dev server) and `e2e/prod/pro-file-route.spec.ts` (production build) both make
 * real files through this worker, so a build that cannot start it fails them.
 *
 * Server only: the route is its one caller.
 */

import { Worker } from "node:worker_threads";
import { buildWithinLimit, type ProFileBuildWorker } from "./build-limit";
import { PRO_FILE_BUILD_LIMIT_MS, PRO_FILE_KINDS, type ProFileKind } from "./protocol";
import type { ProFileBuilder, ProFileBuilders } from "./serve";

/** Starts one worker for one file. */
function startBuildWorker(): ProFileBuildWorker {
  return new Worker(new URL("./build-worker.ts", import.meta.url));
}

function builderFor(kind: ProFileKind): ProFileBuilder {
  return (input) => buildWithinLimit({ start: startBuildWorker, job: { kind, input }, limitMs: PRO_FILE_BUILD_LIMIT_MS });
}

/** The four builders the route hands to the serving code: every kind, each within the time limit. */
export const proFileBuildersInWorker: ProFileBuilders = Object.fromEntries(
  PRO_FILE_KINDS.map((kind) => [kind, builderFor(kind)]),
);
