import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BILLING_COPY, COPY_BY_EMAIL_WORDS, TERMS_LINE_ROUTE, agreementWords, moveUpWords, offeredLookupKey, termsLineText, type AgreementWords, type PlanInterval } from "../lib/billing/billing-copy";
import {
  billingStandInFacts,
  billingStandInLastHoursLaunch,
  billingStandInLastHoursNext,
  billingStandInLaunch,
  billingStandInStanding,
  type BillingStandInChoice,
} from "../lib/billing/billing-stand-in";
import { EARLY_COPY, earlyAgreementVersion, earlyAgreementWords, earlyMoveUpWords, type EarlyAgreementInput, type EarlyMoveUpInput } from "../lib/billing/early-copy";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { planDayText } from "../lib/billing/plan-view";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { TERMS_ROUTE } from "../lib/legal/documents";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME, THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, noLiveReload, standInPage } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { asShaper } from "./helpers/plan";
import { termsDay } from "./helpers/terms";

/**
 * Every window an early user can be shown before Stripe's page, and the window everybody else gets, walked in a
 * browser on a computer, an iPhone and an Android phone (Phase 30, plan 30-06; FOUND-02, FOUND-03; D-17, D-18).
 *
 * Two things are new in every window, for every buyer: a line that names the Terms of Service by their date, whose
 * middle is a link that opens the Terms in a new tab, and words beside the box that say the plan renews until it is
 * cancelled. This file opens each window an early user can meet (the free month, after it, a move up at half price, a
 * move up after the 60 days, and the price that changes under an open window) and holds each to the words the server
 * stores with a yes.
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. The early user is played by
 * `asEarlyUser` (`e2e/helpers/early.ts`) and Stripe by the stand-in. Every plan name, price, day and sentence checked
 * here is read from the file the page itself reads, and the day the Terms are dated from the real Terms page
 * (`e2e/helpers/terms.ts`). Nothing is typed.
 *
 * The last tests save a picture of each window for the founder's look: under the run's own output folder, and in the
 * folder `LOOK_SHOTS` names when it is set.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";
const PAID: readonly PaidTierId[] = [LOW, HIGH];
const PERIODS: readonly PlanInterval[] = ["month", "year"];
/** The mark the move-up window carries where a first plan's carries its plan's own key. */
const MOVE_UP = "move-up";

/** The day the Terms of Service are dated, read from the real Terms page with the app's own reader. Never typed here. */
const TERMS_DAY = termsDay();

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const said = (page: Page) => page.locator("[data-agreement-said]");
const cancel = (page: Page) => page.locator("[data-agreement-cancel]");
const termsLine = (page: Page) => agreement(page).locator("[data-agreement-terms]");
const termsLink = (page: Page) => agreement(page).locator("[data-agreement-terms-link]");
/** How to get a copy by email: one of the window's stored words since D-25, drawn under the Terms line. */
const copyLine = (page: Page) => agreement(page).locator("[data-agreement-copy-by-email]");
/** The two words the line that named who is selling began with, put together here so no file holds them (D-25). */
const OLD_LINE_START = ["Sold", "by"].join(" ");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
/** A paid plan's own button, whichever words it carries today: Choose, or the free month's keep and get. */
const planButton = (page: Page, tier: PaidTierId) => card(page, tier).locator("[data-pricing-choose], [data-pricing-start-paying]");

/** A finger's project: its buttons draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";

/** A phone held sideways: about what a real one leaves the page once the browser's own bar is drawn. */
const SIDEWAYS = { width: 844, height: 340 };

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

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** Waits until a window has finished arriving, so its box is where it stays. */
async function settled(locator: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const first = await box(locator);
      await locator.page().waitForTimeout(120);
      const second = await box(locator);
      return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height;
    })
    .toBe(true);
}

/** The time zone this browser is set to: what the page sends the server, and what the app writes its days in. */
const zoneOf = (page: Page) => page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

/**
 * What an early user's words for a first plan are made from, with both prices read from the two price lists.
 * `freeMonthEndDay` is the day the free month ends, handed in while that end is more than two hours off. The lower plan
 * then waits for it and its words name the day; the higher plan is paid for today and its words say so and name no day
 * (plan 32-10, 32-CONTEXT D-14).
 */
function earlySaid(tier: PaidTierId, interval: PlanInterval, freeMonth: boolean, freeMonthEndDay: string | null = null): EarlyAgreementInput {
  const when = freeMonthEndDay === null ? {} : tier === LOW ? { firstPaymentDay: freeMonthEndDay } : { paysToday: true };
  return { lookupKey: offeredLookupKey(tier, interval), earlyCents: foundersCents(tier, interval)!, usualCents: TIER_PRICE_CENTS[tier][interval], freeMonth, termsDay: TERMS_DAY, ...when };
}

/** The day a choice's pretend shaper's free month ends, in this browser's own time zone, as the app writes a day. */
async function freeMonthEndDay(page: Page, choice: EarlyChoice): Promise<string> {
  return planDayText(foundingDates(billingStandInLaunch(choice, new Date()))!.freeUntil, await zoneOf(page))!;
}

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: { method(): string; headers(): Record<string, string> }) => request.method() === "POST" && !!request.headers()["next-action"];

/** Every call the page makes to the server from now on that names this plan, as the text it sent. */
function pressesFor(page: Page, lookupKey: string): string[] {
  const presses: string[] = [];
  page.on("request", (request) => {
    if (isServerCall(request) && (request.postData() ?? "").includes(lookupKey)) presses.push(request.postData() ?? "");
  });
  return presses;
}

