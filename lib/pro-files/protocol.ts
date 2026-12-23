/**
 * The words the page and the server share about a Pro file (Phase 26, SRV-01): the STEP file, the 3D .dxf, the One Long
 * Sheet and the .brd export, each made by the server and handed only to a shaper whose tier includes it.
 *
 * Both sides read this one file, so they can never disagree about the route's address, the four things a tap sends, how
 * the answer is told back to the page, or what the saved file is called.
 *
 * How a tap learns its answer. The page posts a form into a hidden frame, so it never sees the answer's status or body.
 * The server therefore sets one short-lived cookie named after the tap's own token, and the page reads it:
 *
 * - `ok`, `ok:<n>` or `ok:<n>:<n>`: the file was made and is on its way. The numbers are the writer's own counts (a
 *   STEP's cross-sections; a .dxf's slices, then its faces), for the line the page shows when the save is done.
 * - `err:<code>`: nothing was made, and why. `err:cap:<minutes>` also says how long to wait.
 *
 * The cookie carries a code or counts and nothing else: never the account, never the board.
 *
 * Pure and safe for the browser: it imports the tier table's types and the one file-name rule, and nothing that reaches
 * a database, Clerk or a builder.
 */

import type { FeatureId } from "@/lib/entitlements/tier-table";
import type { UnitsSystem } from "@/lib/geometry/units";
import { boardFileStem } from "@/lib/models/board-file";

/** The one address every Pro file is asked for at. POST only. */
export const PRO_FILE_ROUTE = "/api/pro-files";

/** The four files the server makes. Anything else is refused. */
export const PRO_FILE_KINDS = ["step", "dxf", "long-sheet", "brd"] as const;

export type ProFileKind = (typeof PRO_FILE_KINDS)[number];

/** The tier feature each file needs. The route asks the one reader for exactly this, and for nothing else. */
export const PRO_FILE_FEATURE: Record<ProFileKind, FeatureId> = {
  step: "step-export",
  dxf: "dxf-export",
  "long-sheet": "long-sheet",
  brd: "brd-export",
};

/** The two systems a file can be written in: what the shaper is looking at when they tap. */
export const PRO_FILE_SYSTEMS = ["imperial", "metric"] as const satisfies readonly UnitsSystem[];

/**
 * The four things a tap sends, and the only four the route reads: which file, which system, the tap's token, and the
 * board's settings as JSON. No logo, no tier and no account is ever sent (D-06).
 */
export const PRO_FILE_FIELDS = { kind: "kind", system: "system", token: "token", payload: "payload" } as const;

/** A tap's token: 16 lowercase hex characters, made in the browser. It names the answer's cookie and nothing else. */
export const PRO_FILE_TOKEN_PATTERN = /^[0-9a-f]{16}$/;

/** The answer's cookie for one tap. */
export function proFileCookieName(token: string): string {
  return `pro-file-${token}`;
}

/**
 * Why nothing was made: the request was malformed (`bad`), the caller must sign in (`signin`), their tier does not
 * include the file (`tier`), they reached 25 an hour (`cap`), one of theirs is still being made (`busy`), their account
 * could not be checked (`unreadable`), or the file could not be made (`fail`).
 */
export const PRO_FILE_ERROR_CODES = ["bad", "signin", "tier", "cap", "busy", "unreadable", "fail"] as const;

export type ProFileErrorCode = (typeof PRO_FILE_ERROR_CODES)[number];

/** A tap's answer as the cookie carries it. `minutes` is set only beside `cap`. */
export type ProFileResult =
  | { ok: true; counts: readonly number[] }
  | { ok: false; code: ProFileErrorCode; minutes: number | null };

/** The most counts an `ok` carries (the .dxf's slices and faces). */
const MAX_COUNTS = 2;
/** A count is a whole number of at most nine digits. */
const COUNT_PATTERN = /^\d{1,9}$/;
/** A wait is a whole number of minutes from 1 to 60. */
const MINUTES_PATTERN = /^([1-9]|[1-5]\d|60)$/;

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 999_999_999;
}

/** The cookie's value for an answer: `ok`, `ok:<n>`, `ok:<n>:<n>`, `err:<code>` or `err:cap:<minutes>`. */
export function proFileResultValue(result: ProFileResult): string {
  if (result.ok) {
    const counts = result.counts.slice(0, MAX_COUNTS);
    if (!counts.every(isCount)) throw new Error("a Pro file's counts are whole numbers of at most nine digits");
    return ["ok", ...counts].join(":");
  }
  if (result.code === "cap" && result.minutes !== null) {
    const minutes = Math.min(60, Math.max(1, Math.ceil(result.minutes)));
    return `err:cap:${minutes}`;
  }
  return `err:${result.code}`;
}

