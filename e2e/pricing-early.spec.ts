import { expect, test, type Locator, type Page } from "@playwright/test";
import { billingStandInLastHoursLaunch, billingStandInLastHoursNext, billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { foundersCents } from "../lib/billing/founders-guard";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { monthOfYearText, priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import type { PricingInterval } from "../lib/pricing/pricing-model";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { billingStandIn } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { asShaper, asVisitor } from "./helpers/plan";

/**
 * The pricing page for an early user, in every state one can be in (Phase 30, plan 30-07; FOUND-02, FOUND-03), on a
 * computer, an iPhone and an Android phone. One rule: the page shows each shaper the price the server would charge them
 * today, on the cards and in the table under them, by the month and by the year.
 *
 * Plan 30-13 (D-24): a plan bought in the free month is first paid for the day the free month ends, so the two
 * buttons of the free month say keep and get, and a plan bought and not yet charged is the shaper's own on its card.
 *
 * Every plan name, price, day and sentence is read from the file the page itself reads, never typed. The days are
 * worked out from the stand-in's own launch moment, in this browser's own time zone. A state the stand-in has no choice
 * for, an early user on a usual-price plan, is held by `lib/early-user-server.test.ts` and the model's own test.
 */

const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";
const PAID: readonly PaidTierId[] = [LOW, HIGH];
const INTERVALS: readonly PricingInterval[] = ["month", "year"];
const { early: EARLY } = PRICING_COPY;

const above = (page: Page) => page.locator("[data-pricing-early]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const halfLine = (page: Page, tier: string) => card(page, tier).locator("[data-pricing-early-price]");
const freeLine = (page: Page) => page.locator("[data-pricing-early-free]");
const yourPlanMark = (page: Page, tier: string) => card(page, tier).locator("[data-pricing-your-plan]");
const startPaying = (page: Page, tier: string) => page.locator(`[data-pricing-start-paying="${tier}"]`);
const choose = (page: Page, tier: string) => page.locator(`[data-pricing-choose="${tier}"]`);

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
async function openPricing(page: Page): Promise<void> {
  await page.goto(PRICING_ROUTE);
  await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
}

async function pick(page: Page, interval: PricingInterval): Promise<void> {
  const button = page.locator(`[data-pricing-interval="${interval}"]`);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** The two last whole days a choice's pretend shaper is told, in this browser's own time zone. */
async function daysOf(page: Page, choice: EarlyChoice): Promise<{ through: string; by: string }> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const dates = foundingDates(billingStandInLaunch(choice, new Date()))!;
  return { through: lastWholeDayText(dates.freeUntil, zone)!, by: lastWholeDayText(dates.halfPriceUntil, zone)! };
}

const often = (interval: PricingInterval) => (interval === "month" ? PRICING_COPY.aMonth : PRICING_COPY.aYear);

/** One card, and its column in the table, at a price; with the half-price line under it, or with none. */
async function expectPrice(page: Page, tier: PaidTierId, interval: PricingInterval, cents: number, half: boolean): Promise<void> {
  await expect(card(page, tier).locator("[data-pricing-price]")).toHaveText(`${priceText(cents)} ${often(interval)}`);
  await expect(page.locator(`[data-pricing-head="${tier}"]`)).toHaveText(`${TIER_NAMES[tier]} ${priceText(cents)} ${often(interval)}`);
  if (half) {
    await expect(halfLine(page, tier)).toHaveText(EARLY.halfPrice(`${priceText(TIER_PRICE_CENTS[tier][interval])} ${often(interval)}`));
  } else await expect(halfLine(page, tier)).toHaveCount(0);
}

/** The free month's own button: it keeps the plan at the price its card shows, by the month and by the year, on one line. */
async function expectKeepButton(page: Page, at = ""): Promise<void> {
  const button = startPaying(page, LOW);
  for (const interval of INTERVALS) {
    await pick(page, interval);
    await expect(button, at).toHaveText(EARLY.keepPlan(TIER_NAMES[LOW], priceText(foundersCents(LOW, interval)!), interval));
    await expect(button, at).not.toContainText(/pay|paid/i);
    // The words' own box, drawn: one line of them, clear of both of the button's ends.
    const { rows, left, right } = await button.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const frame = el.getBoundingClientRect();
      return { rows: new Set([...range.getClientRects()].map((one) => Math.round(one.top))).size, left: words.left - frame.left, right: frame.right - words.right };
    });
    expect(rows, `${at} ${interval}: one line`).toBe(1);
    expect(left, `${at} ${interval}: room at the start`).toBeGreaterThanOrEqual(4);
    expect(right, `${at} ${interval}: room at the end`).toBeGreaterThanOrEqual(4);
  }
  await pick(page, "month");
}

/** Both paid cards at half price, by the month and by the year, each figure with its worth the other way. */
async function expectBothHalf(page: Page): Promise<void> {
  for (const interval of INTERVALS) {
    await pick(page, interval);
    for (const tier of PAID) {
      const year = foundersCents(tier, "year")!;
      await expectPrice(page, tier, interval, foundersCents(tier, interval)!, true);
      await expect(card(page, tier)).toContainText(
        interval === "month" ? PRICING_COPY.orAYear(priceText(year)) : PRICING_COPY.aMonthPaidYearly(monthOfYearText(year)),
      );
    }
  }
  await pick(page, "month");
}

/** The page anyone sees: the usual prices by the month and by the year, and not one early mark. */
async function expectNothingEarly(page: Page): Promise<void> {
  for (const interval of INTERVALS) {
    await pick(page, interval);
    for (const tier of PAID) await expectPrice(page, tier, interval, TIER_PRICE_CENTS[tier][interval], false);
  }
  await expect(above(page)).toHaveCount(0);
  await expect(freeLine(page)).toHaveCount(0);
  await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
  await pick(page, "month");
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** The early lines are whole, inside the screen, in their own order, and nothing pushes the page sideways. */
async function expectAllInside(page: Page, at: string): Promise<void> {
  const width = page.viewportSize()!.width;
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const root = document.documentElement;
          const scroller = document.querySelector("[data-pricing-page]")!;
          return [root.scrollWidth - root.clientWidth, scroller.scrollWidth - scroller.clientWidth];
        }),
      { message: `nothing scrolls sideways at ${at}` },
    )
    .toEqual([0, 0]);
  const lines = page.locator("[data-pricing-early], [data-pricing-early-price], [data-pricing-early-free], [data-pricing-start-paying]");
  for (const line of await lines.all()) {
    const { x, width: wide } = await box(line);
    expect(x, at).toBeGreaterThanOrEqual(0);
    expect(x + wide, at).toBeLessThanOrEqual(width + 0.5);
    const cut = await line.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
    expect(cut[0], `${at}: a line is cut at its side`).toBeLessThanOrEqual(1);
    expect(cut[1], `${at}: a line is cut at its foot`).toBeLessThanOrEqual(1);
  }
  const line = await box(above(page));
  const cards = await box(page.locator("[data-pricing-cards]"));
  expect(line.y + line.height, `${at}: the sentence stands above the cards`).toBeLessThanOrEqual(cards.y);
}

