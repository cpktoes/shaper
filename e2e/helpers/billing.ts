import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import {
  BILLING_STAND_IN_COOKIE,
  BILLING_STAND_IN_ROUTE,
  billingStandInStanding,
  type BillingStandInChoice,
} from "../../lib/billing/billing-stand-in";
import { PLAN_MARK } from "../../lib/billing/return-path";
import { tierView } from "./tier";

/**
 * The suite's stand-in for Stripe (Phase 29, plan 29-11). The suite runs signed out with no Stripe key and must never
 * send Stripe a request, so a test says here what Stripe would say about its pretend shaper.
 *
 * `billingStandIn(page, choice)` sets the stand-in's cookie, which the dev server's billing actions read for a caller
 * with no session (`lib/billing-stand-in-server.ts`; honoured only because `playwright.config.ts` turns the stand-in
 * on, and never in a production build). From then on:
 *
 * - a press on the agreement window's Continue to Payment is checked as a real one is, and lands on the stand-in's
 *   own page (`/test-stripe`) where Stripe's page would be;
 * - on the way back, the plan the page is told about is the choice's: none, a plan by the month or the year, one
 *   cancelled, one whose card failed; and `no-key` plays a server where payment is not open.
 *
 * With no call the stand-in is not in play, and a press is answered as any signed-out caller's is.
 *
 * The stand-in only answers the suite's pretend SHAPER, so play one first (`asShaper` or `asUnreadable` in
 * `e2e/helpers/plan.ts`). A plain visitor is asked to sign in, as on the live site.
 *
 * It can be called before the first `goto` or in the middle of a walk: a cookie set now is sent with the next request.
 */
export async function billingStandIn(page: Page, choice: BillingStandInChoice): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: BILLING_STAND_IN_COOKIE, value: choice, url: baseURL }]);
}

/**
 * What paying does, played for the suite: from now on Stripe holds `choice`'s plan (the stand-in's cookie) AND the
 * app's own record of the shaper says the same (the tier the page is drawn as, `tierView`). On the live site those are
 * one event, Stripe's message being written to the account; here they are two cookies, set together.
 *
 * Call it while the browser is on the stand-in's page, before pressing Paid.
 */
export async function standInNowHolds(page: Page, choice: BillingStandInChoice): Promise<void> {
  await billingStandIn(page, choice);
  await tierView(page, billingStandInStanding(choice, new Date())?.tier ?? "free");
}

/** The stand-in's page, and its two ways out. */
export const standInPage = (page: Page) => page.locator("[data-billing-stand-in]");
export const standInPaid = (page: Page) => page.locator("[data-billing-stand-in-paid]");
export const standInBack = (page: Page) => page.locator("[data-billing-stand-in-back]");

/**
 * Presses Paid, and gives back a wait for the page they land on to have read itself again for the new plan.
 *
 * Coming back, the page takes Stripe's mark off its address and then asks the server for itself once more, just as the
 * note appears. A test that types another address in the middle of that is not a shaper pressing a link: Safari's engine
 * drops the read, Next answers a dropped read by loading the page whole, and the test is sent back to the page it left
 * (seen on the iPhone profile, 2026-12-30). So wait for the reads to finish before a `goto`.
 */
export async function paidAndReadAgain(page: Page): Promise<() => Promise<void>> {
  const open = new Set<Request>();
  let quietSince = Date.now();
  page.on("request", (request) => {
    if (request.headers()["rsc"] !== undefined) open.add(request);
  });
  const over = (request: Request) => {
    if (open.delete(request)) quietSince = Date.now();
  };
  page.on("requestfinished", over);
  page.on("requestfailed", over);
  await standInPaid(page).click();
  return async () => {
    await expect(page).toHaveURL((url) => !url.searchParams.has(PLAN_MARK), { timeout: 90_000 });
    await expect.poll(() => open.size === 0 && Date.now() - quietSince > 750, { timeout: 90_000 }).toBe(true);
  };
}

/** True for an address on the stand-in's page. */
export const onStandInPage = (url: URL) => url.pathname === BILLING_STAND_IN_ROUTE;

/**
 * The address the suite sees the Your plan page at (plan 29-05). Under the suite's fake Clerk keys Clerk never draws
 * its account window, so the real page is drawn here on a box painted as Clerk's card is (`app/test-your-plan/page.tsx`;
 * not found in a production build). What it shows is the stand-in's choice: play a shaper and call `billingStandIn`
 * first. Written out here because a Next page file may export nothing but the page and its metadata.
 */
export const YOUR_PLAN_STAND_IN_ROUTE = "/test-your-plan";

