/**
 * The worker a Pro file is made in (Phase 26, code review CR-01): a small program of its own, started for one file by
 * `lib/pro-files/build-in-worker.ts` and ended as soon as it has answered, or stopped at the time limit
 * (`lib/pro-files/build-limit.ts`).
 *
 * It waits for one job (which file, and the checked board), makes the file with the very builders the tests hold to the
 * browser's bytes (`buildProFile`), and sends back the file or, when the builder threw, the class name of what it threw.
 * Nothing else leaves it: no message of an error, no stack, nothing of the board.
 *
 * It decides nothing about who may have a file. By the time a job is sent here the tier, the cap and the board have all
 * been checked (`lib/pro-files/serve.ts`).
 *
 * Server only. Not a browser worker: no page loads this file, and its name deliberately does not end `.worker.ts`, the
 * ending the browser's own workers carry.
 */

import { parentPort } from "node:worker_threads";
import { buildFailureReason, type ProFileBuildAnswer, type ProFileBuildJob } from "./build-limit";
import { buildProFile } from "./builders";

parentPort?.once("message", (job: ProFileBuildJob) => {
  let answer: ProFileBuildAnswer;
  try {
    answer = { ok: true, file: buildProFile(job.kind, job.input) };
  } catch (error) {
    answer = { ok: false, reason: buildFailureReason(error) };
  }
  parentPort?.postMessage(answer);
});
