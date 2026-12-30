import { expect, test, type Locator, type Page } from "@playwright/test";
import { LIMITS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { FAQ_LINKS, FAQ_ROUTE } from "../lib/faq/faq-links";
import { LAUNCH_COPY } from "../lib/launch/launch-copy";
import { launchDatesOf, launchNoticeAt, type LaunchNotice } from "../lib/launch/launch-day";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { monthOfYearText, priceText } from "../lib/pricing/price-text";
import { PRICING_COPY, boardsBullet } from "../lib/pricing/pricing-copy";
import { buildPricingModel } from "../lib/pricing/pricing-model";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST, launchDay } from "./helpers/launch-day";
import { asVisitor } from "./helpers/plan";
import { tierView } from "./helpers/tier";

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

/** Any day written the way the app writes one, or with its month in full. */
const WRITTEN_DAY = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}, \d{4}\b/;
/** A text as a pattern that finds exactly those letters. */
const asWritten = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The marks of everything that chooses a plan, starts paying or opens a shaper's own plan. */
const BUYING = "[data-pricing-choose], [data-pricing-start-paying], [data-agreement], [data-manage-your-plan]";
/** Everything a mouse, a finger or a keyboard can press. */
const PRESSABLE = "a, button, input, select, textarea, summary, label, [role='button'], [role='link'], [role='checkbox'], [role='switch'], [tabindex]:not([tabindex='-1']), [contenteditable]";
/** The three lines this plan adds. */
const ADDED = "[data-pricing-notice], [data-pricing-offer], [data-pricing-starts]";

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
const interval = (page: Page, which: "month" | "year") => page.locator(`[data-pricing-interval="${which}"]`);

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/**
 * The pricing address answers as an address that does not exist: the app's not-found page, a 404, and the not-found
 * page's own tab title.
 */
async function expectNotFound(page: Page, when: string) {
  const response = await page.goto(PRICING_ROUTE);
  await expect(page.locator("[data-not-found-page]"), when).toBeVisible(SERVER);
  await expect(page.locator("[data-pricing-page]"), when).toHaveCount(0);
  await expect(page, when).toHaveTitle(NOT_FOUND_COPY.pageTitle);
  await expect(page.getByText(PRICING_COPY.headline), when).toHaveCount(0);
  expect(response?.status(), when).toBe(404);
}

/**
 * Everything the ordinary page says about the plans is here, from the same tier table: the headline and lead, the
 * switch, each paid plan's price by the month and by the year, each card's bullets and board number, the tax line, the
 * three promises and the side-by-side table with its rows.
 */
async function expectThePlans(page: Page) {
  const pricing = page.locator("[data-pricing-page]");
  await expect(page).toHaveTitle(PRICING_COPY.pageTitle);
  await expect(pricing.getByRole("heading", { level: 1 })).toHaveText(PRICING_COPY.headline);
  await expect(pricing.locator("h1 + p")).toHaveText(PRICING_COPY.lead);
  await expect(pricing.locator("[data-pricing-name]")).toHaveText(TIER_IDS.map((tier) => TIER_NAMES[tier]));

  const model = buildPricingModel();
  const head = (tier: string) => pricing.locator(`[data-pricing-head="${tier}"]`);
  await expect(interval(page, "month")).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, "free").locator("[data-pricing-price]")).toHaveText(PRICING_COPY.free);
  for (const tier of PAID) {
    const { month, year } = TIER_PRICE_CENTS[tier];
    await expect(card(page, tier).locator("[data-pricing-price]")).toHaveText(`${priceText(month)} ${PRICING_COPY.aMonth}`);
    await expect(card(page, tier)).toContainText(PRICING_COPY.orAYear(priceText(year)));
    await expect(head(tier)).toHaveText(`${TIER_NAMES[tier]} ${priceText(month)} ${PRICING_COPY.aMonth}`);
  }
  // The switch works, and the year's prices are the tier table's too.
  await interval(page, "year").click();
  await expect(interval(page, "year")).toHaveAttribute("aria-pressed", "true");
  for (const tier of PAID) {
    const { year } = TIER_PRICE_CENTS[tier];
    await expect(card(page, tier).locator("[data-pricing-price]")).toHaveText(`${priceText(year)} ${PRICING_COPY.aYear}`);
    await expect(card(page, tier).locator("[data-pricing-month-worth]")).toHaveText(PRICING_COPY.aMonthPaidYearly(monthOfYearText(year)));
    await expect(head(tier)).toHaveText(`${TIER_NAMES[tier]} ${priceText(year)} ${PRICING_COPY.aYear}`);
  }
  await interval(page, "month").click();
  await expect(interval(page, "month")).toHaveAttribute("aria-pressed", "true");

  // Each card's bullets are the model's, and its board number is the tier table's.
  for (const one of model.cards) {
    const keys = await card(page, one.tier).locator("[data-pricing-bullet]").evaluateAll((els) => els.map((el) => el.getAttribute("data-pricing-bullet")));
    expect(keys).toEqual(one.bullets.map((bullet) => bullet.key));
    const boards = one.bullets.find((bullet) => bullet.boards);
    expect(boards?.boards?.saved).toBe(LIMITS[one.tier].savedBoards);
    await expect(card(page, one.tier).locator(`[data-pricing-bullet="${boards!.key}"]`)).toHaveText(boardsBullet(boards!.boards!));
    await expect(card(page, one.tier).locator(`[data-pricing-bullet="${boards!.key}"]`)).toContainText(String(LIMITS[one.tier].savedBoards));
  }

  await expect(pricing.locator("[data-pricing-tax]")).toHaveText(PRICING_COPY.tax);
  await expect(pricing.locator("[data-pricing-promises]")).toContainText(PRICING_COPY.promises.oneBoard.body(TIER_NAMES.free));
  await expect(pricing.getByRole("heading", { name: PRICING_COPY.table.heading })).toBeVisible();
  const rows = await pricing.locator("[data-pricing-row]").evaluateAll((els) => els.map((el) => el.getAttribute("data-pricing-row")));
  expect(rows).toEqual(model.groups.flatMap((group) => group.rows.map((row) => row.key)));
  expect(rows.length).toBeGreaterThan(0);
}