/** The early-last-hours rows are skipped at an hour no free month ends within two hours of: see the stand-in. */
function skipUnlessLastHours(): void {
  const now = new Date();
  test.skip(
    billingStandInLastHoursLaunch(now) === null,
    `No free month ends within two hours of ${now.toISOString()}: none ends on Mar 29 to 31 or on the 31st after a month of thirty days. This row can next run from ${billingStandInLastHoursNext(now).toISOString()}.`,
  );
}

/**
 * What the server's words for an early user's move up are made from, for one of the stand-in's choices that pays for
 * the lower plan, in this browser's own time zone. Inside the 60 days the higher plan is at half its usual price; after
 * them it is at the usual price, and the words name the last whole day half price could be started.
 */
async function earlyMoveUpSaid(page: Page, choice: EarlyChoice): Promise<EarlyMoveUpInput> {
  const zone = await zoneOf(page);
  const now = new Date();
  const facts = billingStandInFacts(choice, now);
  const day = planDayText(facts.paidPeriodEnd, zone);
  if (facts.paidInterval === null || day === null) throw new Error(`${choice} has no plan to move up from`);
  const halfPriceUntil = foundingDates(billingStandInLaunch(choice, now))!.halfPriceUntil;
  const inside = now.getTime() < new Date(halfPriceUntil).getTime();
  const usualCents = TIER_PRICE_CENTS[HIGH][facts.paidInterval];
  return {
    interval: facts.paidInterval,
    renewsOn: day,
    cents: inside ? foundersCents(HIGH, facts.paidInterval)! : usualCents,
    usualCents,
    halfPriceLastDay: inside ? null : lastWholeDayText(halfPriceUntil, zone),
    termsDay: TERMS_DAY,
  };
}

/** The normal move-up words for a choice that pays for the lower plan, in this browser's own time zone. */
async function normalMoveUpWords(page: Page, choice: BillingStandInChoice): Promise<AgreementWords> {
  const facts = billingStandInFacts(choice, new Date());
  const day = planDayText(facts.paidPeriodEnd, await zoneOf(page));
  if (facts.paidInterval === null || day === null) throw new Error(`${choice} has no plan to move up from`);
  return moveUpWords(facts.paidInterval, day, TERMS_DAY);
}

/** The last whole day half price could be started by a choice's pretend shaper, in this browser's own time zone. */
async function halfPriceLastDay(page: Page, choice: BillingStandInChoice): Promise<string> {
  const halfPriceUntil = foundingDates(billingStandInLaunch(choice, new Date()))!.halfPriceUntil;
  return lastWholeDayText(halfPriceUntil, await zoneOf(page))!;
}

/** Plays a shaper who is not an early user, drawn as the tier a choice's plan is worth today, with Stripe holding that plan. */
async function holding(page: Page, choice: BillingStandInChoice): Promise<void> {
  await asShaper(page, billingStandInStanding(choice, new Date())?.tier ?? "free");
  await billingStandIn(page, choice);
}

/** Shows the plans by the month or by the year. */
async function payingBy(page: Page, interval: PlanInterval): Promise<void> {
  const button = page.locator(`[data-pricing-interval="${interval}"]`);
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Presses a paid plan's button and waits for that plan's own first-plan window. */
async function openFirstPlan(page: Page, tier: PaidTierId, interval: PlanInterval): Promise<void> {
  await payingBy(page, interval);
  await planButton(page, tier).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(tier, interval));
  await settled(agreement(page));
}

/** Presses the higher plan's button and waits for the move-up window. */
async function openMoveUp(page: Page): Promise<void> {
  await planButton(page, HIGH).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", MOVE_UP);
  await settled(agreement(page));
}

/** Puts the window away by its own button. */
async function putAway(page: Page): Promise<void> {
  await cancel(page).click();
  await expect(agreement(page)).toHaveCount(0);
}

/** The line that names the Terms of Service by their date, as every window says it. */
const TERMS_LINE = termsLineText(agreementWords(offeredLookupKey(LOW, "month"), TERMS_DAY)!.terms);

/**
 * The window shows exactly these words: its name, each sentence, the line that names the Terms by their date with the
 * Terms' own name as a link to a new tab, the words beside the box, and the two buttons.
 */
async function expectWindow(page: Page, words: AgreementWords): Promise<void> {
  await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
  await expect(agreement(page).locator("[data-agreement-title]")).toHaveText(words.title);
  await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);

  // The Terms of Service, by their date, read from the Terms page itself.
  expect(termsLineText(words.terms)).toBe(TERMS_LINE);
  expect(TERMS_LINE).toContain(TERMS_DAY);
  await expect(termsLine(page)).toHaveText(TERMS_LINE);
  await expect(termsLink(page)).toHaveText(words.terms.link);
  await expect(termsLink(page)).toHaveAttribute("href", TERMS_ROUTE);
  await expect(termsLink(page)).toHaveAttribute("target", "_blank");
  await expect(termsLink(page)).toHaveAttribute("rel", "noopener noreferrer");
  expect(TERMS_LINE_ROUTE).toBe(TERMS_ROUTE);

  // How to get a copy by email (D-25): the window's own stored words, and nothing on the page says who is selling.
  expect(words.copyByEmail).toBe(COPY_BY_EMAIL_WORDS);
  await expect(copyLine(page)).toHaveText(COPY_BY_EMAIL_WORDS);
  await expect(agreement(page).getByText(COPY_BY_EMAIL_WORDS, { exact: true })).toHaveCount(1);
  await expect(page.getByText(OLD_LINE_START)).toHaveCount(0);

  await expect(agreement(page).locator("label")).toHaveText(words.tick);
  await expect(go(page)).toHaveText(words.go);
  await expect(cancel(page)).toHaveText(words.cancel);
  // Nothing is agreed to yet, and nothing is waited for: the box can be ticked as soon as the window is open.
  await expect(tick(page)).not.toBeChecked();
  await expect(tick(page)).toBeEnabled();
  await expect(go(page)).toBeDisabled();

  // On the screen the order is the stored one: the sentences, the Terms line, the copy-by-email line, then the box.
  const lastSentence = await box(agreement(page).locator("[data-agreement-lines] p").last());
  const line = await box(termsLine(page));
  const copy = await box(copyLine(page));
  const label = await box(agreement(page).locator("label"));
  expect(line.y).toBeGreaterThanOrEqual(lastSentence.y + lastSentence.height);
  expect(copy.y).toBeGreaterThanOrEqual(line.y + line.height);
  expect(label.y).toBeGreaterThanOrEqual(copy.y + copy.height);
}

