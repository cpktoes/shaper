import { expect, test, type Locator, type Page } from "@playwright/test";
import { TIER_NAMES, type PaidTierId } from "../lib/entitlements/tier-table";
import { LAUNCH_COPY } from "../lib/launch/launch-copy";
import { launchDatesOf, launchNoticeAt, type LaunchNotice } from "../lib/launch/launch-day";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { hideDevBadge } from "./helpers/dev-badge";
import { LAUNCH_DAY_AHEAD, launchDay } from "./helpers/launch-day";

/**
 * The pricing page while it can only be read (Phase 31, LAUNCH-03, D-07, D-13): before plans start, with a launch day
 * set, anyone can open it and nothing on it can buy. On a computer, an iPhone and an Android phone.
 *
 * The suite's server has plans off and no launch day, as the live site has until the founder sets one, so a test that
 * needs a day plays it for its own browser (`e2e/helpers/launch-day.ts`). Every expected word, day, price and board
 * number is read from the app's own files, never typed here: a line changed on the founder's words page fails this
 * until the screen follows.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const PAID: readonly PaidTierId[] = ["low", "high"];

/** What the server may say for a launch day right now, with plans off: the app's own rule, asked as the server asks it. */
const noticeFor = (day: string): LaunchNotice => launchNoticeAt(day, false, new Date());

/** The three lines of the page to be read for a launch day, in the words page's own words. */
function linesFor(day: string) {
  const notice = noticeFor(day);
  return {
    starts: LAUNCH_COPY.pricing.starts(notice)!,
    offer: LAUNCH_COPY.pricing.offer(notice, TIER_NAMES)!,
    cardStarts: LAUNCH_COPY.pricing.cardStarts(notice)!,
  };
}

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** Opens the pricing page and waits until React owns its switch: a tap on the server's markup alone reaches nothing. */
async function openPricing(page: Page): Promise<Locator> {
  await page.goto(PRICING_ROUTE);
  const pricing = page.locator("[data-pricing-page]");
  await expect(pricing).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
  return pricing;
}

const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);

/** The three added lines are on the page, in the words for this launch day. */
async function expectLines(page: Page, day: string) {
  const lines = linesFor(day);
  const pricing = page.locator("[data-pricing-page]");
  await expect(pricing.locator("[data-pricing-notice]")).toHaveText(lines.starts);
  await expect(pricing.locator("[data-pricing-offer]")).toHaveText(lines.offer);
  await expect(pricing.locator("[data-pricing-starts]")).toHaveText(PAID.map(() => lines.cardStarts));
  for (const tier of PAID) await expect(card(page, tier).locator("[data-pricing-starts]")).toHaveText(lines.cardStarts);
}

test.describe("the pricing page to be read before plans start (plan 31-05)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
  });

  test("vo0. a launch day ahead, nobody signed in: the page opens, says the day plans start and the early users' offer, and its cards hold no button", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const pricing = await openPricing(page);
    await expect(page).toHaveTitle(PRICING_COPY.pageTitle);
    await expect(pricing.getByRole("heading", { level: 1 })).toHaveText(PRICING_COPY.headline);

    // The lines carry the three days the app's own rule gives for that launch day.
    const days = launchDatesOf(LAUNCH_DAY_AHEAD)!;
    const lines = linesFor(LAUNCH_DAY_AHEAD);
    expect(noticeFor(LAUNCH_DAY_AHEAD).kind).toBe("dated");
    expect(lines.starts).toContain(days.launchDay);
    expect(lines.offer).toContain(days.lastFreeDay);
    expect(lines.offer).toContain(days.halfPriceDay);
    expect(lines.cardStarts).toContain(days.launchDay);
    await expectLines(page, LAUNCH_DAY_AHEAD);

    // The two lines stand above the cards, the day plans start first.
    const top = async (selector: string) => (await pricing.locator(selector).first().boundingBox())!.y;
    expect(await top("[data-pricing-notice]")).toBeLessThan(await top("[data-pricing-offer]"));
    expect(await top("[data-pricing-offer]")).toBeLessThan(await top("[data-pricing-cards]"));

    // Nothing to buy with: no button in the cards, no plan chooser, and the free plan's way in is still there.
    await expect(pricing.locator("[data-pricing-cards] button")).toHaveCount(0);
    await expect(pricing.locator("[data-pricing-choose], [data-pricing-start-paying]")).toHaveCount(0);
    await expect(card(page, "free").locator("[data-pricing-starts]")).toHaveCount(0);
    await expect(card(page, "free").locator("[data-pricing-start]")).toHaveText(PRICING_COPY.start);
  });
});
