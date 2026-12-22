/**
 * Is this account the founder's? The one reader the Community Board Shop's Hide asks (Phase 21, D-17, D-26).
 *
 * A role and not a tier (the tiers are `lib/entitlements/tier-table.ts`): the founder marks his own account by setting its
 * public metadata to `{"plan": "pro", "role": "founder"}` on both Clerk instances; the session token already carries
 * that public metadata as its `metadata` claim (Phase 19), so the answer costs no network call. The server reads the
 * session's claims (`await auth()`) and passes them here, then hands the browser one boolean (`canHide`) — the browser
 * never reads a claim.
 *
 * Pure on purpose: it imports nothing, so it is tested in isolation and nothing about Clerk leaks into the rule.
 */

/** The role the founder's account carries in its public metadata. */
export const FOUNDER_ROLE = "founder";

/** True only for session claims whose `metadata.role` is exactly `"founder"`. Missing claims, or any other shape, is not. */
export function isFounderClaims(claims: unknown): boolean {
  if (typeof claims !== "object" || claims === null) return false;
  const metadata = (claims as { metadata?: unknown }).metadata;
  if (typeof metadata !== "object" || metadata === null) return false;
  return (metadata as { role?: unknown }).role === FOUNDER_ROLE;
}