/** The words beside the box of a first plan's window, and of a move up's: both say the plan renews until it is cancelled. */
const FIRST_PLAN_TICK = agreementWords(offeredLookupKey(LOW, "month"), TERMS_DAY)!.tick;

/** Where the page and the window stand: nothing here may move when the Terms are opened in another tab. */
async function standing(page: Page) {
  return {
    address: page.url(),
    page: await page.evaluate(() => Math.round(window.scrollY)),
    window: await agreement(page).evaluate((el) => Math.round(el.scrollTop)),
    frame: await box(agreement(page)),
  };
}

/**
 * How tall the link's own tap area is through its middle: its words, and on a finger's screen the air above and below
 * them. Measured by asking the browser, dot by dot, what a tap at each height would land on.
 */
async function tapHeight(link: Locator): Promise<number> {
  await link.scrollIntoViewIfNeeded();
  return link.evaluate((el) => {
    const words = el.getBoundingClientRect();
    const x = words.left + words.width / 2;
    const middle = words.top + words.height / 2;
    const mine = (y: number) => document.elementFromPoint(x, y) === el;
    if (!mine(middle)) return 0;
    let top = middle;
    let bottom = middle;
    while (mine(top - 1)) top -= 1;
    while (mine(bottom + 1)) bottom += 1;
    return bottom - top + 1;
  });
}

/** True while this page is the very one that was marked: a page that has loaded itself again has lost the mark. */
const sameLoad = (page: Page) => page.evaluate(() => (window as unknown as { earlyWindowSpecMark?: boolean }).earlyWindowSpecMark === true);

/**
 * Ticks the box, presses the Terms link and holds what must be true: a second tab opens at the Terms page and cannot
 * reach back into this one, and here the window is still open, the box still ticked, and nothing has moved. The page
 * is marked first, and still carries the mark at the end: it was never loaded again, so what is seen is what stayed.
 */
async function pressTermsLink(page: Page): Promise<void> {
  await tick(page).check();
  await expect(go(page)).toBeEnabled();
  await termsLink(page).scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    (window as unknown as { earlyWindowSpecMark?: boolean }).earlyWindowSpecMark = true;
  });
  const before = await standing(page);

  const opened = page.context().waitForEvent("page");
  await termsLink(page).click();
  const tab = await opened;
  await expect(tab).toHaveURL((url) => url.pathname === TERMS_ROUTE, SERVER);
  await expect(tab.locator('[data-legal-page="terms"]')).toBeVisible(SERVER);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  expect(page.context().pages()).toHaveLength(2);

  // With the Terms still open beside it: the first tab is where it was, and is the same page it was.
  await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
  expect(await sameLoad(page), "the first tab did not load itself again").toBe(true);
  await expect(agreement(page)).toBeVisible();
  await expect(tick(page)).toBeChecked();
  await expect(go(page)).toBeEnabled();

  // And back on it, with the Terms closed.
  await tab.close();
  await page.bringToFront();
  await expect(agreement(page)).toBeVisible();
  await expect(tick(page)).toBeChecked();
  await expect(go(page)).toBeEnabled();
  expect(await standing(page)).toEqual(before);
  expect(await sameLoad(page), "the first tab did not load itself again").toBe(true);
  await expect(standInPage(page)).toHaveCount(0);
}

/** A picture for the founder's look: under the run's own output folder, and in the folder `LOOK_SHOTS` names. */
async function picture(page: Page, name: string): Promise<void> {
  const file = `${name}-${test.info().project.name}.png`;
  await page.screenshot({ path: test.info().outputPath("windows", file), animations: "disabled" });
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, file), animations: "disabled" });
}

