import { expect, test, type Page } from "@playwright/test";
import { TIER_IDS } from "../../lib/entitlements/tier-table";
import { TIER_VIEW_COOKIE } from "../../lib/entitlements/reader";
import { NOT_FOUND_COPY } from "../../lib/error-pages/copy";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { PRICING_COPY } from "../../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../../lib/pricing/pricing-route";

/**
 * Production-build proof (Phase 27, BILL-01, D-05, T-27-09): while the go-live switch is off, the live site shows no sign
 * of the pricing page. Its address answers as any address that never existed, its tab says nothing of pricing, and the
 * footer has no Pricing link. This runs against a real `next start`, whose switch `playwright.prod.config.ts` pins off.
 *
 * The last test sets the founder's "See the app as" cookie by hand, which on his own dev server turns the new rules on
 * for one browser. A production build never opens that cookie, so all three answers are the same.
 */

const SERVER = { timeout: 60_000 };

async function quietPage(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

async function expectNoSignOfPricing(page: Page) {
  const response = await page.goto(PRICING_ROUTE);
  expect(response?.status()).toBe(404);
  await expect(page.locator("[data-not-found-page]")).toBeVisible(SERVER);
  await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
  await expect(page.getByText(PRICING_COPY.headline)).toHaveCount(0);
  // The very title an address that never existed has.
  await expect(page).toHaveTitle(NOT_FOUND_COPY.pageTitle);
  await expect(page).not.toHaveTitle(/pricing/i);

  await page.goto("/");
  const footer = page.locator("[data-site-footer]");
  await expect(footer).toHaveCount(1, SERVER);
  await expect(footer.getByRole("link")).toHaveText(["Terms", "Privacy"]);
  await expect(page.locator("[data-footer-pricing]")).toHaveCount(0);
  await expect(page.locator(`a[href="${PRICING_ROUTE}"]`)).toHaveCount(0);
}

test.describe("the pricing page before charging starts (production build)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(120_000);
    await quietPage(page);
  });

  test("ppp1. the address is not found, its tab says so, and the footer has no Pricing link", async ({ page }) => {
    await expectNoSignOfPricing(page);
  });

  test("ppp2. the founder's own preview cookie, set by hand to any plan, changes none of it", async ({ page }) => {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    for (const tier of TIER_IDS) {
      await page.context().addCookies([{ name: TIER_VIEW_COOKIE, value: tier, url: baseURL }]);
      await expectNoSignOfPricing(page);
    }
  });
});
