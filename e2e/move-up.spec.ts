import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { BILLING_COPY, COPY_BY_EMAIL_WORDS, agreementWords, moveUpWords, moveUpWordsVersion, offeredLookupKey, termsLineText, type AgreementWords, type PlanInterval } from "../lib/billing/billing-copy";
import { BILLING_STAND_IN_CHOICES, BILLING_STAND_IN_TO, billingStandInFacts, billingStandInLaunch, billingStandInStanding, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { EARLY_COPY, earlyMoveUpVersion, earlyMoveUpWords, type EarlyMoveUpInput } from "../lib/billing/early-copy";
import { EARLY_USER_COPY } from "../lib/billing/early-user-copy";
import { foundersCents } from "../lib/billing/founders-guard";
import { planDayText } from "../lib/billing/plan-view";
import { HOME_PATH } from "../lib/billing/return-path";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { TERMS_ROUTE } from "../lib/legal/documents";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, openYourPlan, standInBack, standInNowHolds, standInPage, standInPaid, yourPlan } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser, type EarlyChoice } from "./helpers/early";
import { asShaper } from "./helpers/plan";
import { termsDay } from "./helpers/terms";
import { tierView } from "./helpers/tier";

/**
 * The day the Terms of Service are dated, read from the real Terms page with the app's own reader (Phase 30, D-17):
 * every window names the Terms by it, and every version is worked out with it. Never typed here.
 */
const TERMS_DAY = termsDay();

