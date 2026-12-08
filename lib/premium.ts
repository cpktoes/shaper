/**
 * Is this account premium? The one reader every premium gate in Phases 19 and 20 asks (D-01, D-20).
 *
 * The founder marks an account premium by hand in Clerk's dashboard, setting its public metadata to `{"plan": "pro"}`;
 * the session token is customised to carry that public metadata as its `metadata` claim, so the answer costs no network
 * call. The server reads the session's claims (`await auth()`) and passes them here — the browser never decides. When
 * paid plans arrive (M5's billing), only this function's body changes.
 *
 * Pure on purpose: it imports nothing, so it is tested in isolation and nothing about Clerk leaks into the rule.
 */

/** The plan name a premium account carries in its public metadata. */
export const PREMIUM_PLAN = "pro";

/** True only for session claims whose `metadata.plan` is exactly `"pro"`. Missing claims, or any other shape, is free. */
export function isPremiumClaims(claims: unknown): boolean {
  if (typeof claims !== "object" || claims === null) return false;
  const metadata = (claims as { metadata?: unknown }).metadata;
  if (typeof metadata !== "object" || metadata === null) return false;
  return (metadata as { plan?: unknown }).plan === PREMIUM_PLAN;
}