test.describe("every early user's window, and everybody else's (plan 30-06)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await quietPage(page);
  });

  test("w1. in the free month: the button on each plan's card, by the month and by the year, opens the early user's words: for the lower plan nothing is paid today, it starts the day the free month ends and is asked to; for the top plan they pay today and it opens right away", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-free");
    await openPricing(page);
    // The stand-in's own day: the day this pretend shaper's free month ends, as this browser's calendar reads it.
    const day = await freeMonthEndDay(page, "early-free");
    for (const interval of PERIODS) {
      for (const tier of PAID) {
        const words = earlyAgreementWords(earlySaid(tier, interval, true, day))!;
        await openFirstPlan(page, tier, interval);
        await expectWindow(page, words);
        // The early price, said as the early user's beside the usual one.
        expect(words.lines[0], `${tier} ${interval}`).toContain(priceText(foundersCents(tier, interval)!));
        expect(words.lines[0], `${tier} ${interval}`).toContain(priceText(TIER_PRICE_CENTS[tier][interval]));
        const lines = agreement(page).locator("[data-agreement-lines]");
        if (tier === LOW) {
          // The plan the free month already gives: it starts that day, and the words beside the box ask for that day.
          expect(words.lines).toContain(EARLY_COPY.payNothingToday(day));
          await expect(lines).toContainText(EARLY_COPY.payNothingToday(day));
          expect(words.tick).toBe(EARLY_COPY.startOnDay(day));
          await expect(agreement(page).locator("label")).toHaveText(EARLY_COPY.startOnDay(day));
        } else {
          // The plan above it: they pay today, it opens right away, and it is asked to start now. It never says nothing
          // is paid today, and names no day for a payment to come (32-CONTEXT D-14).
          expect(words.lines).toContain(EARLY_COPY.payTodayOpens(TIER_NAMES[tier]));
          await expect(lines).toContainText(EARLY_COPY.payTodayOpens(TIER_NAMES[tier]));
          await expect(lines).not.toContainText(EARLY_COPY.payNothingToday(day));
          await expect(lines).not.toContainText(/nothing today/i);
          await expect(lines).not.toContainText(day);
          expect(words.tick).toBe(FIRST_PLAN_TICK);
          await expect(agreement(page).locator("label")).toHaveText(FIRST_PLAN_TICK);
        }
        // Never that the free month ends today: that is said only in the free month's last two hours.
        expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
        await expect(lines).not.toContainText(EARLY_COPY.chargedToday);
        // Nothing takes any plan's place here: this shaper has bought none.
        await expect(lines).not.toContainText(EARLY_COPY.takesPlaceOf(TIER_NAMES[LOW]));
        await putAway(page);
      }
    }
  });

  test("w1b. in the free month's last two hours: each plan's window, by the month and by the year, says they pay today and that the free month ends today, names no later day, and asks for the plan to start now", async ({
    page,
  }) => {
    skipUnlessLastHours();
    await asEarlyUser(page, "early-last-hours");
    await openPricing(page);
    // The day a window would have named with more than two hours left, which none of these may name.
    const day = await freeMonthEndDay(page, "early-last-hours");
    for (const interval of PERIODS) {
      for (const tier of PAID) {
        const words = earlyAgreementWords(earlySaid(tier, interval, true))!;
        await openFirstPlan(page, tier, interval);
        await expectWindow(page, words);
        expect(words.lines[0], `${tier} ${interval}`).toContain(priceText(foundersCents(tier, interval)!));
        const lines = agreement(page).locator("[data-agreement-lines]");
        expect(words.lines).toContain(EARLY_COPY.chargedToday);
        await expect(lines).toContainText(EARLY_COPY.chargedToday);
        await expect(lines).not.toContainText(EARLY_COPY.payNothingToday(day));
        await expect(lines).not.toContainText(EARLY_COPY.payTodayOpens(TIER_NAMES[tier]));
        // Today's words beside the box, for both plans: the plan is asked to start now.
        expect(words.tick).toBe(FIRST_PLAN_TICK);
        await expect(agreement(page).locator("label")).toHaveText(FIRST_PLAN_TICK);
        await putAway(page);
      }
    }
  });

  test("w1c. with the lower plan bought in the free month and not yet charged, the higher plan's button opens that plan's own window, by the month and by the year: they pay today, it opens right away, and it takes the lower plan's place with nothing charged for it", async ({
    page,
  }) => {
    const choice = "early-waiting-good" as const;
    await asEarlyUser(page, choice);
    await openPricing(page);
    const day = await freeMonthEndDay(page, choice);
    for (const interval of PERIODS) {
      const said = { ...earlySaid(HIGH, interval, true, day), replacesLowerPlan: true };
      const words = earlyAgreementWords(said)!;
      // Not a move up through Stripe's page: a first purchase of the higher plan, in the lower one's place.
      await openFirstPlan(page, HIGH, interval);
      await expectWindow(page, words);
      const opensNow = EARLY_COPY.payTodayOpens(TIER_NAMES[HIGH]);
      const inPlaceOf = EARLY_COPY.takesPlaceOf(TIER_NAMES[LOW]);
      // That it takes the lower plan's place stands straight after the line that they pay today and it opens right away.
      expect(words.lines.indexOf(inPlaceOf)).toBe(words.lines.indexOf(opensNow) + 1);
      expect(words.lines.indexOf(opensNow)).toBeGreaterThan(0);
      const lines = agreement(page).locator("[data-agreement-lines]");
      await expect(lines).toContainText(opensNow);
      await expect(lines).toContainText(inPlaceOf);
      await expect(lines).not.toContainText(EARLY_COPY.chargedToday);
      // Never that nothing is paid today, and no day of a payment to come: this plan is paid for on Stripe's page.
      await expect(lines).not.toContainText(/nothing today/i);
      await expect(lines).not.toContainText(day);
      expect(words.lines[0], interval).toContain(priceText(foundersCents(HIGH, interval)!));
      expect(words.tick).toBe(FIRST_PLAN_TICK);
      // Its version is its own: not the window's of a shaper who has bought nothing.
      expect(earlyAgreementVersion(said)).not.toBe(earlyAgreementVersion(earlySaid(HIGH, interval, true, day)));
      await putAway(page);
    }

    // A yes to it is sent with that version, and the browser's time zone last, and goes on to the payment page.
    const lookupKey = offeredLookupKey(HIGH, "month");
    const version = earlyAgreementVersion({ ...earlySaid(HIGH, "month", true, day), replacesLowerPlan: true })!;
    await openFirstPlan(page, HIGH, "month");
    const presses = pressesFor(page, lookupKey);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses).toHaveLength(1);
    const sent = JSON.parse(presses[0]) as unknown[];
    expect(sent.slice(0, 3)).toEqual([lookupKey, true, version]);
    expect(sent).toHaveLength(5);
    expect(sent[4]).toBe(await zoneOf(page));
    expect(presses[0]).not.toContain("founders");
  });

  test("w1d. with the higher plan bought in the free month and paid for that day, the lower plan's button sells nothing: Your plan opens on the higher plan, and the line under the button says a higher plan is held", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-paid-epic");
    await openPricing(page);
    await expect(card(page, HIGH).locator("[data-pricing-your-plan]")).toBeVisible();
    await planButton(page, LOW).click();
    await expect(card(page, LOW).locator("[data-pricing-line]")).toHaveText(PRICING_COPY.onHigherPlan, SERVER);
    await expect(agreement(page)).toHaveCount(0);
    // Where the server finds the plan they bought, Your plan opens on it. It was paid for, so no first payment is named.
    const planWindow = page.locator("[data-your-plan-dialog]");
    await expect(planWindow).toBeVisible(SERVER);
    await expect(planWindow.locator("[data-your-plan]")).toHaveAttribute("data-your-plan", "paid", SERVER);
    await expect(planWindow.locator("[data-your-plan-name]")).toHaveText(BILLING_COPY.yourPlan.planName(TIER_NAMES[HIGH]));
    await expect(planWindow).not.toContainText(EARLY_USER_COPY.yourPlan.firstPayment(await freeMonthEndDay(page, "early-paid-epic")));
    await expect(planWindow).toContainText(EARLY_USER_COPY.yourPlan.halfPrice);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
  });

  test("w1e. the free month's last two hours begin under an open window: ticked and pressed, the window shows the pay-today words, unticked, and reaches no payment page until those are ticked", async ({
    page,
  }) => {
    skipUnlessLastHours();
    // Opened with three days of the free month left: nothing is paid today, and the day is named.
    await asEarlyUser(page, "early-last-week");
    await openPricing(page);
    const day = await freeMonthEndDay(page, "early-last-week");
    const lookupKey = offeredLookupKey(LOW, "month");
    const before = earlyAgreementWords(earlySaid(LOW, "month", true, day))!;
    await openFirstPlan(page, LOW, "month");
    await expectWindow(page, before);
    await tick(page).check();
    await expect(go(page)).toBeEnabled();

    // From now on the pretend shaper's free month ends within two hours: the server no longer stands behind those words.
    await billingStandIn(page, "early-last-hours");
    const presses = pressesFor(page, lookupKey);
    await go(page).click();

    // The server's words for this moment take their place, and the yes given to the old ones is not carried over.
    const now = earlyAgreementWords(earlySaid(LOW, "month", true))!;
    expect(now.lines).not.toEqual(before.lines);
    await expectWindow(page, now);
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.chargedToday);
    await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.payNothingToday(day));
    await expect(said(page)).toHaveText(BILLING_COPY.refusals.wordsChanged, SERVER);
    // Nothing was sold: the browser is still on the plans page, and no payment page was reached.
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await expect(standInPage(page)).toHaveCount(0);
    // The press carried the old words' version and the browser's time zone.
    expect(presses).toHaveLength(1);
    const sent = JSON.parse(presses[0]) as unknown[];
    expect(sent.slice(0, 3)).toEqual([lookupKey, true, earlyAgreementVersion(earlySaid(LOW, "month", true, day))]);
    expect(sent[4]).toBe(await zoneOf(page));

    // Ticked again, the new words' own version goes on.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses).toHaveLength(2);
    expect((JSON.parse(presses[1]) as unknown[]).slice(0, 3)).toEqual([lookupKey, true, earlyAgreementVersion(earlySaid(LOW, "month", true))]);
  });

  test("w1f. the free month's sentences for the higher plan, that they pay today and it opens right away, fit a window 360 dots wide: nothing is cut off, nothing scrolls sideways, and the box and both buttons are in reach", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await asEarlyUser(page, "early-free");
    await openPricing(page);
    for (const interval of PERIODS) {
      await openFirstPlan(page, HIGH, interval);
      const window = agreement(page);
      const frame = await box(window);
      expect(frame.x, interval).toBeGreaterThanOrEqual(0);
      expect(frame.x + frame.width, interval).toBeLessThanOrEqual(360);
      expect(await window.evaluate((el) => el.scrollWidth - el.clientWidth), interval).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), interval).toBeLessThanOrEqual(0);
      // The sentence itself: whole, inside the window from side to side, wrapped and never cut.
      const sentence = window.locator("[data-agreement-lines] p", { hasText: EARLY_COPY.payTodayOpens(TIER_NAMES[HIGH]) });
      await expect(sentence).toHaveCount(1);
      const line = await box(sentence);
      expect(line.x, interval).toBeGreaterThanOrEqual(frame.x);
      expect(line.x + line.width, interval).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
      expect(await sentence.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]), interval).toEqual([0, 0]);
      // The box and both buttons: in sight, or a scroll of the window away, and the yes can be given.
      for (const part of [tick(page), cancel(page), go(page)]) {
        await part.scrollIntoViewIfNeeded();
        await expect(part, interval).toBeInViewport({ ratio: 0.99 });
        const where = await box(part);
        expect(where.x, interval).toBeGreaterThanOrEqual(0);
        expect(where.x + where.width, interval).toBeLessThanOrEqual(360);
      }
      await tick(page).check();
      await expect(go(page)).toBeEnabled();
      await putAway(page);
    }
  });

  test("w2. after the free month, inside the 60 days: Choose on each plan, by the month and by the year, opens the early user's words without the charged-today line", async ({ page }) => {
    await asEarlyUser(page, "early-after-free");
    await openPricing(page);
    for (const interval of PERIODS) {
      for (const tier of PAID) {
        const words = earlyAgreementWords(earlySaid(tier, interval, false))!;
        await openFirstPlan(page, tier, interval);
        await expectWindow(page, words);
        expect(words.lines[0], `${tier} ${interval}`).toContain(priceText(foundersCents(tier, interval)!));
        expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
        await expect(agreement(page).locator("[data-agreement-lines]")).not.toContainText(EARLY_COPY.chargedToday);
        // Never the usual words, which would name the usual price as what is owed.
        await expect(agreement(page).locator("[data-agreement-lines] p")).not.toHaveText([...agreementWords(offeredLookupKey(tier, interval), TERMS_DAY)!.lines]);
        await putAway(page);
      }
    }
  });

  test("w3. paying for the lower plan at half price, inside the 60 days: the higher plan's button opens the move up at half price", async ({ page }) => {
    const choice = "early-good-month" as const;
    await asEarlyUser(page, choice);
    await openPricing(page);
    const input = await earlyMoveUpSaid(page, choice);
    expect(input.halfPriceLastDay).toBeNull();
    expect(input.cents * 2).toBe(input.usualCents);
    const words = earlyMoveUpWords(input)!;
    await openMoveUp(page);
    await expectWindow(page, words);
    expect(words.lines.join(" ")).toContain(priceText(input.cents));
    // The line straight after the renewal line says the price is half the usual one, and how long that lasts.
    expect(words.lines).toContain(EARLY_COPY.halfTheUsual(priceText(input.usualCents)));
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.halfTheUsual(priceText(input.usualCents)));
    await expect(agreement(page)).toContainText(input.renewsOn);
    // The words beside the box name the higher plan, and say it renews.
    expect(words.tick).toContain(TIER_NAMES[HIGH]);
    expect(words.tick).not.toBe(FIRST_PLAN_TICK);
    await putAway(page);
  });

  test("w4. still paying for the lower plan at half price after the 60 days: the move up is at the usual price, with the sentence that says why and its day in this browser's own time zone", async ({ page }) => {
    const choice = "early-good-late" as const;
    await asEarlyUser(page, choice);
    await openPricing(page);
    const input = await earlyMoveUpSaid(page, choice);
    expect(input.cents).toBe(input.usualCents);
    const lastDay = await halfPriceLastDay(page, choice);
    expect(input.halfPriceLastDay).toBe(lastDay);
    const words = earlyMoveUpWords(input)!;
    await openMoveUp(page);
    await expectWindow(page, words);
    const why = EARLY_COPY.halfPriceEnded(lastDay);
    expect(words.lines).toContain(why);
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(why);
    expect(words.lines.join(" ")).toContain(priceText(input.usualCents));
    expect(words.lines.join(" ")).not.toContain(priceText(foundersCents(HIGH, input.interval)!));
    await putAway(page);
  });

  test("w5. a shaper who is not an early user reads today's words with the two changes, for a first plan and for a move up", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    for (const [tier, interval] of [
      [LOW, "month"],
      [HIGH, "year"],
    ] as const) {
      const words = agreementWords(offeredLookupKey(tier, interval), TERMS_DAY)!;
      await openFirstPlan(page, tier, interval);
      await expectWindow(page, words);
      expect(words.lines[0]).toContain(priceText(TIER_PRICE_CENTS[tier][interval]));
      expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
      expect(words.tick).toBe(FIRST_PLAN_TICK);
      await putAway(page);
    }

    // The move up, for a shaper paying the usual price for the lower plan.
    await holding(page, "good-month");
    await openPricing(page);
    const move = await normalMoveUpWords(page, "good-month");
    await openMoveUp(page);
    await expectWindow(page, move);
    expect(move.tick).toContain(TIER_NAMES[HIGH]);
    await putAway(page);
  });

  test("w6. the 60 days end under an open window: ticked and pressed, the window shows the usual price's words, unticked, says the price changed and the last day half price could be started, and reaches no payment page", async ({
    page,
  }) => {
    await asEarlyUser(page, "early-after-free");
    await openPricing(page);
    const lookupKey = offeredLookupKey(LOW, "month");
    const early = earlyAgreementWords(earlySaid(LOW, "month", false))!;
    await openFirstPlan(page, LOW, "month");
    await expectWindow(page, early);
    await tick(page).check();
    await expect(go(page)).toBeEnabled();

    // From now on the pretend shaper's launch moment is seventy days back.
    await billingStandIn(page, "early-after-60");
    await go(page).click();

    // Said plainly, with the day in this browser's own time zone.
    await expect(said(page)).toHaveText(EARLY_COPY.priceChanged(await halfPriceLastDay(page, "early-after-60")), SERVER);
    // The usual price's words in place of the early ones, and the yes given to the early ones is not carried over.
    const usual = agreementWords(lookupKey, TERMS_DAY)!;
    expect(usual.lines).not.toEqual(early.lines);
    expect(usual.lines[0]).toContain(priceText(TIER_PRICE_CENTS[LOW].month));
    await expectWindow(page, usual);
    await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);
    // Nothing was sold: the browser is still on the plans page, and no payment page was reached.
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await expect(standInPage(page)).toHaveCount(0);
    expect(page.context().pages()).toHaveLength(1);
  });

  test("w7. the Terms link, pressed with the box ticked, opens the Terms in a second tab and leaves the window open, the box ticked and the page where it was: in an early user's first plan, in a move up, and for everybody else", async ({
    page,
  }) => {
    // This suite's development server builds a page the first time it is asked for, and tells every open page so; a
    // page can then load itself again, which would put any window away (measured here on 2026-12-29: the first press
    // of a run built the Terms page, and the plans page behind it reloaded with its window gone). A production build
    // builds nothing on the way and has no live reload. So the Terms page is asked for once first, and from here on no
    // page of this browser loads itself again for the development server's sake. `pressTermsLink` then holds that the
    // first tab is the same page throughout, so a window that stays is one the app itself kept.
    await noLiveReload(page);
    await builtOnce(page, TERMS_ROUTE, PRICING_ROUTE);

    // An early user's first plan, in the free month.
    await asEarlyUser(page, "early-free");
    await openPricing(page);
    await openFirstPlan(page, HIGH, "year");
    await pressTermsLink(page);

    // The tap area: a finger's 44 dots, taken from the air around the words, and never the box's own row.
    const tall = await tapHeight(termsLink(page));
    if (onPhone()) expect(tall).toBeGreaterThanOrEqual(44);
    else expect(tall).toBeGreaterThanOrEqual(Math.floor((await box(termsLink(page))).height));
    await agreement(page).locator("label").scrollIntoViewIfNeeded();
    const label = await box(agreement(page).locator("label"));
    const words = await box(termsLink(page));
    const overLabel = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("label") !== null, { x: words.x + words.width / 2, y: label.y + 2 });
    expect(overLabel, "the top of the box's row is still the box's").toBe(true);

    // A keyboard reaches the box first, as it always did, and the link next.
    if (!onPhone()) {
      await putAway(page);
      await openFirstPlan(page, HIGH, "year");
      await page.keyboard.press("Tab");
      await expect(tick(page)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(termsLink(page)).toBeFocused();
    }
    await putAway(page);

    // An early user's move up.
    await asEarlyUser(page, "early-good-month");
    await openPricing(page);
    await openMoveUp(page);
    await pressTermsLink(page);
    await putAway(page);

    // A shaper who is not an early user.
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    await openFirstPlan(page, LOW, "month");
    await pressTermsLink(page);
  });

  // The same check as b8 in billing.spec.ts and m12 in move-up.spec.ts (quick 261229-bwb), for the longest windows.
  // Changed in the open by plan 30-10 (D-23): with the words cut to about half, an early user's first plan in the free
  // month is no longer the longest window; an early user's move up at half price is (measured on 2026-12-29 at this
  // size: 406 dots of words in a window 289 dots tall, against 366). Both are held here, and both still scroll.
  test("w8. on a phone held sideways an early user's first plan in the free month and an early user's move up at half price, the longest window of all, each open at their first line, with the Terms line, the box and both buttons a scroll away", async ({
    page,
  }) => {
    const windows = [
      { as: "early-free", open: () => openFirstPlan(page, HIGH, "year") },
      { as: "early-good-month", open: () => openMoveUp(page) },
      // Plan 30-13 (D-24): the higher plan in place of a lower plan not yet charged, one sentence longer again.
      { as: "early-waiting-good", open: () => openFirstPlan(page, HIGH, "year") },
    ] as const;
    for (const each of windows) {
      await asEarlyUser(page, each.as);
      await page.setViewportSize(SIDEWAYS);
      await openPricing(page);
      await each.open();
      const window = agreement(page);
      // The words are taller than the window here: were they not, this would prove nothing.
      expect(await window.evaluate((el) => el.scrollHeight - el.clientHeight), each.as).toBeGreaterThan(0);
      await page.waitForTimeout(400);
      expect(await window.evaluate((el) => el.scrollTop), each.as).toBe(0);
      await expect(window.locator("[data-agreement-title]")).toBeInViewport({ ratio: 0.99 });
      await expect(window.locator("[data-agreement-lines] p").first()).toBeInViewport({ ratio: 0.99 });

      for (const below of [termsLink(page), tick(page), cancel(page), go(page)]) {
        await below.scrollIntoViewIfNeeded();
        await expect(below).toBeInViewport({ ratio: 0.99 });
      }
      await tick(page).check();
      await expect(go(page)).toBeEnabled();
      await putAway(page);
    }
  });
});