test.describe("the pricing page for an early user (plan 30-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
  });

  for (const choice of ["early-free", "early-last-week"] as const) {
    test(`pe1. ${choice}, in the free month: the sentence above the cards with the last day for half price, the lower card with the free month's last day, both plans at half price by the month and by the year, and the two buttons say keep and get, neither that anything is paid`, async ({
      page,
    }) => {
      await asEarlyUser(page, choice);
      await openPricing(page);
      const { through, by } = await daysOf(page, choice);
      // Plan 30-10: one sentence in the free month and after it. The free month's own day is on the lower card, below.
      await expect(above(page)).toHaveText(EARLY.aboveStart(by));
      await expect(above(page)).toBeVisible();
      await expectBothHalf(page);
      await expect(yourPlanMark(page, LOW)).toBeVisible();
      await expect(freeLine(page)).toHaveCount(1);
      await expect(card(page, LOW).locator("[data-pricing-early-free]")).toHaveText(EARLY.freeThrough(through));
      // Plan 30-13 (D-24): nothing is paid on the day a plan is bought in the free month, and neither button says so.
      // The one that keeps the plan says the price its card shows (the founder, 2026-12-31).
      await expectKeepButton(page);
      await expect(startPaying(page, HIGH)).toHaveText(EARLY.getPlanNow(TIER_NAMES[HIGH]));
      for (const tier of PAID) await expect(startPaying(page, tier)).not.toContainText(/pay/i);
      await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(2);
      for (const tier of PAID) await expect(choose(page, tier)).toHaveCount(0);
    });
  }

  test("pe1b. early-last-hours, with under two hours of the free month left: the same page as in the free month, with the two buttons that say keep and get", async ({ page }) => {
    const now = new Date();
    test.skip(
      billingStandInLastHoursLaunch(now) === null,
      `No free month ends within two hours of ${now.toISOString()}: none ends on Mar 29 to 31 or on the 31st after a month of thirty days. This row can next run from ${billingStandInLastHoursNext(now).toISOString()}.`,
    );
    await asEarlyUser(page, "early-last-hours");
    await openPricing(page);
    const { through, by } = await daysOf(page, "early-last-hours");
    await expect(above(page)).toHaveText(EARLY.aboveStart(by));
    await expectBothHalf(page);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    await expect(freeLine(page)).toHaveCount(1);
    await expect(card(page, LOW).locator("[data-pricing-early-free]")).toHaveText(EARLY.freeThrough(through));
    await expectKeepButton(page);
    await expect(startPaying(page, HIGH)).toHaveText(EARLY.getPlanNow(TIER_NAMES[HIGH]));
  });

  test("pe1c. the button that keeps the plan stays on one line, by the month and by the year, on this screen, on a phone on its side and in a computer's window at its narrowest", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await openPricing(page);
    const own = page.viewportSize()!;
    for (const size of [own, { width: 844, height: 340 }, { width: 820, height: 900 }, { width: 360, height: 640 }]) {
      await page.setViewportSize(size);
      await expectKeepButton(page, `${size.width} wide`);
    }
  });

  test("pe2. early-after-free, the free month over and the 60 days open: the sentence that either plan can be started, both at half price, and the usual Choose buttons", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-after-free");
    await openPricing(page);
    const { by } = await daysOf(page, "early-after-free");
    await expect(above(page)).toHaveText(EARLY.aboveStart(by));
    await expectBothHalf(page);
    await expect(yourPlanMark(page, "free")).toBeVisible();
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    for (const tier of PAID) await expect(choose(page, tier)).toHaveText(PRICING_COPY.choose(TIER_NAMES[tier]));
  });

  test("pe3. early-good-month, paying for the lower plan at half price inside the 60 days: the sentence about moving up, their own card at the price they pay, and the higher plan at half price", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-good-month");
    await openPricing(page);
    const { by } = await daysOf(page, "early-good-month");
    await expect(above(page)).toHaveText(EARLY.aboveMoveUp(TIER_NAMES[HIGH], by));
    await expectBothHalf(page);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    await expect(choose(page, HIGH)).toHaveText(PRICING_COPY.choose(TIER_NAMES[HIGH]));
  });

  test("pe3b. early-waiting-good, the lower plan bought in the free month and not yet charged: Your plan on its card, no line that it is free through a day, no button that buys, the sentence about moving up above the cards, and the higher plan at half price by its usual button", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-waiting-good");
    await openPricing(page);
    const { by } = await daysOf(page, "early-waiting-good");
    await expect(above(page)).toHaveText(EARLY.aboveMoveUp(TIER_NAMES[HIGH], by));
    await expect(above(page)).toBeVisible();
    await expectBothHalf(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    // The plan is bought, so the card no longer says it is free through a day with no card needed.
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    await expect(choose(page, LOW)).toHaveCount(0);
    await expect(choose(page, HIGH)).toHaveText(PRICING_COPY.choose(TIER_NAMES[HIGH]));
  });

  test("pe3c. early-paid-epic, the higher plan bought in the free month and paid for that day: Your plan on its card at the price they will pay, no line that anything is free, no button that buys, and no sentence above the cards", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-paid-epic");
    await openPricing(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(yourPlanMark(page, HIGH)).toBeVisible();
    // Nothing is left to start or to move up to, so no sentence above the cards offers either.
    await expect(above(page)).toHaveCount(0);
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    await expect(choose(page, HIGH)).toHaveCount(0);
    // Their own plan is by the year, at the early user's price, with the usual one beside it.
    await pick(page, "year");
    await expectPrice(page, HIGH, "year", foundersCents(HIGH, "year")!, true);
    await pick(page, "month");
  });

  test("pe3d. early-waiting-cancelled, the lower plan bought in the free month and cancelled before its first payment: still Your plan on its card until it stops, with no line that it is free and no button that buys", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-waiting-cancelled");
    await openPricing(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
  });

  test("pe4. early-good-late, still paying half price after the 60 days: no sentence above the cards, their own card at the price they pay by the month, and everything else at its usual price", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-good-late");
    await openPricing(page);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    await expect(above(page)).toHaveCount(0);
    await expectPrice(page, LOW, "month", foundersCents(LOW, "month")!, true);
    await expectPrice(page, HIGH, "month", TIER_PRICE_CENTS[HIGH].month, false);
    // By the year is not the plan they hold: what the server would charge today, for both.
    await pick(page, "year");
    for (const tier of PAID) await expectPrice(page, tier, "year", TIER_PRICE_CENTS[tier].year, false);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
  });

  test("pe5. everyone with nothing early to see reads the page anyone sees: a visitor, a shaper who is not an early user, and an early user past the 60 days", async ({ page }) => {
    await asVisitor(page);
    await openPricing(page);
    await expectNothingEarly(page);

    await asShaper(page, "free");
    await openPricing(page);
    await expect(yourPlanMark(page, "free")).toBeVisible();
    await expectNothingEarly(page);

    // On the lower plan at its usual price, and never an early user.
    await asShaper(page, LOW);
    await billingStandIn(page, "good-month");
    await openPricing(page);
    await expect(yourPlanMark(page, LOW)).toBeVisible();
    await expectNothingEarly(page);

    await asEarlyUser(page, "early-after-60");
    await openPricing(page);
    await expect(yourPlanMark(page, "free")).toBeVisible();
    await expectNothingEarly(page);
  });

  test("pe6. an account held on the higher plan for good, the site owner's own: nothing early and no button that pays, wherever the 60 days stand", async ({ page }) => {
    for (const choice of ["early-free", "early-last-week", "early-after-free"] as const) {
      await asShaper(page, HIGH);
      await billingStandIn(page, choice);
      await openPricing(page);
      await expect(yourPlanMark(page, HIGH), choice).toBeVisible();
      await expectNothingEarly(page);
    }
  });

  test("pe7. on this screen and on a phone on its side nothing is cut off, and nothing pushes the page sideways", async ({ page }) => {
    const upright = page.viewportSize()!;
    for (const choice of ["early-free", "early-after-free", "early-good-month", "early-waiting-good"] as const) {
      await page.setViewportSize(upright);
      await asEarlyUser(page, choice);
      await openPricing(page);
      await expect(above(page)).toBeVisible();
      for (const screen of [upright, { width: 844, height: 340 }]) {
        await page.setViewportSize(screen);
        for (const interval of INTERVALS) {
          await pick(page, interval);
          await expectAllInside(page, `${choice}, ${interval}, ${screen.width} wide`);
        }
      }
    }
  });
});
