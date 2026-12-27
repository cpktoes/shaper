import { TIER_IDS, type TierId } from "./tier-table";

/**
 * The saved-board rule (Phase 28): how many boards a plan saves, how many of those may be private, and the only two
 * things it ever refuses. A NEW board is refused when the rack is full, and a board GOING private is refused when the
 * private boards are used up. Nothing else: a board already saved is never deleted, hidden, published or locked by
 * this rule, whatever happens to the plan it was saved under (D-12).
 *
 * Pure on purpose: it imports the tier table and nothing else (`lib/entitlements/purity.test.ts`), so the rule is
 * tested on its own and no check can reach a database, Clerk or Stripe through it. The server's writes
 * (`lib/db/board-writes.ts`) and the page's words (`components/limits/limit-copy.ts`) both read it; neither decides
 * anything it does not say.
 */

/** A plan's two numbers when a limit is in force: how many boards it saves, and how many of those may be private. */
export interface BoardLimits {
  savedBoards: number;
  privateBoards: number;
}

/** What a shaper has: every board they have saved, and how many of those are private. */
export interface BoardCounts {
  saved: number;
  private: number;
}

/** The numbers a refusal carries to the page: whose plan it is, what the shaper has and what the plan saves. */
export interface BoardRoom {
  tier: TierId;
  saved: number;
  savedLimit: number;
  private: number;
  privateLimit: number;
}

/** Why a board was refused: the rack is full, or the private boards are used up. */
export type BoardRefusal = "board-limit" | "private-limit";

/**
 * What `limitsInForce` is handed. `limits` is the reader's own answer, where null means no limit. The two marks are
 * optional because the answer a Server Action holds has neither: by then its own signed-out stop has run and an
 * unreadable record has already thrown. The page and the practice stand-ins hold both and hand them over.
 */
export interface LimitsAnswer {
  limits: { savedBoards: number | null; privateBoards: number | null };
  unreadable?: boolean;
  signedIn?: boolean;
}

/**
 * The limits in force for this answer, or null when nothing is counted and nothing is refused: the new tiers are
 * switched off or at interim (no saved number), the caller is signed out, or the account couldn't be read.
 *
 * It asks about the saved number alone, never the private one: today's site answers a private 0 with no saved number
 * for a free account, and that is not a limit in force. A mark that is missing never switches the rule off. A saved
 * number with no private number means every saved board may be private.
 */
export function limitsInForce(answer: LimitsAnswer): BoardLimits | null {
  if (answer.unreadable === true) return null;
  if (answer.signedIn === false) return null;
  const { savedBoards, privateBoards } = answer.limits;
  if (savedBoards === null) return null;
  return { savedBoards, privateBoards: privateBoards ?? savedBoards };
}

/**
 * May a new board be saved? Null when it may. The rack is asked first, so a full rack reads as full whatever the new
 * board's visibility; a private new board is then asked whether a private one is left.
 */
export function newBoardRefusal(limits: BoardLimits, counts: BoardCounts, isPublic: boolean): BoardRefusal | null {
  if (counts.saved >= limits.savedBoards) return "board-limit";
  if (!isPublic && counts.private >= limits.privateBoards) return "private-limit";
  return null;
}

/**
 * May a saved board go private? Null when it may. `otherPrivates` is how many of the owner's other boards are private
 * already: the board being changed is not counted, so pressing twice is never refused for the board itself.
 */
export function goingPrivateRefusal(limits: BoardLimits, otherPrivates: number): "private-limit" | null {
  return otherPrivates >= limits.privateBoards ? "private-limit" : null;
}

/**
 * Should making a board public ask first (D-08)? Only when it couldn't be made private again: the shaper holds more
 * private boards than the plan keeps, for example after moving down a plan. A plan with no private boards never asks
 * this way, because it keeps its own one-way box.
 */
export function asksBeforePublic(limits: BoardLimits, privates: number): boolean {
  return limits.privateBoards > 0 && privates > limits.privateBoards;
}

/** How the rack's heading counts: the plain count, the count against the plan's number, or over the number. */
export type HeadingCount = "plain" | "of-limit" | "over";

/** How close to its number the top plan's heading starts counting against it. */
export const HEADING_NEAR_LIMIT = 10;

/**
 * How the Board Rack's heading counts `saved` boards (D-05, D-11). Over the plan's number it is `over`, on any plan:
 * the heading then shows the plain count and one reassuring line, never a count in front of a smaller number. At or
 * under the number a plan counts against it (`of-limit`), except the top plan, which keeps the plain count until it is
 * within ten of its number.
 */
export function headingCount(limits: BoardLimits, tier: TierId, saved: number): HeadingCount {
  if (saved > limits.savedBoards) return "over";
  if (nextTierOf(tier) === null && saved < limits.savedBoards - HEADING_NEAR_LIMIT) return "plain";
  return "of-limit";
}

/** The next plan up, or null for the top one. */
export function nextTierOf(tier: TierId): TierId | null {
  const next = TIER_IDS[TIER_IDS.indexOf(tier) + 1];
  return next ?? null;
}

/** The numbers a refusal carries, as the server read them. */
export function roomOf(tier: TierId, limits: BoardLimits, counts: BoardCounts): BoardRoom {
  return {
    tier,
    saved: counts.saved,
    savedLimit: limits.savedBoards,
    private: counts.private,
    privateLimit: limits.privateBoards,
  };
}
