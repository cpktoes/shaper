import { expect, test } from "@playwright/test";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { LAUNCH_DAY_AHEAD, launchDay } from "./helpers/launch-day";

/**
 * The foot's link to the pricing page while that page can be read before plans are on (Phase 31, plan 31-06; D-10).
 * The suite's server has no launch day and plans off; a test that needs a day plays it for its own browser.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };

test.describe("the foot's links to Pricing and the FAQ", () => {
  test("fl1. with no launch day the foot holds no Pricing link", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-site-footer]").getByRole("link")).toHaveText(["Terms", "Privacy"], SERVER);
    await expect(page.locator(`a[href="${PRICING_ROUTE}"]`)).toHaveCount(0);
  });

  test("fl2. with a launch day ahead the foot holds one, first in the row, to the pricing page's address", async ({ page }) => {
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await page.goto("/");
    const links = page.locator("[data-site-footer]").getByRole("link");
    await expect(links.first()).toHaveText(PRICING_COPY.footerLink, SERVER);
    await expect(links.first()).toHaveAttribute("href", PRICING_ROUTE);
    await expect(page.locator("[data-footer-pricing]")).toHaveCount(1);
  });
});