/**
 * Moving up from the lower paid plan to the higher one, walked in a browser on a computer, an iPhone and an Android
 * phone (Phase 29, plan 29-06; BILL-04, BILL-08; D-01, D-04).
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. A signed-in shaper is played by
 * `asShaper` (`e2e/helpers/plan.ts`), and Stripe by the stand-in (`e2e/helpers/billing.ts`): the plan its cookie names
 * is judged by the server's own rule for who may move up, a press on Continue to Payment is checked as a real one is,
 * and it lands on the stand-in's page where Stripe's own confirm page would be. Paying is `standInNowHolds`. The
 * stand-in has no choice for the higher plan by the year, so after a yearly move up the shaper is played as holding
 * the higher plan by the month: what is checked on the way back is the plan's name, which is the same.
 *
 * An early user's move up (Phase 30, plan 30-04; D-10) is walked the same way at the end of this file: the stand-in's
 * two early choices that pay for the lower plan, one inside the 60 days and one after them, each played by
 * `asEarlyUser` (`e2e/helpers/early.ts`). The window must name the price the plans page shows and the price charged.
 *
 * Every plan name, price and sentence checked here is read from the file the page itself reads, never typed.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";
/** What the move-up window is marked with, where a first purchase's carries its plan's lookup key. */
const MOVE_UP = "move-up";

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const said = (page: Page) => page.locator("[data-agreement-said]");
const cancel = (page: Page) => page.locator("[data-agreement-cancel]");
const planNote = (page: Page) => page.locator("[data-plan-note]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const choose = (page: Page, tier: PaidTierId) => card(page, tier).locator(`[data-pricing-choose="${tier}"]`);
const planWindow = (page: Page) => page.locator("[data-your-plan-dialog]");
const moveUpButton = (page: Page) => page.locator("[data-your-plan-move-up]");
const moveUpBlock = (page: Page) => page.locator("[data-your-plan-move-up-block]");
const manage = (page: Page) => page.locator("[data-manage-your-plan]");

/** A finger's project: its buttons draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";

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

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: { method(): string; headers(): Record<string, string> }) => request.method() === "POST" && !!request.headers()["next-action"];

/** Waits for the server to answer one of the page's calls, from now on, with this text in its answer. */
function serverAnswers(page: Page, wanted: string): Promise<Response> {
  return page.waitForResponse(async (response: Response) => {
    if (!isServerCall(response.request())) return false;
    return (await response.text().catch(() => "")).includes(wanted);
  }, SERVER);
}

/** The time zone this browser is set to: what the page sends the server, and what Your plan writes its days in. */
const zoneOf = (page: Page) => page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

/** The words the server shows for a move up from the plan a choice stands for, in this browser's own time zone. */
async function moveUpWordsFor(page: Page, choice: BillingStandInChoice): Promise<{ words: AgreementWords; version: string; interval: PlanInterval; zone: string; day: string }> {
  const zone = await zoneOf(page);
  const facts = billingStandInFacts(choice, new Date());
  const day = planDayText(facts.paidPeriodEnd, zone);
  if (facts.paidInterval === null || day === null) throw new Error(`${choice} has no plan to move up from`);
  return { words: moveUpWords(facts.paidInterval, day, TERMS_DAY), version: moveUpWordsVersion(facts.paidInterval, day, TERMS_DAY), interval: facts.paidInterval, zone, day };
}

/**
 * What the server's words for an early user's move up are made from, for one of the stand-in's early choices that pays
 * for the lower plan, in this browser's own time zone. Inside the 60 days the higher plan is at half its usual price;
 * after them it is at the usual price, and the words name the last whole day half price could be started.
 */
async function earlyMoveUpSaid(page: Page, choice: EarlyChoice): Promise<{ said: EarlyMoveUpInput; zone: string }> {
  const zone = await zoneOf(page);
  const now = new Date();
  const facts = billingStandInFacts(choice, now);
  const day = planDayText(facts.paidPeriodEnd, zone);
  if (facts.paidInterval === null || day === null) throw new Error(`${choice} has no plan to move up from`);
  const halfPriceUntil = foundingDates(billingStandInLaunch(choice, now))!.halfPriceUntil;
  const inside = now.getTime() < new Date(halfPriceUntil).getTime();
  const usualCents = TIER_PRICE_CENTS[HIGH][facts.paidInterval];
  return {
    said: {
      interval: facts.paidInterval,
      renewsOn: day,
      cents: inside ? foundersCents(HIGH, facts.paidInterval)! : usualCents,
      usualCents,
      halfPriceLastDay: inside ? null : lastWholeDayText(halfPriceUntil, zone),
      termsDay: TERMS_DAY,
    },
    zone,
  };
}

/** Plays a shaper drawn as the tier a choice's plan is worth today, with Stripe holding that plan. */
async function holding(page: Page, choice: BillingStandInChoice): Promise<void> {
  await asShaper(page, billingStandInStanding(choice, new Date())?.tier ?? "free");
  await billingStandIn(page, choice);
}

/** Presses the higher plan's Choose and waits for the move-up window. */
async function openMoveUp(page: Page): Promise<void> {
  await choose(page, HIGH).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", MOVE_UP);
}

/** The window shows exactly these words: its name, each line, the box's label and the two buttons. */
async function expectWords(page: Page, words: AgreementWords): Promise<void> {
  await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
  await expect(agreement(page).locator("[data-agreement-title]")).toHaveText(words.title);
  await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
  await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
  // The box can be ticked as soon as the window is open (D-25), how to get a copy by email stands above it and under
  // the Terms line as one of the window's stored words, and nothing on the page says who is selling.
  await expect(agreement(page).locator("[data-agreement-tick]")).toBeEnabled({ timeout: 1_000 });
  const copyLine = agreement(page).locator("[data-agreement-copy-by-email]");
  await expect(copyLine).toHaveText(words.copyByEmail);
  expect(words.copyByEmail).toBe(COPY_BY_EMAIL_WORDS);
  const [termsBox, copyBox, labelBox] = [await box(agreement(page).locator("[data-agreement-terms]")), await box(copyLine), await box(agreement(page).locator("label"))];
  expect(copyBox.y).toBeGreaterThanOrEqual(termsBox.y + termsBox.height);
  expect(labelBox.y).toBeGreaterThanOrEqual(copyBox.y + copyBox.height);
  await expect(page.getByText(["Sold", "by"].join(" "))).toHaveCount(0);
  // The Terms' own name in that line is a link that opens them in a new tab, which can't reach back into this one.
  const termsLink = agreement(page).locator("[data-agreement-terms-link]");
  await expect(termsLink).toHaveText(words.terms.link);
  await expect(termsLink).toHaveAttribute("href", TERMS_ROUTE);
  await expect(termsLink).toHaveAttribute("target", "_blank");
  await expect(termsLink).toHaveAttribute("rel", "noopener noreferrer");
  await expect(agreement(page).locator("label")).toHaveText(words.tick);
  await expect(go(page)).toHaveText(words.go);
  await expect(cancel(page)).toHaveText(words.cancel);
}

test.describe("moving up to the higher plan (plan 29-06)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quietPage(page);
  });

  for (const choice of ["good-month", "good-year"] as const) {
    const period = BILLING_STAND_IN_CHOICES[choice].interval;
    // The page's own Monthly and Yearly switch is set to the OTHER period: the plan's own period decides, not the switch.
    const other: PlanInterval = period === "month" ? "year" : "month";

    test(`m1 ${choice}. on the lower paid plan by the ${period}: Choose on the higher plan opens the move-up window in the ${period}'s words, dimmed until the tick, one press only, Stripe's page, then home on the higher plan`, async ({
      page,
    }) => {
      await holding(page, choice);
      await builtOnce(page, HOME_PATH, PRICING_ROUTE);
      await openPricing(page);
      await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();

      await page.locator(`[data-pricing-interval="${other}"]`).click();
      await expect(page.locator(`[data-pricing-interval="${other}"]`)).toHaveAttribute("aria-pressed", "true");

      // The press asks the server first, and sends it nothing but the browser's time zone.
      const asks: string[] = [];
      const presses: string[] = [];
      const { words, version, zone, day } = await moveUpWordsFor(page, choice);
      page.on("request", (request) => {
        if (!isServerCall(request)) return;
        const body = request.postData() ?? "";
        if (body.includes(version)) presses.push(body);
        else if (body.includes(zone)) asks.push(body);
      });

      await openMoveUp(page);
      expect(asks.map((body) => JSON.parse(body)), "the question carries the time zone alone").toContainEqual([zone]);
      await expectWords(page, words);
      // The plan's own period, whatever the switch says, and the day it renews as Your plan writes it.
      expect(words.lines.join(" ")).toContain(`a ${period}`);
      expect(words.lines.join(" ")).not.toContain(`a ${other}`);
      await expect(agreement(page)).toContainText(day);
      // Never a first purchase's window: nothing here names the lower plan's price or starts a second plan.
      await expect(agreement(page)).not.toContainText(agreementWords(offeredLookupKey(HIGH, period), TERMS_DAY)!.title);

      // Dimmed until the box is ticked.
      await expect(tick(page)).not.toBeChecked();
      await expect(go(page)).toBeDisabled();
      await tick(page).check();
      await expect(go(page)).toBeEnabled();

      // Two presses, as fast as a hand can make them.
      await go(page).dblclick();
      await expect(standInPage(page)).toBeVisible(SERVER);
      expect(presses, "one press reached the server").toHaveLength(1);
      // What the server was sent: the yes, the words' version, a page and the time zone. No plan, no price, no amount.
      expect(JSON.parse(presses[0])).toEqual([true, version, HOME_PATH, zone]);
      // The address carries the page to come back to and nothing else.
      const address = new URL(page.url());
      expect([...address.searchParams.keys()]).toEqual([BILLING_STAND_IN_TO]);
      expect(address.searchParams.get(BILLING_STAND_IN_TO)).toBe(HOME_PATH);

      // Paid on Stripe's page: from now on Stripe and the app's own record both say the higher plan.
      await standInNowHolds(page, "epic-month");
      await standInPaid(page).click();
      await expect(page).toHaveURL((url) => url.pathname === HOME_PATH, SERVER);
      await expect(planNote(page)).toBeVisible(SERVER);
      await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[HIGH]));
      await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "" && url.hash === "");
      await expect(agreement(page)).toHaveCount(0);

      // And the plans page marks the higher plan as their own, with nothing above it to choose.
      await openPricing(page);
      await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
      await expect(card(page, HIGH).locator("[data-pricing-your-plan]")).toBeVisible();
      await expect(choose(page, HIGH)).toHaveCount(0);
    });
  }

  test("m2. backing out of Stripe's page lands home still on the lower plan, with no note, and the window opens again unticked", async ({ page }) => {
    await holding(page, "good-month");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await openMoveUp(page);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);

    await standInBack(page).click();
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
    await expect(page.locator("[data-site-footer]")).toHaveCount(1, SERVER);
    await expect(planNote(page)).toHaveCount(0);
    await expect(agreement(page)).toHaveCount(0);

    await openPricing(page);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();
    await openMoveUp(page);
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();

    // The browser's own Back from Stripe's page: the window it left is not waiting there, half pressed.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    await page.goBack();
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveCount(0);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("m3. on the higher plan, the lower plan's button opens Your plan and no agreement window; with the higher plan as a gift alone it only says so", async ({ page }) => {
    await holding(page, "epic-month");
    await openPricing(page);
    await expect(card(page, HIGH).locator("[data-pricing-your-plan]")).toBeVisible();

    await choose(page, LOW).click();
    await expect(planWindow(page)).toBeVisible(SERVER);
    await expect(planWindow(page).locator("[data-your-plan]")).toHaveAttribute("data-your-plan", "paid", SERVER);
    await expect(planWindow(page).locator("[data-your-plan-name]")).toHaveText(BILLING_COPY.yourPlan.planName(TIER_NAMES[HIGH]));
    await expect(agreement(page)).toHaveCount(0);
    // Nothing above the higher plan to move up to.
    await expect(moveUpButton(page)).toHaveCount(0);
    await page.locator("[data-your-plan-close]").click();
    await expect(planWindow(page)).toHaveCount(0);
    // Under the button, the line that says why nothing was sold.
    await expect(card(page, LOW).locator("[data-pricing-line]")).toHaveText(PRICING_COPY.onHigherPlan);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);

    // The higher plan held as a gift, with nothing paid for: there is no plan to manage, so the line is all there is.
    await billingStandIn(page, "none");
    await openPricing(page);
    const answered = serverAnswers(page, '"kind":"buy"');
    await choose(page, LOW).click();
    await answered;
    await expect(card(page, LOW).locator("[data-pricing-line]")).toHaveText(PRICING_COPY.onHigherPlan);
    await expect(planWindow(page)).toHaveCount(0);
    await expect(agreement(page)).toHaveCount(0);
  });

  test("m4. with no plan paid for, the higher plan is a first purchase: on the free plan, and on the lower plan held as a gift", async ({ page }) => {
    // The free plan: the first-purchase window at once, as it always was.
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    await choose(page, HIGH).click();
    await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(HIGH, "month"), SERVER);
    await expectWords(page, agreementWords(offeredLookupKey(HIGH, "month"), TERMS_DAY)!);
    await cancel(page).click();
    await expect(agreement(page)).toHaveCount(0);

    // The lower plan as a gift: the server finds nothing paid for, so this is a first purchase too, by the page's switch.
    await asShaper(page, LOW);
    await openPricing(page);
    await page.locator('[data-pricing-interval="year"]').click();
    await expect(page.locator('[data-pricing-interval="year"]')).toHaveAttribute("aria-pressed", "true");
    await choose(page, HIGH).click();
    await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(HIGH, "year"), SERVER);
    await expectWords(page, agreementWords(offeredLookupKey(HIGH, "year"), TERMS_DAY)!);
    await expect(card(page, HIGH).locator("[data-pricing-line]")).toHaveCount(0);
  });

  for (const [choice, view] of [
    ["cancelling", "ending"],
    ["card-failed", "card-failed"],
  ] as const) {
    test(`m5 ${choice}. a plan that is ${view} is offered no move up: Choose on the higher plan opens Your plan, which says how it stands`, async ({ page }) => {
      await holding(page, choice);
      await openPricing(page);
      await choose(page, HIGH).click();
      await expect(planWindow(page)).toBeVisible(SERVER);
      await expect(planWindow(page).locator("[data-your-plan]")).toHaveAttribute("data-your-plan", view, SERVER);
      await expect(agreement(page)).toHaveCount(0);
      await expect(moveUpButton(page)).toHaveCount(0);
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    });
  }

  test("m6. the Your plan page offers Move Up under the lower paid plan, by the month and by the year, and under nothing else", async ({ page }) => {
    const higher = TIER_NAMES[HIGH];
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      await page.context().clearCookies();
      await holding(page, choice);
      await openYourPlan(page);
      // The four who pay for the lower plan and are paid up: two as anyone, two as early users (plan 30-02). And the
      // early user whose lower plan was bought in the free month and not yet charged (plan 30-12, D-24): the top plan
      // can be taken before that first payment.
      const waiting = choice === "early-waiting-good";
      const offered = choice === "good-month" || choice === "good-year" || choice === "early-good-month" || choice === "early-good-late" || waiting;
      await expect(moveUpButton(page), choice).toHaveCount(offered ? 1 : 0);
      await expect(moveUpBlock(page), choice).toHaveCount(offered ? 1 : 0);
      if (!offered) continue;

      await expect(moveUpButton(page)).toHaveText(BILLING_COPY.moveUp.button(higher));
      // Above the button: that they pay only the difference, for a plan that is paid for. For a plan not yet charged
      // there is no difference to pay: the top plan opens now, and the first payment stays the day it was.
      const firstPaymentDay = planDayText(foundingDates(billingStandInLaunch(choice, new Date()))?.freeUntil ?? null, await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
      const how = waiting ? EARLY_USER_COPY.yourPlan.moveUpOpensNow(higher, firstPaymentDay!) : BILLING_COPY.moveUp.how(higher);
      await expect(page.locator("[data-your-plan-move-up-how]")).toHaveText(how);
      if (waiting) await expect(page.locator("[data-your-plan-move-up-how]")).not.toContainText(BILLING_COPY.moveUp.how(higher));
      // Under the plan's own block and outside it: that block's buttons stay the three that open Stripe's pages.
      await expect(yourPlan(page).locator("[data-your-plan-move-up]")).toHaveCount(0);
      const [plan, block] = [await box(yourPlan(page)), await box(moveUpBlock(page))];
      expect(block.y, choice).toBeGreaterThanOrEqual(plan.y + plan.height);
      // In Clerk's window nothing of the app's own may open: the same words are a plain link to the plans page.
      expect(await moveUpButton(page).evaluate((element) => element.tagName)).toBe("A");
      await expect(moveUpButton(page)).toHaveAttribute("href", PRICING_ROUTE);

      // It fits the panel, and a finger's button is a finger's size.
      const panel = await box(page.locator("[data-your-plan-stand-in-panel]"));
      for (const piece of [moveUpButton(page), page.locator("[data-your-plan-move-up-how]")]) {
        const where = await box(piece);
        expect(where.x, choice).toBeGreaterThanOrEqual(panel.x);
        expect(where.x + where.width, choice).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
        expect(where.y + where.height, choice).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
      }
      if (onPhone()) expect((await box(moveUpButton(page))).height, choice).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), choice).toBeLessThanOrEqual(0);
      if (choice === "good-month") await look(page, "your-plan-move-up");
    }

    // The link leads to the plans page, where the higher plan's own button opens the move-up window.
    await page.context().clearCookies();
    await holding(page, "good-year");
    await builtOnce(page, PRICING_ROUTE);
    await openYourPlan(page);
    await moveUpButton(page).click();
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveCount(0);
  });

  test("m7. from the plans page's Manage Your Plan window, Move Up puts that window away and opens the move-up window", async ({ page }) => {
    await holding(page, "good-month");
    await openPricing(page);
    await manage(page).click();
    await expect(planWindow(page).locator("[data-your-plan]")).toHaveAttribute("data-your-plan", "paid", SERVER);
    await settled(planWindow(page));

    // In the app's own window it is a button, a finger's size, whole inside the window.
    await expect(moveUpButton(page)).toHaveText(BILLING_COPY.moveUp.button(TIER_NAMES[HIGH]));
    expect(await moveUpButton(page).evaluate((element) => element.tagName)).toBe("BUTTON");
    await moveUpButton(page).scrollIntoViewIfNeeded();
    const [frame, where] = [await box(planWindow(page)), await box(moveUpButton(page))];
    expect(where.x).toBeGreaterThanOrEqual(frame.x);
    expect(where.x + where.width).toBeLessThanOrEqual(frame.x + frame.width);
    if (onPhone()) expect(where.height).toBeGreaterThanOrEqual(44);
    expect(await planWindow(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await look(page, "your-plan-window-move-up");

    await moveUpButton(page).click();
    await expect(agreement(page)).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveAttribute("data-agreement", MOVE_UP);
    // One window at a time: Your plan has gone.
    await expect(planWindow(page)).toHaveCount(0);
    await expectWords(page, (await moveUpWordsFor(page, "good-month")).words);

    // Cancel puts it away and nothing was started.
    await cancel(page).click();
    await expect(agreement(page)).toHaveCount(0);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("m8. words that are not the server's own: its words are shown with the box unticked again, and a second yes goes on", async ({ page }) => {
    await holding(page, "good-month");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    const { words, version } = await moveUpWordsFor(page, "good-month");
    await openMoveUp(page);
    await tick(page).check();

    // This page's first press carries the version of words the server would not show now.
    let rewritten = 0;
    await page.route(
      (url) => url.pathname === PRICING_ROUTE,
      async (route) => {
        const request = route.request();
        const body = request.postData() ?? "";
        if (isServerCall(request) && rewritten === 0 && body.includes(version)) {
          rewritten += 1;
          await route.continue({ postData: body.replace(version, "words-from-an-older-page") });
          return;
        }
        await route.continue();
      },
    );

    await go(page).click();
    await expect(said(page)).toHaveText(BILLING_COPY.refusals.wordsChanged, SERVER);
    expect(rewritten).toBe(1);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    // The yes given to the other words is not carried over.
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    await expect(agreement(page)).toHaveAttribute("data-agreement", MOVE_UP);
    await expectWords(page, words);

    // Read again and ticked again, it goes on.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(rewritten).toBe(1);
  });

  test("m9. on a server where payment is not open, Choose on the higher plan says so under the button and opens nothing", async ({ page }) => {
    await asShaper(page, LOW);
    await billingStandIn(page, "no-key");
    await openPricing(page);
    await choose(page, HIGH).click();
    await expect(card(page, HIGH).locator("[data-pricing-line]")).toHaveText(PRICING_COPY.notOpen, SERVER);
    await expect(agreement(page)).toHaveCount(0);
    await expect(planWindow(page)).toHaveCount(0);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
  });

  test("m10. seen as the live site today, and as the live site until charging starts: no plans page, no move-up window and no Move Up on Your plan", async ({ page }) => {
    for (const view of ["live-today", "live-interim"] as const) {
      await page.context().clearCookies();
      // Every cookie that plays a shaper paying for the lower plan, with the plans themselves switched off.
      await tierView(page, view);
      await brandStandIn(page, "wide");
      await billingStandIn(page, "good-month");

      let response: Response | null = null;
      await expect(async () => {
        response = await page.goto(PRICING_ROUTE);
        await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, { timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
      expect((response as Response | null)?.status(), view).toBe(404);
      await expect(page.locator("[data-pricing-choose]"), view).toHaveCount(0);
      await expect(manage(page), view).toHaveCount(0);
      await expect(agreement(page), view).toHaveCount(0);

      await openYourPlan(page);
      await expect(yourPlan(page), view).toHaveAttribute("data-your-plan", "not-open");
      await expect(moveUpButton(page), view).toHaveCount(0);
      await expect(moveUpBlock(page), view).toHaveCount(0);
    }
  });

  test("m11. the move-up window fits a 360-dot phone, with the tick's row and both buttons a finger's size, in a light theme and a dark one; and a computer's window too", async ({
    page,
  }) => {
    // The year's words are the longer ones.
    await holding(page, "good-year");
    const phone = { width: 360, height: 640 };
    const own = page.viewportSize();
    const screens = onPhone() || own === null ? [phone] : [phone, own];

    for (const [theme, screen] of (["daylight", "slate"] as const).flatMap((each) => screens.map((size) => [each, size] as const))) {
      const at = `${theme} at ${screen.width}`;
      await page.setViewportSize(screen);
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      await openPricing(page);
      await expect(page.locator("html")).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
      await choose(page, HIGH).scrollIntoViewIfNeeded();
      await openMoveUp(page);
      await expectWords(page, (await moveUpWordsFor(page, "good-year")).words);

      await expect.poll(async () => (await box(agreement(page))).width).toBeGreaterThan(300);
      await settled(agreement(page));

      const frame = await box(agreement(page));
      expect(frame.x, at).toBeGreaterThanOrEqual(0);
      expect(frame.x + frame.width, at).toBeLessThanOrEqual(screen.width);
      expect(frame.y, at).toBeGreaterThanOrEqual(0);
      expect(frame.y + frame.height, at).toBeLessThanOrEqual(screen.height);
      // Nothing in the window is pushed out of its side.
      expect(await agreement(page).evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), at).toBeLessThanOrEqual(0);

      const shot = screen === phone ? `move-up-window-${theme}` : `move-up-window-${theme}-computer`;
      await look(page, shot);

      // The tick's row is a finger's size for a mouse and a finger alike. On a short phone the window scrolls to it.
      const row = agreement(page).locator("label");
      await row.scrollIntoViewIfNeeded();
      expect((await box(row)).height, at).toBeGreaterThanOrEqual(44);
      for (const button of [cancel(page), go(page)]) {
        await button.scrollIntoViewIfNeeded();
        const where = await box(button);
        // Both buttons are inside the window, whole.
        expect(where.x, at).toBeGreaterThanOrEqual(frame.x);
        expect(where.x + where.width, at).toBeLessThanOrEqual(frame.x + frame.width);
        expect(where.y + where.height, at).toBeLessThanOrEqual(frame.y + frame.height + 0.5);
        // A finger's buttons are 44 dots tall. A mouse keeps the app's ordinary button.
        if (onPhone()) expect(where.height, at).toBeGreaterThanOrEqual(44);
      }

      await tick(page).check();
      await expect(go(page)).toBeEnabled();
      await look(page, `${shot}-ticked`);

      await cancel(page).click();
      await expect(agreement(page)).toHaveCount(0);
    }
  });

  // Quick 261229-bwb: this window has always been taller than a phone held sideways, and opened at its box to tick.
  test("m12. on a phone held sideways, where the window is taller than the screen, it opens at its first line, and the box and both buttons are a scroll away", async ({ page }) => {
    await holding(page, "good-month");
    await page.setViewportSize({ width: 844, height: 340 });
    await openPricing(page);
    await openMoveUp(page);
    await settled(agreement(page));
    // The words are taller than the window here: were they not, this would prove nothing.
    expect(await agreement(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    expect(await agreement(page).evaluate((el) => el.scrollTop)).toBe(0);
    await expect(agreement(page).locator("[data-agreement-title]")).toBeInViewport({ ratio: 0.99 });
    await expect(agreement(page).locator("[data-agreement-lines] p").first()).toBeInViewport({ ratio: 0.99 });

    await tick(page).check();
    await expect(go(page)).toBeEnabled();
    for (const button of [cancel(page), go(page)]) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 0.99 });
    }
  });
});

test.describe("an early user moves up to the higher plan (plan 30-04)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quietPage(page);
  });

  test("m13 early-good-month. inside the 60 days, paying for the lower plan at half price: the higher plan's card and the move-up window name the same half price, one press reaches the server, Stripe's page, then home on the higher plan", async ({
    page,
  }) => {
    const choice = "early-good-month" as const;
    await asEarlyUser(page, choice);
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();

    // The page: the higher plan's card shows half its usual price.
    const halfCents = foundersCents(HIGH, "month")!;
    const usualCents = TIER_PRICE_CENTS[HIGH].month;
    expect(halfCents * 2).toBe(usualCents);
    await expect(card(page, HIGH).locator("[data-pricing-month]")).toHaveText(priceText(halfCents));

    const { said: input, zone } = await earlyMoveUpSaid(page, choice);
    expect(input).toMatchObject({ interval: "month", cents: halfCents, usualCents, halfPriceLastDay: null });
    const words = earlyMoveUpWords(input)!;
    const version = earlyMoveUpVersion(input)!;
    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(version)) presses.push(request.postData() ?? "");
    });

    // The window: the same half price as the card, said as the early user's, and never the usual price as what is owed.
    await openMoveUp(page);
    await expectWords(page, words);
    const lines = words.lines.join(" ");
    expect(lines).toContain(priceText(halfCents));
    // The line straight after the renewal line says the price is half the usual one, and how long that lasts.
    expect(words.lines).toContain(EARLY_COPY.halfTheUsual(priceText(usualCents)));
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(EARLY_COPY.halfTheUsual(priceText(usualCents)));
    await expect(agreement(page)).toContainText(input.renewsOn);
    // Never the normal move-up words, which would name the usual price while the card names half of it.
    expect(version).not.toBe(moveUpWordsVersion("month", input.renewsOn, TERMS_DAY));
    await expect(agreement(page).locator("[data-agreement-lines] p")).not.toHaveText([...moveUpWords("month", input.renewsOn, TERMS_DAY).lines]);

    // Dimmed until the box is ticked, then one press, carrying that window's own version and no plan, price or amount.
    await expect(go(page)).toBeDisabled();
    await tick(page).check();
    await go(page).dblclick();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses, "one press reached the server").toHaveLength(1);
    expect(JSON.parse(presses[0])).toEqual([true, version, HOME_PATH, zone]);
    expect(presses[0]).not.toContain("founders");

    // Paid on Stripe's page: from now on Stripe and the app's own record both say the higher plan.
    await standInNowHolds(page, "epic-month");
    await standInPaid(page).click();
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH, SERVER);
    await expect(planNote(page)).toBeVisible(SERVER);
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[HIGH]));
    await expect(agreement(page)).toHaveCount(0);
  });

  test("m14 early-good-late. after the 60 days, still paying for the lower plan at half price: the higher plan's card and the move-up window name the usual price, and the window says the last day half price could be started", async ({
    page,
  }) => {
    const choice = "early-good-late" as const;
    await asEarlyUser(page, choice);
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();

    // The page: the higher plan's card shows its usual price, with no half-price line.
    const usualCents = TIER_PRICE_CENTS[HIGH].month;
    await expect(card(page, HIGH).locator("[data-pricing-month]")).toHaveText(priceText(usualCents));
    await expect(card(page, HIGH).locator("[data-pricing-early-price]")).toHaveCount(0);

    const { said: input, zone } = await earlyMoveUpSaid(page, choice);
    expect(input).toMatchObject({ interval: "month", cents: usualCents, usualCents });
    expect(input.halfPriceLastDay).not.toBeNull();
    const words = earlyMoveUpWords(input)!;
    const version = earlyMoveUpVersion(input)!;
    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(version)) presses.push(request.postData() ?? "");
    });

    // The window: the usual price, and before it the sentence that names the last day for half price.
    await openMoveUp(page);
    await expectWords(page, words);
    const late = EARLY_COPY.halfPriceEnded(input.halfPriceLastDay!);
    expect(words.lines).toContain(late);
    await expect(agreement(page).locator("[data-agreement-lines]")).toContainText(late);
    expect(words.lines.join(" ")).toContain(priceText(usualCents));
    expect(words.lines.join(" ")).not.toContain(priceText(foundersCents(HIGH, "month")!));
    await expect(agreement(page)).toContainText(input.renewsOn);

    await expect(go(page)).toBeDisabled();
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses, "one press reached the server").toHaveLength(1);
    expect(JSON.parse(presses[0])).toEqual([true, version, HOME_PATH, zone]);
  });
});
