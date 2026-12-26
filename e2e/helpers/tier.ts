import { expect, test, type Locator, type Page } from "@playwright/test";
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

/**
 * Presses one choice in the picker's row and waits for the refreshed page to show it picked, pressing again if the press
 * did not take (Phase 27 code review, IN-02). The row can move under a press: YOUR BRAND above it grows when its form
 * arrives, a moment after the last choice already reads as picked, and a click whose release lands elsewhere is lost.
 * Pressing again is safe: the picker ignores a press on the choice already shown.
 */
export async function pressUntilPicked(choice: Locator): Promise<void> {
  await expect(async () => {
    if ((await choice.getAttribute("aria-pressed")) !== "true") await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  }).toPass({ timeout: 90_000 });
}
