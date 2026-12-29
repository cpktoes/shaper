import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { BILLING_COPY, type PlanInterval } from "../lib/billing/billing-copy";
import { BILLING_STAND_IN_TO, billingStandInFacts, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { PLAN_CHECK_EVERY_MS, STRIPE_READ_APART_MS } from "../lib/billing/plan-return-rules";
import { planViewDayText, planViewOf, type PlanButton, type PlanViewKind } from "../lib/billing/plan-view";
import { HOME_PATH, PLAN_MARK, PLAN_MARK_CHANGED } from "../lib/billing/return-path";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId, type TierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import {
  YOUR_PLAN_STAND_IN_ROUTE,
  billingStandIn,
  builtOnce,
  comeToFront,
  frontOnlyWhenTold,
  leaveStripeTab,
  noLiveReload,
  onStandInPage,
  openYourPlan,
  standInBack,
  standInNowHolds,
  standInPage,
  standInPaid,
  stripeTab,
  yourPlan,
} from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { tierView } from "./helpers/tier";

/**
 * The Your plan page, walked in a browser on a computer, an iPhone and an Android phone (Phase 29, plan 29-05; D-03,
 * D-05, D-06; BILL-04, BILL-05, BILL-06).
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. A signed-in shaper is played by
 * `asShaper` (`e2e/helpers/plan.ts`) and Stripe by the stand-in (`e2e/helpers/billing.ts`): its cookie says what plan
 * Stripe holds, and a press on one of the page's buttons is checked by the server as a real one is and opens the
 * stand-in's page where Stripe's would be: in a tab of its own, or in this one where there can be no tab (quick
 * 261229-1a8). A browser under test shows every tab at once, so coming back to the app is played (`comeToFront`).
 *
 * Clerk never draws its account window under the suite's fake keys, so the page is walked at `/test-your-plan`, where
 * the real page stands on a box painted as Clerk's card is, and in the app's own window from the pricing page. The
 * look inside Clerk's real window is the founder's to walk.
 *
 * Every plan name, price and sentence checked here is read from the file the page itself reads, never typed.
 * `e2e/prod/billing-stand-in.spec.ts` proves none of the stand-in exists in a production build.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const COPY = BILLING_COPY.yourPlan;

/** Each button's mark on the page, in no order. */
const MARKS: Record<PlanButton, string> = {
  card: "data-your-plan-card",
  pay: "data-your-plan-pay",
  bills: "data-your-plan-bills",
  cancel: "data-your-plan-cancel",
  "see-plans": "data-your-plan-see-plans",
};
const WORDS: Record<PlanButton, string> = {
  card: COPY.buttons.card,
  pay: COPY.buttons.pay,
  bills: COPY.buttons.bills,
  cancel: COPY.buttons.cancel,
  "see-plans": COPY.buttons.seePlans,
};

const button = (page: Page, which: PlanButton) => yourPlan(page).locator(`[${MARKS[which]}]`);
const said = (page: Page) => yourPlan(page).locator("[data-your-plan-said]");
const manage = (page: Page) => page.locator("[data-manage-your-plan]");
const dialog = (page: Page) => page.locator("[data-your-plan-dialog]");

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

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

/** The day a choice's view names, written as the page writes it: in this browser's own time zone. */
async function dayOf(page: Page, choice: BillingStandInChoice): Promise<string> {
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const now = new Date();
  const day = planViewDayText(planViewOf(billingStandInFacts(choice, now), null, now), zone);
  if (day === null) throw new Error(`${choice} names no day`);
  return day;
}

const priceLine = (tier: PaidTierId, interval: PlanInterval) => COPY.price[interval](priceText(TIER_PRICE_CENTS[tier][interval]));

/** The page's buttons, by their marks, in the order they are drawn. */
async function buttonsDrawn(page: Page): Promise<PlanButton[]> {
  return yourPlan(page)
    .locator("button, a")
    .evaluateAll(
      (elements, marks) => elements.map((element) => (Object.entries(marks).find(([, mark]) => element.hasAttribute(mark))?.[0] ?? "unknown") as string),
      MARKS,
    ) as Promise<PlanButton[]>;
}

/** One view of the page: who the shaper is, what Stripe holds, and what the page then says and offers. */
interface ViewCase {
  name: string;
  /** The tier the pretend shaper is drawn as, or how else the visitor is played. */
  as: TierId | "unreadable" | "live-today" | "live-interim" | "visitor";
  holds: BillingStandInChoice;
  kind: PlanViewKind | "sign-in";
  title: string | null;
  /** The sentences, in order. A function is handed the view's day. */
  lines: (day: () => Promise<string>) => Promise<string[]>;
  buttons: PlanButton[];
}

const LOW = TIER_NAMES.low;
const HIGH = TIER_NAMES.high;

const VIEWS: ViewCase[] = [
  { name: "free", as: "free", holds: "none", kind: "none", title: COPY.planName(TIER_NAMES.free), lines: async () => [COPY.free], buttons: ["see-plans"] },
  {
    name: "paid-month",
    as: "low",
    holds: "good-month",
    kind: "paid",
    title: COPY.planName(LOW),
    lines: async (day) => [priceLine("low", "month"), COPY.renews(await day())],
    buttons: ["card", "bills", "cancel"],
  },
  {
    name: "paid-year",
    as: "low",
    holds: "good-year",
    kind: "paid",
    title: COPY.planName(LOW),
    lines: async (day) => [priceLine("low", "year"), COPY.renews(await day())],
    buttons: ["card", "bills", "cancel"],
  },
  {
    name: "paid-higher",
    as: "high",
    holds: "epic-month",
    kind: "paid",
    title: COPY.planName(HIGH),
    lines: async (day) => [priceLine("high", "month"), COPY.renews(await day())],
    buttons: ["card", "bills", "cancel"],
  },
  {
    name: "ending",
    as: "low",
    holds: "cancelling",
    kind: "ending",
    title: COPY.planName(LOW),
    lines: async (day) => [COPY.ending(await day()), COPY.keepIt],
    buttons: ["bills"],
  },
  {
    name: "card-failed",
    as: "low",
    holds: "card-failed",
    kind: "card-failed",
    title: COPY.planName(LOW),
    lines: async (day) => [priceLine("low", "month"), COPY.cardFailed(LOW, await day())],
    buttons: ["card", "pay", "bills", "cancel"],
  },
  {
    name: "stopped",
    as: "free",
    holds: "stopped",
    kind: "stopped",
    title: COPY.planName(LOW),
    lines: async () => [priceLine("low", "month"), COPY.stopped(LOW)],
    buttons: ["card", "pay", "bills", "cancel"],
  },
  // A tier held with no plan paid for: one given by Shaper Assistant.
  { name: "granted", as: "high", holds: "none", kind: "granted", title: COPY.planName(HIGH), lines: async () => [COPY.granted(HIGH)], buttons: [] },
  { name: "unreadable", as: "unreadable", holds: "good-month", kind: "unreadable", title: null, lines: async () => [COPY.unreadable], buttons: [] },
  { name: "no-key", as: "low", holds: "no-key", kind: "not-open", title: null, lines: async () => [COPY.notOpen], buttons: [] },
  { name: "switch-off", as: "live-today", holds: "good-month", kind: "not-open", title: null, lines: async () => [COPY.notOpen], buttons: [] },
  { name: "switch-interim", as: "live-interim", holds: "good-month", kind: "not-open", title: null, lines: async () => [COPY.notOpen], buttons: [] },
];

/** Plays the case's shaper and has Stripe hold the case's plan. Call before the first `goto`. */
async function play(page: Page, view: Pick<ViewCase, "as" | "holds">): Promise<void> {
  if (view.as === "unreadable") await asUnreadable(page);
  else if (view.as === "visitor") await asVisitor(page);
  else if (view.as === "live-today" || view.as === "live-interim") {
    // The site as it is today, and as it will be until charging starts, for a signed-in shaper.
    await tierView(page, view.as);
    await brandStandIn(page, "wide");
  } else await asShaper(page, view.as);
  await billingStandIn(page, view.holds);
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

test.describe("Your plan (plan 29-05)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quietPage(page);
  });

  for (const view of VIEWS) {
    test(`y1 ${view.name}. as ${view.as} with Stripe holding ${view.holds}: the ${view.kind} view, in its own words, with its buttons and no others`, async ({ page }) => {
      await play(page, view);

      // The day in a sentence is counted from the start of today by the world clock. A walk that straddles that
      // moment reads the page again, so the page and the words it is held to are of the same day.
      await expect(async () => {
        await openYourPlan(page);
        await expect(yourPlan(page)).toHaveAttribute("data-your-plan", view.kind);
        await expect(yourPlan(page).locator("[data-your-plan-line]")).toHaveText(await view.lines(() => dayOf(page, view.holds)), { timeout: 5_000 });
      }).toPass({ timeout: 200_000 });

      await expect(yourPlan(page).getByRole("heading", { level: 1, name: COPY.label })).toBeVisible();
      if (view.title === null) await expect(yourPlan(page).locator("[data-your-plan-name]")).toHaveCount(0);
      else await expect(yourPlan(page).locator("[data-your-plan-name]")).toHaveText(view.title);

      // The buttons, in order, and no others.
      expect(await buttonsDrawn(page)).toEqual(view.buttons);
      for (const which of view.buttons) {
        await expect(button(page, which)).toHaveText(WORDS[which]);
        await expect(button(page, which)).toBeVisible();
        // A finger's buttons are 44 dots tall. A mouse keeps the page's ordinary button.
        if (onPhone()) expect((await box(button(page, which))).height, which).toBeGreaterThanOrEqual(44);
      }
      if (view.buttons.includes("see-plans")) await expect(button(page, "see-plans")).toHaveAttribute("href", PRICING_ROUTE);

      // Where to press on Stripe's page is said beside Update Card, before the press, wherever the card is offered.
      const owed = view.kind === "card-failed" || view.kind === "stopped";
      const cardHow = yourPlan(page).locator("[data-your-plan-card-how]");
      if (view.buttons.includes("card")) {
        await expect(cardHow).toHaveText(owed ? COPY.cardHowOwed : COPY.cardHow);
        await expect(cardHow).toContainText(COPY.stripeCardButton);
        await expect(cardHow).toBeVisible();
        // It is read before the button is reached.
        expect((await box(cardHow)).y).toBeLessThan((await box(button(page, "card"))).y);
      } else await expect(cardHow).toHaveCount(0);

      // Where a payment is owed the card is the main button and comes first, and Pay Now is the second, plain one.
      const payHow = yourPlan(page).locator("[data-your-plan-pay-how]");
      if (owed) {
        expect(view.buttons.slice(0, 2)).toEqual(["card", "pay"]);
        await expect(button(page, "card")).toHaveClass(/(^| )bg-surf-accent( |$)/);
        await expect(button(page, "pay")).not.toHaveClass(/(^| )bg-surf-accent( |$)/);
        await expect(payHow).toHaveText(COPY.payHow);
      } else {
        await expect(payHow).toHaveCount(0);
        if (view.buttons.includes("card")) await expect(button(page, "card")).not.toHaveClass(/(^| )bg-surf-accent( |$)/);
      }
      // Nothing has been said about a press, since none was made.
      if (view.buttons.length > 0) await expect(said(page)).toBeHidden();
    });
  }

  test("y2. a visitor who is not signed in is asked to sign in, and is shown nothing about any plan", async ({ page }) => {
    await play(page, { as: "visitor", holds: "good-month" });
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "sign-in");
    await expect(yourPlan(page)).toContainText(COPY.signIn);
    await expect(yourPlan(page).locator("[data-your-plan-name]")).toHaveCount(0);
    expect(await buttonsDrawn(page)).toEqual([]);
  });

  test("y3. Update Card opens Stripe's page in a tab of its own; this page stays with its buttons working, and each time the shaper comes back it shows what changed, with no thirty seconds to wait", async ({ page }) => {
    await frontOnlyWhenTold(page);
    await noLiveReload(page);
    await play(page, { as: "low", holds: "good-month" });
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
    let loads = 0;
    page.on("load", () => {
      loads += 1;
    });

    // Dimmed while the server is asked, with the tab there already and nothing in it.
    let answer = () => {};
    const held = new Promise<void>((done) => {
      answer = done;
    });
    await page.route("**/*", async (route) => {
      if (isServerCall(route.request())) await held;
      await route.continue();
    });
    const stripe = await stripeTab(page, async () => {
      await button(page, "card").click();
      for (const which of ["card", "bills", "cancel"] as const) await expect(button(page, which)).toBeDisabled();
      expect(page.context().pages().map((one) => one.url())).toContain("about:blank");
      answer();
    });
    await page.unroute("**/*");
    // The page to come back to is the app's own, with the mark Stripe's page adds on the way back from there. The
    // suite's own address is not one of the app's pages, so the way back is the home page.
    expect(new URL(stripe.url()).searchParams.get(BILLING_STAND_IN_TO)).toBe(`${HOME_PATH}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`);
    expect(await stripe.evaluate(() => window.opener === null), "Stripe's page has no way to reach the app's tab").toBe(true);
    // The app is where it was, and every button can be pressed again.
    await expect(page).toHaveURL((url) => url.pathname === YOUR_PLAN_STAND_IN_ROUTE);
    for (const which of ["card", "bills", "cancel"] as const) await expect(button(page, which)).toBeEnabled();

    // Cancelled there, then back; taken back there, then back again: both inside the quiet check's thirty seconds.
    const from = Date.now();
    await standInNowHolds(page, "cancelling");
    await comeToFront(page);
    const firstReturn = Date.now();
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "ending", SERVER);
    await expect(yourPlan(page).locator("[data-your-plan-line]").last()).toHaveText(COPY.keepIt);
    await standInNowHolds(page, "good-month");
    // Two returns inside two seconds are read as one, and nobody changes a plan at Stripe that fast: this is the next one.
    await page.waitForTimeout(Math.max(0, firstReturn + STRIPE_READ_APART_MS + 100 - Date.now()));
    await comeToFront(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid", SERVER);
    expect(Date.now() - from, "two returns in under thirty seconds").toBeLessThan(PLAN_CHECK_EVERY_MS);
    expect(loads, "the page was read again, never loaded again").toBe(0);
    await expect(page.locator("[data-plan-note]")).toHaveCount(0);
    await stripe.close();
  });

  test("y11. Stripe's own way back opens the app in Stripe's tab, on a clean address with the plan read again and no welcome note; and the page the shaper left shows the change too", async ({ page }) => {
    await frontOnlyWhenTold(page);
    await noLiveReload(page);
    await play(page, { as: "low", holds: "good-month" });
    await openYourPlan(page);
    const stripe = await stripeTab(page, () => button(page, "cancel").click());
    // Both ways out of Stripe's page lead back the same way.
    for (const way of [standInPaid, standInBack]) await expect(way(stripe)).toHaveAttribute("href", `${HOME_PATH}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`);
    await standInNowHolds(page, "cancelling");
    const planRead = serverAnswers(stripe, '"kind":"plan"');
    await leaveStripeTab(stripe, standInBack, HOME_PATH);
    await planRead;
    // Nothing brought the first tab to the front: it was told by the other one.
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "ending", SERVER);
    await stripe.waitForTimeout(2_500);
    await expect(stripe.locator("[data-plan-note]")).toHaveCount(0);
    await expect(stripe).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "");
  });

  test("y12. signed out while Stripe's page was open: coming back, Your plan stops showing the plan, and nothing goes on asking", async ({ page }) => {
    await frontOnlyWhenTold(page);
    await noLiveReload(page);
    await play(page, { as: "low", holds: "good-month" });
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
    const stripe = await stripeTab(page, () => button(page, "card").click());
    // Signed out in another tab: the server knows nobody, and this page has not been told.
    await page.context().clearCookies();
    let asked = 0;
    page.on("request", (request) => {
      if (isServerCall(request)) asked += 1;
    });
    await comeToFront(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "sign-in", SERVER);
    await page.waitForTimeout(2_500);
    expect(asked, "one read for the return and one for the page, and then nothing").toBe(2);
    await stripe.close();
  });

  test("y4. Billing History, Cancel Plan, Pay Now and Update Card each open Stripe's page in a tab of its own, one after another", async ({ page }) => {
    await noLiveReload(page);
    await play(page, { as: "low", holds: "card-failed" });
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "card-failed");
    for (const which of ["bills", "cancel", "pay", "card"] as const) {
      const stripe = await stripeTab(page, () => button(page, which).click());
      await expect(button(page, which), which).toBeEnabled();
      await stripe.close();
      await expect(page, which).toHaveURL((url) => url.pathname === YOUR_PLAN_STAND_IN_ROUTE);
    }
  });

  const NO_TAB = {
    "the browser blocks it": (page: Page) =>
      page.addInitScript(() => {
        window.open = () => null;
      }),
    "the app is installed": (page: Page) =>
      page.addInitScript(() => {
        Object.defineProperty(window.navigator, "standalone", { get: () => true });
      }),
    "it was closed before Stripe's address came": async (page: Page) => {
      page.on("popup", (tab) => void tab.close());
      await page.route("**/*", async (route) => {
        if (isServerCall(route.request())) await new Promise((done) => setTimeout(done, 2_000));
        await route.continue();
      });
    },
    "the shaper had taken it to another site before Stripe's address came": async (page: Page) => {
      const ELSEWHERE = "https://elsewhere.example/";
      await page.context().route(`${ELSEWHERE}**`, (route) => route.fulfill({ contentType: "text/html", body: "Another site" }));
      let there = () => {};
      const arrived = new Promise<void>((done) => {
        there = done;
      });
      page.on("popup", (tab) => void tab.evaluate((to) => window.location.assign(to), ELSEWHERE).then(() => tab.waitForURL(ELSEWHERE)).then(there));
      await page.route("**/*", async (route) => {
        // The press's own asking, and no other, waits until the tab is there.
        if (isServerCall(route.request()) && (route.request().postData() ?? "").includes('"card"')) await arrived;
        await route.continue();
      });
    },
  } as const;
  for (const [why, how] of Object.entries(NO_TAB)) {
    test(`y10. no tab of its own, because ${why}: this tab leaves for Stripe's page with every button dimmed, and coming back lands on a clean address with the plan read again`, async ({ page }) => {
      await play(page, { as: "low", holds: "good-month" });
      await builtOnce(page, HOME_PATH, YOUR_PLAN_STAND_IN_ROUTE);
      await how(page);
      await openYourPlan(page);
      await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid", SERVER);

      // Every button is dimmed from the press until the browser has left: written down by the page itself as it goes.
      await page.evaluate(() => {
        const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-your-plan] button")];
        window.addEventListener("pagehide", () => {
          window.sessionStorage.setItem("your-plan-spec-left", JSON.stringify(buttons.map((one) => one.disabled)));
        });
      });
      await button(page, "card").click();
      await expect(page).toHaveURL(onStandInPage, SERVER);
      await expect(standInPage(page)).toBeVisible(SERVER);
      expect(page.context().pages()).toHaveLength(1);
      expect(JSON.parse((await page.evaluate(() => window.sessionStorage.getItem("your-plan-spec-left"))) ?? "null")).toEqual([true, true, true]);

      const planRead = serverAnswers(page, '"kind":"plan"');
      await standInBack(page).click();
      await planRead;
      await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
      await page.waitForTimeout(2_500);
      await expect(page.locator("[data-plan-note]")).toHaveCount(0);
      await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "");
    });
  }

  test("y5. a press that has nowhere to go says so in the page, its empty tab is closed again, and the buttons wake", async ({ page }) => {
    await play(page, { as: "low", holds: "good-month" });
    await openYourPlan(page);
    await expect(yourPlan(page)).toHaveAttribute("data-your-plan", "paid");
    // Stripe stops holding the plan while the page is open, as when it ends in another tab.
    await billingStandIn(page, "none");
    const opened = page.waitForEvent("popup");
    await button(page, "cancel").click();
    const tab = await opened;
    await expect(said(page)).toHaveText(COPY.refusals.noPlan, SERVER);
    await expect.poll(() => tab.isClosed()).toBe(true);
    await expect(page).toHaveURL((url) => url.pathname === YOUR_PLAN_STAND_IN_ROUTE);
    for (const which of ["card", "bills", "cancel"] as const) await expect(button(page, which)).toBeEnabled();

    // And a server where payment has just been switched off says that.
    await billingStandIn(page, "no-key");
    await button(page, "card").click();
    await expect(said(page)).toHaveText(COPY.refusals.notOpen, SERVER);
    await expect(button(page, "card")).toBeEnabled();
    await expect.poll(() => page.context().pages().length).toBe(1);
  });

  test("y6. every view fits a 360-dot phone with nothing cut, in a light theme and a dark one; and a computer's window too", async ({ page }) => {
    // The narrowest phone the app is drawn for; and, on the computer's project, its own window as well.
    const phone = { width: 360, height: 640 };
    const own = page.viewportSize();
    const screens = onPhone() || own === null ? [phone] : [phone, own];
    const pictured = VIEWS.filter((view) => !["paid-year", "paid-higher", "switch-off", "switch-interim"].includes(view.name));

    for (const theme of ["daylight", "slate"] as const) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      for (const view of pictured) {
        await page.context().clearCookies();
        await play(page, view);
        for (const screen of screens) {
          const at = `${view.name} in ${theme} at ${screen.width}`;
          await page.setViewportSize(screen);
          await openYourPlan(page);
          await expect(page.locator("html"), at).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
          await expect(yourPlan(page), at).toHaveAttribute("data-your-plan", view.kind);

          // Nothing is pushed out of the side of the page or of the card it stands on.
          const panel = page.locator("[data-your-plan-stand-in-panel]");
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), at).toBeLessThanOrEqual(0);
          expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(0);
          const frame = await box(panel);
          expect(frame.x, at).toBeGreaterThanOrEqual(0);
          expect(frame.x + frame.width, at).toBeLessThanOrEqual(screen.width);

          // Every sentence and every button is whole inside the card.
          for (const piece of await yourPlan(page).locator("h1, h2, p:not(:empty), button, a").all()) {
            const where = await box(piece);
            expect(where.x, at).toBeGreaterThanOrEqual(frame.x);
            expect(where.x + where.width, at).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
            expect(await piece.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(0);
          }
          for (const which of view.buttons) {
            if (onPhone()) expect((await box(button(page, which))).height, `${at} ${which}`).toBeGreaterThanOrEqual(44);
          }

          await look(page, `your-plan-${view.name}-${theme}${screen === phone ? "" : "-computer"}`);
        }
      }
    }
  });

  test("y7. on the pricing page a shaper on a paid plan has Manage Your Plan, which opens the same page in the app's own window; its card button opens Stripe's page in a tab of its own, whose way back is the pricing page", async ({
    page,
  }) => {
    await noLiveReload(page);
    await play(page, { as: "low", holds: "good-month" });
    await builtOnce(page, PRICING_ROUTE);
    await page.goto(PRICING_ROUTE);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(manage(page)).toHaveCount(1);
    await expect(manage(page)).toHaveText(COPY.manage);
    if (onPhone()) expect((await box(manage(page))).height).toBeGreaterThanOrEqual(44);

    // Nothing is asked about the plan, and no window is drawn, until the line is pressed.
    await expect(dialog(page)).toHaveCount(0);
    await expect(yourPlan(page)).toHaveCount(0);

    // A tap on the server's markup alone reaches nothing: press until React owns the line.
    await expect(async () => {
      await manage(page).click();
      await expect(dialog(page)).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await expect(page.getByRole("dialog", { name: COPY.label })).toBeVisible();
    await expect(dialog(page).locator("[data-your-plan]")).toHaveAttribute("data-your-plan", "paid", SERVER);
    // The window says the page's name once: the page inside it carries no second heading.
    await expect(dialog(page).getByRole("heading", { name: COPY.label, exact: true })).toHaveCount(1);
    await expect(dialog(page).locator("[data-your-plan-name]")).toHaveText(COPY.planName(LOW));
    await expect(dialog(page).locator("[data-your-plan-line]").first()).toHaveText(priceLine("low", "month"));
    expect(await buttonsDrawn(page)).toEqual(["card", "bills", "cancel"]);
    await expect(dialog(page).locator("[data-your-plan-card-how]")).toHaveText(COPY.cardHow);

    // The window is whole on the screen, with nothing pushed out of its side, and a finger's buttons a finger's size.
    await expect
      .poll(async () => {
        const first = await box(dialog(page));
        await page.waitForTimeout(120);
        const second = await box(dialog(page));
        return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height;
      })
      .toBe(true);
    const screen = page.viewportSize()!;
    const frame = await box(dialog(page));
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.width).toBeLessThanOrEqual(screen.width);
    expect(frame.y).toBeGreaterThanOrEqual(0);
    expect(frame.y + frame.height).toBeLessThanOrEqual(screen.height);
    expect(await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    const close = page.locator("[data-your-plan-close]");
    await expect(close).toHaveText(COPY.close);
    for (const piece of [button(page, "card"), button(page, "bills"), button(page, "cancel"), close]) {
      if (onPhone()) expect((await box(piece)).height).toBeGreaterThanOrEqual(44);
    }
    await look(page, "your-plan-window-from-pricing");

    // Close puts it away, and the line opens it again with the plan read again.
    await close.click();
    await expect(dialog(page)).toHaveCount(0);
    await manage(page).click();
    await expect(dialog(page).locator("[data-your-plan]")).toHaveAttribute("data-your-plan", "paid", SERVER);

    // From the window, the card button opens Stripe's page beside this one, which keeps its window; and Stripe's way back
    // is the pricing page, in the new tab.
    const stripe = await stripeTab(page, () => button(page, "card").click());
    expect(new URL(stripe.url()).searchParams.get(BILLING_STAND_IN_TO)).toBe(`${PRICING_ROUTE}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`);
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await leaveStripeTab(stripe, standInBack, PRICING_ROUTE);
    await expect(stripe.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await stripe.waitForTimeout(2_500);
    await expect(stripe.locator("[data-plan-note]")).toHaveCount(0);
    await expect(dialog(stripe)).toHaveCount(0);
    await expect(dialog(page)).toBeVisible();
  });

  test("y8. the pricing page shows no Manage Your Plan line to a visitor, to a shaper on the free plan or to one whose plan can't be read", async ({ page }) => {
    for (const who of [
      { as: "visitor", holds: "none" },
      { as: "free", holds: "none" },
      { as: "unreadable", holds: "good-month" },
    ] as const) {
      await page.context().clearCookies();
      await play(page, who);
      await page.goto(PRICING_ROUTE);
      await expect(page.locator("[data-pricing-page]"), who.as).toBeVisible(SERVER);
      await expect(page.locator("[data-pricing-tax]"), who.as).toBeVisible();
      await expect(manage(page), who.as).toHaveCount(0);
    }
  });

  test("y9. with the go-live switch off or at interim there is no Manage Your Plan line anywhere, and no plans page to hold one", async ({ page }) => {
    for (const as of ["live-today", "live-interim"] as const) {
      await page.context().clearCookies();
      await play(page, { as, holds: "good-month" });
      const response = await page.goto(PRICING_ROUTE);
      expect(response?.status(), as).toBe(404);
      await expect(manage(page), as).toHaveCount(0);
      await page.goto(HOME_PATH);
      await expect(page.locator("[data-site-footer]"), as).toHaveCount(1, SERVER);
      await expect(manage(page), as).toHaveCount(0);
      await expect(yourPlan(page), as).toHaveCount(0);
    }
  });
});
