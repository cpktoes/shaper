import { expect, test, type Page } from "@playwright/test";
import { BILLING_COPY, KEPT_BOARDS_WORDS } from "../lib/billing/billing-copy";
import { billingStandInFacts, billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { planDayText } from "../lib/billing/plan-view";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { billingStandIn, openYourPlan, yourPlan } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { dismissStrips } from "./helpers/guide";
import { asShaper } from "./helpers/plan";

/**
 * Your plan for an early user, in every state the stand-in can play (Phase 30, plan 30-07; D-12, D-13, D-15, D-21), on a
 * computer, an iPhone and an Android phone. Every sentence, price and plan name is read from the file the page itself
 * reads, and every day is worked out from the stand-in's own launch moment, in this browser's own time zone.
 *
 * An early user whose plan ended inside the 60 days has no choice of its own in the stand-in. That view is today's words
 * for a plan that ended with the one half-price sentence after them, drawn by the same line the states here draw.
 */

const PLAN = BILLING_COPY.yourPlan;
const EARLY = EARLY_USER_COPY.yourPlan;

const title = (page: Page) => yourPlan(page).locator("[data-your-plan-name]");
const lines = (page: Page) => yourPlan(page).locator("[data-your-plan-line]");
/** The marks of the buttons drawn, in order. */
const buttons = (page: Page) =>
  yourPlan(page)
    .locator("button, a")
    .evaluateAll((all) => all.map((el) => el.getAttributeNames().find((name) => name.startsWith("data-your-plan-"))));

/** The days a choice's pretend shaper is told, in this browser's own time zone. */
async function daysOf(page: Page, choice: EarlyChoice) {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const now = new Date();
  const dates = foundingDates(billingStandInLaunch(choice, now))!;
  return {
    through: lastWholeDayText(dates.freeUntil, zone)!,
    by: lastWholeDayText(dates.halfPriceUntil, zone)!,
    ended: planDayText(dates.freeUntil, zone)!,
    renews: planDayText(billingStandInFacts(choice, now).paidPeriodEnd, zone),
  };
}

/** Every early sentence begins one of these ways, whatever its day. */
const EARLY_BEGINNINGS = [EARLY.freeThrough("|"), EARLY.startBy("|"), EARLY.freeMonthEnded("|"), EARLY.halfPrice].map((sentence) => sentence.split("|")[0]);

async function expectNoEarlySentence(page: Page): Promise<void> {
  const said = (await yourPlan(page).innerText()).replace(/\s+/g, " ");
  for (const beginning of EARLY_BEGINNINGS) expect(said).not.toContain(beginning);
}

test.describe("Your plan for an early user (plan 30-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await dismissStrips(page);
    await hideDevBadge(page);
  });

  for (const choice of ["early-free", "early-last-week"] as const) {
    test(`ye1. ${choice}, in the free month: free through its last whole day with no card, by which day either plan is half price, and See Plans alone`, async ({ page }) => {
      await asEarlyUser(page, choice);
      await openYourPlan(page);
      await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "free-month");
      await expect(title(page)).toHaveText(PLAN.planName(TIER_NAMES.low));
      const { through, by } = await daysOf(page, choice);
      await expect(lines(page)).toHaveText([EARLY.freeThrough(through), EARLY.startBy(by)]);
      expect(await buttons(page)).toEqual(["data-your-plan-see-plans"]);
      // A plain link, so Clerk's own window closes behind it.
      await expect(yourPlan(page).locator("a[data-your-plan-see-plans]")).toHaveAttribute("href", PRICING_ROUTE);
    });
  }

  test("ye2. early-after-free, the free month over: the day it ended, that every board is kept, by which day either plan is half price, and See Plans", async ({ page }) => {
    await asEarlyUser(page, "early-after-free");
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "none");
    await expect(title(page)).toHaveText(PLAN.planName(TIER_NAMES.free));
    const { ended, by } = await daysOf(page, "early-after-free");
    await expect(lines(page)).toHaveText([EARLY.freeMonthEnded(ended), KEPT_BOARDS_WORDS, EARLY.startBy(by)]);
    expect(await buttons(page)).toEqual(["data-your-plan-see-plans"]);
  });

  for (const choice of ["early-good-month", "early-good-late"] as const) {
    test(`ye3. ${choice}, paying half price: the price they really pay, that it is the early user's, and the day it renews, with the buttons any paid plan has`, async ({ page }) => {
      await asEarlyUser(page, choice);
      await openYourPlan(page);
      await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
      await expect(title(page)).toHaveText(PLAN.planName(TIER_NAMES.low));
      const { renews } = await daysOf(page, choice);
      await expect(lines(page)).toHaveText([PLAN.price.month(priceText(foundersCents("low", "month")!)), EARLY.halfPrice, PLAN.renews(renews!)]);
      expect(await buttons(page)).toEqual(["data-your-plan-card", "data-your-plan-bills", "data-your-plan-cancel"]);
      // Moving up is offered as it was, under the plan's own block.
      await expect(page.locator("[data-your-plan-move-up]")).toHaveText(BILLING_COPY.moveUp.button(TIER_NAMES.high));
    });
  }

  test("ye4. early-after-60, everything over and nothing started: the free plan's page exactly as anyone on it reads it", async ({ page }) => {
    await asEarlyUser(page, "early-after-60");
    await openYourPlan(page);
    await expect(title(page)).toHaveText(PLAN.planName(TIER_NAMES.free));
    await expect(lines(page)).toHaveText([PLAN.free]);
    await expectNoEarlySentence(page);
    const early = await yourPlan(page).innerText();
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openYourPlan(page);
    await expect(lines(page)).toHaveText([PLAN.free]);
    expect(await yourPlan(page).innerText()).toBe(early);
  });

  test("ye5. an account held on the higher plan for good, the site owner's own, beside early-free: the given plan's own words, no early sentence and nothing to press", async ({ page }) => {
    await asShaper(page, "high");
    await billingStandIn(page, "early-free");
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "granted");
    await expect(title(page)).toHaveText(PLAN.planName(TIER_NAMES.high));
    await expect(lines(page)).toHaveText([PLAN.granted(TIER_NAMES.high)]);
    expect(await buttons(page)).toEqual([]);
    await expectNoEarlySentence(page);
  });
});
