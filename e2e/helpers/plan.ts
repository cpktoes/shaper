import type { Page } from "@playwright/test";
import type { TierId } from "../../lib/entitlements/tier-table";
import { brandStandIn } from "./brand";
import { tierView } from "./tier";

/**
 * The suite's two players once charging has started (Phase 27): a visitor, and a signed-in shaper on FAIR, GOOD or EPIC.
 *
 * Both Playwright configs keep the go-live switch pinned off, so the suite as a whole proves today's site. A test that
 * needs the new tier rules asks for them here, through the founder's "See the app as" picker (`tierView`), which answers
 * as one tier with the rules on for this browser alone and changes nothing else.
 *
 * - `asVisitor(page)`: the tier view alone. The rules are on and nobody is signed in: the page is told `signedIn` is
 *   false. A visitor sees a FAIR shaper's locks, and is asked for a free account at Print.
 * - `asShaper(page, tier)`: the tier view, plus the brand stand-in's cookie. The stand-in is how this signed-out suite
 *   plays a signed-in shaper: the server counts its visitor as signed in (`lib/entitlements-server.ts`), so the page is
 *   told `signedIn` is true, and the picked tier decides what is locked. The stand-in's brand (`wide`) is only what an
 *   EPIC shaper's order form would carry; a FAIR or GOOD shaper's tier has no branding, so they are handed none.
 *
 * Whether the shaper is signed in comes from the server in both cases, never from Clerk in the browser: under this
 * suite's fake keys Clerk never finishes loading, so a test must never wait on it.
 *
 * Call either before the first `goto`.
 */
export async function asVisitor(page: Page, tier: TierId = "free"): Promise<void> {
  await tierView(page, tier);
}

export async function asShaper(page: Page, tier: TierId): Promise<void> {
  await tierView(page, tier);
  await brandStandIn(page, "wide");
}