/** Reads a cookie's value back into an answer, or null for anything this file does not write. */
export function parseProFileResult(raw: string | null | undefined): ProFileResult | null {
  if (typeof raw !== "string" || raw === "") return null;
  const parts = raw.split(":");
  if (parts[0] === "ok") {
    const counts = parts.slice(1);
    if (counts.length > MAX_COUNTS || !counts.every((count) => COUNT_PATTERN.test(count))) return null;
    return { ok: true, counts: counts.map(Number) };
  }
  if (parts[0] !== "err" || parts.length < 2 || parts.length > 3) return null;
  const code = PRO_FILE_ERROR_CODES.find((known) => known === parts[1]);
  if (!code) return null;
  if (parts.length === 2) return { ok: false, code, minutes: null };
  if (code !== "cap" || !MINUTES_PATTERN.test(parts[2])) return null;
  return { ok: false, code, minutes: Number(parts[2]) };
}

/** The founder's number (D-08): 25 Pro files an hour for one shaper, and for one connection signed out (D-16). */
export const PRO_FILE_CAP_PER_HOUR = 25;

/**
 * How many builds may fail for one shaper, or for one connection signed out, in an hour before the next request is
 * refused for a while (`lib/pro-files/failed-builds.ts`). Generous on purpose: no real board fails to be made, so no
 * real shaper comes near it. It is not the cap above, and a failed file never uses up one of the 25.
 */
export const PRO_FILE_FAILED_BUILDS_PER_HOUR = 20;

/**
 * The most a tap may send, in bytes. A real board's settings are 6 to 20 KB as JSON, so 128 KB is several times the
 * largest real board; anything bigger is refused before it is read (`lib/pro-files/request.test.ts` holds every fixture
 * board under half of this).
 */
export const PRO_FILE_BODY_MAX_BYTES = 128 * 1024;

/** How often the page looks for its answer's cookie, in milliseconds. */
export const PRO_FILE_POLL_MS = 250;

/** How long the page waits for an answer before it says the file could not be made, in milliseconds. */
export const PRO_FILE_TIMEOUT_MS = 45_000;

/**
 * The longest the route lets one answer run, download included, in milliseconds: its own `maxDuration` of 120 seconds
 * (`app/api/pro-files/route.ts`, which must write the number out for Next to read it). The page keeps the hidden frame a
 * file is saved through for this long after the answer begins, so a slow phone's download is never cut short by the
 * page tidying up. `lib/pro-files/route-source.test.ts` holds the two numbers together.
 */
export const PRO_FILE_DOWNLOAD_MAX_MS = 120_000;

/**
 * The longest the server spends making one file, in milliseconds. The largest real file (a 12'0" board's STEP) takes
 * about a second and a half, so 15 seconds is ten times what any real board needs. A build still running then is
 * stopped and answered "could not be made", with nothing counted (`lib/pro-files/build-limit.ts`). Well under the
 * page's own wait just above, so the page always hears the answer.
 */
export const PRO_FILE_BUILD_LIMIT_MS = 15_000;

/** What follows a board's name in each file's name. */
const PRO_FILE_SUFFIX: Record<ProFileKind, string> = {
  step: ".step",
  dxf: "-3d.dxf",
  "long-sheet": "-long-sheet.pdf",
  brd: ".brd",
};

/**
 * The saved file's name: the board's name made safe for any computer (`boardFileStem`, the stem every file the app
 * saves uses), then the kind's own ending. The one rule both sides use, so the line the page shows and the name the
 * server sends can never disagree: `Fish 5'10"` saves its long sheet as `Fish 5'10-long-sheet.pdf`.
 */
export function proFileName(kind: ProFileKind, boardName: string): string {
  return `${boardFileStem(boardName)}${PRO_FILE_SUFFIX[kind]}`;
}

/**
 * A file the server made: its name, its content type, its bytes, and the writer's own counts (none for the long sheet).
 * Every builder under `lib/pro-files/` returns one.
 */
export interface ProFile {
  fileName: string;
  mime: string;
  bytes: Uint8Array;
  counts: readonly number[];
}
