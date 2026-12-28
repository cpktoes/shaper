/**
 * Request-time glue for the practice rack's saves (Phase 15 code review, WR-04), mirroring
 * `lib/contact-server.ts`: read the environment and the request's own cookies, hand the pure decider
 * (`resolveRackStandInSave` in `lib/models/rack-stand-in.ts`) its inputs, and act on its answer.
 *
 * `process.env.NODE_ENV` is passed as a literal property access (never through a variable) because
 * that is the exact form Next inlines as the string `"production"` in a real build — which is what
 * makes this stand-in provably unreachable on the live site, exactly like `/test-rack` itself.
 * `lib/models/rack-stand-in.test.ts`'s boundary block pins that literal, and pins that nothing under
 * `components/` imports this file: it is reached only from the Server Actions (`saveRackOrder`, the
 * board actions and, since quick 261213-363, the founder's `unhideModel`), the `/test-rack` page and,
 * since Phase 27 (D-31), the save box's count at `app/api/private-boards/route.ts`, all on the server.
 *
 * The orders live in memory on the dev server (never a database — the browser suite has none), in
 * one map hung on `globalThis` so the Server Action and the page share it even where the bundler
 * gives them separate copies of this module, and so it survives a hot reload.
 */

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import {
  goingPrivateRefusal,
  limitsInForce,
  newBoardRefusal,
  roomOf,
  type BoardCounts,
  type BoardLimits,
  type BoardRefusal,
  type BoardRoom,
} from "./entitlements/board-limits";
import type { Entitlements } from "./entitlements/reader";
import type { TierId } from "./entitlements/tier-table";
import { parseRackOrderInput } from "./models/rack-order";
import { shopStandInForRequest } from "./shop-stand-in-server";
import type { ShopRefusal } from "./shop/shop-refusal";
import { shopStandInViewer } from "./shop/shop-stand-in";
import {
  RACK_STAND_IN_COUNTS_COOKIE,
  RACK_STAND_IN_DEFAULT_COUNT,
  RACK_STAND_IN_MAX_COUNT,
  RACK_STAND_IN_HIDDEN_ID,
  RACK_STAND_IN_ROUTE,
  RACK_STAND_IN_SAVE_COOKIE,
  RACK_STAND_IN_SESSION_COOKIE,
  parseStandInCounts,
  rackStandInRouteEnabled,
  rackStandInSession,
  resolveRackStandInSave,
  standInRackRows,
  standInRowsWithPublic,
  type StandInCounts,
} from "./models/rack-stand-in";

const STORE_KEY = "__shaperPracticeRackOrders";

const LOCKS_KEY = "__shaperPracticeRackLocks";

/** Every practice-rack session's locked boards (quick 261008-lsy), by session id. */
function practiceRackLocks(): Map<string, Set<string>> {
  const holder = globalThis as typeof globalThis & { [LOCKS_KEY]?: Map<string, Set<string>> };
  holder[LOCKS_KEY] ??= new Map();
  return holder[LOCKS_KEY];
}

/** Every practice-rack session's stored order, by session id. */
function practiceRackOrders(): Map<string, string[]> {
  const holder = globalThis as typeof globalThis & { [STORE_KEY]?: Map<string, string[]> };
  holder[STORE_KEY] ??= new Map();
  return holder[STORE_KEY];
}

/**
 * The practice rack's own save for a signed-out caller. Returns true when the stand-in took the
 * save (the order is now kept for this browser's session); false when the stand-in is off — a real
 * build, the flag unset — so nothing was stored anywhere. Throws for the `fail` cookie, as a real
 * save does when the database fails.
 */
export async function saveStandInRackOrder(orderedIds: readonly string[]): Promise<boolean> {
  const cookieStore = await cookies();
  const decision = resolveRackStandInSave({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
    signedIn: false,
    choice: cookieStore.get(RACK_STAND_IN_SAVE_COOKIE)?.value,
    session: cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value,
  });
  if (decision.kind === "off") return false;
  if (decision.kind === "fail") throw new Error("The practice rack's save failed on purpose (test cookie)");
  const parsed = parseRackOrderInput(orderedIds);
  if (parsed === null) return false;
  if (decision.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, decision.delayMs));
  practiceRackOrders().set(decision.session, [...parsed]);
  // The practice rack's own page refreshed, exactly as the real save refreshes the home page.
  revalidatePath(RACK_STAND_IN_ROUTE);
  return true;
}

/** The order this browser's practice-rack session last saved, or null (never arranged, or the
 * practice rack is off). Read by `app/test-rack/page.tsx`, as `app/page.tsx` reads an account's. */
export async function standInRackOrderForRequest(): Promise<string[] | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  const cookieStore = await cookies();
  const stored = practiceRackOrders().get(rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value));
  return stored ? [...stored] : null;
}

