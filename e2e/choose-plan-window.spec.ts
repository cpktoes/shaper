import { expect, test, type Locator, type Page } from "@playwright/test";
import { offeredLookupKey } from "../lib/billing/billing-copy";
import { billingStandInLaunch } from "../lib/billing/billing-stand-in";
import { foundersCents } from "../lib/billing/founders-guard";
import { PLAN_MARK, PLAN_MARK_CHANGED, PLAN_MARK_WELCOME } from "../lib/billing/return-path";
import { foundingDates, lastWholeDayText } from "../lib/entitlements/founding";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { CHOOSE_PLAN_COPY } from "../lib/launch/choose-plan-copy";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { billingStandIn, builtOnce, noLiveReload, onStandInPage, standInBack } from "./helpers/billing";
import { finishSignIn, standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { displayNameDialog, noDisplayName, projectName } from "./helpers/display-name";
import { asEarlyUser } from "./helpers/early";
import { dismissStrips, openPreset } from "./helpers/guide";
import { storedOpenBoard } from "./helpers/open-board";
import { expectKept, freeChoice, planChoice, planWindow } from "./helpers/plan-choice";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { goToScreen, screenHref } from "./helpers/screens";
import { shopStandIn } from "./helpers/shop";

/**
 * The choose-a-plan window (Phase 32, plan 32-06; D-11, D-12, D-14), on a computer, an iPhone and an Android phone. From
 * launch day it stands in front of every signed-in shaper once, so what matters most here is that it can always be
 * answered in one press, that it never comes back once it is, and that the board beneath is as it was.
 *
 * This suite has no real session, so the window is only ever there for a test that plays it (`planChoice` in
 * `e2e/helpers/plan-choice.ts`). Who is asked on the live site is held in `lib/launch/plan-choice-rule.test.ts`, what is
 * kept in `lib/launch/plan-choice-action.test.ts`, and the words in `lib/launch/words-page-32.test.ts`. The names cw4 to
 * cw18 are the plan's; cw19 on came with the review of the window (32-REVIEW-SCREENS.md).
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const HOME = "/";
const TEMPLATE = screenHref("TEMPLATE");
const RAILS = screenHref("RAILS");
const SUMMARY = screenHref("SUMMARY");
const { early: EARLY, everyone: EVERYONE, email: EMAIL } = CHOOSE_PLAN_COPY;

const line = (page: Page) => page.locator("[data-choose-plan-line]");
const emailBox = (page: Page) => page.locator("[data-choose-plan-email]");
const compare = (page: Page) => page.locator("[data-choose-plan-compare]");
const paidPlan = (page: Page, tier: PaidTierId) => page.locator(`[data-choose-plan-paid="${tier}"]`);
/** The pricing page's own button, inside this window. */
const paidButton = (page: Page, tier: PaidTierId) => paidPlan(page, tier).getByRole("button");
const underButton = (page: Page, tier: PaidTierId) => paidPlan(page, tier).locator("[data-pricing-line]");
/** The payment window, which the whole app draws once. */
const payment = (page: Page) => page.locator("[data-agreement]");
/** What stands under the window: the rack page's own content, or a design page's drawing. */
const under = (page: Page, path: string) => (path === HOME ? page.locator("[data-setup-content]") : page.locator("[data-viewer-panel]").first());

const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

/** Loads a page and waits for what stands on it. */
async function open(page: Page, path: string): Promise<void> {
  await expect(async () => {
    await page.goto(path);
  }).toPass(SERVER);
  await expect(under(page, path.split("?")[0])).toBeVisible(SERVER);
}

/** Loads a page and waits for the window over it. */
async function openAsked(page: Page, path: string): Promise<void> {
  await open(page, path);
  await expect(planWindow(page)).toBeVisible(SERVER);
}

/** No window, once the page has had time to draw one. */
async function expectNoWindow(page: Page, why: string): Promise<void> {
  await page.waitForTimeout(1_000);
  await expect(planWindow(page), why).toHaveCount(0);
}

/** A new visit in the same browser: a tab of its own, with its cookies and none of its visit's memory. */
async function nextVisit(page: Page): Promise<Page> {
  const next = await page.context().newPage();
  await quiet(next);
  return next;
}

async function quiet(page: Page): Promise<void> {
  await dismissStrips(page);
  await hideDevBadge(page);
  await noLiveReload(page);
}

/** The last whole day of the pretend early user's free month and of their 60 days, in this browser's own time zone. */
async function daysOf(page: Page): Promise<{ free: string; half: string }> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const dates = foundingDates(billingStandInLaunch("early-free", new Date()))!;
  return { free: lastWholeDayText(dates.freeUntil, zone)!, half: lastWholeDayText(dates.halfPriceUntil, zone)! };
}

