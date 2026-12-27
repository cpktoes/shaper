import { test, type Page } from "@playwright/test";
import { RACK_STAND_IN_COUNTS_COOKIE } from "../../lib/models/rack-stand-in";

/**
 * Plays a shaper who already has this many saved boards (Phase 28). The browser suite is signed out and has no
 * database, so nothing is ever really counted for it; this sets the practice counts cookie, which the dev server reads
 * in place of a count (`lib/rack-stand-in-server.ts`; honoured only because `playwright.config.ts` turns the practice
 * rack on, and never in a production build).
 *
 * - `saved`: how many boards the shaper has saved.
 * - `private`: how many of those are private (none unless said).
 * - `named: false`: the account has no display name yet (it has one unless said).
 *
 * A limit is only in force for a signed-in shaper, so pair this with `asShaper` (`plan.ts`): a tier view alone is a
 * visitor, and a visitor is never counted. With no call nothing changes for any test: no cookie, no practice count.
 *
 * Call it before the press it is about. It can be called again mid-test to change the numbers.
 */
export async function practiceCounts(
  page: Page,
  counts: { saved: number; private?: number; named?: boolean },
): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  const value = `${counts.saved}.${counts.private ?? 0}${counts.named === false ? ".unnamed" : ""}`;
  await page.context().addCookies([{ name: RACK_STAND_IN_COUNTS_COOKIE, value, url: baseURL }]);
}

/** Takes the practice counts away again: from here on nothing is counted for this browser. */
export async function clearPracticeCounts(page: Page): Promise<void> {
  await page.context().clearCookies({ name: RACK_STAND_IN_COUNTS_COOKIE });
}