/** The page can only be read: nothing on it buys, no plan is the reader's own, and the free plan's way in is still there. */
async function expectNothingToBuy(page: Page) {
  const pricing = page.locator("[data-pricing-page]");
  await expect(pricing.locator("[data-pricing-cards] button")).toHaveCount(0);
  await expect(page.locator(BUYING)).toHaveCount(0);
  await expect(pricing.locator("[data-pricing-your-plan]")).toHaveCount(0);
  await expect(card(page, "free").locator("[data-pricing-starts]")).toHaveCount(0);
  await expect(card(page, "free").locator("[data-pricing-start]")).toHaveText(PRICING_COPY.start);
}

/** Every dollar figure on the page, as it is written. */
async function figuresOn(page: Page): Promise<string[]> {
  return (await page.locator("[data-pricing-page]").innerText()).match(/\$\d+(?:\.\d+)?/g) ?? [];
}

/** Neither the document nor the page's own scroller is wider than the screen. */
async function expectNothingSideways(page: Page, at: string) {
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
}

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
    await expectNothingToBuy(page);
  });

  test("vo1. with no launch day, or a mistyped one, the page is an address that does not exist: plans off, and at interim", async ({ page }) => {
    // Two slips a typing hand makes: a month with no leading zero, and a day that month does not have.
    const mistyped = ["2098-6-15", "2098-02-30"];
    for (const view of [null, "live-interim"] as const) {
      const state = view ? "at interim" : "plans off";
      await page.context().clearCookies();
      if (view) await tierView(page, view);
      await expectNotFound(page, `${state}, no launch day`);
      for (const day of mistyped) {
        expect(noticeFor(day).kind).toBe("none");
        await launchDay(page, day);
        await expectNotFound(page, `${state}, launch day typed ${day}`);
      }
    }
  });

  test("vo2. a launch day ahead, plans off and at interim: the ordinary page's own plans, prices, board numbers and table, with the three lines", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      await page.context().clearCookies();
      if (view) await tierView(page, view);
      await launchDay(page, LAUNCH_DAY_AHEAD);
      await openPricing(page);
      await expectThePlans(page);
      await expectLines(page, LAUNCH_DAY_AHEAD);
      await expectNothingToBuy(page);
    }
  });

  test("vo3. the suite's signed-in shaper is sent the visitor's page, word for word: no plan is theirs and there is no Manage Your Plan line", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      await page.context().clearCookies();
      if (view) await tierView(page, view);
      await launchDay(page, LAUNCH_DAY_AHEAD);
      const visitor = await (await openPricing(page)).innerText();
      expect(visitor).toContain(linesFor(LAUNCH_DAY_AHEAD).starts);

      await brandStandIn(page, "wide");
      const shaper = await (await openPricing(page)).innerText();
      expect(shaper).toBe(visitor);
      await expectNothingToBuy(page);
      await expectLines(page, LAUNCH_DAY_AHEAD);
    }
    // And the server did count that browser as signed in: with plans on, the same stand-in is marked on its own plan.
    await tierView(page, "low");
    await openPricing(page);
    await expect(card(page, "low").locator("[data-pricing-your-plan]")).toHaveText(PRICING_COPY.yourPlan);
  });

  test("vo4. the launch day past and plans still off: the page stays open, every line is undated, and it never says plans have started", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_PAST);
    const pricing = await openPricing(page);
    expect(noticeFor(LAUNCH_DAY_PAST).kind).toBe("soon");
    await expectThePlans(page);
    await expectLines(page, LAUNCH_DAY_PAST);
    await expectNothingToBuy(page);

    // The dated lines' own openings, read from the words with the day cut off, are nowhere on the page.
    const day = launchDatesOf(LAUNCH_DAY_AHEAD)!.launchDay;
    const dated = linesFor(LAUNCH_DAY_AHEAD);
    const [startsOn, starts] = [dated.starts, dated.cardStarts].map((line) => line.slice(0, line.indexOf(day)).trim());
    expect(startsOn.length).toBeGreaterThan(0);
    expect(starts.length).toBeGreaterThan(0);
    const text = await pricing.innerText();
    expect(text).not.toContain(startsOn);
    expect(text).not.toMatch(new RegExp(`${asWritten(starts)}\\s+${WRITTEN_DAY.source}`));
    // No day at all is written anywhere on it.
    expect(text).not.toMatch(WRITTEN_DAY);
    for (const line of Object.values(linesFor(LAUNCH_DAY_PAST))) expect(line).not.toMatch(WRITTEN_DAY);
  });

  test("vo5. plans on with the launch day still set: the ordinary page by itself, its buying buttons back and the added lines gone", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const pricing = await openPricing(page);
    await expectLines(page, LAUNCH_DAY_AHEAD);

    // The same browser with the same launch-day cookie, asked once plans are on. Nothing else is done.
    await asVisitor(page);
    await openPricing(page);
    await expect(page).toHaveTitle(PRICING_COPY.pageTitle);
    await expect(pricing.locator(ADDED)).toHaveCount(0);
    for (const tier of PAID) await expect(card(page, tier).locator(`[data-pricing-choose="${tier}"]`)).toHaveText(PRICING_COPY.choose(TIER_NAMES[tier]));
    await expect(card(page, "free").locator("[data-pricing-start]")).toHaveText(PRICING_COPY.start);
    expect(await pricing.innerText()).not.toMatch(WRITTEN_DAY);
  });

  test("vo6. none of the four half prices is on the page to be read, by the month or the year, dated or undated", async ({ page }) => {
    // Worked out here as half of each normal price, as the ordinary page's own test does; the catalogue is never read.
    const honest = new Set(PAID.flatMap((tier) => [priceText(TIER_PRICE_CENTS[tier].month), priceText(TIER_PRICE_CENTS[tier].year), monthOfYearText(TIER_PRICE_CENTS[tier].year)]));
    const halves = PAID.flatMap((tier) => [TIER_PRICE_CENTS[tier].month / 2, TIER_PRICE_CENTS[tier].year / 2]).map(priceText);
    expect(halves).toHaveLength(4);
    expect(halves.filter((half) => honest.has(half))).toEqual([]);
    for (const day of [LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST]) {
      await launchDay(page, day);
      await openPricing(page);
      await expectLines(page, day);
      for (const which of ["month", "year"] as const) {
        await interval(page, which).click();
        await expect(interval(page, which)).toHaveAttribute("aria-pressed", "true");
        const figures = await figuresOn(page);
        expect(figures.length).toBeGreaterThan(0);
        for (const half of halves) expect(figures, `${day}, by the ${which}`).not.toContain(half);
        for (const figure of figures) expect(honest.has(figure), `${figure} on ${day}, by the ${which}`).toBe(true);
      }
    }
  });

  test("vo7. the link to the plan questions stands under the cards on the page to be read and on the ordinary page, and opens them", async ({ page }) => {
    const walk = async (form: string) => {
      const pricing = await openPricing(page);
      const link = pricing.locator("[data-pricing-faq]");
      await expect(link, form).toHaveCount(1);
      await expect(link, form).toHaveText(FAQ_LINKS.link);
      await expect(link, form).toHaveAttribute("href", FAQ_ROUTE);
      // Under the three cards and the tax line, above the promises.
      const [cards, tax, faq, promises] = await Promise.all(["[data-pricing-cards]", "[data-pricing-tax]", "[data-pricing-faq]", "[data-pricing-promises]"].map((selector) => box(pricing.locator(selector))));
      expect(tax.y, form).toBeGreaterThanOrEqual(cards.y + cards.height);
      expect(faq.y, form).toBeGreaterThanOrEqual(tax.y + tax.height - 1);
      expect(promises.y, form).toBeGreaterThanOrEqual(faq.y + faq.height - 1);
      await link.scrollIntoViewIfNeeded();
      await expect(async () => {
        if (new URL(page.url()).pathname !== FAQ_ROUTE) await link.click({ timeout: 5_000 });
        await expect(page).toHaveURL((url) => url.pathname === FAQ_ROUTE, { timeout: 15_000 });
      }).toPass(SERVER);
      await expect(page.locator("[data-faq-page]"), form).toBeVisible(SERVER);
      await expect(page, form).toHaveTitle(FAQ_LINKS.pageTitle);
    };
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await walk("the page to be read");
    await asVisitor(page);
    await walk("the ordinary page");
  });

  test("vo8. on a phone nothing scrolls sideways at its narrowest, the two lines wrap inside the column, and each start line sits inside its card", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's width");
    const upright = page.viewportSize()!;
    for (const day of [LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST]) {
      await launchDay(page, day);
      const pricing = await openPricing(page);
      for (const width of [upright.width, 360]) {
        await page.setViewportSize({ width, height: upright.height });
        const at = `${day}, ${width} wide`;
        await expectNothingSideways(page, at);
        await expectLines(page, day);
        // The column is the cards' own width: both lines start and end inside it, and are not cut off.
        const column = await box(pricing.locator("[data-pricing-cards]"));
        for (const selector of ["[data-pricing-notice]", "[data-pricing-offer]"]) {
          const line = pricing.locator(selector);
          const drawn = await box(line);
          expect(drawn.x, `${selector} at ${at}`).toBeGreaterThanOrEqual(column.x - 0.5);
          expect(drawn.x + drawn.width, `${selector} at ${at}`).toBeLessThanOrEqual(column.x + column.width + 0.5);
          expect(await line.evaluate((el) => el.scrollWidth - el.clientWidth), `${selector} at ${at}`).toBeLessThanOrEqual(0);
        }
        // The offer is a long sentence: on a phone it runs to more than one row, and none of it is lost.
        const offer = pricing.locator("[data-pricing-offer]");
        const row = await offer.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
        expect((await box(offer)).height, at).toBeGreaterThanOrEqual(row * 2 - 1);
        for (const tier of PAID) {
          const [around, starts] = [await box(card(page, tier)), await box(card(page, tier).locator("[data-pricing-starts]"))];
          expect(starts.x, `${tier} at ${at}`).toBeGreaterThanOrEqual(around.x);
          expect(starts.x + starts.width, `${tier} at ${at}`).toBeLessThanOrEqual(around.x + around.width);
          expect(starts.y, `${tier} at ${at}`).toBeGreaterThanOrEqual(around.y);
          expect(starts.y + starts.height, `${tier} at ${at}`).toBeLessThanOrEqual(around.y + around.height);
          expect(await card(page, tier).locator("[data-pricing-starts]").evaluate((el) => el.scrollWidth - el.clientWidth), `${tier} at ${at}`).toBeLessThanOrEqual(0);
        }
        // By the year the cards' words change; still nothing runs off the side.
        await interval(page, "year").click();
        await expectNothingSideways(page, `${at}, yearly`);
        await interval(page, "month").click();
      }
      await page.setViewportSize(upright);
    }
  });

  /**
   * Presses everything on the page to be read that could be pressed, and a few things that could not. Nothing opens a
   * window, nothing chooses a plan, and the one press that leads anywhere is Start Designing, to the home page.
   */
  async function expectNoPressBuys(page: Page, who: string) {
    const pricing = await openPricing(page);
    await expectLines(page, LAUNCH_DAY_AHEAD);
    await expectNothingToBuy(page);
    const stayedPut = async (after: string) => {
      await expect(page.getByRole("dialog"), `${who}: ${after}`).toHaveCount(0);
      await expect(page.locator(BUYING), `${who}: ${after}`).toHaveCount(0);
      await expect(pricing.locator("[data-pricing-line]"), `${who}: ${after}`).toHaveCount(0);
      await expect(page, `${who}: ${after}`).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    };

    // Everything in the cards' area that a mouse, a finger or a keyboard can press: one link, the free plan's way in.
    const pressable = pricing.locator("[data-pricing-cards]").locator(PRESSABLE);
    await expect(pressable, who).toHaveCount(1);
    expect(await pressable.evaluateAll((found) => found.map((el) => [el.tagName, el.getAttribute("href"), el.hasAttribute("data-pricing-start")]))).toEqual([["A", "/", true]]);

    // A press where a button will be, and on each paid card's name, price and the card itself, does nothing at all.
    for (const tier of PAID) {
      for (const part of ["[data-pricing-starts]", "[data-pricing-name]", "[data-pricing-price]"]) {
        await card(page, tier).locator(part).click();
        await stayedPut(`a press on the ${tier} card's ${part}`);
      }
      await card(page, tier).locator("[data-pricing-starts]").dblclick();
      await stayedPut(`two presses on the ${tier} card's start line`);
    }
    // Nor do the two lines above the cards.
    for (const line of ["[data-pricing-notice]", "[data-pricing-offer]"]) {
      await pricing.locator(line).click();
      await stayedPut(`a press on ${line}`);
    }
    // By the keyboard: Enter and Space on the start line's own place reach nothing either.
    await card(page, "low").locator("[data-pricing-starts]").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await stayedPut("Enter and Space after a press on the start line");

    // The one thing that can be pressed leads to the home page, and opens no window on the way.
    await pressable.scrollIntoViewIfNeeded();
    await expect(async () => {
      if (new URL(page.url()).pathname !== "/") await pressable.click({ timeout: 5_000 });
      await expect(page).toHaveURL((url) => url.pathname === "/", { timeout: 15_000 });
    }).toPass(SERVER);
    await expect(page.locator("[data-pricing-page]"), who).toHaveCount(0);
    await expect(page.locator("[data-agreement]"), who).toHaveCount(0);
  }

  test("vo10. a visitor can press everything on the page to be read and buy nothing: plans off, and at interim", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      await page.context().clearCookies();
      if (view) await tierView(page, view);
      await launchDay(page, LAUNCH_DAY_AHEAD);
      await expectNoPressBuys(page, view ? "a visitor at interim" : "a visitor with plans off");
    }
  });

  test("vo11. the suite's signed-in shaper can press everything on the page to be read and buy nothing: plans off, and at interim", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      await page.context().clearCookies();
      if (view) await tierView(page, view);
      await launchDay(page, LAUNCH_DAY_AHEAD);
      await brandStandIn(page, "wide");
      await expectNoPressBuys(page, view ? "a signed-in shaper at interim" : "a signed-in shaper with plans off");
    }
    // And that browser was counted as signed in: with plans on, the same stand-in is marked on its own plan.
    await tierView(page, "high");
    await openPricing(page);
    await expect(card(page, "high").locator("[data-pricing-your-plan]")).toHaveText(PRICING_COPY.yourPlan);
  });

  test("vo12. the pictures: the page to be read with the day ahead and with the day past, on a computer and a phone", async ({ page }, testInfo) => {
    const dir = process.env.PRICING_PICTURES_DIR;
    test.skip(!dir, "taken only when a folder is named");
    const name = testInfo.project.name;
    // The whole page in one picture: the window is made as tall as what the page's scroller holds.
    const picture = async (file: string) => {
      const before = page.viewportSize()!;
      const tall = await page.locator("[data-pricing-page]").evaluate((el) => window.innerHeight - el.clientHeight + el.scrollHeight);
      await page.setViewportSize({ width: before.width, height: tall });
      await page.screenshot({ path: `${dir}/${file}.png` });
      await page.setViewportSize(before);
    };
    for (const [day, when] of [[LAUNCH_DAY_AHEAD, "dated"], [LAUNCH_DAY_PAST, "soon"]] as const) {
      await launchDay(page, day);
      await openPricing(page);
      await picture(`view-only-${name}-${when}-monthly`);
      await interval(page, "year").click();
      await picture(`view-only-${name}-${when}-yearly`);
    }
  });
});
