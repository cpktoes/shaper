import { test, type Page } from "@playwright/test";
import { TIER_VIEW_COOKIE, type TierView } from "../../lib/entitlements/reader";

/**
 * Shows the app as one tier (Phase 25, D-05, D-07): sets the dev picker's cookie, which the dev server's one reader
 * reads for every check on the page and every Server Action (`lib/entitlements-server.ts`; honoured only because
 * `playwright.config.ts` turns the picker on, and never in a production build). `free`, `low` and `high` answer as that
 * tier with the new rules on; `live-today` answers as the live site is today; `live-interim` (Phase 26, D-11) answers as
 * the live site will be until charging starts, which for this signed-out suite is today's visitor, Export .brd File
 * included (pair it with the brand stand-in's cookie to see a signed-in shaper in that state). With no call, nothing
 * is picked: the signed-out visitor (or a stand-in's pretend shaper) decides under the suite's pinned switch.
 *
 * Call it before the first `goto`.
 */
export async function tierView(page: Page, choice: TierView): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: TIER_VIEW_COOKIE, value: choice, url: baseURL }]);
}
