/**
 * Making a Pro file for a tap, step by step (Phase 26, SRV-01). The route (`app/api/pro-files/route.ts`) is one line
 * that hands this function the real things; everything that decides who gets a file is here, where it is tested with
 * pretend ones (`lib/pro-files/serve.test.ts`).
 *
 * The steps, in this order. Each one that says no answers at once, and nothing after it runs:
 *
 *  a. Only this site's own pages may ask (403).
 *  b. The request is read: at most 128 KB, four fields, each checked against its own list (400, or 413 when too big).
 *  c. The tier is asked, once, of the one reader. If the account could not be checked, nothing is made (503): a tier
 *     that could not be read is neither a free account nor a paying one, and is never guessed.
 *  d. The tier must include this kind of file. If not: a caller who is not signed in is told to sign in (401), one who
 *     is signed in is told their tier does not include it (403).
 *  e. A kind the server cannot make yet is refused (400).
 *  f. One file at a time per shaper: a second request while their first is still being made is told to wait (429).
 *     And a shaper, or a signed-out visitor's connection, whose builds have failed 20 times in the last hour is refused
 *     for a while (429, "could not be made"): `lib/pro-files/failed-builds.ts`. If that count cannot be read, the file
 *     is made anyway, like the cap.
 *  g. The 25-an-hour cap is asked (429 with the wait in minutes). If the count cannot be read, the file is made anyway.
 *  h. The board is checked exactly as a save checks it: the same validator, the same carried-over Tip Style. A board the
 *     save would refuse is refused here (400). Then, on top of the save's check, the numbers must be ones a file can be
 *     drawn from (`lib/pro-files/drawable.ts`): a Width or a rocker height no board has is refused here (400), before any
 *     builder runs, and it is counted as a failed build. The save's own check is not touched, so no saved board is
 *     ever refused on reopening.
 *  i. For the long sheet only, the shaper's own logo is read on the server. If their brand could not be read, nothing is
 *     made (503): never a sheet without the logo for a shaper who has one. The brand read asks the tier again on its own,
 *     so a brand that reads locked for a caller whose tier (step c) includes branding means the two reads disagree: that
 *     is the same refusal (503).
 *  j. The file is made, in a worker of its own that is stopped if it has not finished in 15 seconds
 *     (`lib/pro-files/build-limit.ts`). If the builder fails or is stopped, the answer says so (500), nothing is
 *     counted against the cap, and it is counted as a failed build.
 *  k. Only now is the file counted against the cap. If the count cannot be written, the file is handed over anyway.
 *  l. The file is streamed back, with the cookie that tells the page it is on its way.
 *
 * What decides the tier. One thing only: `deps.resolveEntitlements`, which the route fills with the server's one reader
 * over the account's own record. Nothing in the request is ever read as a tier, an account or a logo: the request
 * reader returns four fields and no others (`lib/pro-files/request.ts`).
 *
 * A refusal, a failure and a cap hit never use up one of a shaper's 25: the count is written in one place, after the
 * builder has returned.
 */