/**
 * The practice rack's own lock save for a signed-out caller (quick 261008-lsy), decided exactly as
 * the order save is: off outside a test server (false), a throw for the `fail` cookie, a wait for
 * `slow`, otherwise the board is locked or unlocked for this browser's session. Only an id of 1 to 64
 * letters, digits, `-` or `_` is kept (T-lsy-05); anything else stores nothing and answers false.
 */
export async function saveStandInLock(modelId: string, locked: boolean): Promise<boolean> {
  const cookieStore = await cookies();
  const decision = resolveRackStandInSave({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
    signedIn: false,
    choice: cookieStore.get(RACK_STAND_IN_SAVE_COOKIE)?.value,
    session: cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value,
  });
  if (decision.kind === "off") return false;
  if (decision.kind === "fail") throw new Error("The practice rack's save failed on purpose (test cookie)");
  if (typeof modelId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(modelId) || typeof locked !== "boolean") return false;
  if (decision.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, decision.delayMs));
  const locks = practiceRackLocks();
  const ids = locks.get(decision.session) ?? new Set<string>();
  if (locked) ids.add(modelId);
  else ids.delete(modelId);
  locks.set(decision.session, ids);
  revalidatePath(RACK_STAND_IN_ROUTE);
  return true;
}

/** The boards this browser's practice-rack session has locked (empty when none, or when the
 * practice rack is off). Read by `app/test-rack/page.tsx`. */
export async function standInLocksForRequest(): Promise<Set<string>> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return new Set();
  const cookieStore = await cookies();
  const stored = practiceRackLocks().get(rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value));
  return new Set(stored ?? []);
}

const NAMES_KEY = "__shaperPracticeRackNames";

/** Every practice-rack session's renamed boards (quick 261008-raw), by session id. */
function practiceRackNames(): Map<string, Map<string, string>> {
  const holder = globalThis as typeof globalThis & { [NAMES_KEY]?: Map<string, Map<string, string>> };
  holder[NAMES_KEY] ??= new Map();
  return holder[NAMES_KEY];
}

/**
 * The practice rack's own rename for a signed-out caller (quick 261008-raw), decided exactly as the
 * lock save is: off outside a test server (false), a throw for the `fail` cookie, a wait for `slow`,
 * otherwise the board takes its new name for this browser's session. Only an id of 1 to 64 letters,
 * digits, `-` or `_` is kept, and only a name of 1 to 200 characters once trimmed; anything else
 * stores nothing and answers false (T-raw-03).
 */
export async function saveStandInName(modelId: string, name: string): Promise<boolean> {
  const cookieStore = await cookies();
  const decision = resolveRackStandInSave({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
    signedIn: false,
    choice: cookieStore.get(RACK_STAND_IN_SAVE_COOKIE)?.value,
    session: cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value,
  });
  if (decision.kind === "off") return false;
  if (decision.kind === "fail") throw new Error("The practice rack's save failed on purpose (test cookie)");
  if (typeof modelId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(modelId) || typeof name !== "string") return false;
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 200) return false;
  if (decision.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, decision.delayMs));
  const all = practiceRackNames();
  const names = all.get(decision.session) ?? new Map<string, string>();
  names.set(modelId, trimmed);
  all.set(decision.session, names);
  revalidatePath(RACK_STAND_IN_ROUTE);
  return true;
}

/** The boards this browser's practice-rack session has renamed, id to new name (empty when none, or
 * when the practice rack is off). Read by `app/test-rack/page.tsx`. */
export async function standInNamesForRequest(): Promise<Map<string, string>> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return new Map();
  const cookieStore = await cookies();
  const stored = practiceRackNames().get(rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value));
  return new Map(stored ?? []);
}

const PUBLIC_KEY = "__shaperPracticeRackPublic";

/** Every practice-rack session's Shop visibility choices (Phase 21, 21-04), by session id: board id to public or not. */
function practiceRackPublic(): Map<string, Record<string, boolean>> {
  const holder = globalThis as typeof globalThis & { [PUBLIC_KEY]?: Map<string, Record<string, boolean>> };
  holder[PUBLIC_KEY] ??= new Map();
  return holder[PUBLIC_KEY];
}

/**
 * The practice rack's answers for Make public (Phase 21, 21-04), for a signed-out caller on a test server: `off` outside
 * one (the caller then says sign in), else the board's name as the practice rack shows it now (a rename from this
 * session first, else the stand-in's own), or null for an id that is no practice board. Whether this visitor may make a
 * board private is no longer answered here (Phase 25): `setModelPublic` asks the one reader
 * (`lib/entitlements-server.ts`), which hears the brand stand-in's cookie itself, so the menu and the server still agree.
 */