test.describe("the choose-a-plan window (plan 32-06)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    page.setDefaultTimeout(60_000);
    await quiet(page);
  });

  test("cw4. an early user is thanked, with their own two days, on the home page and on a design page, and only an answer closes it", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    for (const path of [HOME, RAILS]) {
      await openAsked(page, path);
      const { free, half } = await daysOf(page);
      const window = planWindow(page);
      await expect(window).toHaveAccessibleName(EARLY.title);
      await expect(line(page)).toHaveText([EARLY.freeMonth(free), EARLY.halfPrice(half), EARLY.boards, EARLY.afterFree(free), EARLY.high]);
      await expect(freeChoice(page)).toHaveText(EARLY.keepFree);
      await expect(window.getByRole("button", { name: "Close" })).toHaveCount(0);
      await page.keyboard.press("Escape");
      await page.mouse.click(5, 5);
      await expectStays(page);
    }
  });

  test("cw5. one press keeps the plan and closes it, the board beneath is as it was, and it never comes back", async ({ page }) => {
    await openPreset(page, "fish", "TEMPLATE");
    const slider = page.getByRole("slider").first();
    await slider.focus();
    await slider.press("ArrowRight");
    await slider.press("ArrowRight");
    const outline = page.locator("[data-board-silhouette='outline']").first();
    const drawn = (await outline.getAttribute("d"))!;
    await expect.poll(async () => (await storedOpenBoard(page))?.dirty, SERVER).toBe(true);
    await page.waitForTimeout(1_000);
    const board = (await storedOpenBoard(page))!;

    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await openAsked(page, TEMPLATE);
    await expect(outline).toHaveAttribute("d", drawn, SERVER);
    // Read by its mark and not by its role: while the window is up, the page beneath is hidden from a screen reader.
    const openTab = page.locator('[role="tab"][aria-selected="true"]');
    const tab = await openTab.allTextContents();
    expect(tab.length).toBeGreaterThan(0);
    await page.evaluate(() => Object.assign(window, { sameLoad: true }));

    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);
    await expectKept(page, "answered", false);
    await page.waitForTimeout(1_000);
    await expect(outline).toHaveAttribute("d", drawn);
    expect((await storedOpenBoard(page))!.snapshot).toEqual(board.snapshot);
    expect(await openTab.allTextContents()).toEqual(tab);
    expect(page.url()).toContain(TEMPLATE);
    expect(await page.evaluate(() => "sameLoad" in window), "nothing was loaded again").toBe(true);

    await goToScreen(page, "RAILS");
    await expectNoWindow(page, "the next page");
    for (const path of [RAILS, HOME]) {
      await open(page, path);
      await expectNoWindow(page, `${path}, loaded again`);
    }
    const next = await nextVisit(page);
    await open(next, HOME);
    await expectNoWindow(next, "the next visit");
  });

  test("cw7. an answer that can't be kept lets the shaper through for the visit, and it asks again at the next", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "save-fails");
    await openAsked(page, RAILS);
    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);
    for (const path of [RAILS, HOME]) {
      await open(page, path);
      await expectNoWindow(page, `${path}, the same visit`);
    }
    const next = await nextVisit(page);
    await openAsked(next, HOME);
  });

  test("cw9. an early user is also offered the plan above, at half price, and its button opens the payment window in this one's place", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await openAsked(page, RAILS);
    await expect(page.locator("[data-choose-plan-paid]")).toHaveCount(1);
    await expect(planWindow(page)).toContainText(EARLY.high);
    await expect(paidPlan(page, "high").locator("[data-choose-plan-name]")).toHaveText(TIER_NAMES.high);
    await expect(paidPlan(page, "high").locator("[data-choose-plan-price]")).toHaveText(monthly(foundersCents("high", "month")!));
    await expect(paidPlan(page, "high").locator("[data-choose-plan-usual]")).toHaveText(PRICING_COPY.early.halfPrice(monthly(TIER_PRICE_CENTS.high.month)));
    await expect(paidButton(page, "high")).toHaveText(PRICING_COPY.early.getPlanNow(TIER_NAMES.high));
    await press(paidButton(page, "high"));
    await expectPaymentAlone(page, "high");
    await expectKept(page, "early", false);
  });

  test("cw10. everyone else can start on the free plan or choose either paid one, at the pricing page's own prices", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await planChoice(page, "everyone");
    await openAsked(page, HOME);
    await expect(planWindow(page)).toHaveAccessibleName(EVERYONE.title);
    await expect(line(page)).toHaveText([EVERYONE.designing, EVERYONE.paid]);
    await expect(freeChoice(page)).toHaveText(EVERYONE.startFree);
    for (const tier of ["low", "high"] as const) {
      await expect(paidPlan(page, tier).locator("[data-choose-plan-price]")).toHaveText(monthly(TIER_PRICE_CENTS[tier].month));
      await expect(paidPlan(page, tier).locator("[data-choose-plan-usual]")).toHaveCount(0);
      await expect(paidButton(page, tier)).toHaveText(PRICING_COPY.choose(TIER_NAMES[tier]));
    }
    await press(paidButton(page, "low"));
    await expectPaymentAlone(page, "low");

    // An early user past the free month reads the same window, at the half prices their pricing page has.
    const next = await nextVisit(page);
    await asEarlyUser(next, "early-after-free");
    await openAsked(next, HOME);
    for (const tier of ["low", "high"] as const) {
      await expect(paidPlan(next, tier).locator("[data-choose-plan-price]")).toHaveText(monthly(foundersCents(tier, "month")!));
      await expect(paidPlan(next, tier).locator("[data-choose-plan-usual]")).toHaveText(PRICING_COPY.early.halfPrice(monthly(TIER_PRICE_CENTS[tier].month)));
    }
    await press(freeChoice(next));
    await expect(planWindow(next)).toHaveCount(0);
    await expectKept(next, "answered", false);
  });

  test("cw11. Compare the Plans leads to the pricing page, keeps nothing, and the window asks again on the way back", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await planChoice(page, "everyone");
    await openAsked(page, HOME);
    await press(emailBox(page));
    await expect(compare(page)).toHaveText(CHOOSE_PLAN_COPY.compare);
    await press(compare(page));
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expectNoWindow(page, "on the pricing page");
    // The page is a shaper's to use: nothing of the window is left over it.
    await press(page.locator('[data-pricing-interval="year"]'));
    await expect(page.locator('[data-pricing-interval="year"]')).toHaveAttribute("aria-pressed", "true");
    await expectKept(page, "everyone", null);
    await page.goBack();
    await expect(planWindow(page)).toBeVisible(SERVER);
  });

  test("cw12. the box starts unticked, and any press keeps it as it is: ticked with the free choice, and with a paid one", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await openAsked(page, HOME);
    await expect(emailBox(page)).toHaveAccessibleName(EMAIL.label);
    await expect(emailBox(page)).toHaveAccessibleDescription(EMAIL.line);
    await expect(emailBox(page)).not.toBeChecked();
    await press(emailBox(page));
    await expect(emailBox(page)).toBeChecked();
    await press(freeChoice(page));
    await expectKept(page, "answered", true);

    // Ticked to start only for a shaper whose own last answer was yes.
    const next = await nextVisit(page);
    await planChoice(next, "early", false);
    await openAsked(next, HOME);
    await expect(emailBox(next)).not.toBeChecked();
    const last = await nextVisit(page);
    await planChoice(last, "early", true);
    await openAsked(last, HOME);
    await expect(emailBox(last)).toBeChecked();
    await press(emailBox(last));
    await press(paidButton(last, "high"));
    await expectKept(last, "early", false);
  });

  test("cw21. a window left open never turns a newer no back into a yes: only a box the shaper touched is an answer", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early", true);
    await openAsked(page, HOME);
    await expect(emailBox(page)).toBeChecked();
    // In another tab they turn emails off; this one still shows the box ticked from their earlier yes.
    await planChoice(page, "early", false);
    await press(freeChoice(page));
    await expectKept(page, "answered", false);

    // The same box, touched and left as it was: that is their answer.
    const next = await nextVisit(page);
    await planChoice(next, "early", true);
    await openAsked(next, HOME);
    await press(emailBox(next));
    await press(emailBox(next));
    await expect(emailBox(next)).toBeChecked();
    await planChoice(next, "early", false);
    await press(freeChoice(next));
    await expectKept(next, "answered", true);
  });

  test("cw13. a plan left unbought: nothing more is asked in that visit, on the way back from Stripe's page or after, and the next visit asks again with the box as it was", async ({ page }) => {
    await builtOnce(page, RAILS, HOME);
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await planChoice(page, "everyone");
    await openAsked(page, RAILS);
    await press(emailBox(page));
    await press(paidButton(page, "high"));
    await expectPaymentAlone(page, "high");
    await press(payment(page).locator("[data-agreement-cancel]"));
    await expect(payment(page)).toHaveCount(0);
    await expectNoWindow(page, "the payment window closed");
    await expectKept(page, "everyone", true);

    const next = await nextVisit(page);
    await openAsked(next, RAILS);
    await expect(emailBox(next)).toBeChecked();
    await press(paidButton(next, "low"));
    await payment(next).locator("[data-agreement-tick]").check();
    await press(payment(next).locator("[data-agreement-go]"));
    await expect(next).toHaveURL(onStandInPage, SERVER);
    await press(standInBack(next));
    await expect(next).toHaveURL((url) => !onStandInPage(url), SERVER);
    await expectNoWindow(next, "backed out of Stripe's page");
    await open(next, HOME);
    await expectNoWindow(next, "the same visit");
  });

  test("cw13. the page a shaper lands on from Stripe never opens it, and the next page loaded does", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await planChoice(page, "everyone");
    for (const [path, mark] of [[HOME, PLAN_MARK_WELCOME], [RAILS, PLAN_MARK_CHANGED]] as const) {
      const tab = await nextVisit(page);
      await open(tab, `${path}?${PLAN_MARK}=${mark}`);
      await expect(tab).toHaveURL((url) => !url.searchParams.has(PLAN_MARK), SERVER);
      await expectNoWindow(tab, `${path}, back with ${mark}`);
      await openAsked(tab, path);
      await tab.close();
    }
  });

  test("cw14. when the paid button has a line to say instead, the window stands with it, and the free choice is still there", async ({ page }) => {
    // Their plan could not be read: the button says so at once.
    await asUnreadable(page);
    await planChoice(page, "everyone");
    await openAsked(page, HOME);
    await press(paidButton(page, "low"));
    await expect(underButton(page, "low")).toHaveText(PRICING_COPY.cantCheck);
    await expectStays(page);
    await expectLineWhole(page, "low");
    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);

    // Payment is not open here: the server says so after the press.
    const next = await nextVisit(page);
    await asShaper(next, "low");
    await billingStandIn(next, "no-key");
    await planChoice(next, "early");
    await openAsked(next, HOME);
    await press(emailBox(next));
    await press(paidButton(next, "high"));
    await expect(underButton(next, "high")).toHaveText(PRICING_COPY.notOpen, SERVER);
    await expectStays(next);
    await expectLineWhole(next, "high");
    await expect(emailBox(next)).toBeChecked();
    await expect(payment(next)).toHaveCount(0);
    await press(freeChoice(next));
    await expect(planWindow(next)).toHaveCount(0);
    await expectKept(next, "answered", true);
  });

  test("cw15. it never opens on the order form's page, and asks on the next page they open", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await expect(async () => {
      await page.goto(SUMMARY);
    }).toPass(SERVER);
    await expect(page.getByRole("button", { name: /Print Order Form/ }).first()).toBeVisible(SERVER);
    await expectNoWindow(page, "on the order form's page");
    await goToScreen(page, "RAILS");
    await expect(planWindow(page)).toBeVisible(SERVER);
  });

  test("cw16. neither the window nor what dims the page behind it is ever printed", async ({ page }) => {
    await asEarlyUser(page, "early-free");
    await planChoice(page, "early");
    await openAsked(page, RAILS);
    const ground = page.locator('[data-slot="dialog-overlay"]');
    await expect(ground).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(planWindow(page)).toBeHidden();
    await expect(ground).toBeHidden();
  });

  test("cw17. it is whole on every screen, upright and sideways: inside it, scrolled inside itself, and each control a finger's 44 dots", async ({ page }) => {
    // The page's own room, with the phone's bars showing: an iPhone, a small Android phone, and both kinds held sideways.
    const screens = onPhone() ? [{ width: 390, height: 664 }, { width: 360, height: 560 }, { width: 844, height: 340 }, { width: 863, height: 360 }] : [{ width: 1280, height: 800 }];
    for (const form of ["early", "everyone"] as const) {
      const tab = await nextVisit(page);
      if (form === "early") await asEarlyUser(tab, "early-free");
      else await asEarlyUser(tab, "early-after-free");
      await planChoice(tab, form);
      for (const size of screens) {
        await tab.setViewportSize(size);
        await openAsked(tab, RAILS);
        await expect(emailBox(tab)).not.toBeChecked();
        await expectWhole(tab, size, `${form} at ${size.width} by ${size.height}`);
      }
      await tab.close();
    }
  });

  test("cw18. a keyboard alone can answer it: it starts at the title, stays inside, and reaches every control", async ({ page }) => {
    test.skip(onPhone(), "a computer's keyboard");
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await planChoice(page, "everyone");
    await openAsked(page, HOME);
    await expect(planWindow(page).getByRole("heading", { name: EVERYONE.title })).toBeFocused();
    const stops = [emailBox(page), freeChoice(page), paidButton(page, "low"), paidButton(page, "high"), compare(page)];
    for (const stop of stops) {
      await page.keyboard.press("Tab");
      await expect(stop).toBeFocused();
    }
    // Round again, and never out onto the page beneath.
    await page.keyboard.press("Tab");
    await expect(emailBox(page)).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(freeChoice(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(planWindow(page)).toHaveCount(0);
    await expectKept(page, "answered", true);
  });

  test("cw19. a shaper with no display name is asked for that first, and for a plan straight after it, with nothing loaded again", async ({ page }, testInfo) => {
    for (const path of [HOME, RAILS]) {
      const tab = await nextVisit(page);
      await tab.context().clearCookies();
      await shopStandIn(tab, "free");
      await noDisplayName(tab);
      await asEarlyUser(tab, "early-free");
      await planChoice(tab, "early");
      await open(tab, path);
      await expect(displayNameDialog(tab)).toBeVisible(SERVER);
      await expectNoWindow(tab, `${path}, over the name box`);
      await tab.evaluate(() => Object.assign(window, { sameLoad: true }));
      await pickDisplayName(tab, projectName(testInfo, "Plan Asker"));

      await expect(planWindow(tab)).toBeVisible(SERVER);
      await expect(planWindow(tab).getByRole("heading", { name: EARLY.title })).toBeFocused();
      expect(await tab.evaluate(() => "sameLoad" in window), "nothing was loaded again").toBe(true);
      await press(freeChoice(tab));
      await expect(planWindow(tab)).toHaveCount(0);
      await expect(displayNameDialog(tab)).toHaveCount(0);
      await expectKept(tab, "answered", false);
      await tab.close();
    }
  });

  test("cw20. somebody who signs up by pressing Save names the board and themselves, and is asked for a plan once the board is saved", async ({ page }, testInfo) => {
    const BOARD = "Sign Up Fish";
    await standInClerk(page, { signedIn: false });
    await asVisitor(page);
    await openPreset(page, "fish", "TEMPLATE");
    const signInCard = page.locator("[data-sign-in-start]");
    await expect(async () => {
      if (!(await signInCard.isVisible())) await press(page.getByRole("button", { name: "Save Board", exact: true }));
      await expect(signInCard).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);

    // The account is made: no name yet, no plan chosen, and the save they pressed goes on by itself.
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await shopStandIn(page, "free");
    await noDisplayName(page);
    await planChoice(page, "everyone");
    const saves = await firstSaves(page, BOARD);
    await finishSignIn(page, "sign-up");
    const boardName = page.locator("#board-name-input");
    await expect(boardName).toBeVisible(SERVER);
    await expect(displayNameDialog(page)).toHaveCount(1, SERVER);
    await expectNoWindow(page, "over the two name boxes");

    // The board's own name, which the server can't keep until the shaper has one.
    await boardName.fill(BOARD);
    await press(page.getByRole("dialog", { name: "Name this board" }).getByRole("button", { name: "Save", exact: true }));
    await expect(boardName).toHaveCount(0, SERVER);
    expect(saves.sent()).toBe(1);
    await expectNoWindow(page, "over the display name box");
    await pickDisplayName(page, projectName(testInfo, "Saver"));

    // The save goes again by itself, and still nothing is asked until it has landed.
    await expect.poll(saves.sent, SERVER).toBe(2);
    await expectNoWindow(page, "while the board is being saved");
    saves.land();
    await expect(planWindow(page)).toBeVisible(SERVER);
    await expect(page.getByText("Saved", { exact: true }).filter({ visible: true })).toHaveCount(1);
    await press(freeChoice(page));
    await expect(planWindow(page)).toHaveCount(0);
    await expectKept(page, "answered", false);
    expect(saves.sent()).toBe(2);
  });

  test("cw8. with nothing to ask there is no window, for a visitor, for a shaper and for one who has answered", async ({ page }) => {
    const none = async (who: string) => {
      for (const path of [HOME, RAILS]) {
        await open(page, path);
        await expectNoWindow(page, `${who} on ${path}`);
      }
    };
    await none("a visitor");
    await asEarlyUser(page, "early-free");
    await none("an early user the server does not ask");
    await planChoice(page, "answered");
    await none("one who has answered");
  });
});

const monthly = (cents: number) => `${priceText(cents)} ${PRICING_COPY.aMonth}`;

/** The payment window for one plan, by the month, on its own: this one has gone, and the keyboard is in the other. */
async function expectPaymentAlone(page: Page, tier: PaidTierId): Promise<void> {
  await expect(payment(page)).toHaveAttribute("data-agreement", offeredLookupKey(tier, "month"), SERVER);
  await expect(payment(page)).toBeVisible();
  await expect(planWindow(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-agreement]") !== null)).toBe(true);
}

/** The button's own line is inside its plan's row, with nothing cut off. */
async function expectLineWhole(page: Page, tier: PaidTierId): Promise<void> {
  const row = (await paidPlan(page, tier).boundingBox())!;
  const said = (await underButton(page, tier).boundingBox())!;
  expect(said.x).toBeGreaterThanOrEqual(row.x);
  expect(said.x + said.width).toBeLessThanOrEqual(row.x + row.width);
  expect(said.y + said.height).toBeLessThanOrEqual(row.y + row.height);
}

/** The window stands inside the screen, nothing in it is wider than it is, and each control can be brought whole into it. */
async function expectWhole(page: Page, { width, height }: { width: number; height: number }, at: string): Promise<void> {
  const window = planWindow(page);
  // Settled past its opening animation, which draws it a little smaller.
  await window.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
  const frame = (await window.boundingBox())!;
  expect(frame.x, at).toBeGreaterThanOrEqual(8);
  expect(frame.y, at).toBeGreaterThanOrEqual(7.5);
  expect(frame.x + frame.width, at).toBeLessThanOrEqual(width - 8);
  expect(frame.y + frame.height, at).toBeLessThanOrEqual(height - 7.5);
  expect(await window.evaluate((el) => el.scrollWidth <= el.clientWidth), `${at}: nothing pushes it sideways`).toBe(true);
  expect(await window.evaluate((el) => el.scrollTop), `${at}: it opens at its first line`).toBe(0);
  if (!onPhone()) expect(await window.evaluate((el) => el.scrollHeight <= el.clientHeight), `${at}: whole without scrolling`).toBe(true);
  for (const control of await window.locator("button, a, label").all()) {
    await control.scrollIntoViewIfNeeded();
    const found = (await control.boundingBox())!;
    const name = `${at}: ${await control.textContent()}`;
    if (onPhone()) expect(found.height, name).toBeGreaterThanOrEqual(43.99);
    expect(found.x, name).toBeGreaterThanOrEqual(frame.x);
    expect(found.x + found.width, name).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
    expect(found.y, name).toBeGreaterThanOrEqual(frame.y - 0.5);
    expect(found.y + found.height, name).toBeLessThanOrEqual(frame.y + frame.height + 0.5);
    expect(await control.evaluate((el) => el.scrollWidth <= el.clientWidth), `${name}: its words are whole`).toBe(true);
  }
}

/** Gives the display name the box asks for, and waits until the box has gone. */
async function pickDisplayName(page: Page, name: string): Promise<void> {
  const box = displayNameDialog(page);
  await box.locator("[data-display-name-dialog-field]").fill(name);
  await press(box.locator("[data-display-name-dialog-save]"));
  await expect(box).toHaveCount(0, SERVER);
}

/**
 * Plays the server's answers to a first save under this name, in the form Next sends an action's answer in: this suite has
 * no database. The first is refused, as the real one is for an account with no display name; the next lands once told to.
 */
async function firstSaves(page: Page, name: string): Promise<{ sent: () => number; land: () => void }> {
  let sent = 0;
  let land: () => void = () => undefined;
  const landed = new Promise<void>((resolve) => (land = resolve));
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || request.headers()["next-action"] === undefined || !(request.postData() ?? "").includes(name)) return route.fallback();
    sent += 1;
    const refused = sent === 1;
    if (!refused) await landed;
    const answer = refused ? { ok: false, reason: "no-display-name" } : { ok: true, id: "00000000-0000-4000-8000-000000000032", isPublic: true };
    await route.fulfill({ status: 200, contentType: "text/x-component", body: `0:{"a":"$@1","f":"","q":"","i":false}\n1:${JSON.stringify(answer)}\n` });
  });
  return { sent: () => sent, land };
}

/** The window is still there, once it has had time to go. */
async function expectStays(page: Page): Promise<void> {
  await page.waitForTimeout(600);
  await expect(planWindow(page)).toBeVisible();
}