/** The Your plan page, wherever it is drawn. Its `data-your-plan` says which view it shows, or `checking` until it knows. */
export const yourPlan = (page: Page) => page.locator("[data-your-plan]");

/** Opens the Your plan page at the suite's own address and waits until the server has said what the plan is. */
export async function openYourPlan(page: Page): Promise<void> {
  await page.goto(YOUR_PLAN_STAND_IN_ROUTE);
  await expect(yourPlan(page)).toBeVisible({ timeout: 90_000 });
  await expect(yourPlan(page)).not.toHaveAttribute("data-your-plan", "checking", { timeout: 90_000 });
}

/**
 * Asks the development server for each of these pages once, before a walk that will move between them by a plain link
 * or by the browser's own address, the way a shaper goes to Stripe's page and comes back.
 *
 * This suite's development server builds a page the first time it is asked for. While it builds, the page being left
 * can load itself again, and on the iPhone that drops the move under way: measured in plan 29-11, where the first
 * press of a run went to the payment page, the pricing page reloaded itself 650 ms later, and the browser never left
 * (the same trap as `gotoLanded` in `brd-fit-preview.spec.ts`). A production build builds nothing on the way and has
 * no live reload, so a shaper never meets it. Asked for once here, every page is already built when the walk moves.
 */
export async function builtOnce(page: Page, ...paths: string[]): Promise<void> {
  for (const path of [...paths, BILLING_STAND_IN_ROUTE]) {
    await expect(async () => {
      await page.goto(path);
      await expect(page).toHaveURL((url) => url.pathname === path, { timeout: 5_000 });
    }).toPass({ timeout: 120_000 });
  }
}

/** What the development server says to a page when anything has been built, each of which can make the page load itself again. */
const LIVE_RELOAD = ["sync", "building", "built", "reloadPage", "addedPage", "removedPage", "clientChanges", "serverOnlyChanges", "serverComponentChanges", "middlewareChanges"];

/**
 * From here on no page of this browser loads itself again because the development server has built something. For a walk
 * that opens Stripe's stand-in beside a page and goes on using that page: `builtOnce` is not enough there, since the first
 * such tab of a run is a new build whatever was asked for before, and on the iPhone the page behind it then loads itself
 * again 0.4 s after the tab has arrived (measured 2026-12-29, every run on a fresh server). A production build has no live
 * reload, so a shaper never meets it. It holds for every page loaded after it is called.
 */
export async function noLiveReload(page: Page): Promise<void> {
  await page.context().routeWebSocket(/\/_next\/hmr/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      const said = typeof message === "string" ? /^\{"type":"(\w+)"/.exec(message)?.[1] : undefined;
      if (said === undefined || !LIVE_RELOAD.includes(said)) socket.send(message);
    });
  });
}

/** Presses one of Your plan's buttons and answers the tab it opens, once Stripe's stand-in is in it (quick 261229-1a8). */
export async function stripeTab(page: Page, press: () => Promise<void>): Promise<Page> {
  const opened = page.waitForEvent("popup");
  await press();
  const tab = await opened;
  await expect(tab).toHaveURL(onStandInPage, { timeout: 90_000 });
  await expect(standInPage(tab)).toBeVisible({ timeout: 90_000 });
  return tab;
}

/**
 * Stripe's own way back, pressed in its tab until the browser has left for `path`. The stand-in is one of this app's own
 * pages, so it reads itself again when it hears of a change, and that can drop a link's move under way. Stripe's can't.
 */
export async function leaveStripeTab(tab: Page, way: (page: Page) => Locator, path: string): Promise<void> {
  await expect(async () => {
    if (onStandInPage(new URL(tab.url()))) await way(tab).click();
    await expect(tab).toHaveURL((url) => url.pathname === path && url.search === "", { timeout: 10_000 });
  }).toPass({ timeout: 90_000 });
}

/**
 * From this page's next load on, only the test brings the tab to the front. A browser under test can tell a page it
 * has come to the front at moments of its own, and a quiet check made then would use up the thirty seconds a test is
 * about to count. The browser's own word is stopped before the app hears it; the test's (`comeToFront`) is not.
 */
export async function frontOnlyWhenTold(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const own = (event: Event) => {
      if (event.isTrusted && (event.target === window || event.target === document)) event.stopImmediatePropagation();
    };
    window.addEventListener("focus", own, true);
    window.addEventListener("visibilitychange", own, true);
  });
}

/**
 * What a tab coming to the front tells the page. The page only listens once its own start-up has finished, a moment
 * after it is drawn, so a test that needs the page to have heard it tells it again until it has.
 */
export async function comeToFront(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });
}
