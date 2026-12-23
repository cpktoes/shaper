/**
 * A limit on builds that fail (Phase 26, code review CR-01, step 3): a caller whose files keep failing to be made is
 * refused for a while, so that trying costs something. 20 failed builds in an hour, per account, or per connection for a
 * signed-out visitor (`PRO_FILE_FAILED_BUILDS_PER_HOUR`); the next request is refused until the oldest of those is an
 * hour old.
 *
 * What counts as a failed build (`lib/pro-files/serve.ts` is the one place that counts):
 *
 * - a board whose numbers no file can be drawn from (`lib/pro-files/drawable.ts`). The page never sends one, so a
 *   request that carries one was not written by the page;
 * - a build stopped at the 15-second limit (`lib/pro-files/build-limit.ts`);
 * - a build whose writer gave up on the board.
 *
 * What it is not: it is not the 25-an-hour cap (D-08), and it never touches it. A failed file still uses up none of a
 * shaper's 25, and a made file is never counted here. No real board fails 20 times in an hour: the 151 boards the
 * byte-identity tests use are all made, every time.
 *
 * Counted in this server copy's memory, the way a signed-out visitor's files are (`lib/pro-files/visitor-cap.ts`), with
 * the same two limits said in `lib/rate-limit/visitor-window.ts`: each copy of the server counts on its own, and
 * visitors behind one shared address share one count. An account's id or a visitor's address is held in memory for at
 * most an hour after its last failed build, and is never logged, saved or sent to the browser.
 *
 * It fails open, like the cap (D-17): `lib/pro-files/serve.ts` makes the file if this count cannot be read or written.
 */

import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";
import { PRO_FILE_FAILED_BUILDS_PER_HOUR } from "./protocol";

/** What the serving code needs from wherever failed builds are counted. */
export interface ProFileFailedBuilds {
  /** May this caller have one more build started? Records nothing. */
  allowed(who: string, nowMs: number): boolean;
  /** Counts one failed build for this caller. */
  record(who: string, nowMs: number): void;
}

const STORE_KEY = "__shaperProFileFailedBuilds";

/** One hour: the window the failed builds are counted over. */
const WINDOW_MS = 60 * 60 * 1000;

/** Every caller's recent failed builds: one map for the whole server copy, kept across a hot reload on the dev server. */
function failedBuildsStore(): VisitorWindowStore {
  const holder = globalThis as typeof globalThis & { [STORE_KEY]?: VisitorWindowStore };
  holder[STORE_KEY] ??= new Map();
  return holder[STORE_KEY];
}

/** The limit over a store handed in: the tests' way in. */
export function failedBuildsOver(store: VisitorWindowStore): ProFileFailedBuilds {
  return {
    allowed(who, nowMs) {
      return peekVisitorWindow({ store, key: who, nowMs, limit: PRO_FILE_FAILED_BUILDS_PER_HOUR, windowMs: WINDOW_MS }).allowed;
    },
    record(who, nowMs) {
      recordVisitorHit({ store, key: who, nowMs, windowMs: WINDOW_MS });
    },
  };
}

/** The limit the route uses: 20 failed builds an hour per account or connection, in this server copy's memory. */
export const proFileFailedBuilds: ProFileFailedBuilds = {
  allowed: (who, nowMs) => failedBuildsOver(failedBuildsStore()).allowed(who, nowMs),
  record: (who, nowMs) => failedBuildsOver(failedBuildsStore()).record(who, nowMs),
};
