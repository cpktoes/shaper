import { expect, test, type Page } from "@playwright/test";
import { BILLING_COPY, agreementWords, agreementWordsVersion, offeredLookupKey, termsLineText, type PlanInterval } from "../lib/billing/billing-copy";
import { billingStandInLaunch, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { EARLY_COPY, earlyAgreementVersion, earlyAgreementWords, type EarlyAgreementInput } from "../lib/billing/early-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { HOME_PATH } from "../lib/billing/return-path";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { billingStandIn, builtOnce, standInNowHolds, standInPage, standInPaid } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser } from "./helpers/early";
import { asShaper } from "./helpers/plan";
import { termsDay } from "./helpers/terms";

/**
 * The day the Terms of Service are dated, read from the real Terms page with the app's own reader (Phase 30, D-17):
 * every window names the Terms by it, and every version is worked out with it. Never typed here.
 */
const TERMS_DAY = termsDay();
/** The version of the normal first-plan words, as the server works it out with that day. */
const NORMAL_VERSION = agreementWordsVersion(TERMS_DAY)!;

/**
 * An early user, walked in a browser on a computer (Phase 30, plan 30-02; FOUND-02, GRANT-03): a shaper who had an
 * account before launch day, on the free month, who starts paying for a plan at the early user's price.
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. The early user is played by
 * `asEarlyUser` (`e2e/helpers/early.ts`), and Stripe by the stand-in: a press on Continue to Payment is checked by the
 * server as a real one is, with the price and the words the server itself works out for that pretend account, and lands
 * on the stand-in's page where Stripe's would be.
 *
 * Every plan name, price, day and sentence checked here is read from the file the page itself reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";
const PAID: readonly PaidTierId[] = [LOW, HIGH];

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const planNote = (page: Page) => page.locator("[data-plan-note]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const freeLine = (page: Page) => page.locator("[data-pricing-early-free]");
const earlyPrice = (page: Page, tier: PaidTierId) => card(page, tier).locator("[data-pricing-early-price]");
const startPaying = (page: Page, tier: PaidTierId) => card(page, tier).locator(`[data-pricing-start-paying="${tier}"]`);
const choose = (page: Page, tier: PaidTierId) => card(page, tier).locator(`[data-pricing-choose="${tier}"]`);
const said = (page: Page) => page.locator("[data-agreement-said]");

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

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: { method(): string; headers(): Record<string, string> }) => request.method() === "POST" && !!request.headers()["next-action"];

/** What the early user's words for a plan are made from, with both prices read from the two price lists. */
function earlySaid(tier: PaidTierId, interval: PlanInterval, freeMonth: boolean): EarlyAgreementInput {
  return { lookupKey: offeredLookupKey(tier, interval), earlyCents: foundersCents(tier, interval)!, usualCents: TIER_PRICE_CENTS[tier][interval], freeMonth, termsDay: TERMS_DAY };
}

/** A plan's usual price as its card writes one: the sum, then how often. */
const usualPrice = (tier: PaidTierId) => [priceText(TIER_PRICE_CENTS[tier].month), PRICING_COPY.aMonth].join(" ");

/** The last whole day of the pretend shaper's free month, in this browser's own time zone, as the card writes it. */
async function freeThroughDay(page: Page): Promise<string> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const freeUntil = foundingDates(billingStandInLaunch("early-free", new Date()))!.freeUntil;
  return lastWholeDayText(freeUntil, zone)!;
}

/** The last whole day half price could be started by a choice's pretend shaper, in this browser's own time zone. */
async function halfPriceLastDay(page: Page, choice: BillingStandInChoice): Promise<string> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const halfPriceUntil = foundingDates(billingStandInLaunch(choice, new Date()))!.halfPriceUntil;
  return lastWholeDayText(halfPriceUntil, zone)!;
}

/** Every call the page makes to the server from now on that names this plan, as the text it sent. */
function pressesFor(page: Page, lookupKey: string): string[] {
  const presses: string[] = [];
  page.on("request", (request) => {
    if (isServerCall(request) && (request.postData() ?? "").includes(lookupKey)) presses.push(request.postData() ?? "");
  });
  return presses;
}