export async function standInPublicContext(
  modelId: string,
): Promise<{ kind: "off" } | { kind: "on"; name: string | null }> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return { kind: "off" };
  const cookieStore = await cookies();
  const session = rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value);
  const renamed = practiceRackNames().get(session)?.get(modelId);
  const own = standInRackRows(RACK_STAND_IN_MAX_COUNT).find((row) => row.id === modelId)?.name ?? null;
  return { kind: "on", name: renamed ?? own };
}

/**
 * The practice rack's own Make public / private for a signed-out caller (Phase 21, 21-04), decided exactly as the lock
 * save is: off outside a test server (false), a throw for the `fail` cookie, a wait for `slow`, otherwise the board's
 * visibility is kept for this browser's session. Only an id of 1 to 64 letters, digits, `-` or `_` is kept; anything
 * else stores nothing and answers false. Who may make a board private is `setModelPublic`'s decision, made first.
 */
export async function saveStandInPublic(modelId: string, isPublic: boolean): Promise<boolean> {
  const cookieStore = await cookies();
  const decision = resolveRackStandInSave({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
    signedIn: false,
    choice: cookieStore.get(RACK_STAND_IN_SAVE_COOKIE)?.value,
    session: cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value,
  });
  if (decision.kind === "off") return false;
  if (decision.kind === "fail") throw new Error("The practice rack's save failed on purpose (test cookie)");
  if (typeof modelId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(modelId) || typeof isPublic !== "boolean") return false;
  if (decision.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, decision.delayMs));
  const all = practiceRackPublic();
  all.set(decision.session, { ...(all.get(decision.session) ?? {}), [modelId]: isPublic });
  revalidatePath(RACK_STAND_IN_ROUTE);
  return true;
}

/** The Shop visibility this browser's practice-rack session has chosen, board id to public or not (empty when none, or
 * when the practice rack is off). Read by `app/test-rack/page.tsx`. */
export async function standInPublicForRequest(): Promise<Record<string, boolean>> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return {};
  const cookieStore = await cookies();
  return { ...(practiceRackPublic().get(rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value)) ?? {}) };
}

const UNHIDDEN_KEY = "__shaperPracticeRackUnhidden";

/** Every practice-rack session's boards the founder unhid (quick 261213-363), by session id. */
function practiceRackUnhidden(): Map<string, Set<string>> {
  const holder = globalThis as typeof globalThis & { [UNHIDDEN_KEY]?: Map<string, Set<string>> };
  holder[UNHIDDEN_KEY] ??= new Map();
  return holder[UNHIDDEN_KEY];
}

/**
 * Whether the practice rack's visitor plays the founder (quick 261213-363): true only when the practice rack is on AND the
 * Shop stand-in's cookie plays the founder. The cookie is read through the Shop stand-in's own reader, so its production
 * locks (`lib/shop-stand-in-server.ts`) stay the one guard on it. Read by `app/test-rack/page.tsx` for the rack's
 * `canUnhide`, as `app/page.tsx` reads the real founder's mark.
 */
export async function standInRackFounderForRequest(): Promise<boolean> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return false;
  const standIn = await shopStandInForRequest();
  return standIn !== null && shopStandInViewer(standIn.choice).canHide;
}

/**
 * The practice rack's own Unhide for a signed-out caller (quick 261213-363): null when the practice rack is off or the id
 * is no practice board (so the Shop stand-in gets its turn); `not-founder` when the visitor does not play the founder;
 * `not-public` for any practice board but the one the founder hid; a throw for the `fail` save cookie and a wait for
 * `slow`, as the public save does; otherwise the board is kept as unhidden for this browser's session.
 */
export async function standInRackUnhideForRequest(modelId: unknown): Promise<{ ok: true } | ShopRefusal | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  if (typeof modelId !== "string" || !standInRackRows(RACK_STAND_IN_MAX_COUNT).some((row) => row.id === modelId)) return null;
  if (!(await standInRackFounderForRequest())) return { ok: false, reason: "not-founder" };
  if (modelId !== RACK_STAND_IN_HIDDEN_ID) return { ok: false, reason: "not-public" };
  const cookieStore = await cookies();
  const decision = resolveRackStandInSave({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_RACK_STAND_IN,
    signedIn: false,
    choice: cookieStore.get(RACK_STAND_IN_SAVE_COOKIE)?.value,
    session: cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value,
  });
  if (decision.kind === "off") return null;
  if (decision.kind === "fail") throw new Error("The practice rack's save failed on purpose (test cookie)");
  if (decision.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, decision.delayMs));
  const all = practiceRackUnhidden();
  all.set(decision.session, new Set([...(all.get(decision.session) ?? []), modelId]));
  revalidatePath(RACK_STAND_IN_ROUTE);
  return { ok: true };
}

/** The boards this browser's practice-rack session has unhid (empty when none, or when the practice rack is off). Read by
 * `app/test-rack/page.tsx`. */