import { activeBrandOf, type BrandHandoff, type BrandLogo } from "@/lib/brand-preference";
import type { FeatureId } from "@/lib/entitlements/tier-table";
import type { TipStyle } from "@/lib/geometry/blank";
import type { UnitsSystem } from "@/lib/geometry/units";
import { buildSnapshot, hasPhase11Blank, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { buildFailureReason, ProFileBuildFailed, ProFileBuildStopped } from "./build-limit";
import { checkProFileCap, recordProFile, type ProFileCapAnswer, type ProFileCapStore, type ProFileVisitorCap } from "./cap";
import { isDrawableBoard } from "./drawable";
import type { ProFileFailedBuilds } from "./failed-builds";
import { fileResponse, refusal } from "./headers";
import { PRO_FILE_FEATURE, type ProFile, type ProFileKind } from "./protocol";
import { isSameSiteRequest, readProFileRequest } from "./request";

export type { ProFile } from "./protocol";

/** What a builder is handed: the checked board, the system, the shaper's logo (the long sheet's alone) and the time. */
export interface ProFileBuildInput {
  fields: DesignSnapshotFields;
  system: UnitsSystem;
  /** The shaper's paper logo, read on the server; null for our wordmark. Read only for the long sheet. */
  brandLogo: BrandLogo | null;
  nowMs: number;
}

/** Makes one kind of file from a checked board. */
export type ProFileBuilder = (input: ProFileBuildInput) => ProFile | Promise<ProFile>;

/** The builders the server has, by kind. A kind with none yet is refused. */
export type ProFileBuilders = Partial<Record<ProFileKind, ProFileBuilder>>;

/** The one reader's answer, as far as this file reads it: who asked, whether they could be checked, what they have. */
export interface ProFileTierAnswer {
  userId: string | null;
  unreadable: boolean;
  entitlements: { has(feature: FeatureId): boolean };
}

/** Everything that touches the outside, handed in. */
export interface ProFileDeps {
  /** The server's one reader (`resolveEntitlements` in `lib/entitlements-server.ts`). The only source of a tier. */
  resolveEntitlements: () => Promise<ProFileTierAnswer>;
  /** The caller's own brand, read on the server (`resolveBrandHandoff`). */
  resolveBrand: () => Promise<BrandHandoff>;
  /** The Tip Style an older board is carried over with, exactly as a save looks it up. */
  carryOverTipStyle: () => Promise<TipStyle>;
  /** Where a signed-in shaper's made files are counted. */
  capStore: ProFileCapStore;
  /** A signed-out visitor's cap, per connection. */
  visitorCap: ProFileVisitorCap;
  /** The limit on builds that fail, per account or connection (`lib/pro-files/failed-builds.ts`). */
  failedBuilds: ProFileFailedBuilds;
  builders: ProFileBuilders;
  nowMs: () => number;
  log: (level: "warn" | "error", line: string) => void;
}

/**
 * The lines this file logs. Fixed words: never an account's id, a board's name or a caught error. Two of them are
 * followed by which kind of file it was, and `buildFailed` by a short reason too (`buildFailedLine`): the kind is one of
 * the four fixed words, and the reason is "stopped at the time limit" or the class name of what the writer threw.
 */
export const PRO_FILE_LOG_LINES = {
  tierThrew: "Shaper: a Pro file was refused because the account's tier could not be asked",
  brandThrew: "Shaper: a Pro file was refused because the shaper's brand could not be read",
  buildFailed: "Shaper: a Pro file could not be made",
  undrawable: "Shaper: a Pro file was refused because no file can be drawn from the board's numbers",
  visitorCountFailed: "Shaper: a made Pro file could not be counted for a visitor; the file is handed over anyway",
  failedBuildsUnread: "Shaper: the failed Pro file builds count could not be read; the file is made anyway",
  failedBuildsUnwritten: "Shaper: a failed Pro file build could not be counted",
} as const;

/** Whose file is being made right now, per server copy: an account's id, or a signed-out visitor's connection. */
const BEING_MADE = new Set<string>();

/** True when the request arrived over https, so the answer's cookie is marked Secure. */
function cameOverHttps(request: Request): boolean {
  if (request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https") return true;
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Why a build ended without a file, in a few fixed words: never the error's own message, which could quote the board. */
function buildFailureWords(error: unknown): string {
  if (error instanceof ProFileBuildStopped) return "stopped at the time limit";
  if (error instanceof ProFileBuildFailed) return error.reason;
  return buildFailureReason(error);
}

/** The line logged when a file could not be made: which kind, and why. No board, no account, no stack. */
export function buildFailedLine(kind: ProFileKind, error: unknown): string {
  return `${PRO_FILE_LOG_LINES.buildFailed} (${kind}, ${buildFailureWords(error)})`;
}

/** May this caller have a build started? Yes when the count of their failed builds cannot be read (D-17). */
function failedBuildsAllow(deps: ProFileDeps, who: string): boolean {
  try {
    return deps.failedBuilds.allowed(who, deps.nowMs());
  } catch {
    deps.log("warn", PRO_FILE_LOG_LINES.failedBuildsUnread);
    return true;
  }
}

/** Counts one failed build for this caller. A count that cannot be written is logged in one fixed line, never thrown. */
function countFailedBuild(deps: ProFileDeps, who: string): void {
  try {
    deps.failedBuilds.record(who, deps.nowMs());
  } catch {
    deps.log("warn", PRO_FILE_LOG_LINES.failedBuildsUnwritten);
  }
}

/** Answers a tap for a Pro file: the file, streamed, or a refusal. Never throws. */
export async function serveProFile(request: Request, deps: ProFileDeps): Promise<Response> {
  const secure = cameOverHttps(request);

  // (a) Only this site's own pages may ask.
  if (!isSameSiteRequest(request)) return refusal("bad", null, secure, null, 403);

  // (b) The four fields, each checked; nothing else in the body is read.
  const read = await readProFileRequest(request);
  if (!read.ok) return refusal("bad", read.token, secure, null, read.status);
  const { kind, system, token, payload } = read.fields;

  // (c) The tier, asked once. An account that could not be checked gets nothing: never a guess.
  let tier: ProFileTierAnswer;
  try {
    tier = await deps.resolveEntitlements();
  } catch {
    deps.log("error", PRO_FILE_LOG_LINES.tierThrew);
    return refusal("unreadable", token, secure);
  }
  if (tier.unreadable) return refusal("unreadable", token, secure);

  // (d) The tier must include this file.
  if (!tier.entitlements.has(PRO_FILE_FEATURE[kind])) return refusal(tier.userId === null ? "signin" : "tier", token, secure);

  // (e) A kind the server cannot make yet.
  const build = deps.builders[kind];
  if (!build) return refusal("bad", token, secure);

  // (f) One file at a time per shaper, or per connection for a signed-out visitor.
  const userId = tier.userId;
  const visitor = userId === null ? deps.visitorCap.key(request.headers) : null;
  const who = userId !== null ? `account:${userId}` : `visitor:${visitor}`;
  if (BEING_MADE.has(who)) return refusal("busy", token, secure);
  BEING_MADE.add(who);
  try {
    // Their builds keep failing: refused for a while, in the words of a file that could not be made.
    if (!failedBuildsAllow(deps, who)) return refusal("fail", token, secure, null, 429);

    // (g) The cap: 25 an hour. Asked before the file is made; nothing is counted yet.
    const cap: ProFileCapAnswer =
      userId !== null
        ? await checkProFileCap({ store: deps.capStore, userId, log: deps.log })
        : deps.visitorCap.peek(visitor ?? "", deps.nowMs());
    if (!cap.allowed) return refusal("cap", token, secure, cap.minutes);

    // (h) The board, checked exactly as a save checks it.
    let fields: DesignSnapshotFields;
    try {
      const incoming = buildSnapshot(payload as DesignSnapshotFields);
      fields = parseSnapshot(incoming, {
        tipStyle: hasPhase11Blank(incoming) ? await deps.carryOverTipStyle() : undefined,
      });
    } catch {
      return refusal("bad", token, secure);
    }
    // A board a save would take but no file can be drawn from (a Width of 1e20 made the .brd writer run for minutes).
    if (!isDrawableBoard(fields)) {
      deps.log("warn", `${PRO_FILE_LOG_LINES.undrawable} (${kind})`);
      countFailedBuild(deps, who);
      return refusal("bad", token, secure);
    }

    // (i) The long sheet's logo: the shaper's own, read here, never sent by the page.
    let brandLogo: BrandLogo | null = null;
    if (kind === "long-sheet") {
      let brand: BrandHandoff;
      try {
        brand = await deps.resolveBrand();
      } catch {
        deps.log("error", PRO_FILE_LOG_LINES.brandThrew);
        return refusal("unreadable", token, secure);
      }
      if (brand.kind === "unreadable") return refusal("unreadable", token, secure);
      // The tier this request was answered with includes branding, yet the brand reads locked: the brand read asked the
      // tier again on its own and the two reads disagree. Never a sheet with our wordmark for a shaper who has a logo.
      if (brand.kind === "locked" && tier.entitlements.has("branding")) return refusal("unreadable", token, secure);
      brandLogo = activeBrandOf(brand)?.logo ?? null;
    }

    // (j) The file.
    let file: ProFile;
    try {
      file = await build({ fields, system, brandLogo, nowMs: deps.nowMs() });
    } catch (error) {
      deps.log("error", buildFailedLine(kind, error));
      countFailedBuild(deps, who);
      return refusal("fail", token, secure);
    }

    // (k) Only a made file is counted.
    if (userId !== null) {
      await recordProFile({ store: deps.capStore, userId, kind, log: deps.log });
    } else {
      try {
        deps.visitorCap.record(visitor ?? "", deps.nowMs());
      } catch {
        deps.log("warn", PRO_FILE_LOG_LINES.visitorCountFailed);
      }
    }

    // (l) On its way.
    return fileResponse(file, token, secure);
  } finally {
    BEING_MADE.delete(who);
  }
}
