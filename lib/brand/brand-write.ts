/**
 * The brand actions' gate (Phase 19, D-05, T-19-21): may this caller save a brand? Only a signed-in account whose session
 * says premium. `app/actions/brand.ts` asks it right after `await auth()` and before any database statement, on every
 * write, so a free or lapsed account calling the action directly is refused on the server — the browser never decides.
 *
 * It lives here, not in `lib/brand-preference.ts`, so no client bundle that imports the brand's types and rules ever
 * carries the premium reader. Pure: it takes the session's own `userId` and claims and imports only `lib/premium.ts`.
 */
import { isPremiumClaims } from "@/lib/premium";

/** True only when the caller is signed in AND the session's claims say premium (`isPremiumClaims`). */
export function brandWriteAllowed(input: { userId: string | null; sessionClaims: unknown }): boolean {
  return input.userId !== null && isPremiumClaims(input.sessionClaims);
}