test.describe("an early user starts paying (plan 30-02)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quietPage(page);
  });

  test("e1. ten days into the free month: the lower plan's card says the day it is free through and the early price, Start Paying Now opens the window in the early user's words, and paying brings them back on the plan with the free month gone", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-free");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);

    // The free month gives the lower paid plan: its card is theirs, and it alone says so.
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();

    // The day the free month runs through, in this browser's own time zone, and that no card is needed.
    await expect(freeLine(page)).toHaveCount(1);
    await expect(card(page, LOW).locator("[data-pricing-early-free]")).toHaveText(PRICING_COPY.early.freeThrough(await freeThroughDay(page)));

    // The price drawn is the early user's, with the usual one said beside it.
    const earlyCents = foundersCents(LOW, "month")!;
    expect(earlyCents * 2).toBe(TIER_PRICE_CENTS[LOW].month);
    await expect(card(page, LOW).locator("[data-pricing-month]")).toHaveText(priceText(earlyCents));
    await expect(earlyPrice(page, LOW)).toHaveText(PRICING_COPY.early.halfPrice(usualPrice(LOW)));

    // Start Paying Now, under the Your plan mark, opens the agreement window in the early user's own words.
    await expect(startPaying(page, LOW)).toHaveText(PRICING_COPY.early.startPayingNow);
    await startPaying(page, LOW).click();
    const lookupKey = offeredLookupKey(LOW, "month");
    const words = earlyAgreementWords(earlySaid(LOW, "month", true))!;
    const version = earlyAgreementVersion(earlySaid(LOW, "month", true))!;
    await expect(agreement(page)).toBeVisible();
    await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);
    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
    await expect(agreement(page).locator("label")).toHaveText(words.tick);
    await expect(go(page)).toHaveText(words.go);
    // Among them: the early price, and that the charge and the end of the free month are today.
    expect(words.lines[0]).toContain(priceText(earlyCents));
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.chargedToday);

    // Dimmed until the box is ticked.
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    await tick(page).check();
    await expect(go(page)).toBeEnabled();

    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(lookupKey)) presses.push(request.postData() ?? "");
    });
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    // What the server was sent: the plan by its normal name, the yes, the early words' version and a page. No price,
    // and no founders' name for one: the server alone picked it.
    expect(presses).toHaveLength(1);
    expect(JSON.parse(presses[0])).toEqual([lookupKey, true, version, HOME_PATH]);
    expect(presses[0]).not.toContain("founders");

    // Paid: from now on Stripe holds the lower plan by the month for this early user.
    await standInNowHolds(page, "early-good-month");
    await standInPaid(page).click();
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH, SERVER);
    await expect(planNote(page)).toBeVisible(SERVER);
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[LOW]));
    await expect(agreement(page)).toHaveCount(0);

    // On the plan as one who pays: the card is still theirs, and it no longer offers the free month.
    await openPricing(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
  });

  test("e2. in the free month the higher plan's button says that paying starts now too, and its window is the early user's for that plan, with the charged-today line", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-free");
    await openPricing(page);

    // The higher plan's card: the early price, the usual one beside it, and no free-month line of its own.
    const earlyCents = foundersCents(HIGH, "month")!;
    expect(earlyCents * 2).toBe(TIER_PRICE_CENTS[HIGH].month);
    await expect(card(page, HIGH).locator("[data-pricing-month]")).toHaveText(priceText(earlyCents));
    await expect(earlyPrice(page, HIGH)).toHaveText(PRICING_COPY.early.halfPrice(usualPrice(HIGH)));
    await expect(card(page, HIGH).locator("[data-pricing-early-free]")).toHaveCount(0);

    // Its button says paying starts now, in place of Choose.
    await expect(startPaying(page, HIGH)).toHaveText(PRICING_COPY.early.payNow(TIER_NAMES[HIGH]));
    await expect(choose(page, HIGH)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(2);

    // The window: the early user's words for the higher plan, with the free month in force.
    await startPaying(page, HIGH).click();
    const lookupKey = offeredLookupKey(HIGH, "month");
    const words = earlyAgreementWords(earlySaid(HIGH, "month", true))!;
    await expect(agreement(page)).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);
    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
    expect(words.lines).toContain(EARLY_COPY.chargedToday);
    expect(words.lines[0]).toContain(priceText(earlyCents));

    // And its yes carries that window's own version, by the plan's normal name.
    const presses = pressesFor(page, lookupKey);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses).toHaveLength(1);
    expect(JSON.parse(presses[0]).slice(0, 3)).toEqual([lookupKey, true, earlyAgreementVersion(earlySaid(HIGH, "month", true))]);
    expect(presses[0]).not.toContain("founders");
  });

  test("e3. after the free month, inside the 60 days: both paid cards at the early price with Choose again, no free-month line, and a window that says nothing of a free month", async ({ page }) => {
    await asEarlyUser(page, "early-after-free");
    await openPricing(page);

    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    for (const tier of PAID) {
      await expect(card(page, tier).locator("[data-pricing-month]")).toHaveText(priceText(foundersCents(tier, "month")!));
      await expect(earlyPrice(page, tier)).toHaveText(PRICING_COPY.early.halfPrice(usualPrice(tier)));
      await expect(choose(page, tier)).toHaveText(PRICING_COPY.choose(TIER_NAMES[tier]));
    }

    await choose(page, LOW).click();
    const words = earlyAgreementWords(earlySaid(LOW, "month", false))!;
    await expect(agreement(page)).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
    expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
  });

  test("e4. the 60 days end while the window stands open: the press is told the price changed and on which day, the usual price's words take the early ones' place unticked, and nothing is sold until those are ticked", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-after-free");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await choose(page, LOW).click();
    const lookupKey = offeredLookupKey(LOW, "month");
    const early = earlyAgreementWords(earlySaid(LOW, "month", false))!;
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...early.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(early.terms));
    await tick(page).check();

    // The 60 days end under the open window: from now on the pretend shaper's launch moment is seventy days back.
    await billingStandIn(page, "early-after-60");
    const presses = pressesFor(page, lookupKey);
    await go(page).click();

    // Told plainly: half price has passed, and the last day it could be started, in this browser's own time zone.
    await expect(said(page)).toHaveText(EARLY_COPY.priceChanged(await halfPriceLastDay(page, "early-after-60")), SERVER);
    // The usual price's words, in place of the early ones, and the yes given to the early ones is not carried over.
    const usual = agreementWords(lookupKey, TERMS_DAY)!;
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...usual.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(usual.terms));
    expect(usual.lines[0]).toContain(priceText(TIER_PRICE_CENTS[LOW].month));
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    // Nothing was sold: the browser is still on the pricing page.
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);

    // Ticked again, the usual price's own version goes on to the payment page.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses.map((press) => JSON.parse(press).slice(0, 3))).toEqual([
      [lookupKey, true, earlyAgreementVersion(earlySaid(LOW, "month", false))],
      [lookupKey, true, NORMAL_VERSION],
    ]);
  });

  test("e5. a shaper held on the top plan for good sees no mark of any of this: the usual prices, no free-month line, no button that pays", async ({ page }) => {
    // An account marked by hand, the site owner's own first of all: the top plan by a grant, with an early user's
    // launch moment on its record all the same.
    await asShaper(page, HIGH);
    await billingStandIn(page, "early-free");
    await openPricing(page);

    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(card(page, HIGH).locator("[data-pricing-your-plan]")).toBeVisible();
    await expect(page.locator("[data-pricing-early-price]")).toHaveCount(0);
    await expect(freeLine(page)).toHaveCount(0);
    await expect(page.locator("[data-pricing-start-paying]")).toHaveCount(0);
    for (const tier of PAID) await expect(card(page, tier).locator("[data-pricing-month]")).toHaveText(priceText(TIER_PRICE_CENTS[tier].month));
    await expect(page.locator("[data-pricing-page]")).not.toContainText(PRICING_COPY.early.startPayingNow);
    await expect(page.locator("[data-pricing-page]")).not.toContainText(PRICING_COPY.early.halfPrice(usualPrice(LOW)));
  });
});