export async function standInUnhiddenForRequest(): Promise<Set<string>> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return new Set();
  const cookieStore = await cookies();
  return new Set(practiceRackUnhidden().get(rackStandInSession(cookieStore.get(RACK_STAND_IN_SESSION_COOKIE)?.value)) ?? []);
}

/**
 * How many private boards the practice rack holds for this browser's session (Phase 27, D-31), as the page asks for a
 * signed-out caller: null when the practice rack is off, so a real visitor is told nothing.
 *
 * When a test has set the practice counts (Phase 28) the answer is their private number, so the count a page is told
 * and the count a practice save is held to are the same one. Otherwise it is counted as the server counts an account's
 * (`privateBoardsOf` in `lib/db/board-writes.ts`): every row that is not public, hidden or not, over the boards a plain
 * `/test-rack` shows (`?boards=` is that page's own and unknown here), with what this session has made public or private.
 */
export async function standInPrivateCountForRequest(): Promise<number | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  const practice = await standInBoardCountsForRequest();
  if (practice !== null) return practice.private;
  const rows = standInRowsWithPublic(standInRackRows(RACK_STAND_IN_DEFAULT_COUNT), await standInPublicForRequest());
  return rows.filter((row) => row.isPublic !== true).length;
}

/**
 * The practice counts for this request (Phase 28): how many saved and private boards the browser suite's visitor is
 * played as having, read from the practice counts cookie. Null in a production build, without the practice flag, or
 * without the cookie, so a real visitor is told nothing and every walk that sets no count sees no change.
 */
export async function standInBoardCountsForRequest(): Promise<StandInCounts | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  return parseStandInCounts((await cookies()).get(RACK_STAND_IN_COUNTS_COOKIE)?.value);
}

/** What a practice branch works from: the limits in force, whose plan they are, the practice counts and the plan's own answer. */
export interface StandInLimits {
  limits: BoardLimits;
  tier: TierId;
  counts: BoardCounts;
  /** False when the practice account is played as having no display name yet. */
  named: boolean;
  entitlements: Entitlements;
}

/**
 * The practice limits in force for this request, or null. The one place a practice branch learns its limits.
 *
 * Null without the practice counts. Otherwise the one reader is asked, in the form that answers its unreadable and
 * signed-in marks instead of throwing, and the rule decides: an account that couldn't be read, a visitor who is not
 * played as signed in, and a site with the new tiers off or at interim all have no limit, so their branch answers as it
 * does today. Keeping the reader in here means no Server Action names it or its marks for a practice answer.
 */
export async function standInLimitsForRequest(): Promise<StandInLimits | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  const practice = await standInBoardCountsForRequest();
  if (practice === null) return null;
  // The reader is loaded only here, once a practice count is in play. Loading it with this file would bring the database
  // client along, and this file has to stay loadable with no database: the Shop's actions import it, and their tests run
  // with none.
  const { resolveEntitlements } = await import("./entitlements-server");
  const resolved = await resolveEntitlements();
  const limits = limitsInForce({
    limits: resolved.entitlements.limits,
    unreadable: resolved.unreadable,
    signedIn: resolved.signedIn,
  });
  if (limits === null) return null;
  return {
    limits,
    tier: resolved.entitlements.tier,
    counts: { saved: practice.saved, private: practice.private },
    named: practice.named,
    entitlements: resolved.entitlements,
  };
}

/**
 * Would the practice rack refuse a new board? The refusal with the practice numbers, or null when there is room or no
 * practice limit is in force. `isPublicOf` works out from the plan's own answer whether the new board would be public,
 * the same way the real write decides it. Nothing is stored and no database is read.
 */
export async function standInNewBoardRefusal(
  isPublicOf: (entitlements: Entitlements) => boolean,
): Promise<{ reason: BoardRefusal; room: BoardRoom } | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  const practice = await standInLimitsForRequest();
  if (practice === null) return null;
  const reason = newBoardRefusal(practice.limits, practice.counts, isPublicOf(practice.entitlements));
  return reason === null ? null : { reason, room: roomOf(practice.tier, practice.limits, practice.counts) };
}

/**
 * Would the practice rack refuse a board going private? The refusal with the practice numbers, or null when a private
 * board is left or no practice limit is in force (no practice counts, a visitor, a plan that couldn't be read, the new
 * tiers off or at interim). The practice counts' private number is taken as the shaper's other private boards, as the
 * real write counts them. Nothing is stored and no database is read: it can only refuse.
 */
export async function standInGoingPrivateRefusal(): Promise<{ reason: "private-limit"; room: BoardRoom } | null> {
  if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
  const practice = await standInLimitsForRequest();
  if (practice === null) return null;
  const reason = goingPrivateRefusal(practice.limits, practice.counts.private);
  return reason === null ? null : { reason, room: roomOf(practice.tier, practice.limits, practice.counts) };
}
