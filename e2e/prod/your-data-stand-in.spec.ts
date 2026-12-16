import { expect, test } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { NOT_FOUND_COPY } from "../../lib/error-pages/copy";
import { YOUR_DATA_COPY } from "../../components/account/your-data-copy";

/**
 * Production-build proof (quick 261215-qip, T-qip-01) that runs against a real `next start`, never the dev server — the
 * same reason `e2e/prod/test-rack.spec.ts` exists.
 *
 * The Your data stand-in at `/test-your-data` (the real Your data page on a box painted like Clerk's card, for the
 * browser suite) is a plain not-found page in a production build: its switch is dead there without the dev-only flag,
 * and Next inlines the literal `process.env.NODE_ENV` the page reads as "production" at build time.
 *
 * The address is written out here rather than imported, because a Next page file may export nothing but the page and
 * its metadata.
 */
const YOUR_DATA_STAND_IN_ROUTE = "/test-your-data";

async function dismissPhoneBanners(page: import("@playwright/test").Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

test.describe("the Your data stand-in (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("the Your data stand-in's address is only a not-found page in a production build", async ({ page }) => {
    test.setTimeout(90_000);
    const response = await page.goto(YOUR_DATA_STAND_IN_ROUTE);
    expect(response?.status()).toBe(404);

    await expect(page.getByRole("heading", { name: NOT_FOUND_COPY.heading, level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: YOUR_DATA_COPY.heading, level: 1, exact: true })).toHaveCount(0);
  });
});
