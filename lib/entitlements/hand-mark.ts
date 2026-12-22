/**
 * What the old Pro mark looked like (Phase 25, D-08 to D-10). This is the ONE file in the repository allowed to say so.
 *
 * Before the tiers, the founder made an account Pro by hand: he set a mark on it in Clerk's dashboard. The app no
 * longer reads that mark anywhere. It is read here only so that the founder's own script,
 * `scripts/move-hand-marks.ts`, can copy every marked account into the app's own account record before the code that
 * ignores the mark ships. Nothing in the app imports this file: its only readers are that script and the script's
 * rules in `lib/entitlements/move-plan.ts`.
 *
 * Two marks are read. The Pro mark, which is being retired. And the site owner's role, which stays exactly as it is
 * (D-10): it is read here to tell his account apart, and never changed.
 *
 * It imports the role's name from `lib/founder.ts` and nothing else: no reader of a session's claims, no database, no
 * Clerk package.
 */

import { FOUNDER_ROLE } from "@/lib/founder";

/** The text the old Pro mark carried. */
const HAND_MARK = "pro";

/** What the move keeps about one Clerk account: its id and its two marks, and nothing else about the person. */
export interface ClerkAccount {
  id: string;
  /** `"pro"` when the account carries the Pro mark set by hand, otherwise null. */
  handMark: typeof HAND_MARK | null;
  /** True for the site owner's own account. */
  siteOwner: boolean;
}

/** `"pro"` only for an account's public metadata whose `plan` is exactly `"pro"`. Any other shape is no mark. */
export function handMarkOf(publicMetadata: unknown): typeof HAND_MARK | null {
  if (typeof publicMetadata !== "object" || publicMetadata === null) return null;
  return (publicMetadata as { plan?: unknown }).plan === HAND_MARK ? HAND_MARK : null;
}

/** True only for an account's public metadata whose `role` is exactly the site owner's. */
export function siteOwnerMarkOf(publicMetadata: unknown): boolean {
  if (typeof publicMetadata !== "object" || publicMetadata === null) return false;
  return (publicMetadata as { role?: unknown }).role === FOUNDER_ROLE;
}

/** One account as Clerk lists it, cut down to what the move needs. No name, email or other detail is kept. */
export function accountFromClerk(user: { id: string; publicMetadata: unknown }): ClerkAccount {
  return {
    id: user.id,
    handMark: handMarkOf(user.publicMetadata),
    siteOwner: siteOwnerMarkOf(user.publicMetadata),
  };
}
