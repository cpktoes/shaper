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
