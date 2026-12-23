/**
 * The 25-an-hour rule for Pro files (Phase 26, D-08, D-16, D-17): a shaper may have 25 files made in any one hour, and
 * the 26th is told how many minutes to wait. The number is the founder's own.
 *
 * - **Only a made file counts.** The server first asks whether one more is allowed (`checkProFileCap`), makes the file,
 *   and only then counts it (`recordProFile`). A refusal, a failure or a hit on the limit uses nothing up.
 * - **Signed in: counted in the database**, one row per made file (`pro_file_events`, through the store handed in), so
 *   the count is the same on every copy of the server. Signed out: counted per connection in memory
 *   (`lib/pro-files/visitor-cap.ts`).
 * - **If the count cannot be read, the file is made anyway** (the founder's ruling D-17). The limit protects the server
 *   from abuse; it does not decide who may have a file. That decision, the tier, still refuses when it cannot be read.
 *   A count that cannot be written after the file exists still hands the file over.
 *
 * One file past 25 can slip through, and that is accepted. The check and the count are two separate statements with the
 * file made in between, because a file must not be counted before it exists. So when two requests for the same account
 * arrive at once on two copies of the server, both can read 24 and both can be made. `lib/pro-files/serve.ts` lets one
 * account have only one file in the making per server copy, which keeps the slip to at most one file per copy.
 *
 * Pure: the store, and the log, are handed in, so the rule is tested with a pretend store and no database.
 */

import { PRO_FILE_CAP_PER_HOUR, type ProFileKind } from "./protocol";

/** What the cap needs from wherever a signed-in shaper's files are counted. */
export interface ProFileCapStore {
  /**
   * How many files this account had made in the last hour and, when that is 25 or more, the whole minutes until one
   * more is allowed, worked out on the store's own clock.
   */
  read(userId: string): Promise<{ used: number; waitMinutes: number | null }>;
  /** Counts one made file for this account. */
  record(userId: string, kind: ProFileKind): Promise<void>;
}

/** May one more file be made? When not, the wait in whole minutes, from 1 to 60. */
export type ProFileCapAnswer = { allowed: true } | { allowed: false; minutes: number };

/** A signed-out visitor's cap, per connection (`lib/pro-files/visitor-cap.ts`): the same question and the same count. */
export interface ProFileVisitorCap {
  /** The visitor, from the request's own address headers. Never logged, saved or sent back. */
  key(headers: Headers): string;
  /** Asks whether this visitor may have one more. Records nothing. */
  peek(key: string, nowMs: number): ProFileCapAnswer;
  /** Counts one made file for this visitor. */
  record(key: string, nowMs: number): void;
}

/** One log line, with a level. The cap's lines are fixed words: never an account's id, never an error. */
export type ProFileLog = (level: "warn" | "error", line: string) => void;

/** The line logged when the count could not be read. The file is made anyway (D-17). */
export const CAP_READ_FAILED_LINE = "Shaper: the Pro files count could not be read; the file is made anyway";
/** The line logged when a made file could not be counted. The file is handed over anyway. */
export const CAP_WRITE_FAILED_LINE = "Shaper: a made Pro file could not be counted; the file is handed over anyway";

const MINUTE_MS = 60_000;

/** A wait as the shaper is told it: whole minutes, rounded up, never under 1 and never over 60. */
function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 60;
  return Math.min(60, Math.max(1, Math.ceil(minutes)));
}

/**
 * The wait from now until `freesAtMs`, in whole minutes, rounded up: one second is 1 minute, 61 seconds is 2. Never
 * under 1, even for a time already past, and never over 60, because nothing counts for longer than an hour.
 */
export function waitMinutes(freesAtMs: number, nowMs: number): number {
  return clampMinutes((freesAtMs - nowMs) / MINUTE_MS);
}

/**
 * Asks whether this account may have one more file made. Fewer than 25 in the last hour: yes. 25 or more: no, with the
 * store's own wait. A store that cannot be read: yes (D-17), and one fixed line is logged.
 */
export async function checkProFileCap(input: {
  store: ProFileCapStore;
  userId: string;
  log: ProFileLog;
}): Promise<ProFileCapAnswer> {
  let count: { used: number; waitMinutes: number | null };
  try {
    count = await input.store.read(input.userId);
  } catch {
    // Never the id and never the caught error: a database's own message can carry the account's id.
    input.log("warn", CAP_READ_FAILED_LINE);
    return { allowed: true };
  }
  if (count.used < PRO_FILE_CAP_PER_HOUR) return { allowed: true };
  return { allowed: false, minutes: clampMinutes(count.waitMinutes ?? 60) };
}

/** Counts one made file for this account. A count that cannot be written is logged in one fixed line and never throws. */
export async function recordProFile(input: {
  store: ProFileCapStore;
  userId: string;
  kind: ProFileKind;
  log: ProFileLog;
}): Promise<void> {
  try {
    await input.store.record(input.userId, input.kind);
  } catch {
    input.log("warn", CAP_WRITE_FAILED_LINE);
  }
}
