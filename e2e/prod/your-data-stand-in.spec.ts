import { expect, test } from "@playwright/test";
import { PRIVATE_BOARDS_URL } from "../../components/setup/use-private-count";
import { LIMITS } from "../../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { NOT_FOUND_COPY } from "../../lib/error-pages/copy";
import { YOUR_DATA_COPY } from "../../components/account/your-data-copy";
import { practiceCounts } from "../helpers/limits";
import { asShaper } from "../helpers/plan";
import { freshPracticeRack } from "../helpers/practice-rack";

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
 *
 * Phase 28 (plan 28-05, T-28-26): on a test server that page can also play a limited Import my designs signed out. The
 * section's two Server Actions answer a signed-out caller as a shaper with a practice count of boards when three
 * cookies are sent: a plan to be seen as, the stand-in that makes the server count its visitor as signed in, and the
 * practice counts (`e2e/helpers/limits.ts`). None of that may exist on the live site. So the second case sends the very
 * same cookies to a production build: the practice page is still not found, so there is no page from which a
 * signed-out visitor could reach Import my designs at all, and the practice counts those answers stand on count
 * nothing for a caller who is not signed in.
 *
 * `next start` loads this machine's own Development settings, which may turn the stand-ins' own settings on for this
 * local server. That is exactly why this is a real test of the build-time guard, and not of a setting that happens to
 * be missing.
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

  test("with a plan, the signed-in stand-in and the practice counts all sent, the practice page is still not found and nothing answers as signed in", async ({ page }) => {
    test.setTimeout(90_000);
    // Every cookie that plays a free shaper with a limited import on a test server.
    await asShaper(page, "free");
    await practiceCounts(page, { saved: LIMITS.free.savedBoards - 2 });
    await freshPracticeRack(page);

    const response = await page.goto(YOUR_DATA_STAND_IN_ROUTE);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: NOT_FOUND_COPY.heading, level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: YOUR_DATA_COPY.heading, level: 1, exact: true })).toHaveCount(0);
    // No part of Import my designs is drawn: not its title, and no way to choose a file.
    await expect(page.getByRole("heading", { name: YOUR_DATA_COPY.import.title, exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: YOUR_DATA_COPY.import.button, exact: true })).toHaveCount(0);

    // The practice counts the practice import stands on are read by nothing: the count route, which answers a
    // signed-in shaper with numbers, has no number in any field for this caller.
    const counts = await page.request.get(PRIVATE_BOARDS_URL);
    expect(counts.status()).toBe(200);
    expect(JSON.stringify(await counts.json())).not.toMatch(/\d/);
  });
});
