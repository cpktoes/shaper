import { expect, test, type Page } from "@playwright/test";
import { BILLING_COPY, START_NOW, offeredLookupKey, termsLineText, tickWords, type PlanInterval } from "../lib/billing/billing-copy";
import { billingStandInFacts, billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { EARLY_COPY, earlyAgreementVersion, earlyAgreementWords, type EarlyAgreementInput } from "../lib/billing/early-copy";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { planDayText } from "../lib/billing/plan-view";
import { HOME_PATH } from "../lib/billing/return-path";
import { foundingDates } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { builtOnce, openYourPlan, paidAndReadAgain, standInNowHolds, standInPage, yourPlan } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { termsDay } from "./helpers/terms";

/**
 * A plan bought in an early user's free month, walked in a browser on a computer (Phase 30, plan 30-11; D-24).
 *
 * The founder's ruling: a paid plan starts the day the free month ends, even when the shaper pays for it early. So an
 * early user who buys while the free month is open gives a card that day, pays nothing that day, and is first charged
 * the day the free month ends. The lower plan is the one the free month already gives, so it starts that day; the top
 * plan opens the day it is bought. This file walks the lower plan by the month all the way through:
 *
 * - the window before Stripe's page says nothing is paid today and names the day the plan starts, and the words beside
 *   the box ask for it to start on that day;
 * - the press sends the browser's time zone along, so the server writes the same day;
 * - back from Stripe's page, the note says which day the plan starts and that nothing is paid until then;
 * - Your plan says when the first payment is, where a plan that renews says its renewal's day.
 *
 * And it opens the top plan's window, which says they pay today and the plan opens right away (plan 32-10, 32-CONTEXT
 * D-14: the top plan never waits), with the words beside the box asking for it to start now.
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. The early user is played by
 * `asEarlyUser` (`e2e/helpers/early.ts`) and Stripe by the stand-in, whose choice `early-waiting-good` is a plan bought
 * in the free month and not yet charged. Every plan name, price, day and sentence checked here is read from the file
 * the page itself reads, and the day the Terms are dated from the real Terms page. Nothing is typed.
 *
 * These are a computer's tests. The same windows are measured on the phones in `e2e/early-window.spec.ts`.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";

/** The day the Terms of Service are dated, read from the real Terms page with the app's own reader. Never typed here. */
const TERMS_DAY = termsDay();

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const planNote = (page: Page) => page.locator("[data-plan-note]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const startPaying = (page: Page, tier: PaidTierId) => card(page, tier).locator(`[data-pricing-start-paying="${tier}"]`);
const lines = (page: Page) => yourPlan(page).locator("[data-your-plan-line]");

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

/** The time zone this browser is set to: what the page sends the server, and what the app writes its days in. */
const zoneOf = (page: Page) => page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

/** The day a choice's pretend shaper's free month ends, in this browser's own time zone, as the app writes a day. */
async function freeMonthEndDay(page: Page, choice: EarlyChoice): Promise<string> {
  return planDayText(foundingDates(billingStandInLaunch(choice, new Date()))!.freeUntil, await zoneOf(page))!;
}

/**
 * What an early user's words for a plan bought in the free month are made from, with both prices from the two price
 * lists. `firstPaymentDay` is the day the free month ends: the lower plan's first payment waits for it, and the top
 * plan is paid for today and names no day.
 */
function earlySaid(tier: PaidTierId, interval: PlanInterval, firstPaymentDay: string): EarlyAgreementInput {
  return {
    lookupKey: offeredLookupKey(tier, interval),
    earlyCents: foundersCents(tier, interval)!,
    usualCents: TIER_PRICE_CENTS[tier][interval],
    freeMonth: true,
    termsDay: TERMS_DAY,
    ...(tier === LOW ? { firstPaymentDay } : { paysToday: true }),
  };
}

/** Presses the button on the lower plan's card and waits for that plan's own window. */
async function openLowerPlan(page: Page): Promise<void> {
  await startPaying(page, LOW).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(LOW, "month"));
}

test.describe("a plan bought in the free month is first paid for the day the free month ends (D-24)", () => {
  test.describe.configure({ timeout: 240_000 });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the computer's walk; the windows are measured on the phones in early-window.spec.ts");
    await quietPage(page);
  });

  test("f1. the lower plan by the month, bought with three days of the free month left: the window names the day, the press sends the time zone, the note says the plan starts that day, and Your plan says when the first payment is", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-last-week");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);

    const zone = await zoneOf(page);
    const day = await freeMonthEndDay(page, "early-last-week");
    const lookupKey = offeredLookupKey(LOW, "month");
    const words = earlyAgreementWords(earlySaid(LOW, "month", day))!;
    const version = earlyAgreementVersion(earlySaid(LOW, "month", day))!;

    // The window: the early price, that nothing is paid today, and the day the plan starts.
    await openLowerPlan(page);
    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
    expect(words.lines[0]).toContain(priceText(foundersCents(LOW, "month")!));
    expect(words.lines).toContain(EARLY_COPY.payNothingToday(day));
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.payNothingToday(day));
    // Never that they pay today: that is said only in the free month's last two hours.
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.chargedToday);
    // The words beside the box ask for the plan to start on that day.
    expect(words.tick).toBe(EARLY_COPY.startOnDay(day));
    await expect(agreement(page).locator("label")).toHaveText(EARLY_COPY.startOnDay(day));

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
    // What the server was sent: the plan by its normal name, the yes, these words' own version, a page, and the
    // browser's time zone. No price, no day and no moment: the server alone works out when the first payment is.
    expect(presses).toHaveLength(1);
    expect(JSON.parse(presses[0])).toEqual([lookupKey, true, version, HOME_PATH, zone]);
    expect(presses[0]).not.toContain("founders");

    // Stripe took the card and charged nothing: from now on it holds the lower plan by the month, not yet charged.
    await standInNowHolds(page, "early-waiting-good");
    expect(billingStandInFacts("early-waiting-good", new Date()).paidPeriodEnd).toEqual(foundingDates(billingStandInLaunch("early-last-week", new Date()))!.freeUntil);
    const readAgain = await paidAndReadAgain(page);
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH, SERVER);

    // The note: which day the plan starts, and that nothing is paid until then. Never just that they are on the plan.
    const note = EARLY_USER_COPY.note.startsOn(TIER_NAMES[LOW], day);
    await expect(planNote(page)).toBeVisible(SERVER);
    await expect(planNote(page)).toContainText(note);
    await expect(planNote(page)).not.toContainText(BILLING_COPY.onPlan(TIER_NAMES[LOW]));
    await expect(agreement(page)).toHaveCount(0);
    await readAgain();

    // Your plan: the plan's name, the early price, and when the first payment is, in place of a renewal's day.
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
    await expect(yourPlan(page).locator("[data-your-plan-name]")).toHaveText(BILLING_COPY.yourPlan.planName(TIER_NAMES[LOW]));
    await expect(lines(page)).toHaveText([
      BILLING_COPY.yourPlan.price.month(priceText(foundersCents(LOW, "month")!)),
      EARLY_USER_COPY.yourPlan.halfPrice,
      EARLY_USER_COPY.yourPlan.firstPayment(day),
    ]);
    await expect(yourPlan(page)).not.toContainText(BILLING_COPY.yourPlan.renews(day));
  });

  test("f2. with most of the free month left the window says the same, with that shaper's own day", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await openPricing(page);

    const day = await freeMonthEndDay(page, "early-free");
    // Not the day of the shaper in the free month's last week: each window names its own shaper's day.
    expect(day).not.toBe(await freeMonthEndDay(page, "early-last-week"));
    const words = earlyAgreementWords(earlySaid(LOW, "month", day))!;

    await openLowerPlan(page);
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.payNothingToday(day));
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.chargedToday);
    await expect(agreement(page).locator("label")).toHaveText(EARLY_COPY.startOnDay(day));
  });

  test("f4. the top plan in the free month: the window says they pay today and it opens right away, names no day, and the words beside the box ask for it to start now", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await builtOnce(page, PRICING_ROUTE);
    await openPricing(page);

    const zone = await zoneOf(page);
    const day = await freeMonthEndDay(page, "early-free");
    const lookupKey = offeredLookupKey(HIGH, "month");
    const words = earlyAgreementWords(earlySaid(HIGH, "month", day))!;
    const version = earlyAgreementVersion(earlySaid(HIGH, "month", day))!;
    const opensNow = EARLY_COPY.payTodayOpens(TIER_NAMES[HIGH]);

    await startPaying(page, HIGH).click();
    await expect(agreement(page)).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);

    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    expect(words.lines[0]).toContain(priceText(foundersCents(HIGH, "month")!));
    expect(words.lines).toContain(opensNow);
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(opensNow);
    // Never the lower plan's sentence that the plan starts on that day, no day at all, and never that the free month ends today.
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.payNothingToday(day));
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(/nothing today/i);
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(day);
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.chargedToday);
    // The words beside the box are every buyer's own: the plan is asked to start now.
    expect(words.tick).toBe(tickWords(START_NOW));
    await expect(agreement(page).locator("label")).toHaveText(tickWords(START_NOW));

    // The press carries these words' own version, which is not the one of the free month's last two hours.
    expect(version).not.toBe(earlyAgreementVersion({ ...earlySaid(HIGH, "month", day), paysToday: false }));
    await tick(page).check();
    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(lookupKey)) presses.push(request.postData() ?? "");
    });
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses).toHaveLength(1);
    // The plan by its normal name, the yes, these words' own version, and the browser's time zone after the page.
    const sent = JSON.parse(presses[0]) as unknown[];
    expect(sent.slice(0, 3)).toEqual([lookupKey, true, version]);
    expect(sent).toHaveLength(5);
    expect(sent[4]).toBe(zone);
    expect(presses[0]).not.toContain("founders");
  });

  test("f3. an early user whose plan has been paid for reads its renewal's day on Your plan, and no first payment", async ({ page }) => {
    await asEarlyUser(page, "early-good-month");
    await openYourPlan(page);

    const renews = planDayText(billingStandInFacts("early-good-month", new Date()).paidPeriodEnd, await zoneOf(page))!;
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
    await expect(lines(page)).toHaveText([
      BILLING_COPY.yourPlan.price.month(priceText(foundersCents(LOW, "month")!)),
      EARLY_USER_COPY.yourPlan.halfPrice,
      BILLING_COPY.yourPlan.renews(renews),
    ]);
    await expect(yourPlan(page)).not.toContainText(EARLY_USER_COPY.yourPlan.firstPayment(renews));
  });
});
