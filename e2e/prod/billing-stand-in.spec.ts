import { expect, test, type Page } from "@playwright/test";
import { BILLING_STAND_IN_CHOICES, type BillingStandInChoice } from "../../lib/billing/billing-stand-in";
import { PLAN_MARK, PLAN_MARK_WELCOME } from "../../lib/billing/return-path";
import { NOT_FOUND_COPY } from "../../lib/error-pages/copy";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../../lib/pricing/pricing-route";
import { billingStandIn } from "../helpers/billing";
import { asShaper } from "../helpers/plan";

/**
 * Production-build proof (Phase 29, plan 29-11, T-29-09) that runs against a real `next start`, never the dev server,
 * the same reason `e2e/prod/your-data-stand-in.spec.ts` exists.
 *
 * The browser suite's stand-in for Stripe must not exist where money moves. On a test server its page at
 * `/test-stripe` stands where Stripe's payment page would be, and its cookie picks what Stripe would say about the
 * suite's pretend shaper. In a production build both are dead: `playwright.prod.config.ts` strips the suite's flag,
 * and the two files that ask (`app/test-stripe/page.tsx`, `lib/billing-stand-in-server.ts`) read the literal
 * `process.env.NODE_ENV`, which Next writes in as "production" when it builds.
 *
 * So here the page is an ordinary not-found page, and with every cookie that plays a paying shaper on a test server
 * sent to this build, coming back with Stripe's mark shows no note, names no plan and opens nothing.
 *
 * The same goes for `/test-your-plan` (plan 29-05), where a test server draws the Your plan page for the suite: it
 * reads the same flag the same way (`app/test-your-plan/page.tsx`), so in this build it is a not-found page too, and
 * no Your plan page is drawn from any cookie.
 *
 * The address is written out here rather than imported from the page, because a Next page file may export nothing but
 * the page and its metadata.
 *
 * `next start` loads this machine's own Development settings, which may turn other stand-ins' settings on for this
 * local server. That is exactly why this is a real test of the build-time guard, and not of a setting that happens to
 * be missing.
 */
const BILLING_STAND_IN_ROUTE = "/test-stripe";
/** Plan 29-05: where a test server draws the Your plan page for the suite. Written out for the same reason. */
const YOUR_PLAN_STAND_IN_ROUTE = "/test-your-plan";

const SERVER = { timeout: 60_000 };
const CHOICES = Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[];

async function quietPage(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

async function expectNotFound(page: Page, address: string) {
  const response = await page.goto(address);
  expect(response?.status(), address).toBe(404);
  await expect(page.getByRole("heading", { name: NOT_FOUND_COPY.heading, level: 1 })).toBeVisible(SERVER);
  // The tab's title is not asked for. In Next a page that calls notFound() keeps its own title, as /test-rack and
  // /test-your-data do, and their specs do not ask for it either. The 404 and the not-found heading are the proof.
  // (This line used to hold the not-found page's title, and failed on a real production build for that reason alone.)
  await expect(page.locator("[data-billing-stand-in]")).toHaveCount(0);
  await expect(page.locator("[data-billing-stand-in-paid]")).toHaveCount(0);
  await expect(page.locator("[data-billing-stand-in-back]")).toHaveCount(0);
  // And no Your plan page, nor the card it stands on at a test server's own address (plan 29-05).
  await expect(page.locator("[data-your-plan]")).toHaveCount(0);
  await expect(page.locator("[data-your-plan-stand-in-panel]")).toHaveCount(0);
}

test.describe("the stand-in for Stripe (production build)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(180_000);
    await quietPage(page);
  });

  test("pbs1. the stand-in's page is only a not-found page, with or without a page to go back to in its address", async ({ page }) => {
    await expectNotFound(page, BILLING_STAND_IN_ROUTE);
    await expectNotFound(page, `${BILLING_STAND_IN_ROUTE}?to=%2Fdesign%2Frails`);
  });

  test("pbs4. the Your plan stand-in's page is only a not-found page, whatever cookies play a paying shaper (plan 29-05)", async ({ page }) => {
    await expectNotFound(page, YOUR_PLAN_STAND_IN_ROUTE);
    await asShaper(page, "low");
    for (const choice of CHOICES) {
      await billingStandIn(page, choice);
      await expectNotFound(page, YOUR_PLAN_STAND_IN_ROUTE);
    }
  });

  test("pbs2. with a plan to be seen as, the signed-in stand-in and each of the stand-in's choices all sent, the page is still not found", async ({ page }) => {
    // Every cookie that plays a paying shaper on a test server.
    await asShaper(page, "low");
    for (const choice of CHOICES) {
      await billingStandIn(page, choice);
      await expectNotFound(page, `${BILLING_STAND_IN_ROUTE}?to=%2F`);
    }
  });

  // What pbs3 does and does not prove (29-REVIEW IN-09). This suite's server runs with the go-live switch pinned off
  // (`SHAPER_TIERS_LIVE: "0"` in `playwright.prod.config.ts`), so payment is closed here whatever the stand-in does:
  // no note and no plans page would also be what a build with a BROKEN stand-in guard showed. So pbs3 proves that the
  // live site as it is today shows nothing for these cookies, and it does NOT prove the build-time guard. That guard
  // is proved by pbs1, pbs2 and pbs4 (the stand-in's pages are not found in this build), and, for the Server Actions,
  // by the unit test of the literal `process.env.NODE_ENV` read (`lib/billing/billing-stand-in.test.ts`).
  test("pbs3. the same cookies change nothing on the way back from paying: the mark is taken off, no note shows, no plan is named and the plans page stays not found", async ({
    page,
  }) => {
    await asShaper(page, "high");
    for (const choice of ["good-month", "epic-month", "card-failed"] as const) {
      await billingStandIn(page, choice);

      // Nothing is asked of the stand-in: the one billing call the page makes is answered as any signed-out caller's.
      await page.goto(`/?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
      await expect(page.locator("[data-site-footer]")).toHaveCount(1, SERVER);
      await expect(page).toHaveURL((url) => url.pathname === "/" && url.search === "", SERVER);
      // Longer than the page would take to say it, were it going to: the note follows the server's first answer.
      await page.waitForTimeout(3_000);
      await expect(page.locator("[data-plan-note]")).toHaveCount(0);
      await expect(page.locator("[data-agreement]")).toHaveCount(0);

      // And there is still no plans page from which a window could open.
      const response = await page.goto(PRICING_ROUTE);
      expect(response?.status()).toBe(404);
      await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
      await expect(page.locator("[data-pricing-choose]")).toHaveCount(0);
    }
  });
});