/**
 * The pictures (the founder accepts this plan from them). Each window is drawn in a light theme and a dark one, on
 * this project's own screen and, on a phone's project, held sideways as well. So a run on the computer's project gives
 * the computer's pictures, and a run on each phone's gives that phone upright and on its side.
 */
test.describe("a picture of each window (plan 30-06)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(600_000);
    await quietPage(page);
  });

  /** The lower-case name of a plan, for a file's name. */
  const nameOf = (tier: PaidTierId) => TIER_NAMES[tier].toLowerCase();

  interface Pictured {
    /** The picture's name. */
    name: string;
    /** Plays the shaper. */
    as: (page: Page) => Promise<void>;
    /** Opens the window, and leaves it as the picture should show it. */
    open: (page: Page) => Promise<void>;
    /** What the picture is of, when that is not the window as it opens: brought into sight before the picture. */
    show?: (page: Page) => Locator;
    /** True for the one window that can only be opened in a free month's last two hours: skipped at an hour none ends near. */
    lastHours?: boolean;
  }

  const WINDOWS: readonly Pictured[] = [
    {
      name: `early-free-month-keep-${nameOf(LOW)}-by-the-month`,
      as: (page) => asEarlyUser(page, "early-free"),
      open: (page) => openFirstPlan(page, LOW, "month"),
    },
    {
      name: `early-free-month-${nameOf(HIGH)}-by-the-year`,
      as: (page) => asEarlyUser(page, "early-free"),
      open: (page) => openFirstPlan(page, HIGH, "year"),
    },
    // Plan 30-13 (D-24): the higher plan in place of a lower plan bought in the free month and not yet charged, and
    // a window opened in the free month's last two hours, which says the plan is paid for today.
    {
      name: `early-free-month-${nameOf(HIGH)}-in-place-of-${nameOf(LOW)}-not-yet-charged`,
      as: (page) => asEarlyUser(page, "early-waiting-good"),
      open: (page) => openFirstPlan(page, HIGH, "year"),
    },
    {
      name: `early-free-month-last-two-hours-${nameOf(LOW)}-by-the-month`,
      as: (page) => asEarlyUser(page, "early-last-hours"),
      open: (page) => openFirstPlan(page, LOW, "month"),
      lastHours: true,
    },
    {
      name: `early-after-free-month-${nameOf(LOW)}-by-the-month`,
      as: (page) => asEarlyUser(page, "early-after-free"),
      open: (page) => openFirstPlan(page, LOW, "month"),
    },
    {
      name: `early-after-free-month-${nameOf(HIGH)}-by-the-year`,
      as: (page) => asEarlyUser(page, "early-after-free"),
      open: (page) => openFirstPlan(page, HIGH, "year"),
    },
    {
      name: "early-move-up-at-half-price",
      as: (page) => asEarlyUser(page, "early-good-month"),
      open: (page) => openMoveUp(page),
    },
    {
      name: "early-move-up-after-the-60-days",
      as: (page) => asEarlyUser(page, "early-good-late"),
      open: (page) => openMoveUp(page),
    },
    {
      name: "early-price-changed-under-the-open-window",
      as: (page) => asEarlyUser(page, "early-after-free"),
      open: async (page) => {
        await openFirstPlan(page, LOW, "month");
        await tick(page).check();
        await billingStandIn(page, "early-after-60");
        await go(page).click();
        await expect(said(page)).toHaveText(EARLY_COPY.priceChanged(await halfPriceLastDay(page, "early-after-60")), SERVER);
        await settled(agreement(page));
      },
      // The sentence that says the price changed stands under the box, which the press has already scrolled to.
      show: said,
    },
    {
      name: `not-early-${nameOf(LOW)}-by-the-month`,
      as: async (page) => {
        await asShaper(page, "free");
        await billingStandIn(page, "none");
      },
      open: (page) => openFirstPlan(page, LOW, "month"),
    },
    {
      name: "not-early-move-up",
      as: (page) => holding(page, "good-month"),
      open: (page) => openMoveUp(page),
    },
  ];

  for (const [index, pictured] of WINDOWS.entries()) {
    test(`p${index + 1}. ${pictured.name}: in a light theme and a dark one, on this screen and, on a phone, held sideways`, async ({ page }) => {
      if (pictured.lastHours === true) skipUnlessLastHours();
      const own = page.viewportSize();
      if (own === null) throw new Error("no screen size");
      const screens = onPhone() ? ([["upright", own], ["sideways", SIDEWAYS]] as const) : ([["computer", own]] as const);
      for (const [theme, shade] of [
        [DEFAULT_LIGHT_THEME, "light"],
        [DEFAULT_DARK_THEME, "dark"],
      ] as const) {
        for (const [held, screen] of screens) {
          await page.setViewportSize(screen);
          await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
          await pictured.as(page);
          await openPricing(page);
          await expect(page.locator("html")).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
          await pictured.open(page);
          await settled(agreement(page));

          // What the picture is for: the window is whole on the screen from side to side, and it opens at its first line.
          const frame = await box(agreement(page));
          expect(frame.x, pictured.name).toBeGreaterThanOrEqual(0);
          expect(frame.x + frame.width, pictured.name).toBeLessThanOrEqual(screen.width);
          expect(await agreement(page).evaluate((el) => el.scrollWidth - el.clientWidth), pictured.name).toBeLessThanOrEqual(0);
          await expect(termsLine(page)).toHaveText(TERMS_LINE);
          // Plan 30-10 (D-23), the founder's "about half": a phone held upright shows the whole window at once, with
          // the box and both buttons in sight and nothing to scroll. Measured on 2026-12-29 on the iPhone's project
          // (664 dots tall): the tallest window, an early user's move up at half price, stands 446 dots tall.
          if (held === "upright") {
            expect(await agreement(page).evaluate((el) => el.scrollHeight - el.clientHeight), pictured.name).toBeLessThanOrEqual(0);
            for (const part of [tick(page), cancel(page), go(page)]) await expect(part, pictured.name).toBeInViewport({ ratio: 0.99 });
          }
          if (pictured.show === undefined) {
            await expect(agreement(page).locator("[data-agreement-title]")).toBeInViewport({ ratio: 0.99 });
            await expect(agreement(page).locator("[data-agreement-lines] p").first()).toBeInViewport({ ratio: 0.99 });
          } else {
            await pictured.show(page).scrollIntoViewIfNeeded();
            await expect(pictured.show(page)).toBeInViewport({ ratio: 0.99 });
          }

          await picture(page, `${pictured.name}-${shade}-${held}`);
          await putAway(page);
        }
      }
    });
  }
});
