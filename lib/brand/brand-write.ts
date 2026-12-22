/**
 * The brand actions' gate (Phase 19, D-05, T-19-21; Phase 25, SRV-02): may this caller save a brand? Only a signed-in
 * account whose tier has branding. `app/actions/brand.ts` asks it right after `await auth()` and the one reader
 * (`resolveEntitlements`), and before any database statement, on every write, so a free or lapsed account calling the
 * action directly is refused on the server — the browser never decides.
 *
 * What it is handed is the one reader's answer, worked out from the app's own account record through the tier table
 * (`lib/entitlements/reader.ts`). It never sees the session's claims, so a Pro mark set by hand in Clerk has no way in.
 * An account whose record could not be read never reaches it: the action throws first instead of guessing.
 *
 * It lives here, not in `lib/brand-preference.ts`, so no client bundle that imports the brand's types and rules ever
 * carries a tier check. Pure and synchronous: it takes the session's own `userId` and the reader's answer, and imports
 * only the reader's types.
 */
import type { Entitlements } from "@/lib/entitlements/reader";

/** True only when the caller is signed in AND their tier has branding (the reader's `has("branding")`). */
export function brandWriteAllowed(input: { userId: string | null; entitlements: Pick<Entitlements, "has"> }): boolean {
  return input.userId !== null && input.entitlements.has("branding");
}
